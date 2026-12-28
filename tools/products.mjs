// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Denne sťahuje verejný katalóg a cenník Cardmarketu a robí z nich malé súbory pre aplikáciu:
//   feed/products.json  { at, cats: [názov], items: [[idProduktu, kategória, názov]] }
//   feed/prices.json    { at, p: { idProduktu: [trend, najnižšia, priemer 7 dní, priemer 30 dní] } }
// Spúšťa ho .github/workflows/products.yml, ručne: node tools/products.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const BASE = 'https://downloads.s3.cardmarket.com/productCatalog';
const get = async path => {
  for (let i = 1; ; i++) try {
    const r = await fetch(`${BASE}/${path}`, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) { if (i === 4) throw e; await new Promise(r => setTimeout(r, 4000 * i)); }
};
const [cat, guide] = await Promise.all([get('productList/products_nonsingles_6.json'), get('priceGuide/price_guide_6.json')]);
if (!(cat.products?.length > 3000) || !(guide.priceGuides?.length > 10000)) throw new Error('Cardmarket vrátil neúplné údaje, nechávam staré.');

const cats = [...new Set(cat.products.map(p => p.categoryName.replace('Pokémon ', '')))].sort();
const items = cat.products.map(p => [p.idProduct, cats.indexOf(p.categoryName.replace('Pokémon ', '')), p.name]).sort((a, b) => a[0] - b[0]);
const ids = new Set(items.map(i => i[0])), p = {};
const num = x => typeof x === 'number' && x > 0 ? x : 0;
for (const g of guide.priceGuides) if (ids.has(g.idProduct)) {
  const row = [num(g.trend) || num(g.avg), num(g.low), num(g.avg7), num(g.avg30)];
  if (row.some(Boolean)) { while (!row.at(-1)) row.pop(); p[g.idProduct] = row; }
}
await mkdir('feed', { recursive: true });
const save = async (file, data, at) => {
  const old = await readFile(file, 'utf8').then(JSON.parse).catch(() => ({}));
  if (JSON.stringify({ ...old, at: 0 }) === JSON.stringify({ at: 0, ...data })) return console.log(file, 'bez zmeny');
  await writeFile(file, JSON.stringify({ at, ...data })); console.log(file, 'uložené');
};
await save('feed/products.json', { cats, items }, cat.createdAt);
await save('feed/prices.json', { p }, guide.createdAt);
console.log(items.length, 'produktov,', Object.keys(p).length, 's cenou');
