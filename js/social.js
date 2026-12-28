// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Priatelia, zdieľanie zbierky odkazom a žiadosti o výmenu. Bez servera: posiela sa cez poštu alebo správy v telefóne.
import * as P from './portfolio.js';
import * as db from './store.js';
import * as Products from './products.js';
import { encodeShare, decodeShare, shareCode, isEmail } from './share.js';
import { makeSearch } from './match.js';
import { variantLabel } from './prices.js';
import { APP } from './config.js';
import { S, go, render, anyById, setName } from './app.js';
import { $, esc, eur, karty, produkty, kusy, day, icon, art, toast, openSheet, closeSheet, head, copy, installed, put } from './ui.js';

const friends = new Map();
let got = null, picked = new Set(), only = '', opt = { only: 'all', price: true, email: false }, draft = null;
export async function load() { friends.clear(); for (const f of await db.all('friends')) friends.set(f.id, f); }
const face = n => `<span class="face" aria-hidden="true">${esc([...n][0]?.toUpperCase() ?? '?')}</span>`;
const mine = o => [...P.items.values()].map(i => ({ id: i.cardId, variant: i.variant, qty: o === 'trade' ? i.trade ?? 0 : i.qty, trade: !!i.trade, price: P.price(i.cardId, i.variant)?.eur ?? null })).filter(i => i.qty > 0);
const sum = l => l.reduce((s, i) => s + (i.price ?? 0) * i.qty, 0), pieces = l => l.reduce((s, i) => s + i.qty, 0);

/* ---------- obrazovka Priatelia ---------- */
export const friendsView = () => ({
  key: 'friends', find: null, filters: '',
  top: '<div class="bar"><h1>Priatelia</h1></div>',
  body: `<section class="panel"><h2>Ukáž svoju zbierku</h2><p>Pošli priateľom odkaz. Uvidia, čo máš, a môžu ti napísať o výmenu.</p><div class="btns"><button class="btn" data-act="share-sheet">${icon('share')}Zdieľať zbierku</button></div></section>
    <section class="panel"><div class="bar"><h2>Moji priatelia</h2><button class="icon" data-act="friend-edit" style="background:var(--fill)">${icon('plus')}Pridať</button></div>
      ${[...friends.values()].sort((a, b) => a.name.localeCompare(b.name)).map(f => `<button class="friend" data-act="friend" data-id="${esc(f.id)}">${face(f.name)}<span><b>${esc(f.name)}</b><small>${f.code ? `Zbierka z ${esc(f.at ? day(f.at) : '')}, ${kusy(f.pieces ?? 0)}` : esc(f.email || 'Zatiaľ bez zbierky')}</small></span>${icon('next')}</button>`).join('') || '<p style="color:var(--soft)">Pridaj priateľa menom a e-mailom. Zbierku mu potom pošleš na jedno klepnutie.</p>'}</section>
    <section class="panel"><h2>Dostal si odkaz?</h2><p>Vlož ho sem a zbierku si ulož k priateľovi.</p><div class="btns"><button class="btn alt" data-act="paste">Vložiť odkaz</button></div></section>`,
});

