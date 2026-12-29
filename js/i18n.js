// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Jazyk aplikácie. Slovenský text v kóde je zároveň kľúč, preklady sú v lang.js.
import { WORDS } from './lang.js';

export const UI_LANGS = { sk: 'Slovenčina', cs: 'Čeština', en: 'English' };
const web = typeof document !== 'undefined';
export const saved = () => { try { return localStorage.getItem('ui'); } catch { return null; } };
function pick() {
  if (!web) return 'sk';
  const s = saved(); if (UI_LANGS[s]) return s;
  for (const l of navigator.languages ?? [navigator.language]) { const c = String(l).slice(0, 2).toLowerCase(); if (UI_LANGS[c]) return c; }
  return 'en';
}
export const LANG = pick();
export const LOCALE = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-IE' }[LANG];
const col = { cs: 0, en: 1 }[LANG];

// T`Máš ${a} z ${b}` alebo T('Zbierka'). V kľúči sú hodnoty ako {0}, {1}. Medzery na okrajoch sa zachovajú.
export function T(s, ...v) {
  const text = typeof s === 'string' ? s : s.reduce((a, x, i) => `${a}{${i - 1}}${x}`);
  const key = text.trim(); let out = text;
  if (col !== undefined && key) { const w = WORDS[key]?.[col]; if (w === undefined) console.warn('Chýba preklad:', key); else out = text.replace(key, () => w); }
  return v.length ? out.replace(/\{(\d+)\}/g, (m, i) => v[i] ?? '') : out;
}
// one/few/many: 1 karta, 2 karty, 5 kariet. Angličtina používa prvý a posledný tvar.
export const plural = (n, one, few, many) => T(n === 1 ? one : LANG !== 'en' && n > 1 && n < 5 ? few : many);
export function setLang(l) { try { localStorage.setItem('ui', l); } catch { /* bez úložiska platí jazyk telefónu */ } }

// Pevné texty v index.html
if (web) {
  document.documentElement.lang = LANG;
  if (col !== undefined) {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => /^(SCRIPT|NOSCRIPT)$/.test(n.parentNode.tagName) || !n.data.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
    for (let n; (n = walk.nextNode());) { const w = WORDS[n.data.trim()]?.[col]; if (w !== undefined) n.data = n.data.replace(n.data.trim(), () => w); }
    for (const a of ['aria-label', 'placeholder']) for (const e of document.querySelectorAll(`[${a}]`)) { const w = WORDS[e.getAttribute(a)]?.[col]; if (w !== undefined) e.setAttribute(a, w); }
  }
}
