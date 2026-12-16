/**
 * SQLite without native compilation: Node's built-in `node:sqlite`, wrapped by
 * Drizzle's `sqlite-proxy` driver (docs/adr/0002).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema.ts';

export type Db = SqliteRemoteDatabase<typeof schema>;

export interface Database {
  /** Raw connection, for migrations, backups and transactions. */
  sqlite: DatabaseSync;
  /** Typed query builder. */
  db: Db;
  close(): void;
}

export const MIGRATIONS_DIR = new URL('./migrations/', import.meta.url);

export function openDatabase(file: string): Database {
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') sqlite.exec('PRAGMA journal_mode = WAL;');

  // Drizzle sends the SQL and the parameters; we run them and return rows as arrays.
  const db = drizzle(
    async (sql, params, method) => {
      const statement = sqlite.prepare(sql);
      const values = params as SQLInputValue[];
      if (method === 'run') {
        statement.run(...values);
        return { rows: [] };
      }
      statement.setReturnArrays(true);
      if (method === 'get') {
        // For "get", Drizzle expects the single row itself (or undefined).
        return { rows: statement.get(...values) as unknown as unknown[] };
      }
      return { rows: statement.all(...values) as unknown as unknown[] };
    },
    { schema },
  );

  return { sqlite, db, close: () => sqlite.close() };
}

/**
 * Applies every server/db/migrations/NNNN_*.sql file that has not run yet, in order.
 * `upTo` stops at that version (used to rebuild an old backup at its own version).
 */
export function runMigrations(
  sqlite: DatabaseSync,
  dir: string | URL = MIGRATIONS_DIR,
  upTo = Number.POSITIVE_INFINITY,
): string[] {
  sqlite.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version    TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);
  const applied = new Set(
    sqlite
      .prepare('SELECT version FROM schema_migrations')
      .all()
      .map((row) => String(row.version)),
  );

  const dirPath = dir instanceof URL ? fileURLToPath(dir) : dir;
  const files = readdirSync(dirPath)
    .filter((name) => /^\d{4}_[\w-]+\.sql$/.test(name))
    .sort();

  const ran: string[] = [];
  for (const file of files) {
    const version = file.slice(0, 4);
    if (applied.has(version) || Number(version) > upTo) continue;
    const sql = readFileSync(join(dirPath, file), 'utf8');
    sqlite.exec('BEGIN');
    try {
      sqlite.exec(sql);
      sqlite
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(version, new Date().toISOString());
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
    ran.push(version);
  }
  return ran;
}

/** Latest migration version applied, used to stamp backups. */
export function schemaVersion(sqlite: DatabaseSync): number {
  const row = sqlite.prepare('SELECT MAX(version) AS v FROM schema_migrations').get();
  return Number(row?.v ?? 0);
}
