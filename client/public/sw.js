/*
 * Service worker of the installed app (Phase 2B, docs/adr/0022). It keeps only
 * the app itself (page, code, styles, fonts, icons), so Larnape still opens on
 * the phone when the PC cannot be reached and a quick note can be written.
 *
 * It never touches /api: the person's data is not cached here. Notes that wait
 * for the PC are kept by the page (client/src/features/work/queue.ts).
 */
const CACHE = 'larnape-shell-v1';
/** A PC that is off never answers: after this long, the saved page opens. */
const PATIENCE_MS = 4000;
const EXTRAS = ['/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];

/** The files a text (index.html or a stylesheet) points to inside /assets/. */
const assetsIn = (text) => [...new Set(text.match(/\/assets\/[\w.-]+/g) ?? [])];

/** Saves the page and everything it needs, then drops what an older version left. */
async function saveShell(page) {
  const cache = await caches.open(CACHE);
  const wanted = new Set(['/', ...EXTRAS]);
  const html = await page.clone().text();
  // The manifest and the icons keep their names between versions: fetch them again.
  const saved = await cache.match('/');
  if (saved && (await saved.text()) !== html) await cache.addAll(EXTRAS);
  for (const url of assetsIn(html)) {
    wanted.add(url);
    if (!(await cache.match(url))) await cache.add(url);
    if (url.endsWith('.css')) {
      const css = await (await cache.match(url)).text();
      for (const inside of assetsIn(css)) wanted.add(inside);
    }
  }
  for (const url of wanted) if (url !== '/' && !(await cache.match(url))) await cache.add(url);
  // The page goes last: until everything is here, the previous version stays usable.
  await cache.put('/', page);
  for (const request of await cache.keys()) {
    if (!wanted.has(new URL(request.url).pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch('/', { cache: 'no-store' })
      .then((page) => (page.ok ? saveShell(page) : Promise.reject(new Error('no page'))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** The page: from the PC when it answers, from the phone when it does not. */
async function openPage(event) {
  try {
    const page = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE_MS) });
    if (page.ok) {
      event.waitUntil(saveShell(page.clone()).catch(() => {}));
      return page;
    }
  } catch {
    // The PC cannot be reached: the saved page below.
  }
  return (await caches.match('/')) ?? Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(openPage(event));
    return;
  }
  event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request)));
});
