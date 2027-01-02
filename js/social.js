// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Priatelia, zdieľanie zbierky odkazom, žiadosti o výmenu a chat. Odkazy idú cez poštu alebo správy v telefóne, chat cez server (chat.js).
import * as P from './portfolio.js';
import * as db from './store.js';
import * as Products from './products.js';
import { encodeShare, decodeShare, shareCode, isEmail } from './share.js';
import { makeSearch } from './match.js';
import { variantLabel } from './prices.js';
import { APP } from './config.js';
import { S, go, render, anyById, setName } from './app.js';
import { $, esc, eur, karty, produkty, kusy, day, icon, art, toast, openSheet, closeSheet, ask, head, copy, installed, put, isIOS } from './ui.js';
import * as Chat from './chat.js';
import * as Scan from './scan.js';
import { faceButton } from './profile.js';
import { strip } from './studio.js';
import { T, LANG, LOCALE, saved, setLang } from './i18n.js';

const friends = new Map();
let got = null, picked = new Set(), only = '', opt = { only: 'all', price: true, email: false }, draft = null;
export async function load() { friends.clear(); for (const f of await db.all('friends')) friends.set(f.id, f); await Chat.load(friends, chatHooks); }
const linked = f => !!(f?.chat && Chat.me);
const face = n => `<span class="face" aria-hidden="true">${esc([...n][0]?.toUpperCase() ?? '?')}</span>`;
const mine = o => [...P.items.values()].filter(i => o !== 'card' && o !== 'product' || (o === 'product') === Products.isProduct(i.cardId)).map(i => ({ id: i.cardId, variant: i.variant, qty: o === 'trade' ? i.trade ?? 0 : i.qty, trade: !!i.trade, price: P.price(i.cardId, i.variant)?.eur ?? null })).filter(i => i.qty > 0);
const sum = l => l.reduce((s, i) => s + (i.price ?? 0) * i.qty, 0), pieces = l => l.reduce((s, i) => s + i.qty, 0);

