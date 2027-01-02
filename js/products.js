// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Sealed produkty: katalóg a ceny Cardmarketu (feed/ dopĺňa každý deň GitHub Actions), hľadanie a čítanie obalu.
import { getKV, setKV } from './store.js';
import { T } from './i18n.js';

export const isProduct = id => String(id).startsWith('p:');
// Slovenský text je kľúč prekladu, lebo príspevok môže byť v inom jazyku ako aplikácia.
export const TYPES_SK = { 'Elite Trainer Boxes': 'ETB', Booster: 'Booster', Display: 'Display a bundle', 'Box Set': 'Box a kolekcia', Tins: 'Tin', Blisters: 'Blister', 'Theme Decks': 'Balíček (deck)', 'Trainer Kits': 'Trainer Kit', 'PCG Set': 'Set', Coins: 'Minca', Lot: 'Lot' };
export const TYPES = { ...TYPES_SK, Display: T('Display a bundle'), 'Box Set': T('Box a kolekcia'), Tins: T('Tin'), 'Theme Decks': T('Balíček (deck)'), Coins: T('Minca'), Lot: T('Lot') };
export let list = [], byId = new Map(), at = null;
let prices = {}, codes = {}, own = {}, freq = new Map(), loading = null;

const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const words = s => plain(s).replace(/&/g, ' and ').replace(/['’]/g, '').match(/[a-z]+|\d+(?:st|nd|rd|th)?/g) ?? [];

export function use(cat, pr) {
  list = cat.items.map(([id, k, name]) => ({ id: 'p:' + id, type: cat.cats[k], name, words: words(name) }));
  byId = new Map(list.map(p => [p.id, p])); prices = pr.p; at = pr.at;
  freq = new Map(); for (const p of list) for (const w of new Set(p.words)) freq.set(w, (freq.get(w) ?? 0) + 1);
}
export function load(force = false) {
  if (force) loading = null;
  return loading ??= (async () => {
    const get = async f => { const r = await fetch(new URL(`../feed/${f}`, import.meta.url), force ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    const [cat, pr, extra] = await Promise.all([get('products.json'), get('prices.json'), get('extra.json').catch(() => null)]);
    use(cat, pr); codes = extra?.codes ?? {}; own = await getKV('codes').catch(() => null) ?? {};
    for (const [id, pic] of Object.entries(extra?.pics ?? {})) { const p = byId.get('p:' + id); if (p) p.pic = pic; }
    for (const [id, pic] of Object.entries(extra?.like ?? {})) { const p = byId.get('p:' + id); if (p && !p.pic) { p.pic = pic; p.like = true; } }   // rovnaký obal v inom balení
    for (const [id, n] of Object.entries(extra?.logo ?? {})) { const p = byId.get('p:' + id); if (p) p.logo = extra.logos[n]; }
  })().catch(e => { loading = null; throw e; });
}

export function price(id) {
  const r = prices[id.slice(2)]; if (!r) return null;
  const [trend, low, avg7, avg30] = r, eur = trend || avg30 || avg7 || low;
  return eur ? { eur, source: 'Cardmarket', low: low || null, avg1: null, avg7: avg7 || null, avg30: avg30 || null, updated: at } : null;
}

// Hľadanie podľa začiatkov slov v ľubovoľnom poradí; skratky, ktoré používajú zberatelia, sa rozpíšu.
const SHORT = { etb: ['elite', 'trainer', 'box'], upc: ['ultra', 'premium', 'collection'], bb: ['booster', 'box'], pc: ['pokemon', 'center'], vyrocie: ['30th'], vyrocia: ['30th'], plechovka: ['tin'], krabica: ['box'], balicek: ['booster'] };
export function search(q, type = '') {
  const w = words(q).flatMap(x => SHORT[x] ?? [x]).map(x => x === '30' ? '30th' : x);
  const hits = list.filter(p => (!type || p.type === type) && w.every(x => p.words.some(y => y.startsWith(x))));
  const bare = p => price(p.id) || p.pic ? 0 : 1;   // produkty bez ceny aj fotky až na koniec
  const rank = p => (price(p.id) ? 0 : 50) + (/\bcase\b|empty|sealed case|\bjp\b|chinese|indonesian|korean/i.test(p.name) ? 20 : 0) + p.words.length;
  return w.length ? hits.sort((a, b) => rank(a) - rank(b) || +b.id.slice(2) - +a.id.slice(2)) : hits.sort((a, b) => bare(a) - bare(b) || +b.id.slice(2) - +a.id.slice(2));
}

/* ---------- rozpoznanie obalu ---------- */
const close = (a, b) => { // najviac jedna chyba pri dlhších slovách
  if (a === b) return 1; if (a.length < 5 || Math.abs(a.length - b.length) > 1) return 0;
  let i = 0; while (a[i] === b[i] && i < a.length) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ? .85 : 0;
};
const SKIP = new Set(['the', 'and', 'of', 'a', 'pokemon', 'trading', 'card', 'game', 'cards']);   // sú na každom obale
// text prečítaný z obalu -> najpravdepodobnejšie produkty [{ product, score }]
export function fromText(text, limit = 12) {
  const fixed = String(text).replace(/(?<=[A-Za-z])[01](?=[A-Za-z])/g, d => d === '0' ? 'o' : 'i');   // CELEBRATI0N, TRA1NER
  const seen = [...new Set(words(fixed))], found = new Map(), weight = w => Math.log(1 + list.length / (freq.get(w) ?? 1));
  for (const w of freq.keys()) { if (SKIP.has(w)) continue; let m = 0; for (const s of seen) { m = Math.max(m, close(w, s)); if (m === 1) break; } if (m) found.set(w, m); }
  if (!found.size) return [];
  const joined = seen.join(' ');
  return list.map(p => {
    let hit = 0, all = 0;
    for (const w of new Set(p.words)) { if (SKIP.has(w)) continue; const k = weight(w); all += k; hit += k * (found.get(w) ?? 0); }
    const foreign = /\bjp\b|chinese|indonesian|korean|\bcase\b|empty/i.test(p.name) && !/japan|case/.test(joined);
    const coin = p.type === 'Coins' && !found.has('coin');
    return { product: p, score: all ? hit * (.35 + .65 * hit / all) - (foreign || coin ? 4 : 0) - (price(p.id) ? 0 : 1) : 0, part: all ? hit / all : 0 };
  }).filter(x => x.score > 2.5 || x.score > 0 && x.part > .6).sort((a, b) => b.score - a.score || +b.product.id.slice(2) - +a.product.id.slice(2)).slice(0, limit);
}

// Čiarový kód: najprv čo si používateľ sám priradil, potom spoločný zoznam.
const clean = c => String(c).replace(/\D/g, '').replace(/^0+/, '');
export const byCode = code => { const c = clean(code), x = own[c] ?? codes[c]; return (Array.isArray(x) ? x : x ? [x] : []).map(id => byId.get('p:' + String(id).replace('p:', ''))).filter(Boolean); };
export async function learnCode(code, id) { const c = clean(code); if (c.length < 7) return; own[c] = id; await setKV('codes', own); }
