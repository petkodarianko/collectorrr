// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Vlastná história cien Cardmarketu v eurách. Nikto ju verejne nezverejňuje, preto si ju appka zbiera sama:
//   feed/trend/s<0-19>.json  sealed produkty, každý deň
//   feed/trend/c<0-99>.json  karty od 1 €, raz za týždeň ("h" za číslom = ceny holo/reverse verzie)
//     { days: [dni od 1. 1. 1970], p: { idProduktu: [centy v tom istom poradí, 0 = bez ceny] } }
//   feed/usd.json            { "2026-12": koľko eur stál dolár } mesačné priemery ECB na prepočet cien z USA
// Staršie dni sa riedia (týždenne, potom mesačne), aby súbory nerástli donekonečna. Spúšťa sa po tools/products.mjs.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const SEALED = 20, CARDS = 100;
const DAY = 864e5, dayOf = d => Math.floor(new Date(d).getTime() / DAY), cents = x => typeof x === 'number' && x > 0 ? Math.round(x * 100) : 0;

// Ktoré dni nechať: posledných `fine` dní všetky, do roka jeden za týždeň, staršie jeden za mesiac. Prvý deň zostáva vždy.
export function keep(days, fine) {
  const now = days.at(-1), seen = new Set(), out = [];
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i], age = now - d, slot = age <= fine ? `d${d}` : age <= 365 ? `w${Math.floor(d / 7)}` : `m${new Date(d * DAY).toISOString().slice(0, 7)}`;
    if (i === 0 || !seen.has(slot)) { seen.add(slot); out.push(i); }
  }
  return out.reverse();
}
// Pridá ceny jedného dňa; ten istý deň len prepíše.
export function addDay(old, day, prices, fine) {
  const days = [...old?.days ?? []], p = {};
  if (day < days.at(-1)) throw new Error('Deň je starší než posledný uložený.');
  const n = day === days.at(-1) ? days.length - 1 : days.push(day) - 1;
  for (const id of new Set([...Object.keys(old?.p ?? {}), ...Object.keys(prices)])) { const row = [...old?.p?.[id] ?? []]; while (row.length < n) row.push(0); row[n] = prices[id] ?? 0; p[id] = row; }
  const idx = keep(days, fine), out = { days: idx.map(i => days[i]), p: {} };
  for (const [id, row] of Object.entries(p)) { const r = idx.map(i => row[i] ?? 0); while (r.length && !r.at(-1)) r.pop(); if (r.length) out.p[id] = r; }
  return out;
}

const load = f => readFile(f, 'utf8').then(JSON.parse).catch(() => null);
export async function store(kind, shards, day, prices, fine) {
  const parts = Array.from({ length: shards }, () => ({}));
  for (const [id, c] of Object.entries(prices)) if (c) parts[parseInt(id, 10) % shards][id] = c;
  await mkdir('feed/trend', { recursive: true });
  await Promise.all(parts.map(async (p, i) => { const f = `feed/trend/${kind}${i}.json`; await writeFile(f, JSON.stringify(addDay(await load(f), day, p, fine))); }));
}

async function main() {
  const sealed = await load('feed/prices.json'), day = dayOf(sealed.at);
  await store('s', SEALED, day, Object.fromEntries(Object.entries(sealed.p).map(([id, [trend, low, a7, a30]]) => [id, cents(trend || a30 || a7 || low)])), 45);
  const last = (await load('feed/trend/c0.json'))?.days.at(-1) ?? 0;
  if (day - last >= 7) {
    const r = await fetch('https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json', { signal: AbortSignal.timeout(120000) });
    const g = r.ok && await r.json(), out = {};
    if (!(g?.priceGuides?.length > 10000)) throw new Error('Cardmarket vrátil neúplné ceny.');
    for (const x of g.priceGuides) if (!sealed.p[x.idProduct]) { const a = cents(x.trend || x.avg30), h = cents(x['trend-holo'] || x['avg30-holo']); if (a >= 100) out[x.idProduct] = a; if (h >= 100) out[`${x.idProduct}h`] = h; }
    await store('c', CARDS, day, out, 7);
    console.log('karty v histórii cien:', Object.keys(out).length);
  }
  // Kurz: chýbajúce mesiace a práve bežiaci mesiac.
  const usd = await load('feed/usd.json') ?? {}, from = Object.keys(usd).sort().at(-1) ?? '2024-02';
  const fx = await fetch(`https://api.frankfurter.dev/v1/${from}-01..?base=USD&symbols=EUR`, { signal: AbortSignal.timeout(30000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const months = {}; for (const [d, x] of Object.entries(fx?.rates ?? {})) if (d >= from && x.EUR > 0) (months[d.slice(0, 7)] ??= []).push(x.EUR);
  for (const [m, l] of Object.entries(months)) usd[m] = Math.round(l.reduce((a, b) => a + b, 0) / l.length * 1e4) / 1e4;
  await writeFile('feed/usd.json', JSON.stringify(usd));
  console.log('história cien uložená k', new Date(day * DAY).toISOString().slice(0, 10), fx ? '' : '(kurz sa nepodarilo obnoviť)');
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
