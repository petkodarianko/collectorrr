// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Skenovanie: priebežne číta kartu v rámčeku, nájde ju v databáze a pridá do portfólia.
import * as V from './vision.js';
import * as Page from './page.js';
import * as Box from './box.js';
import { findCandidates, decide } from './match.js';
import { getKV, setKV } from './store.js';
import { readCode } from './barcode.js';
import { T } from './i18n.js';

const $ = id => document.getElementById(id);
let stream = null, running = false, busy = false, cams = [], camId = null, wake = null, run = 0;
export let mode = 'one';   // 'one' = jedna karta, 'page' = celá strana, 'box' = karty padajú do krabice, 'product' = zapečatený produkt
let last = null, gone = 0, paused = false;

// db: { index, looks, byId }. Najprv obrázok; text sa číta, iba ak je kariet s podobným obrázkom viac.
export async function recognise({ card, looks }, db, modes, prev = { numberText: '', nameText: '' }, hold = null) {
  let { numberText, nameText } = prev;
  const seen = db.looks.search(looks, id => db.byId.has(id)).map(r => ({ card: db.byId.get(r.id), visual: r.visual }));
  // Karta, ktorú už máme, stále leží v zábere: text netreba čítať znova.
  const same = hold && seen.find(s => s.card.id === hold);
  if (same && same.visual >= Math.max(.6, ...seen.map(s => s.visual - .05))) return { ranked: [same], sure: true, byLook: false, numberText, nameText };
  let out = decide(findCandidates(db.index, { looks: seen }));
  for (const mode of out.byLook ? [] : modes) {
    numberText += '\n' + await V.readNumber(card, mode);
    nameText += ' ' + await V.readName(card, mode);
    out = decide(findCandidates(db.index, { numberText, nameText, looks: seen }).map(c => ({ ...c, visual: c.visual ?? db.looks.compare(looks, c.card.id) })));
    if (out.sure) break;
  }
  return { ...out, numberText, nameText };
}

export function setMode(m, hooks) { mode = m; lastCode = null; Page.reset(); Box.reset(); forget(); paused = false; if (m === 'product' && running) productLoop(hooks, run); }
export function isOpen() { return !$('scanner').hidden; }
export function resume() { paused = false; }
export function pause() { paused = true; }
export function accept(id) { last = id; gone = 0; paused = false; }
export function forget() { last = null; gone = 0; }

// hooks: { db(), onSure(card, shot), onUnsure(cards, shot), onProduct({ code } | { text, shot }), caps({ torch, zoom }), hint(text) }
export async function open(hooks) {
  const my = ++run;
  $('scanner').hidden = false; running = true; paused = false; lastCode = null; forget();
  hooks.hint(T('Pripravujem skener…'));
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
    await tune(hooks);
    // Systém vie kameru počas behu odobrať (hovor, iná aplikácia); potom ju otvor znova.
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (my === run && !document.hidden) { close(); open(hooks); } });
  } catch (e) {
    if (my !== run) return;
    hooks.hint(e.name === 'NotAllowedError' ? T('Fotoaparát je zakázaný. Povoľ ho v Nastaveniach, alebo použi tlačidlo Fotka.')
      : T('Fotoaparát sa nepodarilo spustiť. Použi tlačidlo Fotka.'));
    return;
  }
  navigator.wakeLock?.request('screen').then(w => { if (my === run) wake = w; else w.release(); }).catch(() => {});
  Box.reset();
  if (my === run) { pageLoop(hooks, my); if (mode === 'product') productLoop(hooks, my); }
  try { await ocr; } catch { if (my === run) hooks.hint(T('Čítanie textu sa nenačítalo. Skontroluj internet a otvor skener znova.')); return; }
  if (my === run) loop(hooks, my);
}