/* ---------- prijatá zbierka ---------- */
export function sharedView() {
  const g = got; if (!g) return friendsView();
  const own = new Set([...P.items.values()].map(i => i.cardId)), w = makeSearch.words(S.q);
  const rows = g.list.map((i, k) => { const c = anyById(i.id); return { ...i, k, c: c ?? { id: i.id, name: i.id.replace(/^p:/, 'Produkt ') }, name: `${c?.name ?? i.id} ${setName(c)} ${c?.localId ?? ''}`, price: i.price ?? (Products.isProduct(i.id) ? Products.price(i.id)?.eur ?? null : null) }; });
  const list = rows.filter(i => (only !== 'trade' || i.trade) && (only !== 'new' || !own.has(i.id)) && makeSearch.test(w, i.name)).sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  const cards = rows.filter(i => !Products.isProduct(i.id)), prods = rows.filter(i => Products.isProduct(i.id)), saved = g.friend && friends.get(g.friend);
  const chips = [['', 'Všetko'], ['trade', 'Na výmenu'], ['new', 'Čo nemám']];
  return {
    key: 'shared', find: 'Hľadať v tejto zbierke',
    top: `<div class="bar"><button class="icon" data-act="tab" data-tab="friends">${icon('back')}Priatelia</button>${saved ? '' : '<button class="icon" data-act="friend-save">Uložiť si ju</button>'}</div><div class="foil"><div><p class="lab">${g.only === 'trade' ? 'Na výmenu ponúka' : 'Zbierka'}${g.at ? `, stav z ${day(g.at)}` : ''}</p><p class="total" style="font-size:clamp(32px,10vw,46px);white-space:normal">${esc(g.name)}</p><p class="delta">${[cards.length && karty(pieces(cards)), prods.length && produkty(pieces(prods))].filter(Boolean).join(', ')}${sum(rows) ? `, <b>${eur(sum(rows))}</b>` : ''}</p></div></div>${installed() || saved ? '' : `<p class="note">Prezeráš si cudziu zbierku. ${P.items.size ? '' : `Vlastnú si založíš v karte Zbierka. `}Ak máš aplikáciu na ploche, skopíruj do nej odkaz cez Priatelia → Vložiť odkaz.</p><div class="btns" style="margin-top:8px"><button class="btn alt" data-act="copy-got">${icon('copy')}Kopírovať odkaz</button></div>`}`,
    filters: g.only === 'trade' ? chips.filter(c => c[0] !== 'trade').map(chipOf).join('') : chips.map(chipOf).join(''),
    body: `<p class="note">Klepni na to, čo ťa zaujíma, a napíš žiadosť.</p><div class="binder">${list.slice(0, S.shown).map(i => `<button class="slot" data-act="want" data-k="${i.k}" aria-pressed="${picked.has(i.k)}">${i.qty > 1 ? `<span class="qty">${i.qty}×</span>` : ''}${i.trade ? `<span class="tag" aria-label="Na výmenu">${icon('swap')}</span>` : ''}${art(i.c)}${i.price != null ? `<span class="p">${eur(i.price)}</span>` : ''}<span class="n">${esc(i.c.name)}${i.variant !== 'normal' && i.variant !== 'sealed' ? `, ${esc(variantLabel(i.variant))}` : ''}</span></button>`).join('') || '<p>Nič sa nenašlo.</p>'}</div>${list.length > S.shown ? `<p class="more"><button class="btn alt" data-act="more">Zobraziť ďalšie (${list.length - S.shown})</button></p>` : ''}`,
  };
}
const chipOf = ([v, t]) => `<button type="button" class="chip" data-act="got-filter" data-v="${v}" aria-pressed="${only === v}">${t}</button>`;
export function pickbar() {
  let b = $('pickbar'); const show = S.tab === 'shared' && picked.size;
  if (!show) return b?.remove();
  if (!b) { b = Object.assign(document.createElement('div'), { id: 'pickbar' }); document.body.append(b); }
  put(b, `<span>Vybrané: <b>${picked.size}</b></span><button class="btn" data-act="ask">Napísať žiadosť</button>`);
}
function show(data, code, friend = null) { got = { ...data, code, friend }; picked = new Set(); only = ''; closeSheet(); go('shared'); }
export async function openHash() {
  const code = shareCode(location.hash); if (!code) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try { show(await decodeShare(code), code); } catch (e) { toast(e.message); }
  return true;
}

