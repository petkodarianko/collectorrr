// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Viac kariet v jednom zábere: nájde obrysy kariet na podklade, vyrovná ich a každú určí podľa vizuálneho indexu.
import { photoLooks, shifts, canvas } from './looks.js';

const ctx = c => c.getContext('2d', { willReadFrequently: true });
const RATIO = 63 / 88, W = 360;

/* ---------- geometria ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const centre = q => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];

function hull(pts) {
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => { const h = []; for (const p of list) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; h.pop(); } h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())];
}
// Najmenší opísaný obdĺžnik: { rohy, šírka, výška }
function minRect(h) {
  let best = null;
  h.forEach((a, i) => {
    const b = h[(i + 1) % h.length], l = dist(a, b); if (l < 2) return;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of h) { const s = p[0] * u[0] + p[1] * u[1], t = p[0] * v[0] + p[1] * v[1]; u0 = Math.min(u0, s); u1 = Math.max(u1, s); v0 = Math.min(v0, t); v1 = Math.max(v1, t); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, q: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([s, t]) => [s * u[0] + t * v[0], s * u[1] + t * v[1]]) };
  });
  return best;
}
// Rohy spresní preložením priamok cez okraje, aby sedeli aj pri pohľade zboku a s oblými rohmi karty.
function refine(q, edge) {
  const lim = Math.min(dist(q[0], q[1]), dist(q[1], q[2])) * .07;
  const lines = q.map((a, i) => {
    const b = q[(i + 1) % 4], l = dist(a, b), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], pts = [];
    for (const p of edge) { const s = ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / l, t = -(p[0] - a[0]) * u[1] + (p[1] - a[1]) * u[0]; if (s > .14 && s < .86 && Math.abs(t) < lim) pts.push([s * l, t]); }
    if (pts.length < 6) return [a, b];
    let m = 0, k = 0, off = 0;
    for (let pass = 0; pass < 2; pass++) { // druhý prechod bez odľahlých bodov
      const use = pass ? pts.filter(p => Math.abs(p[1] - off - k * (p[0] - m)) < 1.5) : pts; if (use.length < 5) break;
      m = use.reduce((s, p) => s + p[0], 0) / use.length; off = use.reduce((s, p) => s + p[1], 0) / use.length;
      const sx = use.reduce((s, p) => s + (p[0] - m) ** 2, 0); k = sx ? use.reduce((s, p) => s + (p[0] - m) * (p[1] - off), 0) / sx : 0;
    }
    const at = s => { const t = off + k * (s - m); return [a[0] + u[0] * s - u[1] * t, a[1] + u[1] * s + u[0] * t]; };
    return [at(0), at(l)];
  });
  return lines.map(([c, d], i) => { // roh i = priesečník strany i-1 a i
    const [a, b] = lines[(i + 3) % 4], D = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]);
    if (Math.abs(D) < 1e-6) return q[i];
    const s = a[0] * b[1] - a[1] * b[0], t = c[0] * d[1] - c[1] * d[0];
    const p = [(s * (c[0] - d[0]) - (a[0] - b[0]) * t) / D, (s * (c[1] - d[1]) - (a[1] - b[1]) * t) / D];
    return dist(p, q[i]) < lim * 3 ? p : q[i];
  });
}
// Projektívne zobrazenie jednotkového štvorca na štvoruholník.
function homography([a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const D = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D;
  return (u, v) => { const z = g * u + h * v + 1; return [((b[0] - a[0] + g * b[0]) * u + (d[0] - a[0] + h * d[0]) * v + a[0]) / z, ((b[1] - a[1] + g * b[1]) * u + (d[1] - a[1] + h * d[1]) * v + a[1]) / z]; };
}
export function warp(src, quad, w, h) {
  const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 1), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1);
  const bw = Math.min(src.width, Math.ceil(Math.max(...xs)) + 2) - x0, bh = Math.min(src.height, Math.ceil(Math.max(...ys)) + 2) - y0;
  const c = canvas(w, h); if (bw < 4 || bh < 4) return c;
  const s = ctx(src).getImageData(x0, y0, bw, bh).data, g = ctx(c), im = g.createImageData(c.width, c.height), o = im.data, H = homography(quad);
  for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
    const p = H((x + .5) / c.width, (y + .5) / c.height);
    const px = Math.max(0, Math.min(bw - 1.001, p[0] - x0 - .5)), py = Math.max(0, Math.min(bh - 1.001, p[1] - y0 - .5));
    const ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy, k = (iy * bw + ix) * 4, n = k + bw * 4;
    for (let j = 0; j < 3; j++) o[i + j] = (s[k + j] * (1 - fx) + s[k + 4 + j] * fx) * (1 - fy) + (s[n + j] * (1 - fx) + s[n + 4 + j] * fx) * fy;
    o[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

/* ---------- hľadanie obrysov ---------- */
function components(mask, w, h, out) {
  // otvorenie masky: preruší tenké mostíky (tiene, odlesky) medzi kartami
  const e = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) e[i] = mask[i] & mask[i - 1] & mask[i + 1] & mask[i - w] & mask[i + w];
  const stack = new Int32Array(w * h), minA = w * h * .006;
  for (let s = 0; s < e.length; s++) {
    if (e[s] !== 1) continue;
    let n = 0, top = 0; stack[top++] = s; e[s] = 2;
    const L = new Map(), T = new Map();
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0; n++;
      const r = L.get(y); if (!r) L.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
      const c = T.get(x); if (!c) T.set(x, [y, y]); else { if (y < c[0]) c[0] = y; if (y > c[1]) c[1] = y; }
      for (const j of [i - 1, i + 1, i - w, i + w]) if (e[j] === 1) { e[j] = 2; stack[top++] = j; }
    }
    if (n < minA) continue;
    const edge = [];
    for (const [y, [a, b]] of L) edge.push([a - 1, y + .5], [b + 2, y + .5]);
    for (const [x, [a, b]] of T) edge.push([x + .5, a - 1], [x + .5, b + 2]);
    const hu = hull(edge), r = minRect(hu); if (!r) continue;
    const ha = area(hu);
    if (ha / r.A < .84 || n / ha < .45) continue;
    out.push({ q: refine(r.q, edge), fill: ha / r.A }, { q: r.q, fill: ha / r.A - .02 });
  }
}
// Všetky pravdepodobné karty ako štvoruholníky v súradniciach obrázka; môžu sa prekrývať, rozhodne až porovnanie.
export function findQuads(src) {
  const w = W, h = Math.round(W * src.height / src.width), n = w * h;
  let half = src; while (half.width > W * 2) { const c = canvas(half.width / 2, half.height / 2); ctx(c).drawImage(half, 0, 0, c.width, c.height); half = c; }
  const small = canvas(w, h); ctx(small).drawImage(half, 0, 0, w, h);
  const d = ctx(small).getImageData(0, 0, w, h).data;
  // možné farby podkladu: okraj záberu a najčastejšie farby
  const bins = new Map(), border = [[], [], []];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4;
    const b = bins.get(key); if (b) { b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2]; } else bins.set(key, [1, d[i], d[i + 1], d[i + 2]]);
    if (x < 3 || y < 3 || x > w - 4 || y > h - 4) for (let k = 0; k < 3; k++) border[k].push(d[i + k]);
  }
  const grounds = [border.map(a => a.sort((x, y) => x - y)[a.length >> 1])];
  for (const b of [...bins.values()].sort((x, y) => y[0] - x[0]).slice(0, 12)) {
    const c = [b[1] / b[0], b[2] / b[0], b[3] / b[0]];
    if (grounds.length < 4 && grounds.every(g => Math.abs(g[0] - c[0]) + Math.abs(g[1] - c[1]) + Math.abs(g[2] - c[2]) > 40)) grounds.push(c);
  }
  const raw = [], mask = new Uint8Array(n);
  for (const g of grounds) for (const t of [45, 85]) {
    for (let i = 0; i < n; i++) mask[i] = Math.abs(d[i * 4] - g[0]) + Math.abs(d[i * 4 + 1] - g[1]) + Math.abs(d[i * 4 + 2] - g[2]) > t ? 1 : 0;
    components(mask, w, h, raw);
  }
  // hrany: podklad je hladká plocha dosiahnuteľná od okraja, aj keď sa jeho farba plynule mení
  const gr = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; let m = 0;
    for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(d[(i + 1) * 4 + k] - d[(i - 1) * 4 + k]) + Math.abs(d[(i + w) * 4 + k] - d[(i - w) * 4 + k]));
    gr[i] = Math.min(255, m);
  }
  const st = new Int32Array(n);
  for (const t of [22, 45]) {
    mask.fill(1); let top = 0;
    const push = i => { if (mask[i] && gr[i] < t) { mask[i] = 0; st[top++] = i; } };
    for (let x = 0; x < w; x++) { push(x); push(n - 1 - x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (top) { const i = st[--top], x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < n - w) push(i + w); }
    components(mask, w, h, raw);
  }
  return cardShapes(raw, w, src.width / w);
}
// Z obrysov nechá tie, ktoré majú pomer strán karty; zhluk rozdelí najviac na max × max kariet.
function cardShapes(raw, w, k, max = 4) {
  const out = [];
  for (const { q, fill } of raw) {
    const a = (dist(q[0], q[1]) + dist(q[2], q[3])) / 2, b = (dist(q[1], q[2]) + dist(q[3], q[0])) / 2, H = homography(q);
    // zhluk dotýkajúcich sa kariet rozdelí na mriežku
    for (const turned of [false, true]) for (let c = 1; c <= max; c++) for (let r = 1; r <= max; r++) {
      const r0 = turned ? (b / r) / (a / c) : (a / c) / (b / r);
      if (r0 < RATIO * .84 || r0 > RATIO * 1.17 || Math.min(a / c, b / r) < w * .055) continue;
      for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) {
        let p = [H(i / c, j / r), H((i + 1) / c, j / r), H((i + 1) / c, (j + 1) / r), H(i / c, (j + 1) / r)];
        if (turned) p = [p[1], p[2], p[3], p[0]];
        if (cross(p) < 0) p = [p[1], p[0], p[3], p[2]];
        if (p[0][1] + p[1][1] > p[2][1] + p[3][1]) p = [p[2], p[3], p[0], p[1]]; // vrch karty radšej hore
        out.push({ quad: p.map(v => [v[0] * k, v[1] * k]), parts: c * r, fill: c * r > 1 ? fill * .9 : fill, fit: 1 - Math.abs(r0 / RATIO - 1) });
      }
    }
  }
  // z takmer rovnakých obrysov nechá ten s najlepším pomerom strán
  out.sort((x, y) => (y.fit + y.fill) - (x.fit + x.fill));
  const keep = [];
  for (const o of out) { const s = dist(o.quad[0], o.quad[1]), m = centre(o.quad); if (!keep.some(e => dist(centre(e.quad), m) < s * .06 && Math.abs(Math.sqrt(area(e.quad) / area(o.quad)) - 1) < .06)) keep.push(o); }
  return keep.slice(0, 90);
}

