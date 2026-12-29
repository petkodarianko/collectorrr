// © 2026 Darian. Všetky práva vyhradené.
// Server Cardarianu na Cloudflare Workers: súbory aplikácie a schránky na správy medzi priateľmi.
// Schránka = jeden Durable Object v EÚ. Obsah správ je zašifrovaný v telefóne, server ho nevie prečítať.
import { DurableObject } from 'cloudflare:workers';
import { newVapid, push, validSub } from './push.js';

const DAY = 864e5, KEEP = 30 * DAY, IDLE = 365 * DAY, MAX_BODY = 1e5, MAX_MSGS = 3000;
const ID = /^[\w-]{22}$/, MID = /^[\w-]{8,40}$/, KINDS = new Set(['msg', 'cards', 'hello']);
const PAGES = 'https://petkodarianko.github.io';

const print = async s => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
// Číslo schránky je odtlačok tajného hesla, takže prihlásenie netreba nikde evidovať.
const login = async secret => /^[\w-]{43}$/.test(secret ?? '') ? print(secret) : null;
const mailbox = (env, id) => { const ns = env.LOCAL ? env.BOX : env.BOX.jurisdiction('eu'); return ns.get(ns.idFromName(id)); };

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const from = req.headers.get('Origin'), ok = !from || from === u.origin || from === PAGES;
    if (!ok) return new Response('Zakázané', { status: 403 });
    const cors = from ? { 'Access-Control-Allow-Origin': from, Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '86400' } });
    const say = (data, status = 200) => Response.json(data, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
    const path = u.pathname.slice(5).split('/'), route = `${req.method} ${path[0]}`;
    try {
      if (route === 'GET ping') return say({ ok: true });
      if (route === 'GET live') {
        // Prehliadač tu nevie poslať prihlásenie v hlavičke, preto si najprv vypýta jednorazový lístok. Heslo sa tak nedostane do záznamov servera.
        const [, id, ticket] = /^cardarian, ?([\w-]{22})\.([\w-]{36})$/.exec(req.headers.get('Sec-WebSocket-Protocol') ?? '') ?? [];
        if (!id || req.headers.get('Upgrade') !== 'websocket') return say({ error: 'login' }, 401);
        return mailbox(env, id).fetch(new Request(`https://box/${ticket}`, req));
      }
      const id = await login(req.headers.get('Authorization')?.replace(/^Bearer /, ''));
      if (!id) return say({ error: 'login' }, 401);
      if (+(req.headers.get('Content-Length') ?? 0) > MAX_BODY + 2000) return say({ error: 'big' }, 413);
      const read = async () => { const t = await req.text(); if (t.length > MAX_BODY + 2000) throw new Bad('big', 413); try { return JSON.parse(t) ?? {}; } catch { throw new Bad('json', 400); } };
      if (route === 'POST ticket') return say(await mailbox(env, id).ticket());
      if (route === 'GET inbox') return say(await mailbox(env, id).inbox(Math.max(0, Number(u.searchParams.get('after')) || 0)));
      if (route === 'PUT friends') { const b = await read(); return say(await mailbox(env, id).friends(ids(b.add), ids(b.remove))); }
      if (route === 'PUT invite') { const b = await read(); if (!ID.test(b.token)) throw new Bad('json', 400); return say(await mailbox(env, id).invite(b.token, b.uses === 1 ? 1 : 10)); }
      if (route === 'PUT push') { const b = await read(); return say(await mailbox(env, id).setPush(b.sub ? validSub(b.sub, env.LOCAL_PUSH) : null, { msg: !!b.msg, cards: !!b.cards }, u.origin)); }
      if (route === 'DELETE me') return say(await mailbox(env, id).wipe());
      if (route === 'POST to') {
        const b = await read(), to = path[1];
        if (!ID.test(to) || to === id || !MID.test(b.mid) || !KINDS.has(b.kind) || typeof b.body !== 'string' || !b.body || b.body.length > MAX_BODY || (b.token != null && !ID.test(b.token))) throw new Bad('json', 400);
        const r = await mailbox(env, to).receive(id, { mid: b.mid, kind: b.kind, body: b.body, token: b.token ?? null });
        return say(r, r.error === 'friend' ? 403 : r.error ? 429 : 200);
      }
      return say({ error: 'path' }, 404);
    } catch (e) {
      if (e instanceof Bad) return say({ error: e.message }, e.status);
      console.error(e); return say({ error: 'server' }, 500);
    }
  },
};
class Bad extends Error { constructor(m, status) { super(m); this.status = status; } }
const ids = x => Array.isArray(x) ? x.filter(i => ID.test(i)).slice(0, 300) : [];

