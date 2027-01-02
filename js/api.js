// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// TCGdex: otvorená databáza všetkých kariet a edícií, nové edície pribúdajú automaticky.
import { getKV, setKV, all, put, del } from './store.js';
import { LookIndex, signature, DIM } from './looks.js';
const API = 'https://api.tcgdex.net/v2';
const DAY = 864e5;

async function json(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(r => setTimeout(r, 600 * i));
    }
  }
}

// Obrázok karty: TCGdex, inak náhradný zdroj z feed/images.json, inak vlastná fotka používateľa.
const spare = new Map(), photos = new Map();
const SPARE = { p: (x, hi) => `https://images.pokemontcg.io/${x}${hi ? '_hires' : ''}.png`, t: (x, hi) => `https://tcgplayer-cdn.tcgplayer.com/product/${x}_${hi ? 'in_1000x1000' : '200w'}.jpg`,
  d: (x, hi) => `https://assets.tcgdex.net/${x}/${hi ? 'high' : 'low'}.webp` };
const spareUrl = (x, hi) => x && SPARE[x[0]]?.(x.slice(2), hi);
export function img(card, q = 'low') {
  if (!card) return null;
  if (card.image) return `${card.image}/${q}.webp`;
  if (card.like && photos.has(card.id ?? card.cardId)) return photos.get(card.id ?? card.cardId).thumb;   // vlastná fotka je lepšia ako ilustračná
  return spareUrl(card.pic ?? spare.get(card.id ?? card.cardId), q === 'high') ?? photos.get(card.id ?? card.cardId)?.thumb ?? null;
}
export const ownPhoto = id => photos.has(id);
export async function dropPhoto(id) { photos.delete(id); await del('photos', id); }
// Čo k edíciám dopĺňa feed/sets.json: chýbajúce logo, číslo v archíve cien a deň vydania.
let more = {};
export const logoOf = s => more[s.id]?.l ?? (s.logo ? `${s.logo}.webp` : null), histSet = id => more[id]?.h ?? null, released = id => more[id]?.d ?? null;
export async function loadPictures() {
  for (const p of await all('photos').catch(() => [])) photos.set(p.id, p);
  const get = f => fetch(new URL(`../feed/${f}`, import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null), [pics, sets] = await Promise.all([get('images.json'), get('sets.json')]);
  for (const [id, x] of Object.entries(pics ?? {})) spare.set(id, x);
  more = sets ?? more;
}
// Vlastná fotka: slúži ako obrázok a pri karte bez odtlačku aj na ďalšie rozpoznávanie.
export async function savePhoto(id, shot, sig, ix) {
  const w = 300, c = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * shot.height / shot.width) });
  c.getContext('2d').drawImage(shot, 0, 0, c.width, c.height);
  const row = { id, thumb: c.toDataURL('image/jpeg', .8), sig: sig ? [...sig] : null, dim: DIM, at: Date.now() };
  photos.set(id, row); await put('photos', row);
  if (sig && ix && !ix.has.has(id)) ix.add([id], new Int8Array(sig));
}

// Karty z mobilnej hry TCG Pocket neexistujú fyzicky, preto ich vynechávame.
async function download(lang) {
  const [cards, sets, pocket] = await Promise.all([
    json(`${API}/${lang}/cards`), json(`${API}/${lang}/sets`), json(`${API}/${lang}/series/tcgp`).catch(() => null)]);
  if (!cards?.length || !sets?.length) throw new Error('Databáza kariet je prázdna.');
  const skip = new Set((pocket?.sets ?? []).map(s => s.id));
  const isPocket = id => skip.has(id) || /^(A\d|B\d|P-[AB])/.test(id);
  const list = cards.map(c => ({ id: c.id, localId: String(c.localId), name: c.name, image: c.image, set: c.id.slice(0, c.id.length - String(c.localId).length - 1) })).filter(c => !isPocket(c.set));
  const used = new Set(list.map(c => c.set));
  return {
    at: Date.now(), lang, cards: list,
    sets: sets.filter(s => used.has(s.id)).map(s => ({ id: s.id, name: s.name, logo: s.logo, official: s.cardCount?.official ?? 0, total: s.cardCount?.total ?? 0 })),
  };
}

