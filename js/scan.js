// Skenovanie: priebežne číta kartu v rámčeku, nájde ju v databáze a pridá do portfólia.
import * as V from './vision.js';
import * as Page from './page.js';
import { findCandidates, decide } from './match.js';
import { getKV, setKV } from './store.js';

const $ = id => document.getElementById(id);
let stream = null, running = false, busy = false, cams = [], camId = null, wake = null, run = 0;
export let mode = 'one';   // 'one' = jedna karta, 'page' = celá strana
let last = null, gone = 0, paused = false;

// db: { index, looks, byId }. Najprv obrázok; text sa číta, iba ak je kariet s podobným obrázkom viac.
export async function recognise({ card, looks }, db, modes, prev = { numberText: '', nameText: '' }) {
  let { numberText, nameText } = prev;
  const seen = db.looks.search(looks, id => db.byId.has(id)).map(r => ({ card: db.byId.get(r.id), visual: r.visual }));
  let out = decide(findCandidates(db.index, { looks: seen }));
  for (const mode of out.byLook ? [] : modes) {
    numberText += '\n' + await V.readNumber(card, mode);
    nameText += ' ' + await V.readName(card, mode);
    out = decide(findCandidates(db.index, { numberText, nameText, looks: seen }).map(c => ({ ...c, visual: c.visual ?? db.looks.compare(looks, c.card.id) })));
    if (out.sure) break;
  }
  return { ...out, numberText, nameText };
}

export function setMode(m) { mode = m; Page.reset(); forget(); paused = false; }
export function isOpen() { return !$('scanner').hidden; }
export function resume() { paused = false; }
export function accept(id) { last = id; gone = 0; paused = false; }
export function forget() { last = null; gone = 0; }

// hooks: { db(), onSure(card), onUnsure(cards), hint(text) }
export async function open(hooks) {
  const my = ++run;
  $('scanner').hidden = false; running = true; paused = false; forget();
  hooks.hint('Pripravujem skener…');
  const ocr = V.loadOCR();
  ocr.catch(() => {});
  try {
    camId = await getKV('camera') ?? null;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NoCamera' });
    const s = await V.openCamera($('video'), camId);
    if (my !== run) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s;
    cams = await V.backCameras();
    if (!camId && cams[0]?.deviceId && /triple|trojit|dual wide|duálna širok/i.test(cams[0].label)) {
      stream.getTracks().forEach(t => t.stop());
      stream = await V.openCamera($('video'), camId = cams[0].deviceId);
    }
    if (my !== run) { stream?.getTracks().forEach(t => t.stop()); return; }
  } catch (e) {
    if (my !== run) return;
    hooks.hint(e.name === 'NotAllowedError' ? 'Fotoaparát je zakázaný. Povoľ ho v Nastaveniach, alebo použi tlačidlo Fotka.'
      : 'Fotoaparát sa nepodarilo spustiť. Použi tlačidlo Fotka.');
    return;
  }
  navigator.wakeLock?.request('screen').then(w => { if (my === run) wake = w; else w.release(); }).catch(() => {});
  if (my === run) pageLoop(hooks, my);
  try { await ocr; } catch { if (my === run) hooks.hint('Čítanie textu sa nenačítalo. Skontroluj internet a otvor skener znova.'); return; }
  if (my === run) loop(hooks, my);
}