// Vzpriamené obdĺžniky s výraznými okrajmi: nájde karty v albume aj vtedy, keď je okolo neporiadok.
export function findFrames(src, limit = 70) {
  const w = 300, h = Math.round(w * src.height / src.width);
  let half = src; while (half.width > w * 2) { const c = canvas(half.width / 2, half.height / 2); ctx(c).drawImage(half, 0, 0, c.width, c.height); half = c; }
  const small = canvas(w, h); ctx(small).drawImage(half, 0, 0, w, h);
  const d = ctx(small).getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
  for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) / 256;
  // súčty zvislých hrán po stĺpcoch a vodorovných po riadkoch
  const V = new Float32Array(w * (h + 1)), U = new Float32Array((w + 1) * h), B = 2;
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; gx[i] = Math.min(50, Math.abs(L[i + 1] - L[i - 1])); gy[i] = Math.min(50, Math.abs(L[i + w] - L[i - w])); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0, b = 0;
    for (let k = -B; k <= B; k++) { if (x + k >= 0 && x + k < w) a = Math.max(a, gx[y * w + x + k]); if (y + k >= 0 && y + k < h) b = Math.max(b, gy[(y + k) * w + x]); }
    V[(y + 1) * w + x] = V[y * w + x] + a; U[y * (w + 1) + x + 1] = U[y * (w + 1) + x] + b;
  }
  const all = [];
  for (let cw = w * .13; cw < w * .62; cw *= 1.09) {
    const W0 = Math.round(cw), H0 = Math.round(cw / RATIO), st = Math.max(2, Math.round(cw / 22)), nx = Math.floor((w - W0 - 1) / st) + 1, ny = Math.floor((h - H0 - 1) / st) + 1;
    if (nx < 1 || ny < 1) break;
    const S = new Float32Array(nx * ny), a = Math.round(H0 * .08), b = Math.round(W0 * .08);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = i * st, y = j * st, v = X => (V[(y + H0 - a) * w + X] - V[(y + a) * w + X]) / (H0 - 2 * a), u = Y => (U[Y * (w + 1) + x + W0 - b] - U[Y * (w + 1) + x + b]) / (W0 - 2 * b);
      const s = [v(x), v(x + W0), u(y), u(y + H0)].sort((p, q) => p - q);
      S[j * nx + i] = s[0] * 1.5 + s[1] + s[2] * .5 + s[3] * .3;
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const s = S[j * nx + i]; let top = s > 12;
      for (let q = Math.max(0, j - 1); top && q <= Math.min(ny - 1, j + 1); q++) for (let p = Math.max(0, i - 1); p <= Math.min(nx - 1, i + 1); p++) if (S[q * nx + p] > s) { top = false; break; }
      if (top) all.push([s, i * st, j * st, W0, H0]);
    }
  }
  const k = src.width / w, keep = [];
  for (const [, x, y, a, b] of all.sort((p, q) => q[0] - p[0])) {
    if (keep.some(o => Math.hypot(o[0] + o[2] / 2 - x - a / 2, o[1] + o[3] / 2 - y - b / 2) < a * .1 && Math.abs(o[2] / a - 1) < .1)) continue;
    keep.push([x, y, a, b]); if (keep.length >= limit) break;
  }
  return keep.map(([x, y, a, b]) => ({ quad: [[x, y], [x + a, y], [x + a, y + b], [x, y + b]].map(p => [p[0] * k, p[1] * k]) }));
}
const cross = p => (p[1][0] - p[0][0]) * (p[3][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[3][0] - p[0][0]);

/* ---------- určenie karty ---------- */
const flip = q => [q[2], q[3], q[0], q[1]];
const M = .1; // okraj okolo výrezu, aby sa dal posúvať aj smerom von
function look(src, quad, db, step, coarse) {
  const H = homography(quad), k = 120, big = [H(-M, -M), H(1 + M, -M), H(1 + M, 1 + M), H(-M, 1 + M)];
  const looks = photoLooks(warp(src, big, k * (1 + 2 * M), k / RATIO * (1 + 2 * M)), { x: k * M, y: k / RATIO * M, w: k, h: k / RATIO }, step);
  if (!db) return { looks };
  const seen = db.looks.search(looks, id => db.byId.has(id), 12, coarse, 120);
  const [s, dx, dy] = shifts(step)[seen[0]?.at ?? 0], P = (u, v) => H(.5 + dx + (u - .5) * s, .5 + dy + (v - .5) * s);
  return { quad: [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], looks, seen, visual: seen[0]?.visual ?? -1 };
}
const stranger = r => r.seen.find(s => s.card.name !== r.seen[0].card.name)?.visual ?? -1;
// { quad, looks, seen: [{ card, visual }], visual, clear } alebo null, ak to nie je známa karta
export function identify(src, quad, db, step = .025, turn = true) {
  const best = guess(src, quad, db, step, turn);
  if (!best || best.visual < .5 || best.gap < (best.visual > .7 ? .08 : .12)) return null;
  return { ...best, clear: best.visual - (best.seen[1]?.visual ?? -1) >= .07 };
}
export function guess(src, quad, db, step = .025, turn = true) {
  let best = null;
  for (const q of turn ? [quad, flip(quad)] : [quad]) {
    let r = look(src, q, db, step, step > .03 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 6]);
    if (r.visual > .42) { const n = look(src, r.quad, db, step / 2, [0]); if (n.visual > r.visual) r = n; }
    if (!best || r.visual > best.visual) best = r;
    if (best.visual > .75) break;
  }
  best.seen = best.seen.map(r => ({ card: db.byId.get(r.id), visual: r.visual }));
  if (!best.seen.length) return null;
  // Rovnaká ilustrácia v inej edícii má rovnaký názov; cudzia karta sa takto podobať nesmie.
  best.gap = best.visual - stranger(best);
  return best;
}
// Vyrovnaný výrez karty s odtlačkami, ako ho čaká čítanie čísla a názvu.
export function cut(src, quad) {
  const w = Math.max(700, Math.min(1100, side(quad)));
  return { card: warp(src, quad, w, w / RATIO), looks: look(src, quad, null, .02).looks };
}
const side = q => Math.min(dist(q[0], q[1]), dist(q[3], q[2]));
export const overlap = (a, b) => dist(centre(a), centre(b)) < Math.min(side(a), side(b)) * .55;
const inside = (q, p) => q.every((a, i) => { const b = q[(i + 1) % 4]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0; });

