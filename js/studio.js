// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Príspevok na Instagram: výber šablóny, rozmeru a textu. Obrázok aj video vzniknú v telefóne, nikam sa neposielajú.
import * as P from './portfolio.js';
import { isProduct, TYPES_SK } from './products.js';
import { img } from './api.js';
import * as Scan from './scan.js';
import { S, anyById, setName } from './app.js';
import { $, esc, icon, art, toast, openSheet, head, isIOS } from './ui.js';
import { facePic } from './profile.js';
import { TEMPLATES, SIZES, STILL, SECONDS, loadFonts, render } from './post.js';
import { lines, small, money, day, word, POST_LANGS } from './lines.js';
import { T, LANG } from './i18n.js';

// Instagram berie iba MP4. Kde ho telefón nevie nahrať, video sa neponúkne.
const MP4 = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', ...(isIOS ? ['video/mp4'] : [])].find(m => MediaRecorder.isTypeSupported(m)) ?? null : null;
export const test = { mime: null };   // automatický test nahráva do iného formátu
const mime = () => test.mime ?? MP4;
const ideas = () => lines(cur.kind, o.lang, cur.data.name, cur.box);

let o = { tpl: 'holo', size: 'story', kind: 'image', text: 'on', lang: LANG, price: true, me: true, title: '', line: '' }, cur = null, run = 0, file = null, anim = 0, busy = false;
const pics = new Map();
function load(url) {
  if (!url) return Promise.resolve(null);
  if (!pics.has(url)) pics.set(url, new Promise(ok => { const i = new Image(); if (/^https?:/.test(url)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { pics.delete(url); ok(null); }; i.src = url; }));
  return pics.get(url);
}
// Kvalitný obrázok, potom malý, potom vlastná fotka. Keď nie je nič, šablóna nakreslí kartu s názvom.
async function picture(c) {
  const hi = img(c, 'high'), low = img(c, 'low');
  return await load(hi) ?? (low !== hi ? await load(low) : null);
}
const own = id => [...P.items.values()].filter(i => i.cardId === id).sort((a, b) => b.qty - a.qty)[0];

export async function post(id) {
  const c = anyById(id) ?? own(id); if (!c) return;
  const i = own(id), d = P.details.get(id), box = isProduct(id), key = i?.variant ?? (box ? 'sealed' : d?.versions[0]?.key ?? 'normal'), eurNow = P.price(id, key)?.eur;
  const total = d?.set?.cardCount?.official, set = box ? '' : setName(c) || i?.setName || '', number = box ? '' : `${c.localId ?? i?.localId ?? ''}${total ? `/${total}` : ''}`;
  cur = { id, c, box, image: null, others: [], data: { name: c.name, types: d?.types ?? i?.types, box }, set, number, type: c.type, rarity: d?.rarity && d.rarity !== 'None' ? d.rarity : '', since: i?.addedAt, eur: eurNow,
    kind: Scan.isOpen() ? 'new' : !i ? 'want' : i.trade ? 'trade' : Date.now() - i.addedAt < 3 * 864e5 ? 'new' : 'mine' };
  file = null; suggest(ideas()[0]);
  S.sheet = null; sheet(); $('sheet-body').scrollTop = 0;
  const at = cur, rest = [...P.items.values()].filter(x => x.cardId !== id).sort((a, b) => (P.price(b.cardId, b.variant)?.eur ?? 0) - (P.price(a.cardId, a.variant)?.eur ?? 0)).slice(0, 12);
  const [pic, face] = await Promise.all([picture(c), load(facePic()), loadFonts()]); if (cur !== at) return;
  cur.image = pic; cur.face = face; draw();
  const others = (await Promise.all(rest.map(x => load(img(anyById(x.cardId) ?? x, 'low'))))).filter(Boolean); if (cur !== at || !others.length) return;
  cur.others = others; if (o.tpl === 'album') draw(); else thumbs();
}
const chips = () => ideas().map(l => `<button class="chip" data-act="post-title" data-v="${l.id}" aria-pressed="${l.id === o.line}">${esc(l.text)}</button>`).join('');
const suggest = l => { o.line = l.id; o.title = l.text; };
const chosen = (k, v, t) => `<button data-act="post-set" data-k="${k}" data-v="${v}" aria-pressed="${o[k] === v}">${t}</button>`;
function sheet() {
  openSheet(`${head(T('Vytvoriť príspevok'), esc(cur.data.name))}
    <div class="post-view" data-size="${o.size}"><canvas id="post-canvas" role="img" aria-label="${T`Náhľad príspevku`}"></canvas></div>
    <div class="tpls" role="group" aria-label="${T`Šablóna`}">${TEMPLATES.map(t => `<button data-act="post-set" data-k="tpl" data-v="${t.id}" aria-pressed="${o.tpl === t.id}"><canvas data-t="${t.id}" width="108" height="192"></canvas>${t.name}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="${T`Rozmer`}">${chosen('size', 'story', T`Story alebo Reel`)}${chosen('size', 'post', T`Príspevok`)}</div>
    ${mime() ? `<div class="seg" role="group" aria-label="${T`Druh`}" style="margin-top:8px">${chosen('kind', 'image', T`Obrázok`)}${chosen('kind', 'video', T`Video ${SECONDS} s`)}</div>` : ''}
    <div class="seg" role="group" aria-label="${T`Text`}" style="margin-top:8px">${chosen('text', 'on', T`S textom`)}${chosen('text', 'off', T`Iba grafika`)}</div>
    <div id="post-words" ${o.text === 'off' ? 'hidden' : ''}>
    <div class="l langs">${T`Jazyk príspevku`}<div class="seg" role="group" aria-label="${T`Jazyk príspevku`}">${Object.entries(POST_LANGS).map(([k, t]) => chosen('lang', k, t)).join('')}</div></div>
    <label class="l" for="post-title">${T`Nadpis`}</label><input id="post-title" class="field" maxlength="40" autocomplete="off" placeholder="${T`Napíš vlastný alebo vyber nižšie`}" value="${esc(o.title)}">
    <div class="ideas" id="post-ideas">${chips()}</div>
    <div style="margin-top:10px">${cur.eur != null ? `<label class="opt"><span>${T`Ukázať cenu`}<small>${money(cur.eur, LANG)}</small></span><input type="checkbox" id="post-price" ${o.price ? 'checked' : ''}></label>` : ''}
    <label class="opt"><span>${T`Ukázať môj profil`}<small>${esc(S.me.name) || T`Meno si doplň v profile`}</small></span><input type="checkbox" id="post-me" ${o.me ? 'checked' : ''}></label></div></div>
    <p class="note" id="post-bare" ${o.text === 'off' ? '' : 'hidden'}>${T`Na obrázku bude len karta a pozadie. Text, nálepky aj hudbu si pridáš priamo v Instagrame.`}</p>
    <div><label class="opt"><span>${T`Použiť vlastnú fotku karty`}<small>${T`Napríklad tvoju, práve vytiahnutú`}</small></span><span class="chip">${icon('camera')}${T`Vybrať`}</span><input type="file" id="post-photo" accept="image/*" hidden></label></div>
    <div class="btns post-go" id="post-go"></div>
    <p class="src">${T`V ďalšom okne vyber Instagram a potom Story, Reel alebo príspevok. Obrázky kariet patria The Pokémon Company a príspevok zverejňuješ ty. Na reklamu alebo predaj radšej použi vlastnú fotku karty.`}</p>`);
  buttons();
}
function buttons(text) {
  const el = $('post-go'); if (!el) return;
  const video = o.kind === 'video', ready = file && !busy;
  el.innerHTML = busy ? `<button class="btn" disabled>${text ?? T`Pripravujem…`}</button>` : video && !file ? `<button class="btn" data-act="post-video">${T`Nahrať video (${SECONDS} s)`}</button>`
    : `${canShare() || !ready ? `<button class="btn" data-act="post-send" ${ready ? '' : 'disabled'}>${icon('share')}${T`Zdieľať`}</button>` : ''}<button class="btn ${canShare() || !ready ? 'alt' : ''}" data-act="post-save" ${ready ? '' : 'disabled'}>${icon('down')}${T`Uložiť`}</button>`;
}
const canShare = () => { try { return !!navigator.canShare?.({ files: [file ?? new File([''], 'a.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
function data() {
  const l = o.lang, bare = o.text === 'off', type = cur.box ? word(TYPES_SK[cur.type] ?? 'Zapečatené', l) : '';
  return { ...cur.data, bare, title: o.title, line: cur.box ? type : [cur.set, cur.number].filter(Boolean).join(', '), rarity: cur.rarity ? [small('rarity', l), cur.rarity] : null, note: cur.since ? [small('since', l), day(cur.since, l)] : null,
    price: o.price && cur.eur != null ? money(cur.eur, l) : '', pic: cur.image, others: cur.others, me: o.me ? { name: S.me.name, pic: cur.face } : null };
}

let wait = 0;
function draw() {
  const el = $('post-canvas'); if (!el || !cur) return; cancelAnimationFrame(anim); file = null; const n = ++run;
  const [W, H] = SIZES[o.size]; el.parentElement.dataset.size = o.size;
  if (o.kind === 'image') {
    const r = render(o.tpl, data(), o.size); r.at(STILL); el.width = W; el.height = H; el.getContext('2d').drawImage(r.canvas, 0, 0);
    r.canvas.toBlob(b => { if (n !== run) return; if (b) file = new File([b], `cardarian-${slug()}.jpg`, { type: 'image/jpeg' }); buttons(); }, 'image/jpeg', .93);
  } else {
    const r = render(o.tpl, data(), o.size, .5); el.width = W / 2; el.height = H / 2; const x = el.getContext('2d'), t0 = performance.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = now => { if (n !== run || !el.isConnected || !$('sheet').open) return; x.drawImage(r.at(calm ? STILL : ((now - t0) / 1000 % (SECONDS + .6)) / SECONDS > 1 ? 1 : ((now - t0) / 1000 % (SECONDS + .6)) / SECONDS), 0, 0); if (!calm) anim = requestAnimationFrame(step); }; step(t0);
  }
  buttons(); clearTimeout(wait); wait = setTimeout(thumbs, 60);
}
// Malé náhľady všetkých šablón, každý samostatne, aby telefón nezamrzol.
function thumbs() {
  const list = [...document.querySelectorAll('.tpls canvas')], n = run; let i = 0;
  const next = () => { const c = list[i++]; if (!c || n !== run || !c.isConnected) return; const r = render(c.dataset.t, data(), 'story', .2); r.at(STILL); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.canvas, 0, 0, c.width, c.height); setTimeout(next, 10); }; next();
}
const slug = () => cur.data.name.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'karta';

export function record(tpl, p, size, type, tick = () => {}, seconds = SECONDS) {
  const r = render(tpl, p, size, 2 / 3), stream = r.canvas.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 }), parts = []; r.at(0);
  return new Promise((ok, no) => {
    let t0 = 0, raf = 0; const end = fn => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', away); stream.getTracks().forEach(t => t.stop()); fn(); };
    const away = () => { if (document.hidden) { end(() => no(Object.assign(new Error('hidden'), { userText: T('Nahrávanie sa prerušilo. Nechaj aplikáciu otvorenú a skús to znova.') }))); } };
    document.addEventListener('visibilitychange', away);
    rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.onerror = e => end(() => no(e.error ?? new Error('MediaRecorder')));
    rec.onstop = () => end(() => parts.length ? ok(new Blob(parts, { type: type.split(';')[0] })) : no(new Error('prázdne video')));
    const step = now => { t0 ||= now; const t = (now - t0) / 1000 / seconds; r.at(Math.min(1, t)); tick(Math.min(1, t)); if (t < 1.03) raf = requestAnimationFrame(step); else rec.stop(); };
    rec.start(500); raf = requestAnimationFrame(step);
  });
}

// Pás kariet v okne Zdieľať: najnovšie kúsky, z ktorých sa dá hneď urobiť príspevok.
export function strip() {
  const list = [...new Map([...P.items.values()].sort((a, b) => b.addedAt - a.addedAt).map(i => [i.cardId, i])).values()].slice(0, 10);
  return !list.length ? '' : `<section class="post-strip"><h3>${T`Príspevok na Instagram`}</h3><p>${T`Vyber kartu, šablónu pripravíme za teba.`}</p><div class="picks">${list.map(i => `<button data-act="post" data-id="${esc(i.cardId)}">${art(anyById(i.cardId) ?? i)}<b>${esc(i.name)}</b></button>`).join('')}</div></section>`;
}

export const acts = {
  post: b => post(b.dataset.id),
  'post-set'(b) { if (busy) return; o[b.dataset.k] = b.dataset.v; b.parentElement.querySelectorAll('[data-act=post-set]').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (b.dataset.k === 'text') { $('post-words').hidden = o.text === 'off'; $('post-bare').hidden = o.text !== 'off'; }
    if (b.dataset.k === 'lang') { const same = ideas().find(l => l.id === o.line); if (same) $('post-title').value = o.title = same.text; $('post-ideas').innerHTML = chips(); }   // vlastný text sa neprekladá
    draw(); },
  'post-title'(b) { if (busy) return; suggest(ideas().find(l => l.id === b.dataset.v)); $('post-title').value = o.title; marks(); draw(); },
  async 'post-send'() {
    if (!file) return;
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') { console.warn(e); acts['post-save'](); } }
  },
  'post-save'() {
    if (!file) return; const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); toast(T('Uložené medzi stiahnuté súbory'));
  },
  async 'post-video'() {
    if (busy) return; busy = true; cancelAnimationFrame(anim); run++; buttons(T`Nahrávam video… ${'0 %'}`);
    const at = cur, type = mime(), el = $('post-canvas'); let shown = -1;
    try {
      const b = await record(o.tpl, data(), o.size, type, t => { const p = Math.round(t * 100); if (p !== shown && p % 5 === 0) { shown = p; const btn = document.querySelector('#post-go .btn'); if (btn) btn.textContent = T`Nahrávam video… ${`${p} %`}`; } });
      busy = false; if (cur !== at || !el.isConnected) return; draw(); file = new File([b], `cardarian-${slug()}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type: type.split(';')[0] }); buttons();
    } catch (e) { busy = false; if (cur === at) draw(); toast(e.userText ?? T('Video sa na tomto telefóne nepodarilo nahrať. Skús obrázok.')); console.warn(e); }
  },
};
const marks = () => document.querySelectorAll('.ideas .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === o.line));
let typing = 0;
export function input(t) { if (t.id === 'post-title' && !busy) { o.title = t.value.trim(); o.line = ideas().find(l => l.text === o.title)?.id ?? ''; marks(); file = null; buttons(); clearTimeout(typing); typing = setTimeout(draw, 220); } }
export async function change(t) {
  if (t.id === 'post-price' || t.id === 'post-me') { o[t.id.slice(5)] = t.checked; draw(); }
  if (t.id === 'post-photo' && t.files[0]) {
    const url = URL.createObjectURL(t.files[0]), im = new Image(); im.src = url;
    try { await im.decode(); cur.image = im; draw(); } catch (e) { console.warn(e); toast(T('Túto fotku sa nepodarilo otvoriť.')); }
    t.value = '';
  }
}
