// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Spoločné drobnosti rozhrania.
import { img } from './api.js';
import { isProduct } from './products.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eurF = new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' });
export const eur = n => n == null ? 'bez ceny' : eurF.format(n);
export const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + eurF.format(Math.abs(n));
const plural = (one, few, many) => n => `${n.toLocaleString('sk-SK')} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;
export const karty = plural('karta', 'karty', 'kariet'), produkty = plural('produkt', 'produkty', 'produktov'), kusy = plural('kus', 'kusy', 'kusov');
export const day = d => new Date(d).toLocaleDateString('sk-SK');

const I = {
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', back: '<path d="m15 5-7 7 7 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>', mail: '<path d="M3.5 6h17v12h-17zM4 7l8 6 8-6"/>', copy: '<path d="M9 9h10v11H9zM5 15V4h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>', next: '<path d="m9 5 7 7-7 7"/>', camera: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

export const art = (c, q = 'low') => {
  const u = img(c, q), box = isProduct(c.id ?? c.cardId);
  return `<span class="art${box ? ' box' : ''}"><span>${box && !u ? icon('box') : ''}${esc(c.name)}</span>${u ? `<img src="${esc(u)}"${u.startsWith('https:') ? ' crossorigin="anonymous"' : ''} loading="lazy" decoding="async" alt="">` : ''}</span>`;
};
// Kvalitný obrázok, ktorý chýba, nahradí malý. Ak ani ten nejde, skúsi sa ešte bez CORS.
document.addEventListener('error', e => { const t = e.target; if (t.tagName !== 'IMG') return; if (t.crossOrigin && t.src.includes('tcgplayer')) { t.removeAttribute('crossorigin'); t.src = t.src; return; } const low = t.src.replace(/\/high\.webp$/, '/low.webp').replace(/_hires\.png$/, '.png').replace('_in_1000x1000.jpg', '_200w.jpg'); if (low !== t.src) t.src = low; else t.remove(); }, true);

let toastT;
export function toast(t) {
  const el = $('toast'); el.textContent = t; clearTimeout(toastT);
  if (el.showPopover) { try { el.hidePopover(); } catch { /* nebola otvorená */ } el.showPopover(); el.offsetWidth; }   // aby bola nad otvoreným oknom
  el.classList.add('on'); toastT = setTimeout(() => el.classList.remove('on'), 3400);
}
export function openSheet(html) { $('sheet-body').innerHTML = html; if (!$('sheet').open) { $('sheet').showModal(); $('sheet-body').scrollTop = 0; } }
export const closeSheet = () => $('sheet').open && $('sheet').close();
export const head = (title, sub = '') => `<div class="head"><div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div><button class="close" data-act="close-sheet" aria-label="Zavrieť">${icon('close')}</button></div>`;

// Prepíše obsah, len ak sa naozaj zmenil. Obrázky tak neblikajú a políčka neprídu o kurzor.
const last = new WeakMap();
export function put(el, html) { if (last.get(el) === html) return false; last.set(el, html); el.innerHTML = html; return true; }

export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(navigator.userAgent);
export const inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|; wv\)/.test(navigator.userAgent);
export const installed = () => matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = Object.assign(document.createElement('textarea'), { value: text }); (document.querySelector('dialog[open]') ?? document.body).append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } }
