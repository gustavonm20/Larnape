/**
 * Runs the real client/public/sw.js against a fake cache and network: the app
 * opens without the PC, and nothing of the API is ever kept on the phone.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const ORIGIN = 'https://pc.example.ts.net';
const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');

type Handler = (event: Record<string, unknown>) => void;

function worker(site: Record<string, string>) {
  const net = { up: true as boolean | 'proxy', site };
  const handlers: Record<string, Handler> = {};
  const stores = new Map<string, Map<string, Response>>();
  const pathOf = (r: string | { url: string }) =>
    new URL(typeof r === 'string' ? r : r.url, ORIGIN).pathname;

  const fetchFake = async (r: string | { url: string }) => {
    if (net.up === false) throw new TypeError('Failed to fetch');
    if (net.up === 'proxy') return new Response('', { status: 502 });
    const body = net.site[pathOf(r)];
    return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
  };
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      match: async (r: string) => store.get(pathOf(r))?.clone(),
      put: async (r: string, response: Response) => void store.set(pathOf(r), response),
      add: async (r: string) => {
        const response = await fetchFake(r);
        if (!response.ok) throw new TypeError(`cannot cache ${r}`);
        store.set(pathOf(r), response);
      },
      addAll: async (list: string[]) => {
        for (const r of list) store.set(pathOf(r), await fetchFake(r));
      },
      keys: async () => [...store.keys()].map((path) => ({ url: ORIGIN + path })),
      delete: async (r: { url: string }) => store.delete(pathOf(r)),
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (r: string | { url: string }) => {
      for (const store of stores.values()) {
        const found = store.get(pathOf(r));
        if (found) return found.clone();
      }
      return undefined;
    },
  };
  const self = {
    location: { origin: ORIGIN },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
  };
  runInNewContext(source, { self, caches, fetch: fetchFake, URL, Response, AbortSignal, Set });

  /** Fires an event, waits for all it promised, and gives back what it answered. */
  async function fire(type: string, extra: Record<string, unknown> = {}) {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    handlers[type]!({
      waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<Response>) => (answer = p),
      ...extra,
    });
    const response = await answer;
    await Promise.all(waits);
    return response;
  }
  const get = (path: string, mode = 'cors', method = 'GET') =>
    fire('fetch', { request: { url: new URL(path, ORIGIN).href, method, mode } });
  const saved = () => [...(stores.get('larnape-shell-v1')?.keys() ?? [])].sort();
  return { net, fire, get, saved, stores };
}

const extras = { '/manifest.webmanifest': '{}', '/favicon.svg': 's', '/icon-192.png': 'p' };
const v1 = {
  ...extras,
  '/': '<script src="/assets/index-A.js"></script><link href="/assets/index-A.css">',
  '/assets/index-A.js': 'one',
  '/assets/index-A.css': "@font-face{src:url(/assets/font-A.woff2) format('woff2')}",
  '/assets/font-A.woff2': 'font',
};
const v2 = {
  ...extras,
  '/favicon.svg': 'new icon',
  '/': '<script src="/assets/index-B.js"></script><link href="/assets/index-A.css">',
  '/assets/index-B.js': 'two',
  '/assets/index-A.css': v1['/assets/index-A.css'],
  '/assets/font-A.woff2': 'font',
};

describe('service worker', () => {
  it('saves the page with its code, styles and fonts, and opens without the PC', async () => {
    const sw = worker(v1);
    await sw.fire('install');
    expect(sw.saved()).toEqual(Object.keys(v1).sort());
    for (const up of [false, 'proxy'] as const) {
      sw.net.up = up;
      const page = await sw.get('/trabalho/anotacoes', 'navigate');
      expect(await page!.text()).toBe(v1['/']);
      expect(await (await sw.get('/assets/index-A.js'))!.text()).toBe('one');
    }
  });

  it('never answers or keeps anything of the API', async () => {
    const sw = worker({ ...v1, '/api/state': 'private' });
    await sw.fire('install');
    expect(await sw.get('/api/state')).toBeUndefined();
    expect(await sw.get('/api/work/notes', 'cors', 'POST')).toBeUndefined();
    expect(sw.saved().some((path) => path.startsWith('/api'))).toBe(false);
  });

  it('takes a new version on the next visit and drops the old files', async () => {
    const sw = worker(v1);
    await sw.fire('install');
    sw.net.site = v2;
    const page = await sw.get('/', 'navigate');
    expect(await page!.text()).toBe(v2['/']);
    expect(sw.saved()).toEqual(Object.keys(v2).sort());
    expect(await (await sw.get('/favicon.svg'))!.text()).toBe('new icon');
  });

  it('keeps the old version whole when the new one cannot be saved entirely', async () => {
    const sw = worker(v1);
    await sw.fire('install');
    const { '/assets/index-B.js': _missing, ...broken } = v2;
    sw.net.site = broken;
    await sw.get('/', 'navigate');
    sw.net.up = false;
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe(v1['/']);
    expect(await (await sw.get('/assets/index-A.js'))!.text()).toBe('one');
  });

  it('clears what an older service worker left', async () => {
    const sw = worker(v1);
    sw.stores.set('larnape-shell-v0', new Map());
    await sw.fire('install');
    await sw.fire('activate');
    expect([...sw.stores.keys()]).toEqual(['larnape-shell-v1']);
  });
});
