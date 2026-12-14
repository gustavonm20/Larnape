import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The server only listens on this machine (briefing §10 and §11). */
export const HOST = '127.0.0.1';

export interface Config {
  host: typeof HOST;
  port: number;
  production: boolean;
  rootDir: string;
  dataDir: string;
  dbFile: string;
  contentDir: string;
  clientDist: string;
}

export function loadConfig(argv: readonly string[], env: NodeJS.ProcessEnv): Config {
  const rootDir = fileURLToPath(new URL('../', import.meta.url));
  const dataSetting = env.LARNAPE_DATA_DIR ?? 'data';
  const dataDir = isAbsolute(dataSetting) ? dataSetting : resolve(rootDir, dataSetting);
  const port = Number(env.LARNAPE_PORT ?? 3717);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`LARNAPE_PORT inválida: ${env.LARNAPE_PORT}`);
  }
  return {
    host: HOST,
    port,
    production: argv.includes('--production'),
    rootDir,
    dataDir,
    dbFile: join(dataDir, 'larnape.db'),
    contentDir: join(rootDir, 'content'),
    clientDist: join(rootDir, 'dist', 'client'),
  };
}
