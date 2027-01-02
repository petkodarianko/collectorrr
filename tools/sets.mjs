// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Dopĺňa k edíciám, čo v databáze TCGdex chýba:
//   feed/sets.json  { idEdície: { l: "adresa loga", h: "id edície v archíve cien", d: "deň vydania" } }
//   l je vyplnené, len keď TCGdex logo nemá alebo je jeho odkaz mŕtvy. h používa js/trend.js.
// Spúšťa ho každý deň .github/workflows/products.yml, ručne: node tools/sets.mjs
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Edície, ktoré majú v druhom zdroji iné číslo, než sa dá odvodiť z pravidiel alebo z názvu.
const LOGO = { exu: 'ex10', rc: 'bw11', xya: 'xy1', cel25cc: 'cel25c', '30th-c': 'me55c', bog: 'bp', '2023sv': 'mcd23', '2024sv': 'mcd24', svp: 'svp', mee: 'mee', mep: 'mep',
  'tk-ex-latia': 'tk1a', 'tk-ex-latio': 'tk1b', 'tk-ex-p': 'tk2a', 'tk-ex-m': 'tk2b', 'tk-dp-m': 'tk3a', 'tk-dp-l': 'tk3b', 'tk-hs-g': 'tk4a', 'tk-hs-r': 'tk4b', 'tk-bw-e': 'tk5a', 'tk-bw-z': 'tk5b',
  'tk-xy-sy': 'tk6a', 'tk-xy-n': 'tk6b', 'tk-xy-b': 'tk7a', 'tk-xy-w': 'tk7b', 'tk-xy-latia': 'tk8a', 'tk-xy-latio': 'tk8b', 'tk-xy-p': 'tk9a', 'tk-xy-su': 'tk9b', 'tk-sm-l': 'tk10a', 'tk-sm-r': 'tk10b' };
const PRICE = { lc: 'base6', bog: 'bp', hgssp: 'hsp', '30th-c': 'me55c', cel25cc: 'cel25c', 'tk-ex-latia': 'tk1a', 'tk-ex-latio': 'tk1b', 'tk-ex-p': 'tk2a', 'tk-ex-m': 'tk2b' };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// "sv03.5" -> "sv3pt5", "swsh4.5sv" -> "swsh45sv", "2021swsh" -> "mcd21"; čo pravidlá nenájdu, nájde názov.
export function match(set, others) {
  const ids = new Set(others.map(o => o.id)), a = set.id.replace(/(?<=[a-z])0(?=\d)/, ''), mcd = set.id.match(/^20(\d\d)[a-z]+$/)?.[1];
  const tries = [set.id, a, a.replace('.5', 'pt5'), a.replace('.5', '5'), ...(mcd ? [`mcd${mcd}`, `x-m${mcd}`] : []), `x-${set.id}`];
  return tries.find(x => ids.has(x)) ?? others.find(o => plain(o.name) === plain(set.name))?.id ?? null;
}

async function get(url, tries = 4) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'user-agent': 'card-collection-app' } });
    if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    return await r.json();
  } catch (e) { if (i === tries) throw e; await new Promise(r => setTimeout(r, 3000 * i)); }
}
async function pool(list, n, fn) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }
const SCRYDEX = id => `https://images.scrydex.com/pokemon/${id}-logo/logo`, PTCG = id => `https://images.pokemontcg.io/${id}/logo.png`;

async function main() {
  const TCG = 'https://api.tcgdex.net/v2/en', old = await readFile('feed/sets.json', 'utf8').then(JSON.parse).catch(() => ({}));
  const sets = (await get(`${TCG}/sets`)).filter(s => !/^(A\d|B\d|P-)/.test(s.id));
  const others = await get('https://raw.githubusercontent.com/novaoc/rarebox-data/main/catalog/pokemon/sets.json').catch(() => null);
  if (!(sets.length > 150)) throw new Error('TCGdex vrátil neúplné údaje, nechávam staré.');
  // Neznáme logo vracia zdroj ako všeobecný obrázok; podľa odtlačku sa zahodí.
  const print = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }).catch(() => null); return r?.ok && /^image\//.test(r.headers.get('content-type') ?? '') ? createHash('md5').update(Buffer.from(await r.arrayBuffer())).digest('hex') : null; };
  const generic = new Set([await print(SCRYDEX('nic-take-nie-je')), await print(SCRYDEX('sve'))]);
  const out = {}, none = [];
  let series = null;
  const family = async id => {   // logo celej série, keď edícia vlastné nemá
    series ??= (async () => { const m = new Map(); await pool((await get(`${TCG}/series`)) ?? [], 6, async s => { for (const x of (await get(`${TCG}/series/${encodeURIComponent(s.id)}`).catch(() => null))?.sets ?? []) m.set(x.id, s.logo); }); return m; })();
    const l = (await series).get(id); return l ? `${l}.webp` : null;
  };
  await pool(sets, 8, async s => {
    const row = {}, twin = others && match(s, others), h = PRICE[s.id] ?? (others ? twin : old[s.id]?.h);
    if (h && !h.startsWith('x-')) row.h = h;   // "x-" edície archív cien nemá
    const d = others?.find(o => o.id === (h ?? twin))?.releaseDate?.replaceAll('/', '-') ?? old[s.id]?.d;
    if (/^\d{4}-\d\d-\d\d$/.test(d)) row.d = d;
    if (!(s.logo && await print(`${s.logo}.webp`))) {
      const ids = [...new Set([LOGO[s.id], twin && !twin.startsWith('x-') && twin].filter(Boolean))];
      const urls = [...ids.flatMap(i => [PTCG(i), SCRYDEX(i)]), others?.find(o => o.id === twin)?.logo, old[s.id]?.l, await family(s.id)].filter(Boolean);
      for (const u of urls) { const p = await print(u); if (p && !generic.has(p)) { row.l = u; break; } }
      if (!row.l) none.push(s.id);
    }
    if (Object.keys(row).length) out[s.id] = row;
  });
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a < b ? -1 : 1));
  await writeFile('feed/sets.json', JSON.stringify(sorted));
  console.log(`edície: ${sets.length}, doplnené logá ${Object.values(out).filter(x => x.l).length}, bez loga ${none.length} (${none.join(', ')}), s históriou cien ${Object.values(out).filter(x => x.h).length}`);
  console.log('bez histórie cien:', sets.filter(s => !out[s.id]?.h).map(s => s.id).join(', '));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
