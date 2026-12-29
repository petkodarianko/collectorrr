// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Verzie karty a ich ceny v eurách. Zdroj: Cardmarket (cez TCGdex); náhradou je TCGplayer prepočítaný z USD.
import { T } from './i18n.js';
const TYPE = { normal: T('Normálna'), holo: T('Holo'), reverse: 'Reverse holo' };
const EXTRA = { '1st-edition': T('1. edícia'), firstEdition: T('1. edícia'), shadowless: 'Shadowless', unlimited: 'Unlimited', pokeball: T('Poké Ball vzor'), masterball: T('Master Ball vzor'), loveball: T('Love Ball vzor'), friendball: T('Friend Ball vzor'), quickball: T('Quick Ball vzor'), energy: T('Energy vzor'), cosmos: 'Cosmos', galaxy: 'Galaxy', rainbow: 'Rainbow', gold: T('Zlatá'), 'set-logo': T('pečiatka edície'), staff: T('pečiatka Staff'), snowflake: T('pečiatka vločky') };
const pretty = s => EXTRA[s] ?? s.split('-').map(w => w[0]?.toUpperCase() + w.slice(1)).join(' ');
const ORDER = ['normal', 'holo', 'reverse'];

// Popis verzie z jej kľúča, napr. "reverse~masterball" -> "Reverse holo, Master Ball vzor"
export function variantLabel(key) {
  const [type, ...rest] = key.split('~');
  return [TYPE[type] ?? pretty(type), ...rest.map(pretty)].join(', ');
}

// Z odpovede API spraví krátky zoznam [{ key, type, holoFields, cm, tp }].
export function versionsOf(card) {
  const raw = card?.variants_detailed?.length ? card.variants_detailed
    : Object.keys(TYPE).filter(k => card?.variants?.[k]).map(type => ({ type, pricing: card.pricing }));
  const list = [], seen = new Set();
  for (const v of raw) {
    const extras = [v.subtype !== 'unlimited' && v.subtype, v.foil, ...(v.stamp ?? []), v.size && v.size !== 'standard' && v.size].filter(Boolean);
    const key = [v.type, ...extras].join('~');
    // Niektoré karty majú cenu len súhrnne; patrí bežným verziám, nie špeciálnym.
    const pr = v.pricing?.cardmarket || v.pricing?.tcgplayer ? v.pricing : extras.length ? null : card.pricing;
    const cm = pr?.cardmarket ?? null, tp = pr?.tcgplayer ?? null;
    if (seen.has(key) || (extras.length && !cm && !tp)) continue;
    seen.add(key);
    list.push({ key, type: v.type, plain: !extras.length, cm, tp });
  }
  // Na Cardmarkete zdieľa normálna a reverse verzia jeden produkt; reverse má vtedy ceny v poliach "-holo".
  const id = v => v.cm?.idProduct ?? 0;
  for (const v of list) v.holoFields = !!v.cm && v.type !== 'normal' && list.some(o => o !== v && o.cm && id(o) === id(v) && ORDER.indexOf(o.type) < ORDER.indexOf(v.type) && (v.type === 'reverse' || o.type === 'normal'));
  // Predvolená je verzia z hlavného produktu karty (tá z balíčka), nie napr. ne-holo kus zo zvláštneho balenia.
  const mainId = card?.pricing?.cardmarket?.idProduct, fromPack = v => +(!mainId || id(v) === mainId);
  list.sort((a, b) => b.plain - a.plain || fromPack(b) - fromPack(a) || ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  return list.length ? list : [{ key: 'normal', type: 'normal', plain: true, cm: card?.pricing?.cardmarket ?? null, tp: card?.pricing?.tcgplayer ?? null, holoFields: false }];
}
export const defaultVariant = detail => detail?.versions?.[0]?.key ?? 'normal';

const pos = x => (typeof x === 'number' && x > 0 ? x : null);
const first = (...xs) => xs.map(pos).find(x => x !== null) ?? null;
const TP = { normal: ['normal', 'unlimited'], holo: ['holofoil', 'unlimited-holofoil', 'normal'], reverse: ['reverse-holofoil', 'holofoil'] };
const main = (cm, s) => first(cm['trend' + s], cm['avg30' + s], cm['avg7' + s], cm['avg' + s], cm['low' + s]);

// { eur, source, low, avg1, avg7, avg30, updated } alebo null, ak karta ešte cenu nemá
export function priceOf(detail, key, usdEur = null) {
  const v = detail?.versions?.find(x => x.key === key);
  if (!v) return null;
  if (v.cm) {
    let s = v.holoFields ? '-holo' : '';
    // Samostatné produkty (napr. Cosmos) majú niekedy cenu vyplnenú len v poliach "-holo".
    if (!v.holoFields && v.type !== 'normal' && main(v.cm, '') === null) s = '-holo';
    const eur = main(v.cm, s);
    if (eur !== null) return { eur, source: 'Cardmarket', low: pos(v.cm['low' + s]), avg1: pos(v.cm['avg1' + s]), avg7: pos(v.cm['avg7' + s]), avg30: pos(v.cm['avg30' + s]), updated: v.cm.updated ?? null };
  }
  if (v.tp && usdEur) for (const k of TP[v.type] ?? []) {
    const usd = first(v.tp[k]?.marketPrice, v.tp[k]?.midPrice, v.tp[k]?.lowPrice);
    if (usd !== null) return { eur: Math.round(usd * usdEur * 100) / 100, source: T('TCGplayer, prepočet z USD'), low: null, avg1: null, avg7: null, avg30: null, updated: v.tp.updated ?? null };
  }
  return null;
}
