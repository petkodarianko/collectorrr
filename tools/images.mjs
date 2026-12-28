// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Dopĺňa, čo v databázach chýba:
//   feed/images.json  { idKarty: "p:cesta" | "t:idTCGplayer" | "d:cesta" }  náhradné obrázky (skratky rozbaľuje js/api.js)
//   feed/extra.json   { pics: { idProduktu: "t:id" }, codes: { čiarovýKód: [idProduktu] } }
// node tools/images.mjs        len novinky (denne)
// node tools/images.mjs --all  všetky edície TCGplayer (raz za čas ručne)
import { readFile, writeFile } from 'node:fs/promises';
const ALL = process.argv.includes('--all');
const load = f => readFile(f, 'utf8').then(JSON.parse).catch(() => ({}));
async function get(url) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'user-agent': 'card-collection-app' } });
    if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    return await r.json();
  } catch (e) { if (i === 4) throw e; await new Promise(r => setTimeout(r, 3000 * i)); }
}
async function each(list, n, fn) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- karty bez obrázka ---------- */
const images = await load('feed/images.json'), TCG = 'https://api.tcgdex.net/v2';
const cards = (await get(`${TCG}/en/cards`)).filter(c => !c.image && !/^(A\d|B\d|P-)/.test(c.id)), want = new Set(cards.map(c => c.id).filter(id => !images[id]));
if (want.size) for (const lang of ['de', 'fr', 'es', 'it', 'pt']) for (const c of await get(`${TCG}/${lang}/cards`) ?? []) if (c.image && want.has(c.id)) { images[c.id] = 'd:' + c.image.split('.net/')[1]; want.delete(c.id); }
await each([...want].slice(0, 400), 6, async id => {
  const d = await get(`${TCG}/en/cards/${encodeURIComponent(id)}`).catch(() => null);
  const t = d?.variants_detailed?.map(v => v.thirdParty?.tcgplayer).find(Boolean) ?? Object.values(d?.pricing?.tcgplayer ?? {}).find(v => v?.productId)?.productId;
  const pic = t && await fetch(`https://tcgplayer-cdn.tcgplayer.com/product/${t}_200w.jpg`, { method: 'HEAD' }).catch(() => null);
  if (pic?.ok) images[id] = `t:${t}`;
});
await writeFile('feed/images.json', JSON.stringify(images));
console.log('náhradné obrázky:', Object.keys(images).length, 'bez obrázka zostáva', cards.filter(c => !images[c.id]).length);

/* ---------- produkty: fotky a čiarové kódy ---------- */
const { items } = await load('feed/products.json'), extra = await load('feed/extra.json'), pics = extra.pics ?? {}, codes = extra.codes ?? {};
const groups = (await get('https://tcgcsv.com/tcgplayer/3/groups')).results.filter(g => ALL || Date.now() - new Date(g.modifiedOn) < 30 * 864e5 || Date.now() - new Date(g.publishedOn) < 150 * 864e5);
const DROP = new Set(['the', 'and', 'of', 'a', 'pokemon', 'tcg', 'pack', 'international', 'version', 'sealed', 'collection']);
const words = s => new Set((plain(s).replace(/['’.]/g, '').replace(/pokemon center/g, 'pokecenter').replace(/pokemon tcg:?/g, '').match(/[a-z]+|\d+(?:st|nd|rd|th)?/g) ?? []).filter(w => !DROP.has(w)).map(w => w.length > 4 ? w.replace(/s$/, '') : w));
// Slová, ktoré menia produkt: musia byť na oboch stranách alebo na žiadnej.
const HARD = ['case', 'display', 'pokecenter', 'empty', 'coin', 'jp', 'chinese', 'japanese', 'korean', 'set', 'bundle', 'blister', 'tin', 'mini', 'ultra', 'premium', 'deck', 'box', 'booster', 'code', 'half', 'single', 'costco', 'plus', 'ex', 'gx', 'v', 'vmax', 'vstar', 'mega', 'figure', 'pin', 'poster', 'binder', 'build', 'battle', 'stadium', 'special', 'album', 'chest', 'vol', 'volume', 'series', '2', '3', '4', '5', '6', '8', '10', '1st', '36', '18', '24'];
const mine = items.map(([id, k, name]) => ({ id, w: words(name) })), freq = new Map(), by = new Map();
for (const m of mine) for (const w of m.w) { freq.set(w, (freq.get(w) ?? 0) + 1); (by.get(w) ?? by.set(w, []).get(w)).push(m); }
const idf = w => Math.log(1 + mine.length / (freq.get(w) ?? .5));
const best = new Map(); let seen = 0;
await each(groups, 4, async g => {
  const list = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`))?.results ?? [];
  for (const p of list) {
    const ed = Object.fromEntries((p.extendedData ?? []).map(e => [e.name, e.value]));
    if (ed.Number || ed.HP || /code card/i.test(p.name)) continue;
    seen++;
    const w = words(p.name), sum = s => [...s].reduce((n, x) => n + idf(x), 0), cand = new Set([...w].sort((a, b) => (freq.get(a) ?? 1e9) - (freq.get(b) ?? 1e9)).slice(0, 3).flatMap(x => by.get(x) ?? []));
    for (const m of cand) {
      if (HARD.some(h => w.has(h) !== m.w.has(h))) continue;
      const both = sum([...w].filter(x => m.w.has(x))), score = 2 * both / (sum(w) + sum(m.w));
      if (score < .86) continue;
      const row = { score, t: p.productId, code: String(ed.UPC ?? '').replace(/\D/g, '').replace(/^0+/, ''), pic: p.imageCount > 0 };
      const old = best.get(m.id); if (!old || score > old.score || (score === old.score && row.code && !old.code)) best.set(m.id, row);
    }
  }
});
// Jeden produkt TCGplayer patrí len najpodobnejšiemu produktu Cardmarketu.
const owner = new Map(); for (const [id, r] of best) if (!(owner.get(r.t)?.score >= r.score)) owner.set(r.t, { id, score: r.score });
for (const [id, r] of best) if (owner.get(r.t).id === id) {
  if (r.pic) pics[id] = `t:${r.t}`;
  if (r.code.length >= 11 && r.code.length <= 13) codes[r.code] = [...new Set([...codes[r.code] ?? [], id])].sort((a, b) => a - b);
}
// Názvy, ktoré sa v obchodoch líšia tak, že ich spojí len človek: idProduktu -> [idTCGplayer, čiarový kód].
const TIN = '196214159082', BY_HAND = { 895556: [704148], 895603: [704192], 895577: [704190, '196214158696'], 895578: [704191, '196214158696'], 895564: [704178, TIN], 895565: [704176, TIN], 895566: [704185, TIN], 895567: [704179, TIN], 895568: [704183, TIN], 895570: [704184, TIN], 895571: [704182, TIN], 895572: [704177, TIN], 895573: [704181, TIN] };
for (const [id, [t, code]] of Object.entries(BY_HAND)) { if (t) pics[id] = `t:${t}`; if (code) codes[code] = [...new Set([...codes[code] ?? [], +id])].sort((a, b) => a - b); }
await writeFile('feed/extra.json', JSON.stringify({ pics, codes }));
console.log(`produkty TCGplayer: ${seen}, s fotkou ${Object.keys(pics).length} z ${items.length}, čiarových kódov ${Object.keys(codes).length}`);
