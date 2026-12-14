/**
 * Backup = every table of the database as plain JSON. Import replaces the whole
 * database inside one transaction, so it either restores everything or nothing.
 * Tables are discovered from SQLite itself, so new tables are covered automatically.
 */
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { schemaVersion } from '../db/database.ts';
import type { BackupFile } from '../../shared/schemas/api.ts';

export class BackupError extends Error {}

type Cell = string | number | null;

function userTables(sqlite: DatabaseSync): string[] {
  return sqlite
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations'
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
}

function columnsOf(sqlite: DatabaseSync, table: string): string[] {
  return sqlite
    .prepare(`SELECT name FROM pragma_table_info(?) ORDER BY cid`)
    .all(table)
    .map((row) => String(row.name));
}

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

export function exportBackup(sqlite: DatabaseSync, now: Date): BackupFile {
  const tables: BackupFile['tables'] = {};
  for (const table of userTables(sqlite)) {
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
    tables,
  };
}

export interface ImportSummary {
  tables: number;
  rows: number;
}

export function importBackup(sqlite: DatabaseSync, backup: BackupFile): ImportSummary {
  const current = schemaVersion(sqlite);
  if (backup.schemaVersion > current) {
    throw new BackupError(
      `Este backup é de uma versão mais nova do banco (${backup.schemaVersion}); o app está na ${current}.`,
    );
  }

  const known = userTables(sqlite);
  const columns = new Map(known.map((table) => [table, new Set(columnsOf(sqlite, table))]));
  for (const [table, rows] of Object.entries(backup.tables)) {
    const allowed = columns.get(table);
    if (!allowed) throw new BackupError(`Tabela desconhecida no backup: ${table}.`);
    for (const row of rows) {
      for (const column of Object.keys(row)) {
        if (!allowed.has(column)) throw new BackupError(`Coluna desconhecida: ${table}.${column}.`);
      }
    }
  }

  let total = 0;
  sqlite.exec('BEGIN');
  // Tables are restored in any order (milestones may come before people), so
  // foreign keys are only checked when the transaction commits.
  sqlite.exec('PRAGMA defer_foreign_keys = ON');
  try {
    for (const table of known) sqlite.exec(`DELETE FROM ${quote(table)}`);
    for (const [table, rows] of Object.entries(backup.tables)) {
      for (const row of rows) {
        const names = Object.keys(row);
        const sql = `INSERT INTO ${quote(table)} (${names.map(quote).join(', ')})
                     VALUES (${names.map(() => '?').join(', ')})`;
        sqlite.prepare(sql).run(...(Object.values(row) as SQLInputValue[]));
        total++;
      }
    }
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw new BackupError(`O backup não pôde ser importado: ${(error as Error).message}`);
  }
  return { tables: Object.keys(backup.tables).length, rows: total };
}
