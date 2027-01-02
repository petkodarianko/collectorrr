// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Dopĺňa, čo v databázach chýba:
//   feed/images.json  { idKarty: "p:cesta" | "t:idTCGplayer" | "d:cesta" }  náhradné obrázky (skratky rozbaľuje js/api.js)
//   feed/extra.json   { pics: { idProduktu: "t:id" }, like: rovnaký obal v inom balení, logo: { idProduktu: poradie v logos }, codes: { čiarovýKód: [idProduktu] } }
// node tools/images.mjs        denne, v pondelok prejde všetko
// node tools/images.mjs --all  všetko hneď
import { readFile, writeFile } from 'node:fs/promises';
import { pairs } from './match.mjs';
const ALL = process.argv.includes('--all') || new Date().getUTCDay() === 1;   // všetky edície TCGplayer stačí prejsť raz za týždeň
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
const like = extra.like ?? {}, offers = []; let seen = 0;
for (const cat of [3, 85]) {   // 3 anglické, 85 japonské produkty
  const groups = ((await get(`https://tcgcsv.com/tcgplayer/${cat}/groups`))?.results ?? []).filter(g => ALL || Date.now() - new Date(g.modifiedOn) < 30 * 864e5 || Date.now() - new Date(g.publishedOn) < 150 * 864e5);
  await each(groups, 5, async g => {
    for (const p of (await get(`https://tcgcsv.com/tcgplayer/${cat}/${g.groupId}/products`))?.results ?? []) {
      const ed = Object.fromEntries((p.extendedData ?? []).map(e => [e.name, e.value]));
      if (ed.Number || ed.HP || /code card/i.test(p.name)) continue;
      seen++; offers.push({ t: p.productId, name: p.name, group: g.name, jp: cat === 85, pic: p.imageCount > 0, code: String(ed.UPC ?? '').replace(/\D/g, '').replace(/^0+/, '') });
    }
  });
}
const found = pairs(items, offers), codesOnly = pairs(items, offers.filter(o => o.code)).same, near = pairs(items, offers.filter(o => o.pic));
// Obrázok, ktorý obchod naozaj nemá, by v appke ostal prázdny, preto sa nové overia.
const bad = new Set(), check = new Set([...near.same, ...near.like].filter(([id, r]) => pics[id] !== `t:${r.t}` && like[id] !== `t:${r.t}`).map(([, r]) => r.t));
await each(check, 20, async t => { const r = await fetch(`https://tcgplayer-cdn.tcgplayer.com/product/${t}_200w.jpg`, { method: 'HEAD' }).catch(() => null); if (!r?.ok) bad.add(t); });
const taken = new Set(Object.values(pics));
for (const [id, r] of near.same) if (!bad.has(r.t) && !taken.has(`t:${r.t}`)) pics[id] = `t:${r.t}`;
for (const [id, r] of near.like) if (!pics[id] && !bad.has(r.t)) like[id] = `t:${r.t}`;
for (const id in like) if (pics[id]) delete like[id];
for (const [id, r] of [...found.same, ...codesOnly]) if (r.code.length >= 11 && r.code.length <= 13) codes[r.code] = [...new Set([...codes[r.code] ?? [], id])].sort((a, b) => a - b);
// Názvy, ktoré sa v obchodoch líšia tak, že ich spojí len človek: idProduktu -> [idTCGplayer, čiarový kód].
const TIN = '196214159082', BY_HAND = { 895556: [704148], 895603: [704192], 895577: [704190, '196214158696'], 895578: [704191, '196214158696'], 895564: [704178, TIN], 895565: [704176, TIN], 895566: [704185, TIN], 895567: [704179, TIN], 895568: [704183, TIN], 895570: [704184, TIN], 895571: [704182, TIN], 895572: [704177, TIN], 895573: [704181, TIN] };
for (const [id, [t, code]] of Object.entries(BY_HAND)) { if (t) { pics[id] = `t:${t}`; delete like[id]; } if (code) codes[code] = [...new Set([...codes[code] ?? [], +id])].sort((a, b) => a - b); }
/* ---------- produkty bez fotky: logo edície na nakreslenom obale ---------- */
const extraSets = await load('feed/sets.json'), sets = (await get(`${TCG}/en/sets`) ?? []).filter(x => x.name.length > 3 && !/^(A\d|B\d|P-)/.test(x.id)).map(x => ({ url: x.logo ? `${x.logo}.webp` : extraSets[x.id]?.l, n: ` ${plain(x.name).replace(/[^a-z0-9]+/g, ' ').trim()} ` })).sort((a, b) => b.n.length - a.n.length), logo = {}, logos = [];
for (const [id, , name] of items) if (!pics[id] && !like[id] && !/\bjp\b|chinese|korean|^c[a-z0-9.]{2,6}c:|^wcd |coin|sheet/i.test(name)) {
  const n = ` ${plain(name).replace(/[^a-z0-9]+/g, ' ').trim()} `, s = sets.find(x => n.startsWith(x.n)); if (!s?.url) continue;
  if (!logos.includes(s.url)) logos.push(s.url); logo[id] = logos.indexOf(s.url);
}
await writeFile('feed/extra.json', JSON.stringify({ pics, like, logo, logos, codes }));
console.log(`produkty TCGplayer: ${seen}, vlastná fotka ${Object.keys(pics).length}, ilustračná ${Object.keys(like).length}, logo edície ${Object.keys(logo).length} z ${items.length}, čiarových kódov ${Object.keys(codes).length}`);