async function loop(hooks, my) {
  let tone = 0, prev, misses = 0, unsure = 0, glimpse = null;
  if (mode === 'one') hooks.hint(T('Zarovnaj kartu do rámčeka'));
  while (running && my === run) {
    await new Promise(r => setTimeout(r, 120));
    const db = hooks.db();
    if (mode !== 'one' || paused || busy || document.hidden || !db) continue;
    const c = V.grabFrame($('video'), $('frame'));
    if (!c) continue;
    busy = true;
    try {
      const r = await recognise(c, db, [tone], prev, last);
      if (!running || my !== run || paused || mode !== 'one') continue;
      const top = r.ranked[0];
      // Zhoda len podľa obrázka musí vyjsť dvakrát po sebe, aby nerozhodol rozmazaný záber.
      if (r.byLook && top.card.id !== last && top.card.id !== glimpse) { glimpse = top.card.id; continue; }
      glimpse = null;
      if (r.sure) {
        if (top.card.id === last) gone = 0;
        else { last = top.card.id; gone = 0; hooks.onSure(top.card, c); }
        prev = undefined; misses = unsure = 0; tone = 0;
        continue;
      }
      // Tá istá karta sa pridá znova, až keď medzitým zmizla zo záberu.
      const stillThere = last && top?.card.id === last;
      if (last && !stillThere && ++gone >= 3) forget();
      if (stillThere) { gone = 0; prev = undefined; tone = (tone + 1) % 3; continue; }
      if (top && (top.visual >= .55 || top.totalHit)) {
        hooks.hint(T('Čítam kartu, drž ju pokojne…'));
        if (++unsure >= 4) { paused = true; unsure = 0; prev = undefined; hooks.onUnsure(r.ranked.slice(0, 8).map(x => x.card), c); continue; }
        prev = { numberText: r.numberText.slice(-400), nameText: r.nameText.slice(-160) };
      } else if (++misses % 3 === 0) {
        prev = undefined; unsure = 0;
        if (!last) hooks.hint(misses > 12 ? T('Pridaj svetlo, obmedz odlesky alebo klepni na spúšť') : T('Zarovnaj kartu do rámčeka'));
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
    if (mode === 'box' && db && !paused && !document.hidden) { try { Box.step($('video'), db, hooks.box); } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 500)); } continue; }
    if (mode !== 'page' || !db || document.hidden) continue;
    try { Page.step($('video'), db, hooks.page); } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 500)); }
  }
}

// Produkt: kamera priebežne hľadá čiarový kód, spúšť prečíta nápisy na obale.
let productRun = 0, lastCode = null;
async function productLoop(hooks, my) {
  const me = ++productRun; let near = false;
  while (my === run && me === productRun && mode === 'product') {
    await new Promise(r => setTimeout(r, 160));
    if (paused || busy || document.hidden || mode !== 'product') continue;
    // Striedavo celý záber a rámček v plnom rozlíšení, aby kód šiel prečítať aj z diaľky.
    near = !near;
    const c = V.grabRegion($('video'), near ? $('frame') : null, near ? 1920 : 1280); if (!c) continue;
    try {
      const code = await readCode(c);
      if (!code || code === lastCode || me !== productRun || my !== run || mode !== 'product') continue;
      lastCode = code; hooks.onProduct({ code });   // ten istý kód sa znova pridá len tlačidlom „Ešte jeden“
    } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 2000)); }
  }
}
async function stillProduct(c, hooks) {
  paused = true; $('shoot').disabled = true; hooks.hint(T('Čítam obal…'));
  try {
    const code = await readCode(c).catch(() => null);
    if (code && hooks.onProduct({ code })) return;
    hooks.onProduct({ text: await V.readBox(c), shot: { card: c } });
  } catch { hooks.hint(T('Čítanie sa nepodarilo. Skontroluj internet a skús to znova.')); }
  finally { paused = false; $('shoot').disabled = false; }
}
export const shotFromFile = async (file, product) => product ? { card: await V.openPhoto(file, 1200) } : V.fromFile(file);

