// © 2026 Darian. Všetky práva vyhradené.
// Aplikácia funguje aj bez internetu. Pri zmene súborov vo vendor/, data/ alebo fonts/ zvýš číslo verzie.
const SHELL = 'shell-5', IMAGES = 'images-1', MAX_IMAGES = 3000;
const CORE = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'js/app.js', 'js/api.js', 'js/barcode.js', 'js/box.js', 'js/chart.js', 'js/config.js', 'js/eye.js', 'js/legal.js', 'js/looks.js', 'js/match.js', 'js/multi.js', 'js/page.js', 'js/page-worker.js', 'js/portfolio.js', 'js/prices.js', 'js/products.js', 'js/scan.js', 'js/share.js', 'js/social.js', 'js/store.js', 'js/ui.js', 'js/vision.js',
  'fonts/onest-latin-wght-normal.woff2', 'fonts/onest-latin-ext-wght-normal.woff2', 'icons/icon-192.png', 'icons/logo.svg', 'feed/products.json', 'feed/prices.json', 'feed/images.json', 'feed/extra.json', 'vendor/tesseract/tesseract.esm.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== SHELL && k !== IMAGES) await caches.delete(k);
  await self.clients.claim();
})()));
async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone()).then(() => name === IMAGES && Math.random() < .02 && trim(c)).catch(() => {});
  return r;
}
async function trim(c) { const k = await c.keys(); for (const r of k.slice(0, Math.max(0, k.length - MAX_IMAGES))) await c.delete(r); }
async function networkFirst(req) {
  const c = await caches.open(SHELL), old = await c.match(req, { ignoreSearch: true });
  const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  if (!old) return net;
  net.catch(() => {});
  return Promise.race([net, new Promise(ok => setTimeout(ok, 2500, old))]).catch(() => old);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (['assets.tcgdex.net', 'images.pokemontcg.io', 'tcgplayer-cdn.tcgplayer.com'].includes(u.hostname)) return e.respondWith(cacheFirst(e.request, IMAGES));
  if (u.origin !== location.origin) return;
  e.respondWith(/\/(vendor|fonts|icons|data)\//.test(u.pathname) ? cacheFirst(e.request, SHELL) : networkFirst(e.request));
});
