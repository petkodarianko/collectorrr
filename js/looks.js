// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Vizuálny odtlačok karty: malá farebná mozaika. Podobnosť dvoch odtlačkov je -1..1.
export const GW = 12, GH = 16, DIM = GW * GH * 3, SCALE = 320;
// funguje aj vo workeri, kde nie je document
export const canvas = (w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); return typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); };

// Integrálny obraz: priemer ľubovoľného obdĺžnika v konštantnom čase, rovnako vo všetkých prehliadačoch.
function integral(src) {
  let c = src;
  do { const n = canvas(c.width > 180 ? c.width / 2 : c.width, c.width > 180 ? c.height / 2 : c.height); n.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0, n.width, n.height); c = n; } while (c.width > 180);
  const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data, W = w + 1, I = new Float64Array(W * (h + 1) * 3);
  for (let y = 0; y < h; y++) for (let k = 0, s; k < 3; k++) { s = 0; for (let x = 0; x < w; x++) { s += d[(y * w + x) * 4 + k]; I[((y + 1) * W + x + 1) * 3 + k] = I[(y * W + x + 1) * 3 + k] + s; } }
  const at = (x, y, k) => { // bilineárne medzi bodmi integrálu
    const x0 = Math.min(w - 1, Math.floor(x)), y0 = Math.min(h - 1, Math.floor(y)), fx = x - x0, fy = y - y0, i = (y0 * W + x0) * 3 + k, j = i + W * 3;
    return (I[i] * (1 - fx) + I[i + 3] * fx) * (1 - fy) + (I[j] * (1 - fx) + I[j + 3] * fx) * fy;
  };
  return { w, h, at };
}
// Každé políčko sa porovná so svojím okolím (5 × 5), aby odlesk obalu ani tieň nezmenili odtlačok.
const N = GW * GH, near = Array.from({ length: N }, (_, i) => {
  const x = i % GW, y = (i / GW) | 0, l = [];
  for (let r = Math.max(0, y - 2); r <= Math.min(GH - 1, y + 2); r++) for (let c = Math.max(0, x - 2); c <= Math.min(GW - 1, x + 2); c++) l.push(r * GW + c);
  return l;
});
function describe({ at }, x, y, w, h) {
  const v = new Float32Array(DIM), o = new Float32Array(DIM), out = new Int8Array(DIM), cell = w * h / N || 1;
  for (let k = 0; k < 3; k++) for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    const x0 = x + c * w / GW, x1 = x + (c + 1) * w / GW, y0 = y + r * h / GH, y1 = y + (r + 1) * h / GH;
    v[k * N + r * GW + c] = (at(x1, y1, k) - at(x0, y1, k) - at(x1, y0, k) + at(x0, y0, k)) / cell;
  }
  for (let i = 0; i < N; i++) {
    const l = near[i], m = [0, 0, 0]; let e = 0;
    for (let k = 0; k < 3; k++) { let s = 0, q = 0; for (const j of l) { const z = v[k * N + j]; s += z; q += z * z; } m[k] = s / l.length; e += Math.max(0, q - s * s / l.length); }
    const d = Math.sqrt(e / l.length) + 4;
    for (let k = 0; k < 3; k++) o[k * N + i] = (v[k * N + i] - m[k]) / d;
  }
  for (let k = 0; k < 3; k++) {
    let m = 0, s = 0;
    for (let i = 0; i < N; i++) m += o[k * N + i];
    m /= N;
    for (let i = 0; i < N; i++) s += (o[k * N + i] -= m) ** 2;
    s = SCALE / (Math.sqrt(s) || 1);
    for (let i = 0; i < N; i++) out[k * N + i] = Math.max(-127, Math.min(127, Math.round(o[k * N + i] * s)));
  }
  return out;
}
export function signature(src) { const I = integral(src); return describe(I, 0, 0, I.w, I.h); }

// Odtlačky fotky pri viacerých posunoch a mierkach (karta nikdy nesedí v rámčeku presne).
// rect = predpokladaná poloha karty v obrázku; prvých 9 odtlačkov slúži na hrubé hľadanie.
export const shifts = step => { const l = []; for (const s of [1, 1 - 2 * step, 1 + 2 * step]) for (const dx of [0, -step, step]) for (const dy of [0, -step, step]) l.push([s, dx, dy]); return l; };
export function photoLooks(src, rect = { x: 0, y: 0, w: src.width, h: src.height }, step = .02) {
  const I = integral(src), k = I.w / src.width, out = [], clampX = v => Math.max(0, Math.min(I.w, v)), clampY = v => Math.max(0, Math.min(I.h, v));
  for (const [s, dx, dy] of shifts(step)) {
    const w = rect.w * k * s, h = rect.h * k * s, x = (rect.x + rect.w / 2 + dx * rect.w) * k - w / 2, y = (rect.y + rect.h / 2 + dy * rect.h) * k - h / 2;
    const x0 = clampX(x), y0 = clampY(y);
    out.push(describe(I, x0, y0, clampX(x + w) - x0, clampY(y + h) - y0));
  }
  return out;
}
// Bitový odtlačok (znamienka) na rýchle prvé triedenie: 18 čísel namiesto 576.
const WORDS = DIM / 32;
function bits(src, o, out, p) {
  for (let i = 0; i < DIM; i++) if (src[o + i] > 0) out[p + (i >> 5)] |= 1 << (i & 31);
}
const ones = v => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
const dot = (a, b, o) => { let s = 0; for (let i = 0; i < DIM; i++) s += a[i] * b[o + i]; return s / (SCALE * SCALE * 3); };

export class LookIndex {
  constructor() { this.ids = []; this.has = new Map(); this.parts = []; }
  add(ids, bytes) {
    const start = this.ids.length;
    const small = new Int32Array(ids.length * WORDS);
    for (let i = 0; i < ids.length; i++) bits(bytes, i * DIM, small, i * WORDS);
    this.parts.push({ start, n: ids.length, bytes, small });
    ids.forEach((id, i) => { this.ids.push(id); this.has.set(id, start + i); });
  }
  // Najpodobnejšie karty: rýchle triedenie bitmi, potom presné porovnanie všetkými výrezmi.
  search(looks, allowed, limit = 20, coarse = [0, 1, 2, 3, 6], top = 200) {
    const hist = new Int32Array(DIM + 1), dist = this.parts.map(p => new Uint16Array(p.n).fill(DIM));
    for (const l of coarse) {
      const q = new Int32Array(WORDS); bits(looks[l], 0, q, 0);
      this.parts.forEach((p, k) => { const D = dist[k], B = p.small; for (let i = 0, o = 0; i < p.n; i++) { let d = 0; for (let j = 0; j < WORDS; j++) d += ones(q[j] ^ B[o++]); if (d < D[i]) D[i] = d; } });
    }
    for (const D of dist) for (let i = 0; i < D.length; i++) hist[D[i]]++;
    let cut = 0, sum = 0; while (cut < DIM && (sum += hist[cut]) < top) cut++;
    const out = [];
    this.parts.forEach((p, k) => { for (let i = 0; i < p.n; i++) if (dist[k][i] <= cut && allowed(this.ids[p.start + i])) { let best = -1, at = 0; for (let l = 0; l < looks.length; l++) { const s = dot(looks[l], p.bytes, i * DIM); if (s > best) { best = s; at = l; } } out.push({ id: this.ids[p.start + i], visual: best, at }); } });
    return out.sort((a, b) => b.visual - a.visual).slice(0, limit);
  }
  compareAt(looks, id) {
    const k = this.has.get(id); if (k === undefined) return null;
    const p = this.parts.find(p => k >= p.start && k < p.start + p.n), o = (k - p.start) * DIM;
    let visual = -1, at = 0;
    looks.forEach((l, i) => { const s = dot(l, p.bytes, o); if (s > visual) { visual = s; at = i; } });
    return { visual, at };
  }
  compare(looks, id) { return this.compareAt(looks, id)?.visual ?? null; }
}
