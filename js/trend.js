// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// História cien jednej karty alebo produktu, pre každý trh zvlášť. Trhy sa nemiešajú, lebo majú rozdielne ceny.
//   EÚ:  Cardmarket v eurách, zbierame ju sami (feed/trend/, tools/trend.mjs) a dopĺňa ju denný záznam v telefóne.
//   USA: TCGplayer od 8. 2. 2024 z verejného archívu Rarebox Price History, prepočítané mesačným kurzom ECB.
import { getKV, setKV } from './store.js';
import { isProduct } from './products.js';
import { histSet } from './api.js';
import { normNumber } from './match.js';

const DAY = 864e5, FEED = new URL('../feed/', import.meta.url), ARCHIVE = 'https://raw.githubusercontent.com/novaoc/rarebox-price-history/main/data/pokemon/';
export const iso = d => new Date(d * DAY).toISOString().slice(0, 10);
const memo = new Map();
const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn().catch(e => { memo.delete(key); throw e; })); return memo.get(key); };
const feed = f => once(f, async () => { const r = await fetch(new URL(f, FEED)); if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });

// version: položka z detail.versions; pri produkte sa nepoužije.
export async function euPoints(id, version, local = []) {
  const prod = isProduct(id), pid = prod ? id.slice(2) : version?.cm?.idProduct, out = new Map();
  if (pid) {
    const d = await feed(prod ? `trend/s${pid % 20}.json` : `trend/c${pid % 100}.json`).catch(() => null);
    const row = d && (version?.holoFields ? d.p[`${pid}h`] : d.p[pid] ?? (version && version.type !== 'normal' ? d.p[`${pid}h`] : null));
    row?.forEach((c, i) => c && out.set(iso(d.days[i]), c / 100));
  }
  for (const p of local) out.set(p.date, p.value);   // čo zapísal telefón, má prednosť
  return [...out].map(([date, value]) => ({ date, value })).sort((a, b) => a.date < b.date ? -1 : 1);
}

// Ako sa verzia volá v archíve. Zvláštne vzory a pečiatky tam nie sú, radšej nič než cena inej verzie.
export function usNames({ key = 'normal', type = 'normal' } = {}) {
  const extra = key.split('~').slice(1), first = extra.some(x => /^(1st-edition|firstEdition)$/.test(x));
  if (extra.some(x => !/^(1st-edition|firstEdition|unlimited)$/.test(x))) return [];
  if (first) return type === 'holo' ? ['1st edition holofoil'] : ['1st edition', '1st edition normal'];
  return { normal: ['normal', 'unlimited'], holo: ['holofoil', 'unlimited holofoil'], reverse: ['reverse holofoil'] }[type] ?? [];
}
export const toEur = (rows, rates) => {
  const months = Object.keys(rates ?? {}).sort(), near = m => rates[m] ?? rates[months.filter(x => x < m).at(-1) ?? months[0]];
  return !months.length ? [] : rows.filter(r => r?.[1] > 0).map(([d, usd]) => ({ date: iso(d), value: Math.round(usd * near(iso(d).slice(0, 7)) * 100) / 100 }));
};
// Archív vracia celú edíciu, v telefóne zostanú len karty, ktoré si otvoríš.
export async function usPoints(card, version) {
  const names = usNames(version), set = histSet(card.set?.id ?? card.set);
  if (isProduct(card.id) || !set || !names.length) return [];
  const key = `us:${card.id}`; let own = await getKV(key).catch(() => null);
  if (!(Date.now() - own?.at < 20 * 36e5)) try {
    const all = await once(key, async () => {
      const r = await fetch(`${ARCHIVE}${encodeURIComponent(set)}.json`, { signal: AbortSignal.timeout(25000) });
      if (r.status === 404) return {}; if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()).cards?.[normNumber(card.localId).toLowerCase()] ?? {};
    });
    own = { at: Date.now(), v: all }; await setKV(key, own).catch(() => {});
  } catch (e) { if (!own) throw e; }
  const rows = names.map(n => own.v[n]).find(x => x?.length);
  return rows ? toEur(rows, await feed('usd.json')) : [];
}
