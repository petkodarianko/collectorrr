// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Čo sa ukáže v Kartách a v Sealed. Bez obrazovky, aby sa to dalo overiť testom (test/mine.test.js).
import { makeSearch } from './match.js';

// Každý prechod na inú časť začína bez filtrov. Zabudnutý filter by inak ukazoval prázdnu zbierku.
export const noFilters = () => ({ q: '', type: '', trade: false, shown: 60 });
export const filtered = s => !!(s.trade || s.type || String(s.q ?? '').trim());

const SORT = { value: (a, b, val) => val(b) - val(a), newest: (a, b) => b.addedAt - a.addedAt, name: (a, b) => a.name.localeCompare(b.name) };
// items: uložené položky, kind: 'card' | 'product', s: { q, type, trade, sort }
export function pick(items, kind, s, { isProduct, typeOf, val }) {
  const prod = kind === 'product', words = makeSearch.words(s.q ?? '');
  const own = [...items].filter(i => prod === isProduct(i.cardId));
  const list = own.filter(i => (!s.trade || i.trade) && (!s.type || !prod || typeOf(i) === s.type) && makeSearch.test(words, `${i.name} ${i.setName} ${i.localId ?? ''}`));
  return { own, list: list.sort((a, b) => (SORT[s.sort] ?? SORT.value)(a, b, val)), trade: own.reduce((n, i) => n + (i.trade ? 1 : 0), 0) };
}