// Miesta susedných kariet: v albume a pri tesne uložených kartách tvoria mriežku.
export function neighbours(quad, w, h) {
  const right = [(quad[1][0] - quad[0][0] + quad[2][0] - quad[3][0]) / 2, (quad[1][1] - quad[0][1] + quad[2][1] - quad[3][1]) / 2];
  const down = [(quad[3][0] - quad[0][0] + quad[2][0] - quad[1][0]) / 2, (quad[3][1] - quad[0][1] + quad[2][1] - quad[1][1]) / 2], out = [];
  for (const gap of [.06, .14, 0]) for (const [v, len] of [[right, 1], [down, RATIO]]) for (const s of [1, -1]) {
    const k = s * (1 + gap * len), q = quad.map(p => [p[0] + v[0] * k, p[1] + v[1] * k]), c = centre(q);
    if (c[0] > 0 && c[1] > 0 && c[0] < w && c[1] < h && q.every(p => p[0] > -w * .03 && p[1] > -h * .03 && p[0] < w * 1.03 && p[1] < h * 1.03)) out.push(q);
  }
  return out;
}
// Postupne prejde záber; volá sa po častiach, aby telefón nezamrzol. known = karty, ktoré už poznáme.
export function* scanSteps(src, db, known = []) {
  const hits = [...known];
  const free = q => { const c = centre(q); return !hits.some(h => overlap(h.quad, q) || inside(h.quad, c)); };
  const add = r => { if (!r) return false; const i = hits.findIndex(h => overlap(h.quad, r.quad)); if (i < 0) hits.push(r); else if (r.visual > hits[i].visual) hits[i] = r; else return false; return true; };
  const grow = function* (from) {
    const todo = [from];
    while (todo.length) for (const q of neighbours(todo.shift().quad, src.width, src.height)) {
      if (!free(q)) continue;
      const r = identify(src, q, db, .04, false); yield hits;
      if (r && free(r.quad)) { hits.push(r); todo.push(r); }
    }
  };
  const quads = findQuads(src).map(q => [q.quad, .025, true]), frames = findFrames(src).map(q => [q.quad, .035, false]), mix = [];
  for (let i = 0; i < Math.max(quads.length, frames.length); i++) { if (quads[i]) mix.push(quads[i]); if (frames[i]) mix.push(frames[i]); }
  for (const [quad, step, turn] of mix) {
    const c = centre(quad);
    if (hits.some(h => h.visual > .6 && (overlap(h.quad, quad) || inside(h.quad, c)))) continue;
    const r = identify(src, quad, db, step, turn), fresh = add(r); yield hits;
    if (fresh) yield* grow(r);
  }
  return hits;
}
export function scanStill(src, db) { const it = scanSteps(src, db); let r; do r = it.next(); while (!r.done); return r.value; }