/* ---------- odoslanie ---------- */
async function link() {
  const list = mine(opt.only).map(i => opt.price ? i : { ...i, price: null });
  if (!list.length) throw Object.assign(new Error(), { userText: opt.only === 'trade' ? 'Na výmenu zatiaľ nič nemáš. Označ to pri karte.' : 'Zbierka je zatiaľ prázdna.' });
  return `${APP.url}#z=${await encodeShare({ name: S.me.name || 'Zberateľ', email: opt.email && isEmail(S.me.email) ? S.me.email : '', only: opt.only, at: P.today(), list })}`;
}
// Odkaz sa pripraví vopred: iPhone otvorí okno Zdieľať, len ak nasleduje hneď po klepnutí.
let ready = null, readyN = 0;
function prepare() { const n = ++readyN; ready = null; link().then(u => { if (n === readyN) ready = { url: u }; }, e => { if (n === readyN) ready = { error: e.userText ?? 'Odkaz sa nepodarilo pripraviť.' }; }); }
const intro = () => opt.only === 'trade' ? 'Pozri, čo ponúkam na výmenu:' : 'Pozri si moju zbierku:';
const mail = (to, subject, body) => { location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`; };
function shareSheet(friend = null) {
  const f = friend && friends.get(friend), all = mine('all'), trade = mine('trade');
  prepare();
  const radio = (v, t, l) => `<label class="opt"><span>${t}<small>${kusy(pieces(l))}, ${eur(sum(l))}</small></span><input type="radio" name="only" value="${v}" ${opt.only === v ? 'checked' : ''}></label>`;
  openSheet(`${head(f ? `Poslať: ${esc(f.name)}` : 'Zdieľať zbierku')}
    <div style="margin-top:12px">${radio('all', 'Celú zbierku', all)}${radio('trade', 'Iba to, čo dávam na výmenu', trade)}
    <label class="opt"><span>Ukázať ceny</span><input type="checkbox" id="opt-price" ${opt.price ? 'checked' : ''}></label>
    <label class="opt"><span>Priložiť môj e-mail<small>${isEmail(S.me.email) ? esc(S.me.email) : 'Najprv ho vyplň v časti Viac'}</small></span><input type="checkbox" id="opt-email" ${opt.email && isEmail(S.me.email) ? 'checked' : ''} ${isEmail(S.me.email) ? '' : 'disabled'}></label></div>
    <div class="btns">${f?.email ? `<button class="btn" data-act="share-mail" data-id="${esc(f.id)}">${icon('mail')}Poslať e-mailom</button>` : ''}${navigator.share ? `<button class="btn ${f?.email ? 'alt' : ''}" data-act="share-send">${icon('share')}Poslať správou</button>` : ''}<button class="btn alt" data-act="share-copy">${icon('copy')}Kopírovať odkaz</button></div>
    <p class="src">Odkaz obsahuje dnešný stav zbierky. Uvidí ju každý, kto ho má, a odoslaný odkaz sa nedá zrušiť. Keď sa zbierka zmení, pošli nový.</p>`);
}
const need = () => { if (ready?.url) return ready.url; toast(ready?.error ?? 'Pripravujem odkaz, skús to o chvíľu'); return null; };
async function send(text, url) {
  try { await navigator.share(url ? { text, url } : { text }); return true; }
  catch (e) { if (e.name !== 'AbortError' && await copy([text, url].filter(Boolean).join('\n'))) toast('Skopírované, vlož to do správy'); return false; }
}

/* ---------- žiadosť ---------- */
const wanted = () => [...picked].map(k => got.list[k]).filter(Boolean);
function askText() {
  const d = draft, line = i => { const c = anyById(i.id); return `• ${c?.name ?? i.id}${c?.set ? ` (${setName(c)} ${c.localId})` : ''}${i.variant !== 'normal' && i.variant !== 'sealed' ? `, ${variantLabel(i.variant)}` : ''}${i.price != null ? `, cca ${eur(i.price)}` : ''}`; };
  return `Ahoj ${got.name}, ${d.kind === 'buy' ? 'chcem od teba kúpiť' : 'mám záujem o výmenu za'}:\n${wanted().map(line).join('\n')}\n${d.offer ? `\n${d.kind === 'buy' ? 'Ponúkam' : 'Dám za to'}: ${d.offer}\n` : ''}${d.note ? `\n${d.note}\n` : ''}\n${S.me.name || ''}`.trim();
}
function askSheet() {
  draft ??= { kind: 'swap', offer: '', note: '' };
  const swap = draft.kind === 'swap', to = got.email || friends.get(got.friend)?.email || '';
  openSheet(`${head('Napísať žiadosť', `Komu: ${esc(got.name)}`)}
    <div class="seg" role="group" style="margin-top:12px">${[['swap', 'Výmena'], ['buy', 'Kúpa']].map(([v, t]) => `<button data-act="ask-kind" data-v="${v}" aria-pressed="${draft.kind === v}">${t}</button>`).join('')}</div>
    <div class="found" style="margin-top:8px">${wanted().map(i => `<button tabindex="-1">${art(anyById(i.id) ?? { id: i.id, name: '?' })}</button>`).join('')}</div>
    <label class="l" for="ask-offer">${swap ? 'Čo za to ponúkaš?' : 'Koľko ponúkaš?'}</label><input id="ask-offer" class="field" maxlength="300" placeholder="${swap ? 'Napríklad: Charizard ex 199/165' : 'Napríklad: 25 €'}" value="${esc(draft.offer)}">
    <label class="l" for="ask-note">Správa (nepovinná)</label><textarea id="ask-note" class="field" maxlength="1000">${esc(draft.note)}</textarea>
    <div class="btns">${navigator.share ? `<button class="btn" data-act="ask-send">${icon('share')}Poslať správou</button>` : ''}${to ? `<button class="btn alt" data-act="ask-mail" data-to="${esc(to)}">${icon('mail')}E-mailom</button>` : ''}<button class="btn alt" data-act="ask-copy">${icon('copy')}Kopírovať</button></div>
    <p class="src">Dohoda je len medzi vami. Peniaze dopredu posielaj iba človeku, ktorého poznáš.</p>`);
}
document.addEventListener('input', e => { if (e.target.id === 'ask-offer') draft.offer = e.target.value.trim(); if (e.target.id === 'ask-note') draft.note = e.target.value.trim(); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'only') opt.only = t.value; else if (t.id === 'opt-price') opt.price = t.checked; else if (t.id === 'opt-email') opt.email = t.checked; else return;
  prepare();
});

/* ---------- priatelia ---------- */
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
async function saveFriend(f) { friends.set(f.id, f); await db.put('friends', f); }
function editSheet(f = { id: '', name: '', email: '' }) {
  openSheet(`${head(f.id ? 'Upraviť priateľa' : 'Nový priateľ')}<label class="l" for="f-name">Meno alebo prezývka</label><input id="f-name" class="field" maxlength="40" autocomplete="off" value="${esc(f.name)}"><label class="l" for="f-email">E-mail (nepovinný)</label><input id="f-email" class="field" type="email" inputmode="email" autocapitalize="off" autocorrect="off" autocomplete="off" maxlength="120" value="${esc(f.email)}"><div class="btns"><button class="btn" data-act="friend-ok" data-id="${esc(f.id)}">Uložiť</button></div><p class="src">Údaje zostanú len v tvojom telefóne. Priateľovi sa nič samo neposiela.</p>`);
}
function friendSheet(id) {
  const f = friends.get(id); if (!f) return;
  openSheet(`${head(esc(f.name), esc(f.email))}<div class="btns" style="display:grid">${f.code ? `<button class="btn" data-act="friend-open" data-id="${esc(id)}">Otvoriť zbierku z ${esc(f.at ? day(f.at) : '')}</button>` : ''}<button class="btn ${f.code ? 'alt' : ''}" data-act="friend-share" data-id="${esc(id)}">${icon('share')}Poslať moju zbierku</button>${f.email ? `<button class="btn alt" data-act="friend-write" data-id="${esc(id)}">${icon('mail')}Napísať e-mail</button>` : ''}<button class="btn alt" data-act="friend-edit" data-id="${esc(id)}">Upraviť</button><button class="btn bad" data-act="friend-del" data-id="${esc(id)}">Odstrániť</button></div>`);
}

export const acts = {
  'share-sheet': () => shareSheet(),
  async 'share-send'() { const u = need(); if (u && await send(intro(), u)) closeSheet(); },
  async 'share-copy'() { const u = need(); if (u) toast(await copy(u) ? 'Odkaz je skopírovaný' : 'Kopírovanie sa nepodarilo'); },
  'share-mail'(b) { const u = need(), f = friends.get(b.dataset.id); if (u && f) mail(f.email, `${S.me.name || 'Moja'}: zbierka kariet`, `Ahoj ${f.name},\n\n${intro()}\n${u}\n\n${S.me.name}`); },
  friend: b => friendSheet(b.dataset.id),
  'friend-edit': b => editSheet(friends.get(b.dataset.id)),
  async 'friend-ok'(b) {
    const name = $('f-name').value.trim(), email = $('f-email').value.trim();
    if (!name) { $('f-name').focus(); return toast('Napíš meno priateľa'); }
    if (email && !isEmail(email)) { $('f-email').focus(); return toast('Skontroluj e-mail, niečo v ňom chýba'); }
    await saveFriend({ ...(friends.get(b.dataset.id) ?? { id: uid() }), name, email }); closeSheet(); render(); toast('Priateľ je uložený');
  },
  async 'friend-del'(b) { if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Klepni znova na odstránenie'; return; } friends.delete(b.dataset.id); await db.del('friends', b.dataset.id); closeSheet(); render(); },
  async 'friend-open'(b) { const f = friends.get(b.dataset.id); show({ ...await decodeShare(f.code), name: f.name }, f.code, f.id); },
  'friend-share': b => shareSheet(b.dataset.id),
  'friend-write'(b) { const f = friends.get(b.dataset.id); mail(f.email, 'Karty', `Ahoj ${f.name},\n\n`); },
  async 'friend-save'() {
    const same = [...friends.values()].find(f => (got.email && f.email.toLowerCase() === got.email.toLowerCase()) || f.name.toLowerCase() === got.name.toLowerCase());
    const f = { ...(same ?? { id: uid(), name: got.name, email: got.email }), code: got.code, at: got.at, pieces: pieces(got.list) };
    f.email ||= got.email; await saveFriend(f); got.friend = f.id; render(); toast(same ? `Zbierka priateľa ${f.name} je aktualizovaná` : `${f.name} je medzi priateľmi`);
  },
  paste() { openSheet(`${head('Vložiť odkaz')}<label class="l" for="paste-in">Odkaz od priateľa</label><textarea id="paste-in" class="field" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…#z=…"></textarea><div class="btns"><button class="btn" data-act="paste-ok">Otvoriť zbierku</button></div>`); $('paste-in').focus(); },
  async 'paste-ok'() { const code = shareCode($('paste-in').value); if (!code) return toast('V texte nie je odkaz na zbierku'); try { show(await decodeShare(code), code); } catch (e) { toast(e.message); } },
  'copy-got': async () => toast(await copy(`${APP.url}#z=${got.code}`) ? 'Odkaz je skopírovaný' : 'Kopírovanie sa nepodarilo'),
  'got-filter'(b) { only = b.dataset.v; S.shown = 60; render(); },
  want(b) { const k = +b.dataset.k; if (!picked.delete(k)) picked.add(k); b.setAttribute('aria-pressed', picked.has(k)); pickbar(); },
  ask: askSheet, 'ask-kind'(b) { draft.kind = b.dataset.v; askSheet(); },
  async 'ask-send'() { if (await send(askText())) closeSheet(); },
  'ask-mail': b => mail(b.dataset.to, draft.kind === 'buy' ? 'Mám záujem o kúpu kariet' : 'Mám záujem o výmenu kariet', askText()),
  async 'ask-copy'() { toast(await copy(askText()) ? 'Žiadosť je skopírovaná' : 'Kopírovanie sa nepodarilo'); },
};
