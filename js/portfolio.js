// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Stav zbierky: karty, množstvá, ceny a denná história.
import * as db from './store.js';
import { fetchCard, usdEur, pool } from './api.js';
import { priceOf, versionsOf } from './prices.js';
import * as Products from './products.js';
import { T } from './i18n.js';

export const items = new Map();    // "cardId|variant" -> { key, cardId, variant, qty, trade, addedAt, addPrice, lang, name, image, setName, localId }; sealed produkt má cardId "p:číslo"
export const details = new Map();  // cardId -> detail karty s cenami
export const history = new Map();  // cardId -> { id, points: { "2026-01-31": { normal: 1.2 } } }
export let totals = [];            // [{ date, value }]
let rate = null;
export const on = { change: null };   // (karta, verzia, zmena počtu) po každej úprave zbierky

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function load() {
  items.clear(); details.clear(); history.clear();
  for (const i of await db.all('items')) items.set(i.key, i);
  for (const c of await db.all('cards')) details.set(c.id, c);
  for (const h of await db.all('history')) history.set(h.id, h);
  totals = (await db.all('totals')).sort((a, b) => a.date < b.date ? -1 : 1);
  rate = (await db.getKV('usdEur'))?.rate ?? null;
}

export const price = (cardId, variant) => {
  const now = Products.isProduct(cardId) ? Products.price(cardId) : priceOf(details.get(cardId), variant, rate);
  if (now) return now;
  const pts = Object.entries(history.get(cardId)?.points ?? {}).sort((a, b) => a[0] < b[0] ? 1 : -1).find(([, p]) => p[variant] > 0);
  return pts ? { eur: pts[1][variant], source: T('posledná známa cena'), updated: pts[0] } : null;
};
const of = kind => [...items.values()].filter(i => !kind || (kind === 'product') === Products.isProduct(i.cardId));   // kind: 'card' | 'product' | nič = všetko
export const value = kind => of(kind).reduce((s, i) => s + (price(i.cardId, i.variant)?.eur ?? 0) * i.qty, 0);
export const count = kind => of(kind).reduce((s, i) => s + i.qty, 0);
export const owned = cardId => [...items.values()].reduce((s, i) => i.cardId === cardId ? s + i.qty : s, 0);

// Zmena cien oproti chvíli pridania; karty bez ceny pri pridaní sa nerátajú.
export function gain(kind) {
  let now = 0, then = 0;
  for (const i of of(kind)) {
    const p = price(i.cardId, i.variant)?.eur;
    if (p != null && i.addPrice != null) { now += p * i.qty; then += i.addPrice * i.qty; }
  }
  return { eur: now - then, pct: then ? (now / then - 1) * 100 : 0 };
}

const slim = c => ({ id: c.id, localId: c.localId, name: c.name, image: c.image, rarity: c.rarity, illustrator: c.illustrator, types: c.types, versions: versionsOf(c), set: { id: c.set?.id, name: c.set?.name, cardCount: c.set?.cardCount }, fetchedAt: Date.now() });

export async function getDetail(cardId, lang, maxAge = 6 * 36e5) {
  const old = details.get(cardId);
  if (old && Date.now() - old.fetchedAt < maxAge) return old;
  try {
    const c = await fetchCard(cardId, lang);
    if (!c) return old ?? null;
    rate ??= await usdEur();
    const d = slim(c);
    details.set(cardId, d);
    await db.put('cards', d);
    if (owned(cardId)) await record(cardId);
    return d;
  } catch (e) { if (old) return old; throw e; }
}

async function record(cardId) {
  const d = details.get(cardId), p = {};
  if (Products.isProduct(cardId)) { const x = Products.price(cardId); if (x) p.sealed = x.eur; }
  else for (const { key: v } of d.versions) { const x = priceOf(d, v, rate); if (x) p[v] = x.eur; }
  if (!Object.keys(p).length) return;
  const h = history.get(cardId) ?? { id: cardId, points: {} };
  h.points[today()] = p;
  history.set(cardId, h);
  await db.put('history', h);
}
export async function saveTotal() {
  const cents = x => Math.round(x * 100) / 100, row = { date: today(), value: cents(value()), products: cents(value('product')) };
  if (!items.size && !totals.length) return;
  const last = totals.at(-1);
  if (last?.date === row.date) Object.assign(last, row); else totals.push(row);
  await db.put('totals', row);
}

export async function change(card, variant, delta, lang) {
  const key = `${card.id}|${variant}`, old = items.get(key), qty = (old?.qty ?? 0) + delta;
  if (qty <= 0) { items.delete(key); await db.del('items', key); }
  else {
    const p = price(card.id, variant)?.eur ?? null;
    // Priemerná cena pri pridaní, aby zmena hodnoty sedela aj pri viacerých kusoch.
    const addPrice = !old ? p : delta > 0 && p != null && old.addPrice != null ? (old.addPrice * old.qty + p * delta) / qty : old.addPrice ?? p;
    const it = { key, cardId: card.id, variant, addedAt: old?.addedAt ?? Date.now(), lang: old?.lang ?? lang, name: card.name ?? old?.name ?? card.id, image: card.image ?? old?.image, setName: card.set?.name ?? old?.setName ?? '', localId: card.localId, qty, trade: Math.min(old?.trade ?? 0, qty), addPrice, ...(old?.cost ? { cost: true } : {}) };
    items.set(key, it);
    await db.put('items', it);
    if (details.has(card.id) || Products.isProduct(card.id)) await record(card.id);
  }
  await saveTotal();
  on.change?.(card, variant, delta);
}
// Koľko kusov je na výmenu.
export async function setTrade(key, n) {
  const i = items.get(key); if (!i) return;
  i.trade = Math.max(0, Math.min(i.qty, n)); await db.put('items', i);
}

// Skutočná nákupná cena za kus, ktorú zadá používateľ. Prázdne pole vráti dnešnú cenu.
export async function setCost(key, eur) {
  const i = items.get(key); if (!i) return;
  i.addPrice = eur ?? price(i.cardId, i.variant)?.eur ?? null; i.cost = eur != null; await db.put('items', i);
}

// Karta pridaná bez internetu dostane nákupnú cenu, keď sa prvýkrát podarí zistiť.
async function fillAddPrice(cardId) {
  for (const i of items.values()) if (i.cardId === cardId && i.addPrice == null) {
    const p = price(cardId, i.variant)?.eur;
    if (p != null) { i.addPrice = p; await db.put('items', i); }
  }
}

let running = null;
export function refresh(onProgress, maxAge = 6 * 36e5) {
  return running ??= (async () => {
    rate = await usdEur() ?? rate;
    for (const id of new Set(of('product').map(i => i.cardId))) if (Products.price(id)) { await record(id); await fillAddPrice(id); }
    const langs = new Map(of('card').map(i => [i.cardId, i.lang]));
    const todo = [...langs.keys()].filter(id => !(Date.now() - details.get(id)?.fetchedAt < maxAge));
    let done = 0, failed = 0;
    await pool(todo, 6, async id => {
      const before = details.get(id)?.fetchedAt;
      try { await getDetail(id, langs.get(id), 0); await fillAddPrice(id); } catch { /* spočíta sa nižšie */ }
      if (details.get(id)?.fetchedAt === before) failed++;
      onProgress?.(++done, todo.length);
    });
    await saveTotal();
    return { total: todo.length, failed };
  })().finally(() => { running = null; });
}