/* ---------- krabica: čo v zábere pribudlo ---------- */
const BW = 270;
// Zmenšený záber na porovnávanie: { w, h, d, k }
export function glance(src) {
  const w = BW, h = Math.round(w * src.height / src.width);
  let half = src; while (half.width > w * 2) { const c = canvas(half.width / 2, half.height / 2); ctx(c).drawImage(half, 0, 0, c.width, c.height); half = c; }
  const c = canvas(w, h); ctx(c).drawImage(half, 0, 0, w, h);
  return { w, h, k: src.width / w, d: ctx(c).getImageData(0, 0, w, h).data };
}
// Rozdiel dvoch záberov v každom bode. Fotoaparát si pri svetlej karte upraví jas, preto sa najprv vyrovná podľa okraja.
export function change(a, b) {
  const { w, h } = b, n = w * h, out = new Uint16Array(n), gain = [1, 1, 1], m = Math.round(w * .06);
  for (let k = 0; k < 3; k++) {
    const r = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (x < m || y < m || x >= w - m || y >= h - m) { const i = (y * w + x) * 4 + k; r.push((b.d[i] + 8) / (a.d[i] + 8)); }
    gain[k] = Math.max(.6, Math.min(1.6, r.sort((p, q) => p - q)[r.length >> 1]));
  }
  for (let i = 0, j = 0; i < n; i++, j += 4) out[i] = Math.abs(b.d[j] - a.d[j] * gain[0]) + Math.abs(b.d[j + 1] - a.d[j + 1] * gain[1]) + Math.abs(b.d[j + 2] - a.d[j + 2] * gain[2]);
  return out;
}
export const share = (diff, t = 60) => { let s = 0; for (const v of diff) if (v > t) s++; return s / diff.length; };
// Podiel zmenených bodov vo štvoruholníku (v súradniciach záberu), voliteľne mimo iného.
export function changedIn(diff, g, quad, but = null, t = 60) {
  const q = quad.map(p => [p[0] / g.k, p[1] / g.k]), o = but?.map(p => [p[0] / g.k, p[1] / g.k]), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  let n = 0, s = 0, all = 0;
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(g.h, Math.max(...ys)); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(g.w, Math.max(...xs)); x++) {
    if (!inside(q, [x + .5, y + .5])) continue;
    all++; if (o && inside(o, [x + .5, y + .5])) continue;
    n++; if (diff[y * g.w + x] > t) s++;
  }
  return { part: all ? n / all : 0, changed: n ? s / n : 0 };
}
// Obrysy novej karty: tvar zmenenej plochy, prípadne karta v zábere, ktorá na nej leží.
export function newShapes(src, g, diff) {
  const { w, h } = g, n = w * h, raw = [], mask = new Uint8Array(n), wide = new Uint8Array(n);
  for (const t of [36, 60, 95]) {
    for (let i = 0; i < n; i++) wide[i] = diff[i] > t ? 1 : 0;
    // zacelí miesta, kde má karta náhodou rovnakú farbu ako to, čo je pod ňou
    mask.fill(0);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; let c = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) c += wide[i + v * w + u]; mask[i] = c >= 11 ? 1 : 0; }
    components(mask, w, h, raw);
  }
  const own = cardShapes(raw, w, g.k, 2);
  const seen = [...findQuads(src), ...findFrames(src, 40)].filter(q => { const c = changedIn(diff, g, q.quad, null, 36); return c.changed > .55; });
  return { own, seen };
}
