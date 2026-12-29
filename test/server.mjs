// Skúška servera naozaj spusteného cez wrangler dev: npm run test:server
import '../js/sealed.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as ece from 'http_ece';
const S = globalThis.Sealed, PORT = 8797, PUSH = 8798, URL_ = `http://127.0.0.1:${PORT}`;

const pushed = []; let gone = false;
const mock = createServer((q, r) => { const c = []; q.on('data', x => c.push(x)); q.on('end', () => { pushed.push({ headers: q.headers, body: Buffer.concat(c) }); r.statusCode = gone ? 410 : 201; r.end(); }); }).listen(PUSH);
const dev = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--ip', '127.0.0.1', '--var', 'LOCAL:1', '--var', `LOCAL_PUSH:127.0.0.1:${PUSH}`, '--persist-to', mkdtempSync(tmpdir() + '/box-'), '--show-interactive-dev-session=false'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = ''; dev.stdout.on('data', d => log += d); dev.stderr.on('data', d => log += d);
const stop = code => { try { process.kill(-dev.pid); } catch { /* už skončil */ } mock.close(); process.exit(code); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(f, ms = 8000) { const t = Date.now(); for (;;) { const x = await f(); if (x) return x; if (Date.now() - t > ms) throw new Error('Nestalo sa včas: ' + f); await wait(60); } }
const api = async (me, method, path, body, headers = {}) => { const r = await fetch(`${URL_}/api/${path}`, { method, headers: { ...(me ? { Authorization: `Bearer ${me.secret}` } : {}), ...headers }, body: body && JSON.stringify(body) }); return { status: r.status, ...await r.json().catch(() => ({})), cors: r.headers.get('access-control-allow-origin') }; };

try {
  for (let i = 0; ; i++) { try { if ((await fetch(URL_ + '/api/ping')).ok) break; } catch { /* ešte nebeží */ } if (i > 200) throw new Error('Server nenaštartoval'); await wait(300); }
  const [A, B, C] = await Promise.all([S.make(), S.make(), S.make()]), mid = () => S.random(12);
  const send = async (from, to, data, kind = 'msg', extra = {}, salt = '') => { const m = mid(); return api(from, 'POST', `to/${to.id}`, { mid: m, kind, body: await S.seal(from, to, m, data, salt), ...extra }); };
  const steps = {
    'súbory aplikácie': async () => { const r = await fetch(URL_ + '/'); assert.match(await r.text(), /Cardarian/); assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal((await fetch(URL_ + '/server/worker.js')).status, 404); assert.equal((await fetch(URL_ + '/tools/build.mjs')).status, 404); },
    'bez prihlásenia nič': async () => { assert.equal((await api(null, 'GET', 'inbox')).status, 401); assert.equal((await api({ secret: 'x' }, 'GET', 'inbox')).status, 401); },
    'cudzia stránka je odmietnutá': async () => { assert.equal((await api(A, 'GET', 'inbox', null, { Origin: 'https://zle.example' })).status, 403); assert.equal((await api(A, 'GET', 'inbox', null, { Origin: 'https://petkodarianko.github.io' })).cors, 'https://petkodarianko.github.io'); },
    'neexistujúca schránka': async () => assert.equal((await send(A, C, { x: 1 })).status, 403),
    'cudzí človek nenapíše': async () => { await api(C, 'GET', 'inbox'); assert.equal((await send(A, C, { x: 1 })).status, 403); },
    'pozvánka a prvá správa': async () => {
      const t = S.random(18), token = await S.print(t); assert.ok((await api(A, 'PUT', 'invite', { token, uses: 1 })).ok);
      await api(B, 'PUT', 'friends', { add: [A.id] });
      const m = mid(), body = `${B.pub}.${await S.seal(B, A, m, { n: 'Boris' }, t)}`;
      assert.equal((await api(B, 'POST', `to/${A.id}`, { mid: m, kind: 'hello', body, token })).status, 200);
      const got = (await api(A, 'GET', 'inbox?after=0')).msgs; assert.equal(got.length, 1); assert.equal(got[0].sender, B.id);
      const [pub, ct] = got[0].body.split('.'); assert.deepEqual(await S.open(A, { id: B.id, pub }, m, ct, t), { n: 'Boris' });
      await assert.rejects(S.open(A, { id: B.id, pub }, m, ct, token), 'server bez tajnej časti pozvánky správu neotvorí');
      const m2 = mid(); assert.equal((await api(C, 'POST', `to/${A.id}`, { mid: m2, kind: 'hello', body: 'x', token })).status, 403, 'jednorazová pozvánka sa nedá použiť znova');
    },
    'správy oboma smermi, bez opakovania': async () => {
      assert.equal((await send(A, B, { t: 'text', x: 'Ahoj 👋' })).status, 200);
      const [m] = (await api(B, 'GET', 'inbox?after=0')).msgs; assert.deepEqual(await S.open(B, A, m.mid, m.body), { t: 'text', x: 'Ahoj 👋' });
      const id = mid(), body = await S.seal(B, A, id, 1); for (let i = 0; i < 3; i++) assert.equal((await api(B, 'POST', `to/${A.id}`, { mid: id, kind: 'msg', body })).status, 200);
      assert.equal((await api(A, 'GET', 'inbox?after=1')).msgs.length, 1);
    },
    'živé spojenie': async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/api/live`, ['cardarian', `${B.id}.${(await api(B, 'POST', 'ticket')).ticket}`]), got = []; ws.onmessage = e => got.push(e.data);
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('ws')); });
      ws.send('ping'); await until(() => got.includes('pong'));
      await send(A, B, 'naživo'); const m = JSON.parse(await until(() => got.find(x => x[0] === '{'))); assert.equal(await S.open(B, A, m.mid, m.body), 'naživo'); ws.send(`ok ${m.seq}`);
      ws.close(); await wait(300);
    },
    'uspatý telefón dostane upozornenie, bdelý nie': async () => {
      const dh = createECDH('prime256v1'); dh.generateKeys(); const sub = { endpoint: `http://127.0.0.1:${PUSH}/z`, keys: { p256dh: dh.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') } };
      await api(B, 'PUT', 'push', { sub, msg: true }); const ws = new WebSocket(`ws://127.0.0.1:${PORT}/api/live`, ['cardarian', `${B.id}.${(await api(B, 'POST', 'ticket')).ticket}`]); let awake = true;
      ws.onmessage = e => awake && ws.send(`ok ${JSON.parse(e.data).seq}`); await new Promise(ok => { ws.onopen = ok; });
      await send(A, B, 1); await wait(5600); assert.equal(pushed.length, 0); awake = false; await send(A, B, 2); await until(() => pushed.length === 1); pushed.length = 0; ws.close(); await wait(300);
    },
    'upozornenie sa dá rozšifrovať a je podpísané': async () => {
      const dh = createECDH('prime256v1'); dh.generateKeys(); const auth = randomBytes(16);
      const sub = { endpoint: `http://127.0.0.1:${PUSH}/x`, keys: { p256dh: dh.getPublicKey('base64url'), auth: auth.toString('base64url') } }, { vapid } = await api(B, 'GET', 'inbox?after=99');
      assert.equal((await api(B, 'PUT', 'push', { sub: { ...sub, endpoint: 'http://169.254.169.254/' }, msg: true })).ok, false, 'cudzia adresa sa neprijme');
      assert.equal((await api(B, 'PUT', 'push', { sub, msg: true, cards: false })).ok, true);
      await send(A, B, 'pípni'); await until(() => pushed.length === 1);
      const { headers, body } = pushed[0], plain = JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: dh, authSecret: auth }).toString());
      assert.equal(await S.open(B, A, plain.mid, plain.body), 'pípni'); assert.equal(plain.sender, A.id); assert.equal(headers['content-encoding'], 'aes128gcm');
      const [, jwt, k] = headers.authorization.match(/^vapid t=(\S+), k=(\S+)$/); assert.equal(k, vapid);
      const [h, p, s] = jwt.split('.'), raw = Buffer.from(k, 'base64url'), key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
      assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
      const claims = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(claims.aud, `http://127.0.0.1:${PUSH}`); assert.ok(claims.exp - Date.now() / 1000 < 86400);
      await send(A, B, [1], 'cards'); await wait(400); assert.equal(pushed.length, 1, 'vypnuté nové karty nepípajú');
      await api(B, 'PUT', 'push', { sub, msg: true, cards: true }); await send(A, B, [2], 'cards'); await until(() => pushed.length === 2);
      await send(A, B, 'x'.repeat(5000)); await until(() => pushed.length === 3); assert.ok(pushed[2].body.length < 4096); assert.equal(JSON.parse(ece.decrypt(pushed[2].body, { version: 'aes128gcm', privateKey: dh, authSecret: auth })).body, null);
      gone = true; await send(A, B, 'preč'); await until(() => pushed.length === 4); await wait(200); await send(A, B, 'ticho'); await wait(400); assert.equal(pushed.length, 4, 'zrušené upozornenia sa už neposielajú');
    },
    'odstránený priateľ nenapíše ani cez starú pozvánku': async () => {
      const t = S.random(18), token = await S.print(t); await api(B, 'PUT', 'invite', { token }); await wait(5);
      await api(B, 'PUT', 'friends', { remove: [A.id] }); assert.equal((await send(A, B, 'haló')).status, 403); assert.equal((await send(A, B, 'haló', 'hello', { token })).status, 403);
      assert.equal((await api(B, 'GET', 'inbox?after=0')).msgs.length, 0, 'jeho správy zmizli zo servera');
      await wait(5); const t2 = S.random(18), k2 = await S.print(t2); await api(B, 'PUT', 'invite', { token: k2 }); assert.equal((await send(A, B, 'smiem?', 'hello', { token: k2 })).status, 200, 'nová pozvánka ho vráti');
    },
    'priveľa správ a veľké správy': async () => {
      await api(A, 'PUT', 'friends', { add: [C.id] }); let slow = 0; for (let i = 0; i < 42; i++) if ((await send(C, A, i)).status === 429) slow++; assert.equal(slow, 2);
      assert.ok([400, 413].includes((await api(C, 'POST', `to/${A.id}`, { mid: mid(), kind: 'msg', body: 'a'.repeat(1e5 + 1) })).status)); assert.equal((await api(C, 'POST', `to/${A.id}`, { mid: mid(), kind: 'zle', body: 'a' })).status, 400);
    },
    'vymazanie schránky': async () => { assert.ok((await api(A, 'DELETE', 'me')).ok); assert.equal((await send(B, A, 'je tam niekto')).status, 403); assert.equal((await api(A, 'GET', 'inbox?after=0')).msgs.length, 0); },
  };
  for (const [name, f] of Object.entries(steps)) { await f(); console.log('✔', name); }
  stop(0);
} catch (e) { console.error('✖', e); console.error(log.slice(-2500)); stop(1); }
