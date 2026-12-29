// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Zdieľanie zbierky odkazom: celý obsah je v časti adresy za #, takže ho nedostane žiadny server.
import { T } from './i18n.js';
const MAX = 3e6, VER = 1;

const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pump(u8, stream) {
  const r = new Blob([u8]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { r.cancel(); throw new Error(T('Odkaz je príliš veľký.')); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

// list: [{ id, variant, qty, trade, price }] -> text do adresy. Ceny sú voliteľné.
export async function encodeShare({ name, email = '', only = 'all', at, list }) {
  const v = [], rows = {};
  for (const i of [...list].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const cut = i.id.lastIndexOf('-'), prod = i.id.startsWith('p:'), group = prod ? 'p:' : i.id.slice(0, cut), local = prod ? i.id.slice(2) : i.id.slice(cut + 1);
    let k = v.indexOf(i.variant); if (k < 0) k = v.push(i.variant) - 1;
    const row = [local, k, i.qty, i.trade ? 1 : 0, i.price == null ? 0 : Math.round(i.price * 100)];
    while (row.length > 1 && row.at(-1) === [0, 0, 1, 0, 0][row.length - 1]) row.pop();
    (rows[group] ??= []).push(row.length === 1 ? row[0] : row);
  }
  const text = JSON.stringify({ z: VER, n: name, e: email || undefined, o: only, d: at, v, r: rows });
  return b64(await pump(new TextEncoder().encode(text), new CompressionStream('deflate-raw')));
}

const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const int = (x, lo, hi) => Number.isInteger(x) ? Math.min(hi, Math.max(lo, x)) : lo;
// Údaje pochádzajú od iného človeka, preto sa každé pole kontroluje.
export async function decodeShare(code) {
  let d;
  try { d = JSON.parse(new TextDecoder().decode(await pump(un64(code.trim()), new DecompressionStream('deflate-raw')))); }
  catch { throw new Error(T('Odkaz je neúplný alebo poškodený. Popros o nový.')); }
  if (d?.z !== VER || typeof d.r !== 'object' || !d.r) throw new Error(T('Tento odkaz je z novšej verzie aplikácie. Obnov si ju a skús to znova.'));
  const v = Array.isArray(d.v) ? d.v.map(x => str(x, 60)) : [], list = [];
  for (const [group, rows] of Object.entries(d.r)) for (const raw of Array.isArray(rows) ? rows : []) {
    const r = Array.isArray(raw) ? raw : [raw], local = str(r[0], 24);
    if (!local || list.length >= 20000) continue;
    const price = int(r[4], 0, 1e9);
    list.push({ id: group === 'p:' ? 'p:' + local : `${str(group, 40)}-${local}`, variant: v[r[1] ?? 0] || 'normal', qty: int(r[2] ?? 1, 1, 9999), trade: r[3] === 1, price: price ? price / 100 : null });
  }
  if (!list.length) throw new Error(T('V odkaze nie sú žiadne karty.'));
  const e = str(d.e, 120);
  return { name: str(d.n, 40) || T('Zberateľ'), email: isEmail(e) ? e : '', only: d.o === 'trade' ? 'trade' : 'all', at: /^\d{4}-\d\d-\d\d$/.test(d.d) ? d.d : '', list };
}
export const isEmail = s => /^[^\s@<>,;:"?&#%]+@[^\s@<>,;:"?&#%]+\.[^\s@<>,;:"?&#%]{2,}$/.test(s);
export const shareCode = text => String(text).match(/#z=([\w-]{20,})/)?.[1] ?? null;
