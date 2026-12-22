/**
 * Backup = every table of the database as plain JSON. Import replaces the whole
 * database inside one transaction, so it either restores everything or nothing.
 * Tables are discovered from SQLite itself, so new tables are covered automatically.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { MIGRATIONS_DIR, runMigrations, schemaVersion } from '../db/database.ts';
import { WORK_TABLES } from './work.ts';
import type { BackupFile } from '../../shared/schemas/api.ts';

/**
 * A backup that cannot be imported. The message is a Portuguese key with
 * {placeholders}; the values travel apart, so the screen can show it in the
 * person's language (docs/adr/0014).
 */
export class BackupError extends Error {
  readonly params: Record<string, string | number>;
  constructor(message: string, params: Record<string, string | number> = {}) {
    super(message);
    this.params = params;
  }
}

type Cell = string | number | null;

/**
 * Access, not data: paired devices never leave in a backup and never come in
 * with one, so a file cannot let a phone in, and importing keeps the pairings.
 */
const PRIVATE_TABLES: readonly string[] = ['device'];

function userTables(sqlite: DatabaseSync): string[] {
  return sqlite
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations'
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name))
    .filter((name) => !PRIVATE_TABLES.includes(name));
}

function columnsOf(sqlite: DatabaseSync, table: string): string[] {
  return sqlite
    .prepare(`SELECT name FROM pragma_table_info(?) ORDER BY cid`)
    .all(table)
    .map((row) => String(row.name));
}

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

/**
 * Every table, or every table but `omit` (the backup "sem o modo Trabalho", a
 * study-only file to take to another PC or show someone).
 */
export function exportBackup(
  sqlite: DatabaseSync,
  now: Date,
  omit: readonly string[] = [],
): BackupFile {
  const tables: BackupFile['tables'] = {};
  for (const table of userTables(sqlite).filter((name) => !omit.includes(name))) {
    const order = columnsOf(sqlite, table)[0]!;
    tables[table] = sqlite
      .prepare(`SELECT * FROM ${quote(table)} ORDER BY ${quote(order)}`)
      .all()
      .map((row) => {
        const clean: Record<string, Cell> = {};
        for (const [key, value] of Object.entries(row)) {
          clean[key] = typeof value === 'bigint' ? Number(value) : (value as Cell);
        }
        return clean;
      });
  }
  return {
    app: 'larnape',
    schemaVersion: schemaVersion(sqlite),
    exportedAt: now.toISOString(),
    ...(omit.length > 0 ? { omitted: [...omit] } : {}),
    tables,
  };
}

export interface ImportSummary {
  tables: number;
  rows: number;
}

type Row = Record<string, SQLInputValue>;

/**
 * The rows this Larnape has in the tables the backup left out on purpose, to put
 * back after the import. They stay with the same person (same id and onboarding);
 * if that person is not in the backup, the import is refused instead of losing them.
 */
function rowsToKeep(sqlite: DatabaseSync, backup: BackupFile, known: string[]): Map<string, Row[]> {
  const kept = new Map<string, Row[]>();
  const tables = (backup.omitted ?? []).filter((t) => known.includes(t) && !backup.tables[t]);
  if (tables.length === 0) return kept;
  const incoming = new Set((backup.tables.person ?? []).map((p) => `${p.id}|${p.onboarded_at}`));
  const here = new Map(
    sqlite
      .prepare('SELECT id, onboarded_at FROM person')
      .all()
      .map((p) => [Number(p.id), `${p.id}|${p.onboarded_at}`]),
  );
  for (const table of tables) {
    const rows = sqlite.prepare(`SELECT * FROM ${quote(table)}`).all() as Row[];
    if (rows.some((row) => !incoming.has(here.get(Number(row.person_id)) ?? ''))) {
      throw new BackupError(
        'Este backup foi feito sem o modo Trabalho, e há anotações ou chamados aqui de alguém que não está nele. Nada foi importado, para não perdê-los.',
      );
    }
    kept.set(table, rows);
  }
  return kept;
}

/** Replaces every table of `sqlite` with the rows of the backup, in one transaction. */
function replaceAll(sqlite: DatabaseSync, backup: BackupFile): ImportSummary {
  const known = userTables(sqlite);
  const columns = new Map(known.map((table) => [table, new Set(columnsOf(sqlite, table))]));
  for (const [table, rows] of Object.entries(backup.tables)) {
    const allowed = columns.get(table);
    if (!allowed) throw new BackupError('Tabela desconhecida no backup: {table}.', { table });
    for (const row of rows) {
      for (const column of Object.keys(row)) {
        if (!allowed.has(column)) {
          throw new BackupError('Coluna desconhecida no backup: {column}.', {
            column: `${table}.${column}`,
          });
        }
      }
    }
  }

  const kept = rowsToKeep(sqlite, backup, known);
  const insert = (table: string, row: Row) => {
    const names = Object.keys(row);
    const sql = `INSERT INTO ${quote(table)} (${names.map(quote).join(', ')})
                 VALUES (${names.map(() => '?').join(', ')})`;
    sqlite.prepare(sql).run(...Object.values(row));
  };

  let total = 0;
  sqlite.exec('BEGIN');
  // Tables are restored in any order (milestones may come before people), so
  // foreign keys are only checked when the transaction commits.
  sqlite.exec('PRAGMA defer_foreign_keys = ON');
  try {
    for (const table of known) sqlite.exec(`DELETE FROM ${quote(table)}`);
    for (const [table, rows] of Object.entries(backup.tables)) {
      for (const row of rows) {
        insert(table, row);
        total++;
      }
    }
    for (const [table, rows] of kept) for (const row of rows) insert(table, row);
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw new BackupError('O backup não pôde ser importado: {reason}', {
      reason: (error as Error).message,
    });
  }
  return { tables: Object.keys(backup.tables).length, rows: total };
}

/**
 * Brings a backup made by an older version of the database to the current one:
 * the rows go into a temporary database at the backup's own version, the
 * missing migrations run there (the same ones that upgrade a real database),
 * and the result is exported again.
 */
export function upgradeBackup(backup: BackupFile, now: Date): BackupFile {
  const temp = new DatabaseSync(':memory:');
  try {
    temp.exec('PRAGMA foreign_keys = ON;');
    runMigrations(temp, MIGRATIONS_DIR, backup.schemaVersion);
    replaceAll(temp, backup);
    const before = new Set(userTables(temp));
    runMigrations(temp, MIGRATIONS_DIR);
    // What the file left out is still left out, so the import keeps it. A file from
    // before the Modo Trabalho says nothing about it, which is the same thing.
    const unknown = WORK_TABLES.filter((table) => !before.has(table));
    return exportBackup(temp, now, [...new Set([...(backup.omitted ?? []), ...unknown])]);
  } finally {
    temp.close();
  }
}

export function importBackup(
  sqlite: DatabaseSync,
  backup: BackupFile,
  now = new Date(),
): ImportSummary {
  const current = schemaVersion(sqlite);
  if (backup.schemaVersion > current) {
    throw new BackupError(
      'Este backup é de uma versão mais nova do banco ({backup}); o app está na {current}. Atualize o app antes de importar.',
      { backup: backup.schemaVersion, current },
    );
  }
  const upToDate = backup.schemaVersion < current ? upgradeBackup(backup, now) : backup;
  return replaceAll(sqlite, upToDate);
}