/* ---------- ostrenie, svetlo, priblíženie ---------- */
const track = () => stream?.getVideoTracks()[0], caps = () => track()?.getCapabilities?.() ?? {};
let zoomNow = 1;
async function tune(hooks) {
  const c = caps(), advanced = [];
  if (c.focusMode?.includes('continuous')) advanced.push({ focusMode: 'continuous' });
  if (c.exposureMode?.includes('continuous')) advanced.push({ exposureMode: 'continuous' });
  if (c.whiteBalanceMode?.includes('continuous')) advanced.push({ whiteBalanceMode: 'continuous' });
  if (advanced.length) await track().applyConstraints({ advanced }).catch(() => {});
  zoomNow = 1; hooks.caps({ torch: !!c.torch, zoom: (c.zoom?.max ?? 1) >= 2 });
}
export async function torch(on) { try { await track().applyConstraints({ advanced: [{ torch: on }] }); return true; } catch { return false; } }
export async function zoom() { const next = zoomNow === 1 ? 2 : 1; try { await track().applyConstraints({ advanced: [{ zoom: Math.max(caps().zoom.min ?? 1, next) }] }); zoomNow = next; } catch { /* zostane pôvodné */ } return zoomNow; }

async function still(shot, hooks) {
  const db = hooks.db();
  if (!db) return hooks.hint(T('Databáza kariet sa ešte sťahuje…'));
  paused = true; $('shoot').disabled = true;
  hooks.hint(T('Hľadám kartu…'));
  try {
    while (busy) await new Promise(r => setTimeout(r, 50));
    busy = true;
    const r = await recognise(shot, db, [0, 1, 2]);
    if (r.sure) { last = r.ranked[0].card.id; gone = 0; paused = false; hooks.onSure(r.ranked[0].card, shot); }
    else hooks.onUnsure(r.ranked.slice(0, 8).filter(x => x.score > 20 || (x.visual ?? 0) > .3).map(x => x.card), shot);
  } catch { hooks.hint(T('Kartu sa nepodarilo prečítať. Skús to znova.')); paused = false; }
  finally { busy = false; $('shoot').disabled = false; }
}
export const isPaused = () => paused;
export const shoot = hooks => { if (mode === 'box') return hooks.box.toggle(); if (mode === 'page') return Page.isFrozen() ? Page.reset() : Page.freezeLive(); if (mode === 'product') { const v = V.grabRegion($('video'), $('frame')); return v ? stillProduct(v, hooks) : hooks.hint(T('Fotoaparát ešte nebeží. Použi tlačidlo Fotka.')); } const c = V.grabFrame($('video'), $('frame')); return c ? still(c, hooks) : hooks.hint(T('Fotoaparát ešte nebeží. Použi tlačidlo Fotka.')); };
export const photo = async (file, hooks) => {
  if (mode === 'page') { try { Page.freeze(await V.openPhoto(file, 1900)); } catch { hooks.hint(T('Túto fotku sa nepodarilo otvoriť.')); } pageLoop(hooks, run); return; }
  if (mode === 'product') { let c; try { c = await V.openPhoto(file, 1800); } catch { return hooks.hint(T('Túto fotku sa nepodarilo otvoriť.')); } return stillProduct(c, hooks); }
  let c; try { c = await V.fromFile(file); } catch { return hooks.hint(T('Túto fotku sa nepodarilo otvoriť.')); }
  return still(c, hooks);
};

export async function nextLens(hooks) {
  if (cams.length < 2) return hooks.hint(T('Tento telefón ponúka len jeden objektív.'));
  const cur = stream?.getVideoTracks()[0]?.getSettings().deviceId, my = run;
  const next = cams[(cams.findIndex(c => c.deviceId === cur) + 1) % cams.length];
  stream?.getTracks().forEach(t => t.stop());
  try {
    const s = await V.openCamera($('video'), next.deviceId);
    if (my !== run) return s.getTracks().forEach(t => t.stop());
    stream = s; await tune(hooks); await setKV('camera', next.deviceId); hooks.hint(next.label || T('Objektív prepnutý'));
  } catch { hooks.hint(T('Objektív sa nepodarilo prepnúť.')); }
}

export function close() {
  run++; running = false; busy = false;
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  wake?.release().catch(() => {}); wake = null;
  Page.reset(); Box.reset(); $('video').srcObject = null; $('scanner').hidden = true;
}