export class Box extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.shown = new Set(); this.tickets = new Map();
    this.live = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='kv'").toArray().length > 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  get(k) { const r = this.rows('SELECT v FROM kv WHERE k=?', k)[0]; return r ? JSON.parse(r.v) : null; }
  set(k, v) { this.sql.exec('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)', k, JSON.stringify(v)); }
  // Schránku vytvorí až jej majiteľ. Cudzí odosielateľ ju založiť nevie.
  async own() {
    if (!this.live) {
      this.sql.exec(`CREATE TABLE kv(k TEXT PRIMARY KEY, v TEXT);
        CREATE TABLE msgs(seq INTEGER PRIMARY KEY AUTOINCREMENT, mid TEXT, sender TEXT, kind TEXT, body TEXT, at INTEGER, UNIQUE(sender, mid));
        CREATE TABLE friends(id TEXT PRIMARY KEY, ok INTEGER, at INTEGER);
        CREATE TABLE invites(token TEXT PRIMARY KEY, uses INTEGER, at INTEGER);`);
      this.live = true; this.set('epoch', crypto.randomUUID());
    }
    const now = Date.now(); if (now - (this.get('seen') ?? 0) > DAY / 2) { this.set('seen', now); if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(now + DAY); }
  }
  async inbox(after) {
    await this.own();
    let vapid = this.get('vapid'); if (!vapid) { vapid = await newVapid(); this.set('vapid', vapid); }
    const msgs = [], p = this.get('push'); let size = 0, more = false;
    for (const m of this.sql.exec('SELECT seq, mid, sender, kind, body, at FROM msgs WHERE seq>? ORDER BY seq LIMIT 200', after)) { if ((size += m.body.length) > 2e6 && msgs.length) { more = true; break; } msgs.push(m); }
    return { msgs, more: more || msgs.length === 200, epoch: this.get('epoch'), vapid: vapid.pub, push: p?.sub ? { endpoint: p.sub.endpoint, ...p.want } : null };
  }
  async friends(add, remove) {
    await this.own(); const now = Date.now();
    for (const id of add) this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,1,?)', id, now);
    for (const id of remove) { this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,0,?)', id, now); this.sql.exec('DELETE FROM msgs WHERE sender=?', id); }
    return { ok: true };
  }
  async invite(token, uses) {
    await this.own(); const now = Date.now();
    this.sql.exec('DELETE FROM invites WHERE at<? OR uses<1', now - 7 * DAY);
    this.sql.exec('INSERT OR IGNORE INTO invites VALUES(?,?,?)', token, uses, now);
    this.sql.exec('DELETE FROM invites WHERE token NOT IN (SELECT token FROM invites ORDER BY at DESC, rowid DESC LIMIT 30)');
    return { ok: true };
  }
  async setPush(sub, want, origin) { await this.own(); this.set('push', { sub, want, origin }); return { ok: !!sub }; }
  async wipe() {
    for (const w of this.ctx.getWebSockets()) w.close(1000, 'wipe');
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.live = false; return { ok: true };
  }
  async receive(from, m) {
    if (!this.live) return { error: 'friend' };
    const now = Date.now(), f = this.rows('SELECT ok, at FROM friends WHERE id=?', from)[0];
    if (this.rows('SELECT 1 FROM msgs WHERE sender=? AND mid=?', from, m.mid).length) return { ok: true, at: now };   // opakované odoslanie
    if (m.token) {
      // Pozvánka vydaná po odstránení priateľa ho smie vrátiť, staršia nie.
      const i = this.rows('SELECT uses, at FROM invites WHERE token=? AND uses>0 AND at>?', m.token, now - 7 * DAY)[0];
      if (!f?.ok) {
        if (!i || (f && f.at >= i.at) || this.rows('SELECT count(*) n FROM friends WHERE ok=1')[0].n >= 300) return { error: 'friend' };
        this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,1,?)', from, now);
      }
      if (i) this.sql.exec('UPDATE invites SET uses=uses-1 WHERE token=?', m.token);   // počíta sa každé použitie, aj od priateľa
    } else if (!f?.ok || m.kind === 'hello') return { error: 'friend' };
    if (this.rows('SELECT count(*) n FROM msgs WHERE sender=? AND at>?', from, now - 6e4)[0].n >= 40) return { error: 'slow' };
    const row = this.rows('INSERT INTO msgs(mid,sender,kind,body,at) VALUES(?,?,?,?,?) RETURNING seq', m.mid, from, m.kind, m.body, now)[0];
    this.sql.exec('DELETE FROM msgs WHERE seq<=?', row.seq - MAX_MSGS);
    const out = { seq: row.seq, mid: m.mid, sender: from, kind: m.kind, body: m.body, at: now }, open = this.ctx.getWebSockets();
    for (const w of open) try { w.send(JSON.stringify(out)); } catch { /* práve sa zatvára */ }
    // Uspatý telefón môže vyzerať ako pripojený. Ak do chvíle nepotvrdí, že správu ukázal, príde mu upozornenie.
    this.ctx.waitUntil((async () => {
      if (open.length) { await new Promise(r => setTimeout(r, 5000)); if (this.shown.delete(row.seq)) return; }
      await this.notify(out);
    })().catch(e => console.warn(String(e))));
    return { ok: true, at: now };
  }
  async notify(m) {
    const p = this.get('push'); if (!p?.sub || !p.want[m.kind === 'cards' ? 'cards' : 'msg']) return;
    const { seq, at, ...rest } = m;
    const status = await push(this.get('vapid'), p.sub, m.body.length < 2800 ? rest : { ...rest, body: null }, p.origin);
    if (status === 404 || status === 410) this.set('push', { ...p, sub: null });
    else if (status >= 400) console.warn('push', status);
  }
  async ticket() {
    await this.own(); const now = Date.now(), t = crypto.randomUUID();
    for (const [k, at] of this.tickets) if (now - at > 6e4) this.tickets.delete(k);
    if (this.tickets.size < 20) this.tickets.set(t, now); return { ticket: t };
  }
  async fetch(req) {   // len živé spojenie s platným lístkom
    const t = new URL(req.url).pathname.slice(1), at = this.tickets.get(t); this.tickets.delete(t);
    if (!at || Date.now() - at > 6e4) return Response.json({ error: 'login' }, { status: 401 });
    const old = this.ctx.getWebSockets(); if (old.length > 7) old[0].close(1000, 'many');
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b);
    return new Response(null, { status: 101, webSocket: a, headers: { 'Sec-WebSocket-Protocol': 'cardarian' } });
  }
  webSocketMessage(w, text) { const n = /^ok (\d{1,12})$/.exec(text)?.[1]; if (n && this.shown.size < 500) this.shown.add(+n); }
  webSocketClose(w, code) { try { w.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* už zatvorené */ } }
  async alarm() {
    if (!this.live) return; const now = Date.now();
    if (now - (this.get('seen') ?? 0) > IDLE) return this.wipe();   // rok nepoužitá schránka zanikne
    this.sql.exec('DELETE FROM msgs WHERE at<?', now - KEEP); this.sql.exec('DELETE FROM invites WHERE at<?', now - 7 * DAY);
    await this.ctx.storage.setAlarm(now + DAY);
  }
}
