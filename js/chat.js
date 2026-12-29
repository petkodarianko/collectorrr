// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Chat medzi priateľmi: spojenie so serverom, odosielanie, prijímanie a upozornenia. Obrazovky sú v social.js.
import './sealed.js';
import * as db from './store.js';
import { SERVER, APP } from './config.js';
import { T } from './i18n.js';

const { make, seal, open, print, random, b64, un64 } = globalThis.Sealed;
const WEEK = 7 * 864e5;
export const available = !!SERVER;
export let me = null;                 // { id, secret, pub, key, after, epoch, invites, prefs: { msg, cards, tell } } alebo null, ak chat nie je zapnutý
export const threads = new Map();     // priateľ -> správy zoradené podľa času: { id, friend, me, at, kind, p, s }
let friends = new Map(), ui = { changed() {}, arrived() {}, opened: () => null }, ws = null, dial = 0, wait = 2000, retry = 0, alive = 0, vapid = null, serverPush, work = Promise.resolve();

const save = () => db.setKV('chat', me);
const byChat = id => [...friends.values()].find(f => f.chat?.id === id);
const fail = text => Object.assign(new Error(text), { userText: text });
async function api(method, path, body) {
  let r; try { r = await fetch(`${SERVER}/api/${path}`, { method, headers: { Authorization: `Bearer ${me.secret}` }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(25000) }); }
  catch { throw Object.assign(fail(T('Bez internetu to nejde. Skús to znova, keď budeš online.')), { status: 0 }); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(fail(T('Server neodpovedá správne. Skús to o chvíľu.')), { status: r.status });
  return data;
}
function keep(m) {
  const list = threads.get(m.friend) ?? []; if (!threads.has(m.friend)) threads.set(m.friend, list);
  const i = list.findIndex(x => x.id === m.id); if (i >= 0) list[i] = m; else list.push(m);
  list.sort((a, b) => a.at - b.at); return db.put('msgs', m);
}
const saveFriend = f => { friends.set(f.id, f); return db.put('friends', f); };

/* ---------- štart a spojenie ---------- */
export async function load(map, hooks) {
  friends = map; if (hooks) ui = hooks; threads.clear();
  for (const m of (await db.all('msgs')).sort((a, b) => a.at - b.at)) { if (!threads.has(m.friend)) threads.set(m.friend, []); threads.get(m.friend).push(m); }
  me = available ? await db.getKV('chat') ?? null : null;
  news = new Map((await db.getKV('news') ?? []).map(x => [x.k, x]));
  drop(); connect();
}
export async function enable(prefs) {
  if (!available) throw fail(T('Chat ešte nie je zapnutý.'));
  if (me) return;
  me = { ...await make(), after: 0, epoch: null, invites: [], prefs: { msg: true, cards: true, tell: false, ...prefs } };
  try { await sync(); } catch (e) { me = null; throw e; }
  await save(); connect();
}
// Vymaže schránku na serveri aj históriu v telefóne.
export async function disable() {
  if (!me) return;
  await api('DELETE', 'me'); await (await subscription())?.unsubscribe().catch(() => {});
  drop(); me = null; await db.del('kv', 'chat'); await db.clear('msgs'); threads.clear();
  for (const f of friends.values()) if (f.chat) { delete f.chat; f.unread = 0; await saveFriend(f); }
}
function drop() { dial++; clearTimeout(retry); clearInterval(alive); const w = ws; ws = null; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
export function connect() {
  if (!me || ws || document.hidden) return;
  clearTimeout(retry);
  const n = ++dial;
  api('POST', 'ticket').then(({ ticket }) => { if (n === dial && me && !ws && !document.hidden) live(ticket); }).catch(() => { if (n === dial) redial(); });
}
const redial = () => { clearTimeout(retry); retry = setTimeout(connect, wait); wait = Math.min(wait * 2, 60000); };
function live(ticket) {
  const w = ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/api/live`, ['cardarian', `${me.id}.${ticket}`]); let heard = Date.now();
  w.onopen = () => { heard = Date.now(); sync().then(() => { wait = 2000; }, e => { w.close(); throw e; }).then(flush).then(() => sendNews()).then(renewPush).catch(e => console.warn(e.message)); clearInterval(alive); alive = setInterval(() => { if (Date.now() - heard > 75000) w.close(); else w.send('ping'); }, 30000); };
  w.onmessage = ({ data }) => { heard = Date.now(); if (data === 'pong') return; let m; try { m = JSON.parse(data); } catch { return; } queue(async () => { if (m.seq > me.after + 1) await pull(); else await take(m); if (!document.hidden && ws === w) w.send(`ok ${m.seq}`); }); };
  w.onclose = () => { if (ws !== w) return; ws = null; clearInterval(alive); redial(); };
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { sendNews(true).catch(() => {}); drop(); } else { wait = 2000; connect(); } });
addEventListener('online', () => { wait = 2000; if (!ws) connect(); });

/* ---------- prijímanie ---------- */
const queue = job => work = work.then(() => me && job()).catch(e => console.warn(e));
export const sync = () => { const p = work.then(() => me && pull()); work = p.catch(() => {}); return p; };
async function pull() {
  for (;;) {
    const r = await api('GET', `inbox?after=${me.after}`);
    vapid = r.vapid; serverPush = r.push;
    if (me.gone?.length) { await api('PUT', 'friends', { remove: me.gone }); me.gone = []; await save(); }
    if (r.epoch !== me.epoch) {   // nová alebo vyprázdnená schránka: nahlás jej priateľov a čítaj od začiatku
      // Pozvánky sa neobnovujú, inak by ožili aj staré. Schránka sa označí za hotovú až po úspešnom zápise priateľov.
      const again = me.after > 0, ids = [...friends.values()].filter(f => f.chat).map(f => f.chat.id);
      if (ids.length) await api('PUT', 'friends', { add: ids });
      me.epoch = r.epoch; me.after = 0;
      if (again) continue;
    }
    for (const m of r.msgs) await take(m);
    if (!r.more) return;
  }
}
// Prijatá správa sa uloží len v známom tvare, aby chybná alebo upravená appka priateľa nič nepokazila.
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
export function clean(p) {
  const c = (Array.isArray(p?.c) ? p.c : []).filter(x => Array.isArray(x) && str(x[0], 60)).slice(0, 40).map(x => [str(x[0], 60), str(x[1], 40) || 'normal', Math.min(9999, Math.max(1, Math.trunc(+x[2]) || 1)), str(x[3], 90)]);
  if (typeof p?.t !== 'string') return null;
  if (p.t === 'text') return str(p.x, 2e4).trim() ? { t: 'text', x: str(p.x, 2e4), ...(c.length ? { c } : {}) } : null;
  if (p.t === 'cards') return c.length ? { t: 'cards', n: Math.max(c.length, Math.min(99999, Math.trunc(+p.n) || 0)), c } : null;
  if (p.t === 'share') return /^[\w-]{1,70000}$/.test(p.code) ? { t: 'share', code: p.code, at: /^\d{4}-\d\d-\d\d$/.test(p.at) ? p.at : '', n: Math.max(0, Math.trunc(+p.n) || 0) } : null;
  return { t: 'new' };
}
async function take(m) {
  if (m.seq <= me.after) return;
  if (me.gone?.includes(m.sender)) { me.after = m.seq; return save(); }
  let f = byChat(m.sender), p = null;
  try {
    if (m.kind === 'hello') {
      const [pub, h, ct] = m.body.split('.'), i = me.invites.find(x => x.h === h);
      const hi = i && await open(me, { id: m.sender, pub }, m.mid, ct, i.t);
      if (hi) {
        const old = f ?? friends.get(i.friend) ?? { id: crypto.randomUUID(), name: String(hi.n ?? '').slice(0, 40) || T('Zberateľ'), email: '' };
        f = { ...old, chat: { id: m.sender, pub } }; await saveFriend(f); p = { t: 'joined' };
        if (i.friend) me.invites = me.invites.filter(x => x !== i);
      } else if (!f) (me.gone ??= []).push(m.sender);   // pozvánku už nepoznám, server ho zase odpojí a on sa to dozvie
    } else if (f) p = clean(await open(me, f.chat, m.mid, m.body));
  } catch (e) { console.warn('Správa sa nedá otvoriť', e.message); }
  if (f && p) {
    const id = `${f.id}:${m.mid}`, known = threads.get(f.id)?.some(x => x.id === id);
    if (!known) {
      await keep({ id, friend: f.id, me: false, at: m.at, kind: m.kind, p });
      if (p.t === 'share') Object.assign(f, ui.shared?.(p) ?? {});
      if (ui.opened() !== f.id) f.unread = (f.unread ?? 0) + 1;
      await saveFriend(f); ui.arrived(f, p, m.kind);
    }
  }
  me.after = m.seq; await save();
}
export async function seen(f) { if (!f?.unread) return; f.unread = 0; await saveFriend(f); }
export const unread = () => [...friends.values()].reduce((s, f) => s + (f.chat ? f.unread ?? 0 : 0), 0);

/* ---------- odosielanie ---------- */
// Správa sa najprv uloží v telefóne. Bez internetu počká a odošle sa neskôr.
export async function send(f, p, kind = 'msg') {
  await keep({ id: `${f.id}:${random(12)}`, friend: f.id, me: true, at: Date.now(), kind, p, s: 'wait' }); ui.changed(f.id); flush();
}
let flushing = null, later = 0;
export function flush() { return flushing ??= deliver().finally(() => { flushing = null; }); }
async function deliver() {
  clearTimeout(later);
  for (;;) {
    const m = me && [...threads.values()].flat().filter(x => x.s === 'wait').sort((a, b) => a.at - b.at)[0]; if (!m) return;
    const f = friends.get(m.friend), mid = m.id.slice(m.friend.length + 1);
    try {
      if (!f?.chat) throw Object.assign(new Error(), { status: 403 });
      const hello = m.p.t === 'joined' && m.p.token, body = hello ? `${me.pub}.${m.p.token}.${await seal(me, f.chat, mid, { n: m.p.n }, m.p.salt)}` : await seal(me, f.chat, mid, m.p);
      const r = await api('POST', `to/${f.chat.id}`, { mid, kind: hello ? 'hello' : m.kind, body, token: hello ? m.p.token : undefined });
      Object.assign(m, { s: 'ok', at: hello ? m.at : r.at }); if (hello) m.p = { t: 'joined' };
    } catch (e) {
      // Bez čísla chyby zlyhalo šifrovanie. Opakovanie by nepomohlo a zdržalo by správy ostatným.
      if (e.status !== undefined && ![400, 403, 413].includes(e.status)) { later = setTimeout(flush, 20000); return; }
      m.s = 'no';
    }
    if (!friends.has(m.friend)) continue;   // priateľ medzitým odstránený
    await keep(m); ui.changed(m.friend);
  }
}
export async function again(id) { const m = [...threads.values()].flat().find(x => x.id === id); if (m?.s === 'no') { m.s = 'wait'; await keep(m); ui.changed(m.friend); flush(); } }

/* ---------- pozvánky a priatelia ---------- */
// Odkaz nesie verejný kľúč a jednorazové tajomstvo. Server dostane len odtlačok tajomstva.
export async function invite(friend, name) {
  const t = random(18), h = await print(t);
  await api('PUT', 'invite', { token: h, uses: friend ? 1 : 10 });
  me.invites = [...me.invites.filter(i => Date.now() - i.at < WEEK), { t, h, at: Date.now(), friend: friend ?? null }].slice(-30); await save();
  return `${APP.url}#p=${b64(new TextEncoder().encode(JSON.stringify([1, me.id, me.pub, t, name])))}`;
}
export const inviteCode = text => String(text).match(/#p=([\w-]{100,600})/)?.[1] ?? null;
export function readInvite(code) {
  try { const [v, id, pub, t, name] = JSON.parse(new TextDecoder().decode(un64(code))); if (v === 1 && /^[\w-]{22}$/.test(id) && un64(pub).length === 65 && /^[\w-]{24}$/.test(t)) return { id, pub, t, name: String(name ?? '').slice(0, 40) || T('Zberateľ') }; } catch { /* poškodený odkaz */ }
  throw fail(T('Odkaz je neúplný alebo poškodený. Popros o nový.'));
}
export async function accept(inv, friendId, myName) {
  if (inv.id === me.id) throw fail(T('Toto je tvoja vlastná pozvánka. Pošli ju priateľovi.'));
  const known = byChat(inv.id), token = await print(inv.t);
  if (known?.chat.h === token) return known;   // tá istá pozvánka otvorená znova
  if (known && known.chat.pub !== inv.pub || !await seal(me, inv, 'x', 1).catch(() => null)) throw fail(T('Odkaz je neúplný alebo poškodený. Popros o nový.'));
  await api('PUT', 'friends', { add: [inv.id] }); me.gone = me.gone?.filter(x => x !== inv.id); await save();
  const f = { ...known ?? friends.get(friendId) ?? { id: crypto.randomUUID(), name: inv.name, email: '' }, chat: { id: inv.id, pub: inv.pub, h: token } };
  await saveFriend(f); await send(f, { t: 'joined', token, salt: inv.t, n: myName }); return f;
}
export async function remove(f) {
  if (f.chat && me) { me.gone = [...me.gone ?? [], f.chat.id]; await save(); sync().catch(() => {}); }   // bez internetu sa server dozvie neskôr
  for (const m of threads.get(f.id) ?? []) await db.del('msgs', m.id); threads.delete(f.id);
}

/* ---------- moje nové karty ---------- */
// Pridané karty sa chvíľu zbierajú, aby priateľom prišlo jedno upozornenie za celé skenovanie, nie za každú kartu.
let news = new Map(), newsT = 0;
export function added(card, variant, delta) {
  if (!me?.prefs.tell || !delta) return;
  const k = `${card.id}|${variant}`, x = news.get(k) ?? { k, id: card.id, v: variant, n: 0, name: String(card.name).slice(0, 60) };
  x.n += delta; x.n > 0 ? news.set(k, x) : news.delete(k);
  db.setKV('news', [...news.values()]).catch(() => {}); clearTimeout(newsT); newsT = setTimeout(() => sendNews().catch(console.warn), 60000);
}
export async function sendNews(now = false) {
  if (!news.size || !me || (!now && ui.busy?.())) { if (news.size && me) { clearTimeout(newsT); newsT = setTimeout(() => sendNews().catch(console.warn), 60000); } return; }
  const list = [...news.values()]; news.clear(); await db.setKV('news', []);
  if (!me.prefs.tell) return;
  const p = { t: 'cards', n: list.reduce((s, x) => s + x.n, 0), c: list.slice(0, 40).map(x => [x.id, x.v, x.n, x.name]) };
  for (const f of friends.values()) if (f.chat) await send(f, p, 'cards');
}

/* ---------- upozornenia ---------- */
export const pushable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const subscription = async () => pushable() ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null : null;
export const allowed = () => pushable() && Notification.permission === 'granted';
export async function setPrefs(prefs) {
  Object.assign(me.prefs, prefs); await save();
  if (!me.prefs.tell && news.size) { news.clear(); await db.setKV('news', []); }
  await renewPush();
}
// Volá sa priamo po klepnutí, inak telefón otázku na povolenie neukáže.
export async function askPush() {
  if (!pushable()) return false;
  if (await Notification.requestPermission() !== 'granted') return false;
  await renewPush(); return true;
}
async function renewPush() {
  if (!me || !allowed()) return;
  const { msg, cards } = me.prefs, want = !!(msg || cards), reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
  if (!vapid) await sync();
  const key = sub?.options.applicationServerKey; if (sub && key && b64(new Uint8Array(key)) !== vapid) { await sub.unsubscribe(); sub = null; }
  if (want) sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un64(vapid) });
  // Porovná sa adresa aj voľby, takže zmena spravená bez internetu sa dopošle pri najbližšom spojení.
  if (want ? serverPush && serverPush.endpoint === sub.endpoint && serverPush.msg === !!msg && serverPush.cards === !!cards : serverPush === null) return;
  const r = await api('PUT', 'push', { sub: want ? sub.toJSON() : null, msg, cards });
  if (want && !r.ok) throw fail(T('Tento prehliadač upozornenia nepodporuje.'));
  serverPush = want ? { endpoint: sub.endpoint, msg: !!msg, cards: !!cards } : null;
}