/* ---------- obrazovka Priatelia ---------- */
const lastOf = f => Chat.threads.get(f.id)?.at(-1);
const brief = m => !m ? '' : m.p.t === 'text' ? String(m.p.x ?? '').split('\n')[0] : m.p.t === 'cards' ? T`Nové karty v Pullfoliu` : m.p.t === 'share' ? T`Zbierka` : m.p.t === 'joined' ? m.s === 'no' ? T`Pozvánka už neplatí` : m.s === 'wait' ? T`Čaká sa na spojenie` : T`Ste prepojení, môžete si písať` : '';
const when = t => { const d = new Date(t), same = P.today(d) === P.today(); return same ? d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric' }); };
function friendRow(f) {
  const m = lastOf(f), on = linked(f), n = on ? f.unread ?? 0 : 0;
  const sub = on ? (m?.me && m.p.t !== 'joined' ? T`Ty: ${brief(m)}` : brief(m)) || T`Napíš prvú správu` : f.code ? T`Zbierka z ${f.at ? day(f.at) : ''}, ${kusy(f.pieces ?? 0)}` : f.email || (Chat.me ? T`Ešte nie je v chate` : T`Zatiaľ bez zbierky`);
  return `<button class="friend ${n ? 'fresh' : ''}" data-act="${on ? 'chat' : 'friend'}" data-id="${esc(f.id)}">${face(f.name)}<span><b>${esc(f.name)}</b><small>${esc(sub)}</small></span>${on ? `<span class="meta">${m ? when(m.at) : ''}${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}</span>` : icon('next')}</button>`;
}
export const friendsView = () => ({
  key: 'friends', find: null, filters: '',
  top: `<div class="bar"><h1>${T`Priatelia`}</h1>${Chat.me ? `<button class="icon" data-act="chat-set" style="margin-left:auto">${icon('bell')}${T`Upozornenia`}</button>` : ''}${faceButton()}</div>`,
  body: `${Chat.available && !Chat.me ? `<section class="panel"><h2>${T`Píš si s priateľmi`}</h2><p>${T`Dohodni výmenu priamo v appke a zisti, keď si priateľ naskenuje nové karty.`}</p><div class="btns"><button class="btn" data-act="chat-on">${icon('chat')}${T`Zapnúť chat`}</button></div></section>` : ''}
    <section class="panel"><div class="bar"><h2>${T`Moji priatelia`}</h2><button class="icon" data-act="${Chat.me ? 'invite' : 'friend-edit'}" style="background:var(--fill)">${icon('plus')}${Chat.me ? T`Pozvať` : T`Pridať`}</button></div>
      ${[...friends.values()].sort((a, b) => (lastOf(b)?.at ?? 0) - (lastOf(a)?.at ?? 0) || a.name.localeCompare(b.name)).map(friendRow).join('') || `<p style="color:var(--soft)">${Chat.me ? T`Pošli priateľovi pozvánku. Keď ju prijme, objaví sa tu a môžete si písať.` : T`Pridaj priateľa menom a e-mailom. Zbierku mu potom pošleš na jedno klepnutie.`}</p>`}</section>
    <section class="panel"><h2>${T`Ukáž svoju zbierku`}</h2><p>${T`Pošli priateľom odkaz. Uvidia, čo máš, a môžu ti napísať o výmenu.`}</p><div class="btns"><button class="btn ${Chat.available && !Chat.me ? 'alt' : ''}" data-act="share-sheet">${icon('share')}${T`Zdieľať zbierku`}</button></div></section>
    <section class="panel"><h2>${T`Máš od niekoho odkaz?`}</h2><p>${Chat.available ? T`Vlož sem zbierku alebo pozvánku do chatu.` : T`Vlož ho sem a zbierku si ulož k priateľovi.`}</p><div class="btns"><button class="btn alt" data-act="paste">${T`Vložiť odkaz`}</button></div></section>`,
});

/* ---------- prijatá zbierka ---------- */
export function sharedView() {
  const g = got; if (!g) return friendsView();
  const own = new Set([...P.items.values()].map(i => i.cardId)), w = makeSearch.words(S.q);
  const rows = g.list.map((i, k) => { const c = anyById(i.id); return { ...i, k, c: c ?? { id: i.id, name: i.id.replace(/^p:/, T('Produkt ')) }, name: `${c?.name ?? i.id} ${setName(c)} ${c?.localId ?? ''}`, price: i.price ?? (Products.isProduct(i.id) ? Products.price(i.id)?.eur ?? null : null) }; });
  const list = rows.filter(i => (only !== 'trade' || i.trade) && (only !== 'card' && only !== 'product' || (only === 'product') === Products.isProduct(i.id)) && (only !== 'new' || !own.has(i.id)) && makeSearch.test(w, i.name)).sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  const cards = rows.filter(i => !Products.isProduct(i.id)), prods = rows.filter(i => Products.isProduct(i.id)), saved = g.friend && friends.get(g.friend);
  const both = cards.length && prods.length, chips = [['', T('Všetko')], ...(both ? [['card', T('Karty')], ['product', T('Sealed')]] : []), ['trade', T('Na výmenu')], ['new', T('Čo nemám')]];
  return {
    key: 'shared', find: T('Hľadať v tejto zbierke'),
    top: `<div class="bar"><button class="icon" data-act="tab" data-tab="friends">${icon('back')}${T`Priatelia`}</button>${saved ? '' : `<button class="icon" data-act="friend-save">${T`Uložiť si ju`}</button>`}</div><div class="foil"><div><p class="lab">${g.only === 'trade' ? T('Na výmenu ponúka') : T('Zbierka')}${g.at ? T`, stav z ${day(g.at)}` : ''}</p><p class="total" style="font-size:clamp(32px,10vw,46px);white-space:normal">${esc(g.name)}</p><p class="delta">${[[cards, karty], [prods, produkty]].filter(([l]) => l.length).map(([l, f]) => `${f(pieces(l))}${sum(l) ? `: <b>${eur(sum(l))}</b>` : ''}`).join('<br>')}</p></div></div>${installed() || saved ? '' : `<p class="note">${T`Prezeráš si cudziu zbierku. ${P.items.size ? '' : T`Vlastnú si založíš v časti Pullfolio. `}Ak máš aplikáciu na ploche, skopíruj do nej odkaz cez Priatelia → Vložiť odkaz.`}</p><div class="btns" style="margin-top:8px"><button class="btn alt" data-act="copy-got">${icon('copy')}${T`Kopírovať odkaz`}</button></div>`}`,
    filters: g.only === 'trade' ? chips.filter(c => c[0] !== 'trade').map(chipOf).join('') : chips.map(chipOf).join(''),
    body: `<p class="note">${T`Klepni na to, čo ťa zaujíma, a napíš žiadosť.`}</p><div class="binder">${list.slice(0, S.shown).map(i => `<button class="slot" data-act="want" data-k="${i.k}" aria-pressed="${picked.has(i.k)}">${i.qty > 1 ? `<span class="qty">${i.qty}×</span>` : ''}${i.trade ? `<span class="tag" aria-label="${T`Na výmenu`}">${icon('swap')}</span>` : ''}${art(i.c)}${i.price != null ? `<span class="p">${eur(i.price)}</span>` : ''}<span class="n">${esc(i.c.name)}${i.variant !== 'normal' && i.variant !== 'sealed' ? `, ${esc(variantLabel(i.variant))}` : ''}</span></button>`).join('') || `<p>${T`Nič sa nenašlo.`}</p>`}</div>${list.length > S.shown ? `<p class="more"><button class="btn alt" data-act="more">${T`Zobraziť ďalšie (${list.length - S.shown})`}</button></p>` : ''}`,
  };
}
const chipOf = ([v, t]) => `<button type="button" class="chip" data-act="got-filter" data-v="${v}" aria-pressed="${only === v}">${t}</button>`;
export function pickbar() {
  let b = $('pickbar'); const show = S.tab === 'shared' && picked.size;
  if (!show) return b?.remove();
  if (!b) { b = Object.assign(document.createElement('div'), { id: 'pickbar' }); document.body.append(b); }
  put(b, `<span>${T`Vybrané:`} <b>${picked.size}</b></span><button class="btn" data-act="ask">${T`Napísať žiadosť`}</button>`);
}
function show(data, code, friend = null) { got = { ...data, code, friend }; picked = new Set(); only = ''; closeSheet(); go('shared'); }
export async function openHash() {
  const chat = location.hash.match(/^#c=([\w-]{8,60})$/)?.[1], inv = Chat.inviteCode(location.hash);
  if (chat || inv) history.replaceState(null, '', location.pathname + location.search);
  if (chat) { if (friends.has(chat)) { go('friends'); openTalk(chat); } return friends.has(chat); }
  if (inv) { try { await takeInvite(inv); return true; } catch (e) { toast(e.message); return false; } }
  const code = shareCode(location.hash); if (!code) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try { show(await decodeShare(code), code); } catch (e) { toast(e.message); }
  return true;
}

/* ---------- odoslanie ---------- */
async function pack() {
  const list = mine(opt.only).map(i => opt.price ? i : { ...i, price: null });
  if (!list.length) throw Object.assign(new Error(), { userText: opt.only === 'trade' ? T('Na výmenu zatiaľ nič nemáš. Označ to pri karte.') : T('Zbierka je zatiaľ prázdna.') });
  return encodeShare({ name: S.me.name || T('Zberateľ'), email: opt.email && isEmail(S.me.email) ? S.me.email : '', only: opt.only === 'trade' ? 'trade' : 'all', at: P.today(), list });
}
// Odkaz sa pripraví vopred: iPhone otvorí okno Zdieľať, len ak nasleduje hneď po klepnutí.
let ready = null, readyN = 0;
function prepare() { const n = ++readyN; ready = null; pack().then(c => { if (n === readyN) ready = { code: c, url: `${APP.url}#z=${c}` }; }, e => { if (n === readyN) ready = { error: e.userText ?? T('Odkaz sa nepodarilo pripraviť.') }; }); }
const intro = () => opt.only === 'trade' ? T('Pozri, čo ponúkam na výmenu:') : T('Pozri si moju zbierku:');
const mail = (to, subject, body) => { location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`; };
function shareSheet(friend = null) {
  const f = friend && friends.get(friend), all = mine('all'), trade = mine('trade');
  prepare();
  const radio = (v, t, l) => `<label class="opt"><span>${t}<small>${kusy(pieces(l))}, ${eur(sum(l))}</small></span><input type="radio" name="only" value="${v}" ${opt.only === v ? 'checked' : ''}></label>`;
  openSheet(`${head(f ? T`Poslať: ${esc(f.name)}` : T('Zdieľať zbierku'))}${f ? '' : strip()}
    <div style="margin-top:12px">${radio('all', T('Celú zbierku'), all)}${mine('product').length && mine('card').length ? radio('card', T('Iba karty'), mine('card')) + radio('product', T('Iba sealed produkty'), mine('product')) : ''}${radio('trade', T('Iba to, čo dávam na výmenu'), trade)}
    <label class="opt"><span>${T`Ukázať ceny`}</span><input type="checkbox" id="opt-price" ${opt.price ? 'checked' : ''}></label>
    <label class="opt"><span>${T`Priložiť môj e-mail`}<small>${isEmail(S.me.email) ? esc(S.me.email) : T('Najprv ho vyplň v profile')}</small></span><input type="checkbox" id="opt-email" ${opt.email && isEmail(S.me.email) ? 'checked' : ''} ${isEmail(S.me.email) ? '' : 'disabled'}></label></div>
    <div class="btns">${linked(f) ? `<button class="btn" data-act="share-chat" data-id="${esc(f.id)}">${icon('chat')}${T`Poslať do chatu`}</button>` : ''}${f?.email ? `<button class="btn ${linked(f) ? 'alt' : ''}" data-act="share-mail" data-id="${esc(f.id)}">${icon('mail')}${T`Poslať e-mailom`}</button>` : ''}${navigator.share ? `<button class="btn ${f?.email || linked(f) ? 'alt' : ''}" data-act="share-send">${icon('share')}${T`Poslať správou`}</button>` : ''}<button class="btn alt" data-act="share-copy">${icon('copy')}${T`Kopírovať odkaz`}</button></div>
    <p class="src">${T`Odkaz obsahuje dnešný stav zbierky. Uvidí ju každý, kto ho má, a odoslaný odkaz sa nedá zrušiť. Keď sa zbierka zmení, pošli nový.`}</p>`);
}
const need = () => { if (ready?.url) return ready.url; toast(ready?.error ?? T('Pripravujem odkaz, skús to o chvíľu')); return null; };
async function send(text, url) {
  try { await navigator.share(url ? { text, url } : { text }); return true; }
  catch (e) { if (e.name !== 'AbortError' && await copy([text, url].filter(Boolean).join('\n'))) toast(T('Skopírované, vlož to do správy')); return false; }
}

/* ---------- žiadosť ---------- */
const wanted = () => [...picked].map(k => got.list[k]).filter(Boolean);
function askText() {
  const d = draft, line = i => { const c = anyById(i.id); return `• ${c?.name ?? i.id}${c?.set ? ` (${setName(c)} ${c.localId})` : ''}${i.variant !== 'normal' && i.variant !== 'sealed' ? `, ${variantLabel(i.variant)}` : ''}${i.price != null ? T`, cca ${eur(i.price)}` : ''}`; };
  return `${d.kind === 'buy' ? T`Ahoj ${got.name}, chcem od teba kúpiť:` : T`Ahoj ${got.name}, mám záujem o výmenu za:`}\n${wanted().map(line).join('\n')}\n${d.offer ? `\n${d.kind === 'buy' ? T`Ponúkam: ${d.offer}` : T`Dám za to: ${d.offer}`}\n` : ''}${d.note ? `\n${d.note}\n` : ''}\n${S.me.name || ''}`.trim();
}
function askSheet() {
  draft ??= { kind: 'swap', offer: '', note: '' };
  const swap = draft.kind === 'swap', to = got.email || friends.get(got.friend)?.email || '';
  openSheet(`${head(T('Napísať žiadosť'), T`Komu: ${esc(got.name)}`)}
    <div class="seg" role="group" style="margin-top:12px">${[['swap', T('Výmena')], ['buy', T('Kúpa')]].map(([v, t]) => `<button data-act="ask-kind" data-v="${v}" aria-pressed="${draft.kind === v}">${t}</button>`).join('')}</div>
    <div class="found" style="margin-top:8px">${wanted().map(i => `<button tabindex="-1">${art(anyById(i.id) ?? { id: i.id, name: '?' })}</button>`).join('')}</div>
    <label class="l" for="ask-offer">${swap ? T('Čo za to ponúkaš?') : T('Koľko ponúkaš?')}</label><input id="ask-offer" class="field" maxlength="300" placeholder="${swap ? T('Napríklad: Charizard ex 199/165') : T('Napríklad: 25 €')}" value="${esc(draft.offer)}">
    <label class="l" for="ask-note">${T`Správa (nepovinná)`}</label><textarea id="ask-note" class="field" maxlength="1000">${esc(draft.note)}</textarea>
    <div class="btns">${linked(friends.get(got.friend)) ? `<button class="btn" data-act="ask-chat">${icon('chat')}${T`Poslať do chatu`}</button>` : ''}${navigator.share ? `<button class="btn ${linked(friends.get(got.friend)) ? 'alt' : ''}" data-act="ask-send">${icon('share')}${T`Poslať správou`}</button>` : ''}${to ? `<button class="btn alt" data-act="ask-mail" data-to="${esc(to)}">${icon('mail')}${T`E-mailom`}</button>` : ''}<button class="btn alt" data-act="ask-copy">${icon('copy')}${T`Kopírovať`}</button></div>
    <p class="src">${T`Dohoda je len medzi vami. Peniaze dopredu posielaj iba človeku, ktorého poznáš.`}</p>`);
}
document.addEventListener('input', e => { if (e.target.id === 'ask-offer') draft.offer = e.target.value.trim(); if (e.target.id === 'ask-note') draft.note = e.target.value.trim(); });
document.addEventListener('change', e => {
  const t = e.target;
  if (/^p-(msg|cards|tell)$/.test(t.id) && Chat.me) { Chat.setPrefs({ [t.id.slice(2)]: t.checked }).catch(err => toast(err.userText ?? T('Niečo sa nepodarilo. Skús to znova.'))); return; }
  if (t.name === 'only') opt.only = t.value; else if (t.id === 'opt-price') opt.price = t.checked; else if (t.id === 'opt-email') opt.email = t.checked; else return;
  prepare();
});

/* ---------- priatelia ---------- */
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
async function saveFriend(f) { friends.set(f.id, f); await db.put('friends', f); }
function editSheet(f = { id: '', name: '', email: '' }) {
  openSheet(`${head(f.id ? T('Upraviť priateľa') : T('Nový priateľ'))}<label class="l" for="f-name">${T`Meno alebo prezývka`}</label><input id="f-name" class="field" maxlength="40" autocomplete="off" value="${esc(f.name)}"><label class="l" for="f-email">${T`E-mail (nepovinný)`}</label><input id="f-email" class="field" type="email" inputmode="email" autocapitalize="off" autocorrect="off" autocomplete="off" maxlength="120" value="${esc(f.email)}"><div class="btns"><button class="btn" data-act="friend-ok" data-id="${esc(f.id)}">${T`Uložiť`}</button></div><p class="src">${T`Údaje zostanú len v tvojom telefóne. Priateľovi sa nič samo neposiela.`}</p>`);
}
function friendSheet(id) {
  const f = friends.get(id); if (!f) return;
  const chat = linked(f);
  openSheet(`${head(esc(f.name), esc(f.email))}<div class="btns" style="display:grid">${chat ? '' : Chat.me ? `<button class="btn" data-act="invite" data-id="${esc(id)}">${icon('chat')}${T`Pozvať do chatu`}</button>` : ''}${f.code ? `<button class="btn ${Chat.me ? 'alt' : ''}" data-act="friend-open" data-id="${esc(id)}">${T`Otvoriť zbierku z ${esc(f.at ? day(f.at) : '')}`}</button>` : ''}<button class="btn ${f.code || Chat.me ? 'alt' : ''}" data-act="friend-share" data-id="${esc(id)}">${icon('share')}${T`Poslať moju zbierku`}</button>${f.email ? `<button class="btn alt" data-act="friend-write" data-id="${esc(id)}">${icon('mail')}${T`Napísať e-mail`}</button>` : ''}<button class="btn alt" data-act="friend-edit" data-id="${esc(id)}">${T`Upraviť`}</button><button class="btn bad" data-act="friend-del" data-id="${esc(id)}">${chat ? T`Odstrániť a zablokovať` : T`Odstrániť`}</button></div>`);
}

/* ---------- chat ---------- */
let talk = null, shownMsgs = 60;   // priateľ, s ktorým je práve otvorený rozhovor
const chatHooks = {
  opened: () => $('chat').open && !document.hidden ? talk : null, busy: () => Scan.isOpen(),
  changed(id) { if (talk === id && $('chat').open) drawTalk(); if (S.tab === 'friends') render(); badge(); },
  arrived(f, p, kind) {
    this.changed(f.id);
    if (talk !== f.id || !$('chat').open) toast(`${f.name}: ${p.t === 'cards' ? `${T`Nové karty v Pullfoliu`} (${p.n})` : brief({ p }).slice(0, 80)}`);
  },
  shared: p => { try { return p.code ? { code: String(p.code), at: String(p.at ?? ''), pieces: +p.n || 0 } : {}; } catch { return {}; } },
};
export function badge() {
  const n = Chat.unread(), b = document.querySelector('#tabs [data-tab=friends]'); let i = b.querySelector('i');
  if (!n) i?.remove(); else { i ??= b.appendChild(document.createElement('i')); i.textContent = n > 99 ? '99+' : n; }
  (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch?.(() => {});
}
const sizeTalk = () => { const v = window.visualViewport; if (v && $('chat').open) { $('chat').style.height = `${v.height}px`; $('chat').style.top = `${v.offsetTop}px`; const l = $('c-list'); if (l.scrollHeight - l.scrollTop - l.clientHeight < 400) l.scrollTop = l.scrollHeight; } };
window.visualViewport?.addEventListener('resize', sizeTalk); window.visualViewport?.addEventListener('scroll', sizeTalk);
export function openTalk(id) {
  const f = friends.get(id); if (!linked(f)) return friendSheet(id);
  closeSheet(); if (talk !== id) { $('c-text').value = ''; shownMsgs = 60; } talk = id;
  put($('c-head'), `<button type="button" class="close" data-act="chat-close" aria-label="${T`Späť`}">${icon('back')}</button>${face(f.name)}<h2>${esc(f.name)}</h2><button type="button" class="close" data-act="friend" data-id="${esc(id)}" aria-label="${T`Možnosti`}">${icon('gear')}</button>`);
  if (!$('chat').open) $('chat').showModal(); drawTalk(true); sizeTalk(); grow();
  Chat.seen(f).then(() => { badge(); render(); });
}
function bubble(m, prev) {
  const d = new Date(m.at), cut = !prev || new Date(prev.at).toDateString() !== d.toDateString() ? `<p class="c-day">${d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}</p>` : '';
  const p = m.p, cards = (p.c ?? []).map(c => ({ id: String(c[0]), v: String(c[1]), n: +c[2] || 1, name: String(c[3] ?? '') }));
  const row = cards.length ? `<div class="found">${cards.map(c => `<button data-act="card" data-id="${esc(c.id)}" data-name="${esc(c.name)}" aria-label="${esc(c.name)}">${c.n > 1 ? `<span class="qty">${c.n}×</span>` : ''}${art(anyById(c.id) ?? { id: c.id, name: c.name })}</button>`).join('')}</div>` : '';
  if (p.t === 'joined') return `${cut}<p class="c-day">${m.s === 'no' ? T`Pozvánka už neplatí alebo ju niekto použil. Popros priateľa o novú.` : m.s === 'wait' ? T`Čaká sa na spojenie` : T`Ste prepojení. Správy vidíte iba vy dvaja.`}</p>`;
  const inside = p.t === 'text' ? `<p>${esc(p.x)}</p>${row}` : p.t === 'cards' ? `<b>${T`Nové karty v Pullfoliu`} (${+p.n || cards.length})</b>${row}`
    : p.t === 'share' ? `<b>${T`Zbierka`}: ${kusy(+p.n || 0)}</b><button class="btn alt" data-act="chat-open" data-id="${esc(m.id)}">${T`Pozrieť si ju`}</button>` : `<p>${T`Túto správu ukáže až novšia verzia appky.`}</p>`;
  const state = m.s === 'wait' ? T`Čaká na odoslanie` : m.s === 'no' ? `<button data-act="chat-again" data-id="${esc(m.id)}">${T`Nedoručené, skúsiť znova`}</button>` : d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
  return `${cut}<div class="c-msg ${m.me ? 'me' : ''} ${row ? 'wide' : ''}">${inside}<small class="${m.s === 'no' ? 'down' : ''}">${state}</small></div>`;
}
function drawTalk(jump = false) {
  const all = Chat.threads.get(talk) ?? [], list = all.slice(-shownMsgs), l = $('c-list'), end = jump || l.scrollHeight - l.scrollTop - l.clientHeight < 90, from = l.scrollHeight - l.scrollTop;
  put(l, `${all.length > list.length ? `<p class="more"><button class="btn alt" data-act="chat-older">${T`Staršie správy`}</button></p>` : ''}${list.map((m, i) => bubble(m, list[i - 1])).join('')}`);
  l.scrollTop = end ? l.scrollHeight : l.scrollHeight - from;
}
const grow = () => { const t = $('c-text'); t.style.height = 'auto'; t.style.height = `${Math.min(140, t.scrollHeight + 3)}px`; $('c-send').disabled = !t.value.trim(); };
document.addEventListener('input', e => { if (e.target.id === 'c-text') grow(); });
async function say(p) { const f = friends.get(talk); if (linked(f)) { await Chat.send(f, p); drawTalk(true); } }
$('c-form').addEventListener('submit', e => { e.preventDefault(); const t = $('c-text'), x = t.value.trim(); if (!x) return; t.value = ''; grow(); t.focus(); say({ t: 'text', x }).catch(err => { console.error(err); toast(T`Správu sa nepodarilo uložiť.`); }); });
$('c-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('c-form').requestSubmit(); } });
$('chat').addEventListener('close', () => { $('c-text').blur(); talk = null; render(); });
document.addEventListener('visibilitychange', () => { const f = !document.hidden && talk && friends.get(talk); if (f) Chat.seen(f).then(badge); });

// Zapnutie chatu: samostatne alebo rovno pri prijatí pozvánky.
let guest = null, guestCode = '', invited = '';
const needInstall = () => isIOS && !installed();
const sw = (id, title, text, on) => `<label class="opt"><span>${title}<small>${text}</small></span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
const switches = p => `${sw('p-msg', T`Upozorniť ma na nové správy`, '', p.msg)}${sw('p-cards', T`Upozorniť ma na nové karty priateľov`, T`Keď niekto z nich niečo pridá do svojho Pullfolia.`, p.cards)}${sw('p-tell', T`Dať priateľom vedieť o mojich nových kartách`, T`Po skenovaní im príde jedno upozornenie so zoznamom kariet.`, p.tell)}`;
function chatOnSheet() {
  const old = [...friends.values()].filter(f => !f.chat), same = guest && old.find(f => f.name.toLowerCase() === guest.name.toLowerCase());
  if (guest && needInstall()) return openSheet(`${head(T`${esc(guest.name)} ťa pozýva do chatu`)}<p style="margin-top:10px">${T`Na iPhone chat funguje v appke na ploche. Najprv si ju pridaj, potom v nej otvor Priatelia → Vložiť odkaz.`}</p><ol class="steps"><li>${T`Skopíruj pozvánku tlačidlom nižšie.`}</li><li>${T`V Safari klepni na Zdieľať a potom na Pridať na plochu.`}</li><li>${T`Otvor Cardarian z plochy a vlož pozvánku.`}</li></ol><div class="btns"><button class="btn" data-act="guest-copy">${icon('copy')}${T`Kopírovať pozvánku`}</button></div>`);
  openSheet(`${head(guest ? T`${esc(guest.name)} ťa pozýva do chatu` : T`Zapnúť chat`)}
    ${Chat.me ? '' : `<p style="margin-top:10px">${T`Správy sú zašifrované, prečítate si ich len vy dvaja. Písať ti môže iba človek, ktorého si pozveš alebo ktorého pozvánku prijmeš.`}</p>
    <label class="l" for="me-name">${T`Ako ťa majú vidieť priatelia?`}</label><input id="me-name" class="field" autocomplete="nickname" maxlength="40" placeholder="${T`Meno alebo prezývka`}" value="${esc(S.me.name)}">
    <div style="margin-top:14px">${switches({ msg: true, cards: true, tell: false })}</div>`}
    ${guest && old.length ? `<label class="l" for="g-who">${T`Uložiť ako`}</label><select id="g-who" class="field"><option value="">${T`Nový priateľ: ${esc(guest.name)}`}</option>${old.map(f => `<option value="${esc(f.id)}" ${f === same ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>` : ''}
    <div class="btns"><button class="btn" data-act="chat-go">${guest ? T`Prijať pozvánku` : T`Zapnúť chat`}</button></div>
    <p class="src">${T`Zapnutím súhlasíš s týmito dokumentmi: ${`<a href="#" data-act="legal" data-k="terms">${T`podmienky používania`}</a>`}, ${`<a href="#" data-act="legal" data-k="privacy">${T`ochrana súkromia`}</a>`}. Ak máš menej ako 16 rokov, zapni si ho spolu s rodičom.`}</p>`);
}
function chatSetSheet() {
  const state = Chat.allowed() ? '' : needInstall() ? `<p class="note">${T`Na iPhone chodia upozornenia len appke pridanej na plochu.`}</p>` : !Chat.pushable() ? `<p class="note">${T`Tento prehliadač upozornenia nepodporuje.`}</p>` : Notification.permission === 'denied' ? `<p class="note">${T`Upozornenia sú zakázané v nastaveniach telefónu. Povoľ ich tam pre Cardarian.`}</p>` : `<div class="btns"><button class="btn" data-act="push-ask">${icon('bell')}${T`Povoliť upozornenia`}</button></div>`;
  openSheet(`${head(T`Upozornenia a chat`)}${state}<div style="margin-top:12px">${switches(Chat.me.prefs)}</div><div class="links" style="margin-top:12px"><button data-act="chat-off" class="down">${T`Vypnúť chat a vymazať správy`}</button></div>`);
}
async function takeInvite(code) {
  const inv = Chat.readInvite(code);
  if (!Chat.available) throw Object.assign(new Error(), { message: T`Chat ešte nie je zapnutý.` });
  if (Chat.me && [...friends.values()].some(x => x.chat?.id === inv.id)) { const f = await Chat.accept(inv, null, S.me.name || T('Zberateľ')); render(); return openTalk(f.id); }
  guest = inv; guestCode = code; closeSheet(); go('friends'); chatOnSheet();
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.friend && friends.has(e.data.friend)) { if (Scan.isOpen()) return; go('friends'); openTalk(e.data.friend); } });

export const acts = {
  chat: b => openTalk(b.dataset.id), 'chat-close': () => $('chat').close(), 'chat-set': chatSetSheet,
  'chat-on'() { guest = null; chatOnSheet(); },
  async 'chat-go'(b) {
    const g = guest, name = Chat.me ? S.me.name : $('me-name').value.trim(), who = $('g-who')?.value;
    if (!Chat.me && !name) { $('me-name').focus(); return toast(T`Napíš, ako ťa majú priatelia vidieť`); }
    b.disabled = true;
    try {
      if (!Chat.me) {
        const prefs = { msg: $('p-msg').checked, cards: $('p-cards').checked, tell: $('p-tell').checked };
        // Povolenie si telefón vypýta len hneď po klepnutí, preto ide otázka pred spojením so serverom.
        const may = (prefs.msg || prefs.cards) && Chat.pushable() && Notification.permission === 'default' ? Notification.requestPermission().catch(() => {}) : null;
        await Chat.enable(prefs); if (!saved()) setLang(LANG); S.me.name = name; S.agreed = true; await db.setKV('me', S.me); await db.setKV('terms', { v: APP.terms, at: Date.now() });
        await may; if (Chat.allowed()) await Chat.askPush().catch(e => console.warn(e));
      }
      if (g) { const f = await Chat.accept(g, who, name || T('Zberateľ')); guest = null; render(); return openTalk(f.id); }
      closeSheet(); render(); toast(T`Chat je zapnutý. Pozvi prvého priateľa.`);
    } finally { b.disabled = false; }
  },
  'guest-copy': async () => toast(await copy(`${APP.url}#p=${guestCode}`) ? T('Pozvánka je skopírovaná') : T('Kopírovanie sa nepodarilo')),
  async invite(b) {
    b.disabled = true;
    try {
      const f = friends.get(b.dataset.id), url = await Chat.invite(f?.id, S.me.name || T('Zberateľ')); invited = url;
      openSheet(`${head(f ? T`Pozvať: ${esc(f.name)}` : T`Pozvať do chatu`)}<p style="margin-top:10px">${f ? T`Pozvánka platí 7 dní a prijať ju môže jeden človek.` : T`Pozvánka platí 7 dní a prijať ju môže najviac 10 ľudí. Posielaj ju len tým, ktorých poznáš.`}</p><div class="btns">${navigator.share ? `<button class="btn" data-act="invite-send">${icon('share')}${T`Poslať pozvánku`}</button>` : ''}<button class="btn ${navigator.share ? 'alt' : ''}" data-act="invite-copy">${icon('copy')}${T`Kopírovať`}</button></div>`);
    } finally { b.disabled = false; }
  },
  async 'invite-send'() { if (await send(T`Pridaj sa ku mne v Cardariane, môžeme si písať a vymieňať karty:`, invited)) closeSheet(); },
  'invite-copy': async () => toast(await copy(invited) ? T('Pozvánka je skopírovaná') : T('Kopírovanie sa nepodarilo')),
  'chat-older'() { shownMsgs += 100; drawTalk(); }, 'chat-again': b => Chat.again(b.dataset.id),
  async 'chat-open'(b) { const m = Chat.threads.get(talk)?.find(x => x.id === b.dataset.id), f = friends.get(talk); if (!m) return; const d = await decodeShare(String(m.p.code)); $('chat').close(); m.me ? show(d, m.p.code) : show({ ...d, name: f.name }, m.p.code, f.id); },
  'chat-plus'() { shareSheet(talk); },
  async 'share-chat'(b) { const u = need(), f = friends.get(b.dataset.id); if (!u || !linked(f)) return; if (ready.code.length > 65000) return toast(T('Zbierka je na chat priveľká. Pošli ju odkazom.')); await Chat.send(f, { t: 'share', code: ready.code, at: P.today(), n: pieces(mine(opt.only)) }); openTalk(f.id); },
  async 'ask-chat'() { const f = friends.get(got.friend); if (!linked(f)) return; await Chat.send(f, { t: 'text', x: askText(), c: wanted().slice(0, 40).map(i => [i.id, i.variant, i.qty, anyById(i.id)?.name ?? '']) }); draft = null; picked = new Set(); openTalk(f.id); },
  async 'push-ask'() { if (!await Chat.askPush()) toast(T`Upozornenia zostali vypnuté`); else toast(T`Upozornenia sú zapnuté`); chatSetSheet(); },
  async 'chat-off'() {
    if (!await ask({ title: T`Vypnúť chat?`, text: T`Správy zmiznú z telefónu aj zo servera a priatelia ti už nenapíšu. Zbierka zostane.`, yes: T`Vypnúť`, no: T`Nechať` })) return;
    await Chat.disable(); closeSheet(); badge(); render(); toast(T`Chat je vypnutý`);
  },
  'share-sheet': () => shareSheet(),
  async 'share-send'() { const u = need(); if (u && await send(intro(), u)) closeSheet(); },
  async 'share-copy'() { const u = need(); if (u) toast(await copy(u) ? T('Odkaz je skopírovaný') : T('Kopírovanie sa nepodarilo')); },
  'share-mail'(b) { const u = need(), f = friends.get(b.dataset.id); if (u && f) mail(f.email, S.me.name ? T`${S.me.name}: zbierka kariet` : T`Moja zbierka kariet`, `${T`Ahoj ${f.name},`}\n\n${intro()}\n${u}\n\n${S.me.name}`); },
  friend: b => friendSheet(b.dataset.id),
  'friend-edit': b => editSheet(friends.get(b.dataset.id)),
  async 'friend-ok'(b) {
    const name = $('f-name').value.trim(), email = $('f-email').value.trim();
    if (!name) { $('f-name').focus(); return toast(T('Napíš meno priateľa')); }
    if (email && !isEmail(email)) { $('f-email').focus(); return toast(T('Skontroluj e-mail, niečo v ňom chýba')); }
    await saveFriend({ ...(friends.get(b.dataset.id) ?? { id: uid() }), name, email }); closeSheet(); render(); toast(T('Priateľ je uložený'));
  },
  async 'friend-del'(b) { if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = T('Klepni znova na odstránenie'); return; } const f = friends.get(b.dataset.id); if ($('chat').open) $('chat').close(); friends.delete(f.id); await db.del('friends', f.id); await Chat.remove(f); closeSheet(); badge(); render(); },
  async 'friend-open'(b) { const f = friends.get(b.dataset.id); show({ ...await decodeShare(f.code), name: f.name }, f.code, f.id); },
  'friend-share': b => shareSheet(b.dataset.id),
  'friend-write'(b) { const f = friends.get(b.dataset.id); mail(f.email, T('Karty'), `${T`Ahoj ${f.name},`}\n\n`); },
  async 'friend-save'() {
    const same = [...friends.values()].find(f => (got.email && f.email.toLowerCase() === got.email.toLowerCase()) || f.name.toLowerCase() === got.name.toLowerCase());
    const f = { ...(same ?? { id: uid(), name: got.name, email: got.email }), code: got.code, at: got.at, pieces: pieces(got.list) };
    f.email ||= got.email; await saveFriend(f); got.friend = f.id; render(); toast(same ? T`Zbierka priateľa ${f.name} je aktualizovaná` : T`${f.name} je medzi priateľmi`);
  },
  paste() { openSheet(`${head(T('Vložiť odkaz'))}<label class="l" for="paste-in">${T`Odkaz od priateľa`}</label><textarea id="paste-in" class="field" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…"></textarea><div class="btns"><button class="btn" data-act="paste-ok">${T`Otvoriť`}</button></div>`); $('paste-in').focus(); },
  async 'paste-ok'() { const inv = Chat.inviteCode($('paste-in').value); if (inv) { try { await takeInvite(inv); } catch (e) { toast(e.message); } return; } const code = shareCode($('paste-in').value); if (!code) return toast(T('V texte nie je odkaz na zbierku')); try { show(await decodeShare(code), code); } catch (e) { toast(e.message); } },
  'copy-got': async () => toast(await copy(`${APP.url}#z=${got.code}`) ? T('Odkaz je skopírovaný') : T('Kopírovanie sa nepodarilo')),
  'got-filter'(b) { only = b.dataset.v; S.shown = 60; render(); },
  want(b) { const k = +b.dataset.k; if (!picked.delete(k)) picked.add(k); b.setAttribute('aria-pressed', picked.has(k)); pickbar(); },
  ask: askSheet, 'ask-kind'(b) { draft.kind = b.dataset.v; askSheet(); },
  async 'ask-send'() { if (await send(askText())) closeSheet(); },
  'ask-mail': b => mail(b.dataset.to, draft.kind === 'buy' ? T('Mám záujem o kúpu kariet') : T('Mám záujem o výmenu kariet'), askText()),
  async 'ask-copy'() { toast(await copy(askText()) ? T('Žiadosť je skopírovaná') : T('Kopírovanie sa nepodarilo')); },
};
