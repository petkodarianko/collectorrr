// © 2026 Darian. Všetky práva vyhradené.
// Aplikácia funguje aj bez internetu. Pri zmene súborov vo vendor/, data/ alebo fonts/ zvýš číslo verzie.
importScripts('js/sealed.js');
const SHELL = 'shell-8', IMAGES = 'images-1', MAX_IMAGES = 3000;
const CORE = ['./', 'css/app.css', 'manifest.webmanifest', 'js/app.js', 'js/api.js', 'js/avatars.js', 'js/barcode.js', 'js/box.js', 'js/chart.js', 'js/chat.js', 'js/config.js', 'js/eye.js', 'js/i18n.js', 'js/lang.js', 'js/legal.js', 'js/lines.js', 'js/looks.js', 'js/match.js', 'js/mine.js', 'js/multi.js', 'js/page.js', 'js/page-worker.js', 'js/portfolio.js', 'js/post.js', 'js/prices.js', 'js/products.js', 'js/profile.js', 'js/scan.js', 'js/sealed.js', 'js/share.js', 'js/social.js', 'js/store.js', 'js/studio.js', 'js/trend.js', 'js/ui.js', 'js/vision.js',
  'fonts/onest-latin-wght-normal.woff2', 'fonts/onest-latin-ext-wght-normal.woff2', 'icons/icon-192.png', 'icons/logo.svg', 'feed/products.json', 'feed/prices.json', 'feed/images.json', 'feed/extra.json', 'feed/sets.json', 'feed/usd.json', 'vendor/tesseract/tesseract.esm.min.js'];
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
  if (['assets.tcgdex.net', 'images.pokemontcg.io', 'images.scrydex.com', 'tcgplayer-cdn.tcgplayer.com'].includes(u.hostname)) return e.respondWith(cacheFirst(e.request, IMAGES));
  if (u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(/\/(vendor|fonts|icons|data)\//.test(u.pathname) ? cacheFirst(e.request, SHELL) : networkFirst(e.request));
});

/* ---------- upozornenia ---------- */
// Správa príde zašifrovaná, otvorí ju až telefón. Keď to nejde, ukáže sa aspoň od koho je.
const SAYS = { sk: ['Nová správa', 'Nové karty v Pullfoliu', 'Priateľ', 'Zbierka na pozretie', 'Pozvánka je prijatá, môžete si písať'], cs: ['Nová zpráva', 'Nové karty v Pullfoliu', 'Přítel', 'Sbírka k prohlédnutí', 'Pozvánka je přijatá, můžete si psát'], en: ['New message', 'New cards in Pullfolio', 'Friend', 'A collection for you to see', 'Invitation accepted, you can chat now'] };
const read = () => new Promise(ok => {
  const r = indexedDB.open('collector'); r.onerror = () => ok({});
  r.onsuccess = () => { const d = r.result; try { const t = d.transaction(['kv', 'friends']), me = t.objectStore('kv').get('chat'), ui = t.objectStore('kv').get('ui'), fr = t.objectStore('friends').getAll(); t.oncomplete = () => { d.close(); ok({ me: me.result?.value, ui: ui.result?.value, friends: fr.result }); }; t.onerror = () => { d.close(); ok({}); }; } catch { d.close(); ok({}); } };
});
async function show(e) {
  const m = e.data?.json() ?? {}, { me, ui, friends = [] } = await read(), W = SAYS[ui] ?? SAYS.en, f = friends.find(x => x.chat?.id === m.sender);
  let body = m.kind === 'cards' ? W[1] : m.kind === 'hello' ? W[4] : W[0];
  if (f && me && m.body && m.kind !== 'hello') try {
    const p = await Sealed.open(me, f.chat, m.mid, m.body);
    if (p.t === 'text') body = p.x.slice(0, 180); else if (p.t === 'share') body = W[3];
    else if (p.t === 'cards') body = `${W[1]} (${p.n}): ${p.c.slice(0, 4).map(c => c[3]).join(', ')}${p.c.length > 4 ? '…' : ''}`;
  } catch { /* zostane všeobecný text */ }
  await self.registration.showNotification(f?.name ?? W[2], { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: `${m.kind === 'cards' ? 'cards' : 'msg'}-${m.sender}`, renotify: true, data: { friend: f?.id ?? null } });
}
self.addEventListener('push', e => e.waitUntil(show(e)));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const friend = e.notification.data?.friend;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (w) { w.postMessage({ friend }); return w.focus(); }
    return self.clients.openWindow(friend ? `./#c=${friend}` : './');
  })());
});
