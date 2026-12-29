// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Režim „Celá strana“: obrysy a ceny priamo v obraze pri každej karte.
import { warp, overlap } from './multi.js';
import { photoLooks, shifts, canvas } from './looks.js';

const $ = id => document.getElementById(id), SVG = 'http://www.w3.org/2000/svg', RATIO = 63 / 88;
let worker = null, onBox = null, db = null, tracks = [], sent = 0, pending = null, frozen = null, prev = null, turn = 0, idleAt = 0, serial = 0;
const live = canvas(1, 1);

function start(d) {
  if (!worker) {
    worker = new Worker(new URL('./page-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.box) return onBox?.(data);
      if (!pending || data.n !== pending.n) return;
      if (data.hit) add(data.hit); else { if (data.error) console.warn(data.error); pending = null; idleAt = performance.now(); }
    };
    worker.onerror = e => { console.warn(e.message); pending = null; idleAt = performance.now() + 3000; };
  }
  if (db?.byId !== d.byId) worker.postMessage({ cards: [...d.byId.values()].map(c => [c.id, { id: c.id, name: c.name }]) });
  db = d;
}
// Ten istý pomocník hľadá karty aj v krabici.
export function pageWorker(d, onResult) { if (d) start(d); if (onResult) onBox = onResult; return worker; }
export const learned = () => worker?.postMessage({ learned: true });
export function reset() { tracks = []; pending = null; frozen = null; prev = null; sent++; $('over').replaceChildren(); $('still').hidden = true; $('shoot').classList.remove('on'); }
export const isFrozen = () => !!frozen;

function add(hit) {
  const quad = hit.quad.map(p => [p[0] + pending.dx, p[1] + pending.dy]);
  const old = tracks.find(t => overlap(t.quad, quad));
  if (old) { if (hit.visual <= old.visual || old.id === hit.seen[0]) return; tracks.splice(tracks.indexOf(old), 1); }
  tracks.push({ key: ++serial, id: hit.seen[0], options: hit.seen, clear: hit.clear, visual: hit.visual, quad, seenTimes: frozen ? 2 : 0, miss: 0 });
}

// Posun celého obrazu oproti minulému záberu (karty sa hýbu spolu so stolom či albumom).
const GW = 72, tiny = canvas(1, 1);
function motion(src) {
  const h = Math.round(GW * src.height / src.width); if (tiny.width !== GW || tiny.height !== h) { tiny.width = GW; tiny.height = h; }
  const g = tiny.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, GW, h);
  const d = g.getImageData(0, 0, GW, h).data, now = new Float32Array(GW * h);
  for (let i = 0; i < now.length; i++) now[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2];
  const old = prev; prev = now;
  if (!old || old.length !== now.length) return [0, 0];
  const R = 7, cost = (dx, dy) => { let s = 0, n = 0; for (let y = R; y < h - R; y += 2) for (let x = R; x < GW - R; x += 2) { s += Math.abs(now[y * GW + x] - old[(y - dy) * GW + x - dx]); n++; } return s / n; };
  let best = [cost(0, 0) * .97, 0, 0];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = cost(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
  const k = src.width / GW; return [best[1] * k, best[2] * k];
}

// Doladí polohu známej karty porovnaním s jej vlastným odtlačkom.
function follow(src, t) {
  const step = t.miss || t.seenTimes % 2 ? .05 : .02, M = .12, k = 96, q = t.quad;
  const P = (u, v) => [0, 1].map(i => (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v);
  const looks = photoLooks(warp(src, [P(-M, -M), P(1 + M, -M), P(1 + M, 1 + M), P(-M, 1 + M)], k * (1 + 2 * M), k / RATIO * (1 + 2 * M)), { x: k * M, y: k / RATIO * M, w: k, h: k / RATIO }, step);
  const r = db.looks.compareAt(looks, t.id);
  if (!r || r.visual < .4) { t.miss++; return; }
  const [s, dx, dy] = shifts(step)[r.at], N = (u, v) => P(.5 + dx + (u - .5) * s, .5 + dy + (v - .5) * s);
  t.quad = [N(0, 0), N(1, 0), N(1, 1), N(0, 1)]; t.miss = 0; t.seenTimes++;
}

function grab(video) {
  const v = video.getBoundingClientRect(), vw = video.videoWidth, vh = video.videoHeight; if (!vw || !v.width) return false;
  const k = Math.max(v.width / vw, v.height / vh), sw = v.width / k, sh = v.height / k, W = Math.min(1080, Math.round(sw)), H = Math.round(W * sh / sw);
  if (live.width !== W || live.height !== H) { live.width = W; live.height = H; }
  live.getContext('2d', { willReadFrequently: true }).drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H);
  return true;
}
async function send(src) {
  const n = ++sent; pending = { n, dx: 0, dy: 0, at: performance.now() };
  const frame = await createImageBitmap(src);
  if (pending?.n !== n) return frame.close();
  worker.postMessage({ n, frame, known: tracks.map(t => t.quad) }, [frame]);
}

// Zastaví obraz (alebo zobrazí fotku) a v pokoji ho celý preskúma.
export function freeze(src) {
  const c = $('still'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.hidden = false;
  const keep = src === live ? tracks : []; reset(); tracks = keep; $('still').hidden = false; $('shoot').classList.add('on');
  c.sent = false; frozen = c;
}
export const freezeLive = () => { if (live.width > 1) freeze(live); };

// Jeden krok živého režimu. label(track) vráti text štítka, onTracks dostane práve viditeľné karty.
export function step(video, d, { label, onTracks }) {
  start(d);
  if (frozen) {
    if (!frozen.sent) { frozen.sent = true; send(frozen); }
  } else {
    if (!grab(video)) return;
    const [dx, dy] = motion(live);
    if (dx || dy) { for (const t of tracks) t.quad = t.quad.map(p => [p[0] + dx, p[1] + dy]); if (pending) { pending.dx += dx; pending.dy += dy; } }
    for (let i = 0; i < Math.min(4, tracks.length); i++) follow(live, tracks[turn++ % tracks.length]);
    tracks = tracks.filter(t => t.miss < 4 && t.quad.some(p => p[0] > 0 && p[1] > 0 && p[0] < live.width && p[1] < live.height));
    const jumped = pending && Math.hypot(pending.dx, pending.dy) > live.width * .35 && performance.now() - pending.at > 700;
    if (jumped || (!pending && performance.now() - idleAt > 250)) send(live);
  }
  const shown = tracks.filter(t => t.seenTimes >= 2);
  draw(shown, label, frozen ?? live);
  onTracks(shown, !!pending);
}
export const busy = () => !!pending;

const nodes = new Map();
export function draw(list, label, src, act = 'page-card') {
  const box = $('over'), v = box.getBoundingClientRect();
  if (!list.length && !box.firstChild) return;
  const k = src === frozen ? Math.min(v.width / src.width, v.height / src.height) : v.width / src.width, ox = (v.width - src.width * k) / 2, oy = (v.height - src.height * k) / 2;
  let svg = box.querySelector('svg');
  if (!svg) { box.replaceChildren(svg = document.createElementNS(SVG, 'svg')); nodes.clear(); }
  for (const [key, n] of nodes) if (!list.some(t => t.key === key)) { n.poly.remove(); n.tag.remove(); nodes.delete(key); }
  for (const t of list) {
    let n = nodes.get(t.key);
    if (!n) { n = { poly: svg.appendChild(document.createElementNS(SVG, 'polygon')), tag: box.appendChild(document.createElement('button')) }; n.tag.dataset.act = act; nodes.set(t.key, n); }
    const q = t.quad.map(p => [p[0] * k + ox, p[1] * k + oy]);
    n.poly.setAttribute('points', q.map(p => p.map(x => x.toFixed(1)).join(',')).join(' '));
    n.tag.style.transform = `translate(${(q.reduce((s, p) => s + p[0], 0) / 4).toFixed(1)}px,${(q.reduce((s, p) => s + p[1], 0) / 4).toFixed(1)}px) translate(-50%,-50%)`;
    const text = label(t); if (n.tag.textContent !== text) n.tag.textContent = text;
    n.tag.dataset.id = t.id;
  }
}
