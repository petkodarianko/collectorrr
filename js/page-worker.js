// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Hľadanie kariet na celej strane beží tu, mimo hlavného vlákna, aby obraz kamery nesekal.
import { scanSteps } from './multi.js';
import { loadLooks } from './api.js';
import { Eye } from './eye.js';

let byId = null, looks = null, job = 0;
const eye = new Eye();
async function box({ box: n, frame, last }) {
  try {
    const ix = await (looks ??= loadLooks()), src = new OffscreenCanvas(frame.width, frame.height);
    src.getContext('2d', { willReadFrequently: true }).drawImage(frame, 0, 0); frame.close();
    self.postMessage({ box: n, result: eye.inspect(src, { byId, looks: ix }, last) });
  } catch (e) { self.postMessage({ box: n, error: String(e) }); }
}
const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
self.onmessage = async ({ data }) => {
  if (data.cards) { byId = new Map(data.cards); looks ??= loadLooks(); looks.catch(() => { looks = null; }); return; }
  if (data.learned) { looks = loadLooks(); return; }
  if (data.boxReset) return eye.reset();
  if (data.box) return box(data);
  const my = ++job;   // novší záber zruší rozpracovaný
  try {
    const ix = await (looks ??= loadLooks());
    if (my !== job) return data.frame.close();
    const src = new OffscreenCanvas(data.frame.width, data.frame.height);
    src.getContext('2d', { willReadFrequently: true }).drawImage(data.frame, 0, 0); data.frame.close();
    const known = data.known.map(quad => ({ quad, visual: 1 })), sent = new Map(known.map(k => [k, 1]));
    let t = performance.now();
    for (const hits of scanSteps(src, { byId, looks: ix }, known)) {
      for (const h of hits) if (!sent.has(h)) { sent.set(h, 1); self.postMessage({ n: data.n, hit: { quad: h.quad, visual: h.visual, clear: h.clear, seen: h.seen.filter(s => s.card.name === h.seen[0].card.name && s.visual > h.visual - .2).map(s => s.card.id) } }); }
      if (performance.now() - t > 40) { await pause(); if (my !== job) return; t = performance.now(); }
    }
    self.postMessage({ n: data.n, done: true });
  } catch (e) { self.postMessage({ n: data.n, done: true, error: String(e) }); }
};
