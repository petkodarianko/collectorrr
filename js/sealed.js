// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Šifrovanie správ medzi priateľmi. Server prenáša len nečitateľný text, kľúče sú iba v telefónoch.
// Bežný skript bez export/import, lebo ho používa aplikácia aj sw.js (upozornenia).
(() => {
  const enc = new TextEncoder(), dec = new TextDecoder(), C = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' };
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const random = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  // Odtlačok: z tajného hesla vznikne verejné číslo schránky, z pozvánky to, čo smie vidieť server.
  const print = async s => b64(new Uint8Array(await C.digest('SHA-256', enc.encode(s)))).slice(0, 22);

  async function make() {
    const secret = random(32), pair = await C.generateKey(EC, true, ['deriveBits']);
    return { id: await print(secret), secret, pub: b64(new Uint8Array(await C.exportKey('raw', pair.publicKey))), key: await C.exportKey('jwk', pair.privateKey) };
  }
  const keys = new Map();
  function shared(me, other, salt) {
    const k = [me.id, other.id, other.pub, salt].join('|');
    if (!keys.has(k)) {
      const p = (async () => {
        const mine = await C.importKey('jwk', me.key, EC, false, ['deriveBits']), theirs = await C.importKey('raw', un64(other.pub), EC, false, []);
        const base = await C.importKey('raw', await C.deriveBits({ name: 'ECDH', public: theirs }, mine, 256), 'HKDF', false, ['deriveKey']);
        return C.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(salt), info: enc.encode('cardarian 1 ' + [me.id, other.id].sort().join(' ')) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      })();
      p.catch(() => keys.delete(k)); keys.set(k, p);
    }
    return keys.get(k);
  }
  // Číslo správy a smer sú súčasťou podpisu, takže sa správa nedá podvrhnúť ani obrátiť.
  async function seal(me, other, mid, data, salt = '') {
    const iv = crypto.getRandomValues(new Uint8Array(12)), aad = enc.encode(`${me.id}>${other.id}:${mid}`);
    const ct = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, await shared(me, other, salt), enc.encode(JSON.stringify(data))));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
  }
  async function open(me, other, mid, body, salt = '') {
    const u = un64(body), aad = enc.encode(`${other.id}>${me.id}:${mid}`);
    return JSON.parse(dec.decode(await C.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: aad }, await shared(me, other, salt), u.subarray(12))));
  }
  globalThis.Sealed = { make, seal, open, print, random, b64, un64 };
})();
