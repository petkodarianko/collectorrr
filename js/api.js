// TCGdex: otvorená databáza všetkých kariet a edícií, nové edície pribúdajú automaticky.
import { getKV, setKV } from './store.js';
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

export const img = (card, q = 'low') => card?.image ? `${card.image}/${q}.webp` : null;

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
  return ix;
}

// Karty, ktoré pribudli po vydaní aplikácie (nové edície): telefón si ich odtlačky dopočíta sám.
let learning = false;
export async function learnNew(ix, cards) {
  if (learning) return 0;
  learning = true; let learned = 0;
  try {
    const failed = await getKV('looksFailed') ?? {}, now = Date.now();
    const todo = cards.filter(c => c.image && !ix.has.has(c.id) && !(now - failed[c.id] < 3 * DAY));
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
