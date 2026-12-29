// © 2026 Darian. Všetky práva vyhradené.
// Web Push: podpis VAPID (RFC 8292) a šifrovanie obsahu aes128gcm (RFC 8291).
const enc = new TextEncoder(), C = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
export const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

// Upozornenia prijímame len pre skutočné služby prehliadačov, inak by server vedel volať ľubovoľnú adresu.
const SERVICES = [/^fcm\.googleapis\.com$/, /^(.+\.)?push\.apple\.com$/, /^(.+\.)?push\.services\.mozilla\.com$/, /^(.+\.)?notify\.windows\.com$/];
export function validSub(s, extra) {
  try {
    const u = new URL(s.endpoint);
    if (!(extra && u.host === extra) && (u.protocol !== 'https:' || u.port || !SERVICES.some(r => r.test(u.hostname)))) return null;
    if (s.endpoint.length > 1500 || un64(s.keys.p256dh).length !== 65 || un64(s.keys.auth).length !== 16) return null;
    return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
  } catch { return null; }
}
export async function newVapid() {
  const p = await C.generateKey(SIGN, true, ['sign', 'verify']);
  return { pub: b64(new Uint8Array(await C.exportKey('raw', p.publicKey))), key: await C.exportKey('jwk', p.privateKey) };
}
const hkdf = async (ikm, salt, info, n) => new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await C.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

export async function encrypt(sub, text) {
  const ua = un64(sub.keys.p256dh), auth = un64(sub.keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await C.generateKey(EC, true, ['deriveBits']), pub = new Uint8Array(await C.exportKey('raw', me.publicKey));
  const ecdh = new Uint8Array(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(ecdh, auth, join(enc.encode('WebPush: info\0'), ua, pub), 32);
  const cek = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const ct = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv: nonce }, await C.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, ct);   // veľkosť záznamu 4096
}
export async function vapidHeader(vapid, endpoint, subject) {
  const part = o => b64(enc.encode(JSON.stringify(o)));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })}`;
  const sig = new Uint8Array(await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, await C.importKey('jwk', vapid.key, SIGN, false, ['sign']), enc.encode(head)));
  return `vapid t=${head}.${b64(sig)}, k=${vapid.pub}`;
}
// Vráti stav odpovede; 404 a 410 znamenajú, že telefón už upozornenia neprijíma.
export async function push(vapid, sub, data, subject) {
  const r = await fetch(sub.endpoint, { method: 'POST', body: await encrypt(sub, JSON.stringify(data)), headers: { Authorization: await vapidHeader(vapid, sub.endpoint, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' } });
  await r.body?.cancel(); return r.status;
}
