/**
 * Entry point. `npm run dev` runs it with --watch; `npm start` adds --production
 * so it also serves the built client from dist/client.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { loadContent } from './content/load.ts';
import { openDatabase, runMigrations } from './db/database.ts';
import { setupPortugueseErrors } from '../shared/schemas/locale.ts';

setupPortugueseErrors();

// The optional .env is read here instead of with `node --env-file`: on Windows,
// `--watch` plus `--env-file` watches the whole project folder, so every write
// to data/larnape.db restarted the server in a loop.
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = loadConfig(process.argv, process.env);

if (config.production && !existsSync(config.clientDist)) {
  console.error('A interface ainda não foi gerada. Rode "npm run build" antes de "npm start".');
  process.exit(1);
}

mkdirSync(config.dataDir, { recursive: true });
const database = openDatabase(config.dbFile);
const applied = runMigrations(database.sqlite);
if (applied.length > 0) console.log(`Migrações aplicadas: ${applied.join(', ')}`);

const content = await loadContent(config.contentDir);

const app = createApp({
  database,
  content,
  clock: () => new Date(),
  ...(config.production ? { staticDir: config.clientDist } : {}),
});

const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  const where = `http://${config.host}:${info.port}`;
  console.log(config.production ? `Larnape no ar em ${where}` : `API do Larnape em ${where}/api`);
});

function shutdown() {
  server.close();
  database.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
