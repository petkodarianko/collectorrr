// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Spoločné drobnosti rozhrania.
import { img } from './api.js';
import { isProduct, byId as products } from './products.js';
import { T, LOCALE, plural } from './i18n.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eurF = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' });
export const eur = n => n == null ? T('bez ceny') : eurF.format(n);
export const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + eurF.format(Math.abs(n));
const count = (one, few, many) => n => `${n.toLocaleString(LOCALE)} ${plural(n, one, few, many)}`;
export const karty = count('karta', 'karty', 'kariet'), produkty = count('produkt', 'produkty', 'produktov'), kusy = count('kus', 'kusy', 'kusov');
const pctF = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const pct = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${pctF.format(Math.abs(n))} %`;
export const day = d => new Date(d).toLocaleDateString(LOCALE);

const I = {
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', back: '<path d="m15 5-7 7 7 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>', mail: '<path d="M3.5 6h17v12h-17zM4 7l8 6 8-6"/>', copy: '<path d="M9 9h10v11H9zM5 15V4h10"/>',
 user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>', down: '<path d="M12 4v11M7.5 11l4.500 4.500L16.500 11M5 20h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>', next: '<path d="m9 5 7 7-7 7"/>', find: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', camera: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// Produkt bez fotky: nakreslený obal podľa druhu, s logom edície, ak ju poznáme.
const SHAPE = { Booster: 'M14 8l4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4v48l-4-4-4 4-4-4-4 4-4-4-4 4-4-4-4 4z', Blisters: 'M12 6h40v52H12zM27 12h10', Tins: 'M10 20q22-9 44 0v28q-22 9-44 0zM10 27q22 9 44 0', Coins: 'M32 9a23 23 0 1 1 0 46 23 23 0 0 1 0-46zM32 16a16 16 0 1 1 0 32 16 16 0 0 1 0-32z', 'Theme Decks': 'M16 12h26v42H16zM42 12l7 5v42H23l-7-5' };
const wrap = c => `<span class="wrap-p"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="${SHAPE[c.type] ?? 'M8 20l10-9h38v35l-10 9H8zM8 20h38v35M46 20l10-9'}"/></svg>${c.logo ? `<img src="${esc(c.logo)}" crossorigin="anonymous" loading="lazy" decoding="async" alt="">` : ''}</span>`;
export const art = (c, q = 'low') => {
  const id = c.id ?? c.cardId, box = isProduct(id);
  if (box && !c.pic) c = { ...c, pic: products.get(id)?.pic, like: products.get(id)?.like };   // uložený produkt obrázok nemá, je len v katalógu
  if (box && !c.logo) c = { ...c, type: products.get(id)?.type ?? c.type, logo: products.get(id)?.logo };
  const u = img(c, q);
  return `<span class="art${box ? ' box' : ''}">${box && !u ? wrap(c) : ''}<span>${esc(c.name)}</span>${u ? `<img src="${esc(u)}"${u.startsWith('https:') ? ' crossorigin="anonymous"' : ''} loading="lazy" decoding="async" alt="">` : ''}</span>`;
};
// Kvalitný obrázok, ktorý chýba, nahradí malý. Ak ani ten nejde, skúsi sa ešte bez CORS.
document.addEventListener('error', e => { const t = e.target; if (t.tagName !== 'IMG') return; if (t.crossOrigin && t.src.includes('tcgplayer')) { t.removeAttribute('crossorigin'); t.src = t.src; return; } const low = t.src.replace(/\/high\.webp$/, '/low.webp').replace(/_hires\.png$/, '.png').replace('_in_1000x1000.jpg', '_200w.jpg'); if (low !== t.src) t.src = low; else if (t.dataset.ph) t.replaceWith(Object.assign(document.createElement('span'), { className: 'ph', textContent: t.dataset.ph })); else t.remove(); }, true);

let toastT;
export function toast(t) {
  const el = $('toast'); el.textContent = t; clearTimeout(toastT);
  if (el.showPopover) { try { el.hidePopover(); } catch { /* nebola otvorená */ } el.showPopover(); el.offsetWidth; }   // aby bola nad otvoreným oknom
  el.classList.add('on'); toastT = setTimeout(() => el.classList.remove('on'), 3400);
}
export function openSheet(html) { $('sheet-body').innerHTML = html; if (!$('sheet').open) { $('sheet').showModal(); $('sheet-body').scrollTop = 0; } }
// Otázka áno/nie. Zavretie mimo tlačidiel znamená nie.
export function ask({ title, text, yes, no, calm }) {
  const d = $('ask'); if (d.open) return Promise.resolve(false);
  d.returnValue = '';
  d.firstElementChild.innerHTML = `<h2 id="ask-title">${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn alt" value="" autofocus>${esc(no)}</button><button class="btn ${calm ? '' : 'danger'}" value="yes">${esc(yes)}</button></div>`;
  d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}

/* ---------- vzhľad ---------- */
export const theme = () => document.documentElement.dataset.theme ?? '';
export function setTheme(t) { try { t ? localStorage.setItem('theme', t) : localStorage.removeItem('theme'); } catch { /* bez úložiska platí do zavretia */ } window.applyTheme(t); }

/* ---------- zvuk ---------- */
// Krátke pípnutie, aby si pri hádzaní kariet do krabice nemusel pozerať na telefón. Bez hodnoty len pripraví zvuk po klepnutí.
let audio = null;
export function beep(ok) {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    if (ok === undefined) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = 'sine'; o.frequency.setValueAtTime(ok ? 880 : 330, t); if (ok) o.frequency.setValueAtTime(1320, t + .07);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .24);
  } catch { /* zvuk nie je nutný */ }
}
export const closeSheet = () => $('sheet').open && $('sheet').close();
export const head = (title, sub = '', extra = '') => `<div class="head"><div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${extra}<button class="close" data-act="close-sheet" aria-label="${T`Zavrieť`}">${icon('close')}</button></div>`;

// Prepíše obsah, len ak sa naozaj zmenil. Obrázky tak neblikajú a políčka neprídu o kurzor.
const last = new WeakMap();
export function put(el, html) { if (last.get(el) === html) return false; last.set(el, html); el.innerHTML = html; return true; }

export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(navigator.userAgent);
export const inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|; wv\)/.test(navigator.userAgent);
export const installed = () => matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = Object.assign(document.createElement('textarea'), { value: text }); (document.querySelector('dialog[open]') ?? document.body).append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } }
