// Vizuálny odtlačok karty: malá farebná mozaika. Podobnosť dvoch odtlačkov je -1..1.
export const GW = 12, GH = 16, DIM = GW * GH * 3, SCALE = 320;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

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
function describe({ at }, x, y, w, h) {
  const out = new Int8Array(DIM), v = new Float32Array(GW * GH), n = GW * GH;
  for (let k = 0; k < 3; k++) {
    let m = 0, s = 0;
    for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
      const x0 = x + c * w / GW, x1 = x + (c + 1) * w / GW, y0 = y + r * h / GH, y1 = y + (r + 1) * h / GH;
      m += v[r * GW + c] = at(x1, y1, k) - at(x0, y1, k) - at(x1, y0, k) + at(x0, y0, k);
    }
    m /= n;
    for (let i = 0; i < n; i++) s += (v[i] -= m) ** 2;
    s = Math.sqrt(s) || 1;
    for (let i = 0; i < n; i++) out[k * n + i] = Math.max(-127, Math.min(127, Math.round(v[i] / s * SCALE)));
  }
  return out;
}
export function signature(src) { const I = integral(src); return describe(I, 0, 0, I.w, I.h); }

// Odtlačky fotky pri viacerých posunoch a mierkach (karta nikdy nesedí v rámčeku presne).
// rect = predpokladaná poloha karty v obrázku; prvých 9 odtlačkov slúži na hrubé hľadanie.
export function photoLooks(src, rect = { x: 0, y: 0, w: src.width, h: src.height }, step = .02) {
  const I = integral(src), k = I.w / src.width, out = [], clampX = v => Math.max(0, Math.min(I.w, v)), clampY = v => Math.max(0, Math.min(I.h, v));
  for (const s of [1, 1 - 2 * step, 1 + 2 * step]) for (const dx of [0, -step, step]) for (const dy of [0, -step, step]) {
    const w = rect.w * k * s, h = rect.h * k * s, x = (rect.x + rect.w / 2 + dx * rect.w) * k - w / 2, y = (rect.y + rect.h / 2 + dy * rect.h) * k - h / 2;
    const x0 = clampX(x), y0 = clampY(y);
    out.push(describe(I, x0, y0, clampX(x + w) - x0, clampY(y + h) - y0));
  }
  return out;
}
const dot = (a, b, o) => { let s = 0; for (let i = 0; i < DIM; i++) s += a[i] * b[o + i]; return s / (SCALE * SCALE * 3); };

export class LookIndex {
  constructor() { this.ids = []; this.has = new Map(); this.parts = []; }
  add(ids, bytes) {
    const start = this.ids.length;
    this.parts.push({ start, n: ids.length, bytes });
    ids.forEach((id, i) => { this.ids.push(id); this.has.set(id, start + i); });
  }
  // Najpodobnejšie karty: rýchly prechod niekoľkými výrezmi, potom spresnenie všetkými výrezmi.
  search(looks, allowed, limit = 20) {
    const rough = [];
    for (const p of this.parts) for (let i = 0; i < p.n; i++) {
      let m = -1; for (let l = 0; l < 9; l += 2) m = Math.max(m, dot(looks[l], p.bytes, i * DIM));
      if (m > .2) rough.push([m, p, i]);
    }
    rough.sort((a, b) => b[0] - a[0]);
    return rough.slice(0, 150).map(([, p, i]) => ({ id: this.ids[p.start + i], visual: Math.max(...looks.map(l => dot(l, p.bytes, i * DIM))) }))
      .filter(r => allowed(r.id)).sort((a, b) => b.visual - a.visual).slice(0, limit);
  }
  compare(looks, id) {
    const k = this.has.get(id);
    if (k === undefined) return null;
    const p = this.parts.find(p => k >= p.start && k < p.start + p.n);
    return Math.max(...looks.map(l => dot(l, p.bytes, (k - p.start) * DIM)));
  }
}