// Vráti uloženú databázu hneď; ak je staršia ako deň, na pozadí stiahne novú a zavolá onUpdate.
export async function loadDatabase(lang, { force = false, onUpdate } = {}) {
  const key = `index:${lang}`, old = await getKV(key);
  const refresh = async () => {
    const fresh = await download(lang);
    const known = new Set(old?.sets.map(s => s.id)), was = new Map(old?.sets.map(s => [s.id, s.newSince]));
    for (const s of fresh.sets) s.newSince = old ? (known.has(s.id) ? was.get(s.id) : Date.now()) : undefined;
    await setKV(key, fresh);
    return fresh;
  };
  if (!old || force) return refresh();
  if (Date.now() - old.at > DAY) refresh().then(onUpdate).catch(() => {});
  return old;
}

export const fetchCard = (id, lang) => json(`${API}/${lang}/cards/${encodeURIComponent(id)}`);
export const fetchSet = (id, lang) => json(`${API}/${lang}/sets/${encodeURIComponent(id)}`);

export async function usdEur() {
  const old = await getKV('usdEur');
  if (old && Date.now() - old.at < DAY) return old.rate;
  try {
    const rate = (await json('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR', 1))?.rates?.EUR;
    if (rate > 0) { await setKV('usdEur', { at: Date.now(), rate }); return rate; }
  } catch { /* bez kurzu ostane karta bez náhradnej ceny */ }
  return old?.rate ?? null;
}

export async function pool(list, n, fn) {
  const q = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); }));
}

/* ---------- vizuálny index ---------- */
export async function loadLooks() {
  const get = async f => { const r = await fetch(new URL(`../data/${f}`, import.meta.url)); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
  const [ids, buf] = await Promise.all([get('looks.json').then(r => r.json()), get('looks.bin').then(r => r.arrayBuffer())]);
  if (buf.byteLength !== ids.length * DIM) throw new Error('Obrazový index je neúplný.');
  const ix = new LookIndex();
  ix.add(ids, new Int8Array(buf));
  const extra = await getKV('looks');
  if (extra?.dim === DIM) ix.add(extra.ids, extra.bytes);
  const mine = (await all('photos').catch(() => [])).filter(p => p.sig && p.dim === DIM && !ix.has.has(p.id));
  if (mine.length) { const b = new Int8Array(mine.length * DIM); mine.forEach((p, i) => b.set(p.sig, i * DIM)); ix.add(mine.map(p => p.id), b); }
  return ix;
}

// Karty, ktoré pribudli po vydaní aplikácie (nové edície): telefón si ich odtlačky dopočíta sám.
let learning = false;
export async function learnNew(ix, cards) {
  if (learning) return 0;
  learning = true; let learned = 0;
  try {
    const failed = await getKV('looksFailed') ?? {}, now = Date.now();
    const todo = cards.filter(c => img(c)?.startsWith('https:') && !ix.has.has(c.id) && !(now - failed[c.id] < 3 * DAY));
    for (let i = 0; i < todo.length; i += 40) {
      const ids = [], rows = [];
      await pool(todo.slice(i, i + 40), 4, async c => {
        try {
          const im = new Image(); im.crossOrigin = 'anonymous'; im.src = img(c); await im.decode();
          rows.push(signature(im)); ids.push(c.id);
        } catch { failed[c.id] = now; }
      });
      if (!navigator.onLine) break;
      if (ids.length) {
        const bytes = new Int8Array(ids.length * DIM); rows.forEach((r, k) => bytes.set(r, k * DIM));
        ix.add(ids, bytes); learned += ids.length;
        const old = await getKV('looks'), keep = old?.dim === DIM ? old : { ids: [], bytes: new Int8Array(0) };
        const all = new Int8Array(keep.bytes.length + bytes.length); all.set(keep.bytes); all.set(bytes, keep.bytes.length);
        await setKV('looks', { dim: DIM, ids: [...keep.ids, ...ids], bytes: all });
      }
      await setKV('looksFailed', failed);
    }
    return learned;
  } finally { learning = false; }
}
