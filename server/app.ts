import { relative } from 'node:path';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApi, type ApiDeps } from './api.ts';
import type { ApiError } from '../shared/schemas/api.ts';

export interface AppOptions extends ApiDeps {
  /** Built client (dist/client). Only set by `npm start`; in dev, Vite serves the client. */
  staticDir?: string;
}

export function createApp(options: AppOptions) {
  const app = new Hono();

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        // 'wasm-unsafe-eval' lets sql.js and Pyodide run WebAssembly (Phase 4).
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        mediaSrc: ["'self'", 'blob:'],
        workerSrc: ["'self'", 'blob:'],
        // The only third-party content allowed: privacy-enhanced YouTube embeds.
        frameSrc: ['https://www.youtube-nocookie.com'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.route('/api', createApi(options));
  // Unknown API paths answer JSON 404 instead of falling through to the client's index.html.
  app.all('/api/*', (c) =>
    c.json<ApiError>({ error: 'not-found', message: 'Rota da API não encontrada.' }, 404),
  );

  if (options.staticDir) {
    const root = relative(process.cwd(), options.staticDir) || '.';
    app.use('/*', serveStatic({ root }));
    // A missing file is a 404, never the page: a phone would keep it as if it were code.
    app.get('/assets/*', (c) => c.notFound());
    // Single-page app: unknown paths get index.html and React Router takes over.
    app.get('*', serveStatic({ root, path: 'index.html' }));
  }

  app.onError((error, c) => {
    console.error(error);
    return c.json<ApiError>({ error: 'internal', message: 'Erro interno no servidor local.' }, 500);
  });

  return app;
}
