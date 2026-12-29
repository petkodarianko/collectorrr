// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Režim „Krabica“: telefón leží na podstavci nad krabicou a karty, ktoré do nej padajú, sa pridávajú samy.
import { canvas } from './looks.js';
import { cut } from './multi.js';
import { grabRegion } from './vision.js';
import { pageWorker, draw } from './page.js';

const GW = 54, QUIET = 220, tiny = canvas(1, 1);
let prev = null, still = 0, at = 0, dirty = true, tries = 0, pending = null, n = 0, tag = null, wait = 0, fails = 0;

export function reset(forget = true) { prev = null; still = 0; dirty = true; tries = 0; pending = null; n++; tag = null; wait = 0; if (forget) pageWorker()?.postMessage({ boxReset: true }); }
export const mark = (quad, src, text, id) => { tag = quad && { key: 'box', quad, src, text, id }; };

// Najväčšia zmena v niektorej časti obrazu oproti minulému pohľadu; malá = v krabici sa nič nehýbe.
function moving(video) {
  const v = video.getBoundingClientRect(), h = Math.round(GW * v.height / v.width) || 80, vw = video.videoWidth, vh = video.videoHeight;
  if (tiny.width !== GW || tiny.height !== h) { tiny.width = GW; tiny.height = h; prev = null; }
  const k = Math.max(v.width / vw, v.height / vh), sw = v.width / k, sh = v.height / k, g = tiny.getContext('2d', { willReadFrequently: true });
  g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, GW, h);
  const d = g.getImageData(0, 0, GW, h).data, now = new Float32Array(GW * h), old = prev;
  for (let i = 0; i < now.length; i++) now[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  prev = now; if (!old) return 99;
  let mean = 0; for (let i = 0; i < now.length; i++) mean += now[i] - old[i]; mean /= now.length;   // zmena jasu celého obrazu nie je pohyb
  let top = 0;
  for (let y = 0; y + 6 <= h; y += 6) for (let x = 0; x + 6 <= GW; x += 6) { let s = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) s += Math.abs(now[(y + j) * GW + x + i] - old[(y + j) * GW + x + i] - mean); top = Math.max(top, s / 36); }
  return top;
}

// Jeden krok. hooks: { onCards([{ quad, seen }], src, first), onNote('ready' | 'back' | 'lost' | 'fail'), toggle() }
export function step(video, db, hooks) {
  const now = performance.now();
  if (now - at < 70) return;
  at = now;
  if (!video.videoWidth) return;
  const shake = moving(video);
  if (shake > 7) { if (!dirty && tag) tag = null; dirty = true; still = now; tries = 0; wait = 0; }
  if (tag) draw([tag], t => t.text, tag.src, 'box-card'); else draw([], null, video);
  if (pending) { if (now - pending.at > 9000) { pending = null; dirty = true; } return; }
  if (!dirty || now - still < QUIET || now < wait) return;
  const src = grabRegion(video, null, 2400); if (!src) return;
  dirty = false; send(src, db, hooks, now);
}
async function send(src, db, hooks, now) {
  const my = ++n; pending = { n: my, at: now };
  const w = Math.min(1080, src.width), k = src.width / w, small = canvas(w, src.height / k);
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, small.width, small.height);
  const frame = await createImageBitmap(small);
  if (pending?.n !== my) return frame.close();
  const worker = pageWorker(db, data => {
    if (data.box !== my || pending?.n !== my) return;
    pending = null;
    if (data.error) { console.warn(data.error); dirty = true; wait = performance.now() + 1500; if (++fails > 3) hooks.onNote('fail'); return; }
    fails = 0;
    const r = data.result;
    if (r.retry) { tries++; dirty = true; wait = performance.now() + 260; return; }
    tries = 0;
    const up = c => ({ ...c, quad: c.quad.map(p => [p[0] * k, p[1] * k]) });
    if (r.cards.length || r.unknown) hooks.onCards([...r.cards.map(up), ...(r.unknown ? [up(r.unknown)] : [])], src, !!r.first);
    else hooks.onNote(r.lost ? 'lost' : r.back ? 'back' : 'ready');
  });
  worker.postMessage({ box: my, frame, last: tries >= 3 }, [frame]);
}
export { cut };