async function loop(hooks, my) {
  let tone = 0, prev, misses = 0, unsure = 0, glimpse = null;
  if (mode === 'one') hooks.hint('Zarovnaj kartu do rámčeka');
  while (running && my === run) {
    await new Promise(r => setTimeout(r, 120));
    const db = hooks.db();
    if (mode !== 'one' || paused || busy || document.hidden || !db) continue;
    const c = V.grabFrame($('video'), $('frame'));
    if (!c) continue;
    busy = true;
    try {
      const r = await recognise(c, db, [tone], prev);
      if (!running || my !== run || paused || mode !== 'one') continue;
      const top = r.ranked[0];
      // Zhoda len podľa obrázka musí vyjsť dvakrát po sebe, aby nerozhodol rozmazaný záber.
      if (r.byLook && top.card.id !== last && top.card.id !== glimpse) { glimpse = top.card.id; continue; }
      glimpse = null;
      if (r.sure) {
        if (top.card.id === last) gone = 0;
        else { last = top.card.id; gone = 0; hooks.onSure(top.card); }
        prev = undefined; misses = unsure = 0; tone = 0;
        continue;
      }
      // Tá istá karta sa pridá znova, až keď medzitým zmizla zo záberu.
      const stillThere = last && top?.card.id === last;
      if (last && !stillThere && ++gone >= 3) forget();
      if (stillThere) { gone = 0; prev = undefined; tone = (tone + 1) % 3; continue; }
      if (top && (top.visual >= .55 || top.totalHit)) {
        hooks.hint('Čítam kartu, drž ju pokojne…');
        if (++unsure >= 4) { paused = true; unsure = 0; prev = undefined; hooks.onUnsure(r.ranked.slice(0, 8).map(x => x.card)); continue; }
        prev = { numberText: r.numberText.slice(-400), nameText: r.nameText.slice(-160) };
      } else if (++misses % 3 === 0) {
        prev = undefined; unsure = 0;
        if (!last) hooks.hint(misses > 12 ? 'Pridaj svetlo, obmedz odlesky alebo klepni na spúšť' : 'Zarovnaj kartu do rámčeka');
      }
      tone = (tone + 1) % 3;
    } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 800)); }
    finally { busy = false; }
  }
}

let looping = 0;
async function pageLoop(hooks, my) {
  if (looping === my) return;
  looping = my;
  while (my === run) {
    await new Promise(r => requestAnimationFrame(r));
    const db = hooks.db();
    if (my !== run) return;
    if (mode !== 'page' || !db || document.hidden) continue;
    try { Page.step($('video'), db, hooks.page); } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 500)); }
  }
}

async function still(shot, hooks) {
  const db = hooks.db();
  if (!db) return hooks.hint('Databáza kariet sa ešte sťahuje…');
  paused = true; $('shoot').disabled = true;
  hooks.hint('Hľadám kartu…');
  try {
    while (busy) await new Promise(r => setTimeout(r, 50));
    busy = true;
    const r = await recognise(shot, db, [0, 1, 2]);
    if (r.sure) { last = r.ranked[0].card.id; gone = 0; paused = false; hooks.onSure(r.ranked[0].card); }
    else hooks.onUnsure(r.ranked.slice(0, 8).map(x => x.card));
  } catch { hooks.hint('Kartu sa nepodarilo prečítať. Skús to znova.'); paused = false; }
  finally { busy = false; $('shoot').disabled = false; }
}
export const shoot = hooks => { if (mode === 'page') return Page.isFrozen() ? Page.reset() : Page.freezeLive(); const c = V.grabFrame($('video'), $('frame')); return c ? still(c, hooks) : hooks.hint('Fotoaparát ešte nebeží. Použi tlačidlo Fotka.'); };
export const photo = async (file, hooks) => {
  if (mode === 'page') { try { Page.freeze(await V.openPhoto(file, 1900)); } catch { hooks.hint('Túto fotku sa nepodarilo otvoriť.'); } pageLoop(hooks, run); return; }
  let c; try { c = await V.fromFile(file); } catch { return hooks.hint('Túto fotku sa nepodarilo otvoriť.'); }
  return still(c, hooks);
};

export async function nextLens(hooks) {
  if (cams.length < 2) return hooks.hint('Tento telefón ponúka len jeden objektív.');
  const cur = stream?.getVideoTracks()[0]?.getSettings().deviceId, my = run;
  const next = cams[(cams.findIndex(c => c.deviceId === cur) + 1) % cams.length];
  stream?.getTracks().forEach(t => t.stop());
  try {
    const s = await V.openCamera($('video'), next.deviceId);
    if (my !== run) return s.getTracks().forEach(t => t.stop());
    stream = s; await setKV('camera', next.deviceId); hooks.hint(next.label || 'Objektív prepnutý');
  } catch { hooks.hint('Objektív sa nepodarilo prepnúť.'); }
}

export function close() {
  run++; running = false; busy = false;
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  wake?.release().catch(() => {}); wake = null;
  Page.reset(); $('video').srcObject = null; $('scanner').hidden = true;
}
