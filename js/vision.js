// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Kamera, výrez karty, čítanie textu (Tesseract beží priamo v telefóne).
import { photoLooks, canvas } from './looks.js';
import Tesseract from '../vendor/tesseract/tesseract.esm.min.js';

export const CARD_RATIO = 63 / 88;
const ctx2d = c => c.getContext('2d', { willReadFrequently: true });

/* ---------- OCR ---------- */
let worker;
export function loadOCR() {
  return worker ??= (async () => {
    const base = new URL('../vendor/tesseract/', import.meta.url).href;
    const w = await Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base.slice(0, -1), workerBlobURL: false, cacheMethod: 'none' });
    await w.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '300' });
    return w;
  })().catch(e => { worker = null; throw e; });
}

// Pás karty -> šedý, kontrastný, zväčšený. mode 1 = invertovaný (biely text), 2 = najtmavší kanál.
function strip(card, [x, y, w, h], width, mode) {
  const c = canvas(width, width * (h * card.height) / (w * card.width)), g = ctx2d(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(card, x * card.width, y * card.height, w * card.width, h * card.height, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const v = mode === 2 ? Math.min(d[i], d[i + 1], d[i + 2]) : (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    d[i] = v; hist[v]++;
  }
  const n = c.width * c.height; let lo = 0, hi = 255, a = 0, b = 0;
  while ((a += hist[lo]) < n * .02 && lo < 254) lo++;
  while ((b += hist[hi]) < n * .02 && hi > lo + 1) hi--;
  for (let i = 0; i < d.length; i += 4) {
    let v = Math.max(0, Math.min(255, (d[i] - lo) * 255 / (hi - lo)));
    if (mode === 1) v = 255 - v;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
const read = async c => (await (await loadOCR()).recognize(c)).data.text;

// Číslo je dole vľavo (nové karty) alebo dole vpravo (staršie); názov je hore.
// Číslo je pri nových kartách vľavo, pri starších vpravo. Najprv celý pás, potom zväčšené polovice bez textu z druhej strany.
export async function readNumber(card, mode = 0) {
  if (mode === 0) return read(strip(card, [.02, .905, .96, .085], 1500, 0));
  const half = x => read(strip(card, [x, .925, .43, .055], 1100, mode - 1));
  return `${await half(.03)}\n${await half(.55)}`;
}
export const readName = (card, mode = 0) => read(strip(card, [.03, .025, .94, .095], 1000, mode));

// Obal produktu: veľké nápisy kdekoľvek na zábere, v dvoch úpravách kontrastu.
export async function readBox(c) { let t = ''; for (const mode of [0, 2, 1]) t += '\n' + await read(strip(c, [0, 0, 1, 1], Math.min(1400, Math.max(900, c.width)), mode)); return t; }

/* ---------- Výrez karty ---------- */
// Nájde kartu na jednofarebnejšom podklade; vráti obdĺžnik alebo null.
export function detectCard(src) {
  const w = 160, h = Math.round(w * src.height / src.width), c = canvas(w, h), g = ctx2d(c);
  g.drawImage(src, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, edge = [[], [], []];
  const px = (x, y, k) => d[(y * w + x) * 4 + k];
  for (let x = 0; x < w; x++) for (const y of [0, 1, h - 2, h - 1]) for (let k = 0; k < 3; k++) edge[k].push(px(x, y, k));
  for (let y = 0; y < h; y++) for (const x of [0, 1, w - 2, w - 1]) for (let k = 0; k < 3; k++) edge[k].push(px(x, y, k));
  const bg = edge.map(e => e.sort((a, b) => a - b)[e.length >> 1]);
  const rows = new Uint16Array(h), cols = new Uint16Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (Math.abs(px(x, y, 0) - bg[0]) + Math.abs(px(x, y, 1) - bg[1]) + Math.abs(px(x, y, 2) - bg[2]) > 75) { rows[y]++; cols[x]++; }
  const span = (a, min) => { let s = 0, e = a.length - 1; while (s < e && a[s] < min) s++; while (e > s && a[e] < min) e--; return [s, e + 1]; };
  const [y0, y1] = span(rows, w * .3), [x0, x1] = span(cols, h * .3);
  const bw = (x1 - x0) / w * src.width, bh = (y1 - y0) / h * src.height, r = bw / bh;
  if (r < .66 || r > .77 || bw * bh < src.width * src.height * .2) return null;
  return { x: x0 / w * src.width, y: y0 / h * src.height, w: bw, h: bh };
}
function crop(src, r) {
  const k = Math.min(1, 1500 / r.w), c = canvas(r.w * k, r.h * k), g = ctx2d(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return c;
}

// Výrez z videa podľa rámčeka na obrazovke (video má object-fit: cover).
export function grabFrame(video, frameEl) {
  const v = video.getBoundingClientRect(), f = frameEl.getBoundingClientRect(), vw = video.videoWidth, vh = video.videoHeight;
  if (!vw) return null;
  const k = Math.max(v.width / vw, v.height / vh), ox = (v.width - vw * k) / 2, oy = (v.height - vh * k) / 2;
  const r = { x: (f.left - v.left - ox) / k, y: (f.top - v.top - oy) / k, w: f.width / k, h: f.height / k };
  const m = r.w * .07, x = Math.max(0, r.x - m), y = Math.max(0, r.y - m);
  const wide = crop(video, { x, y, w: Math.min(vw, r.x + r.w + m) - x, h: Math.min(vh, r.y + r.h + m) - y });
  const hit = detectCard(wide), s = wide.width / (Math.min(vw, r.x + r.w + m) - x);
  const at = hit ?? { x: (r.x - x) * s, y: (r.y - y) * s, w: r.w * s, h: r.h * s };
  return { card: crop(wide, at), looks: photoLooks(wide, at, hit ? .02 : .035) };
}

// Celý viditeľný obraz, alebo jeho časť v rámčeku.
export function grabRegion(video, frameEl, max = 1800) {
  const v = video.getBoundingClientRect(), f = (frameEl ?? video).getBoundingClientRect(), vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !v.width) return null;
  const k = Math.max(v.width / vw, v.height / vh), ox = (v.width - vw * k) / 2, oy = (v.height - vh * k) / 2;
  const x = Math.max(0, (f.left - v.left - ox) / k), y = Math.max(0, (f.top - v.top - oy) / k), w = Math.min(vw - x, f.width / k), h = Math.min(vh - y, f.height / k), s = Math.min(1, max / Math.max(w, h)), c = canvas(w * s, h * s);
  ctx2d(c).drawImage(video, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

// Fotka z galérie alebo natívneho fotoaparátu.
export async function openPhoto(file, max = 3000) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = canvas(im.naturalWidth * k, im.naturalHeight * k);
    ctx2d(c).drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
export async function fromFile(file) {
  const c = await openPhoto(file), hit = detectCard(c);
  const w = Math.min(c.width, c.height * CARD_RATIO), h = w / CARD_RATIO;
  const at = hit ?? { x: (c.width - w) / 2, y: (c.height - h) / 2, w, h };
  return { card: crop(c, at), looks: photoLooks(c, at, hit ? .02 : .035) };
}

/* ---------- Kamera ---------- */
export async function openCamera(video, deviceId) {
  // Android pri 4K často spomalí obraz, 1440p stačí aj na prečítanie čísla karty.
  const size = /Android/.test(navigator.userAgent) ? { width: { ideal: 2560 }, height: { ideal: 1440 } } : { width: { ideal: 3840 }, height: { ideal: 2160 } };
  const get = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...size, ...v } });
  let stream;
  try { stream = await get(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }); }
  catch (e) { if (!deviceId || e.name === 'NotAllowedError') throw e; stream = await get({ facingMode: { ideal: 'environment' } }); }
  video.srcObject = stream;
  await video.play();
  return stream;
}
// Zadné kamery. Spojené (dual wide / triple) vedia samy prepnúť na makro, preto idú prvé.
export async function backCameras() {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const back = all.filter(d => /back|rear|environment|zadn/i.test(d.label));
  const rank = d => /triple|trojit/i.test(d.label) ? 0 : /dual wide|duálna širok/i.test(d.label) ? 1 : /tele/i.test(d.label) ? 9 : 5;
  return (back.length ? back : all).sort((a, b) => rank(a) - rank(b));
}
