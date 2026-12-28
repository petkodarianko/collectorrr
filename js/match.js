// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Rozpoznanie karty z OCR textu. Čisté funkcie bez prehliadača, testované v test/match.test.js.

export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

// "025" -> "25", "TG05" -> "TG5", "SWSH020" -> "SWSH20"
export function normNumber(s) {
  const m = String(s ?? '').toUpperCase().replace(/[\s-]/g, '').match(/^([A-Z]*)0*(\d+)([A-Z]*)$/);
  return m ? m[1] + m[2] + m[3] : String(s ?? '').toUpperCase();
}

const digits = s => s.replace(/[OQD]/g, '0').replace(/[IL|!]/g, '1').replace(/Z/g, '2').replace(/S/g, '5').replace(/B/g, '8');
const D = '[0-9OQDIL|!ZSB]';
const PREFIX = 'TG|GG|SV|RC|SH|H|SL|AR';
const PROMO = 'SWSH|SVP|MEP|HGSS|SM|XY|BW|DP';

// Vráti zoznam { num, total, prefix, promo, weight } nájdených v texte, bez duplicít.
export function parseNumbers(text) {
  const t = String(text ?? '').toUpperCase().replace(/[‘’'`"“”.,_]/g, '');
  const out = new Map();
  const add = (num, total, prefix, weight, promo = null) => {
    if (!/^\d+$/.test(num) || (total && !/^\d+$/.test(total))) return;
    const n = +num, tot = total ? +total : null;
    if (!n || n > 999 || (tot !== null && (tot < 5 || tot > 400 || n > tot * 2.2 + 30))) return;
    const key = `${promo ?? ''}|${prefix}${n}|${tot}`;
    if ((out.get(key)?.weight ?? 0) < weight) out.set(key, { num: prefix + n, total: tot, prefix, promo, weight });
  };
  for (const m of t.matchAll(new RegExp(`\\b(${PREFIX})(\\d{1,3})\\s*[/\\\\|]\\s*(?:${PREFIX})(\\d{2,3})`, 'g')))
    add(m[2], m[3], m[1], 1);
  for (const m of t.matchAll(new RegExp(`(?<![0-9A-Z/])(${D}{1,3})\\s*[/\\\\]\\s*(${D}{2,3})(?![0-9])`, 'g')))
    add(digits(m[1]), digits(m[2]), '', /^\d+\/\d+$/.test(m[0].replace(/\s/g, '')) ? 1 : .8);
  // Lomka prečítaná ako 7 alebo 1: 0257198
  for (const m of t.matchAll(/(?<!\d)(\d{3})[71](\d{3})(?!\d)/g)) add(m[1], m[2], '', .6);
  for (const m of t.matchAll(new RegExp(`\\b(${PROMO})\\s*(?:EN|DE|FR|IT|ES|PT)?\\s*(\\d{2,3})(?![0-9/])`, 'g')))
    add(m[2], null, '', .9, m[1]);
  return [...out.values()].sort((a, b) => b.weight - a.weight);
}

// Najmenší počet chýb, s ktorým sa `needle` nachádza kdekoľvek v `hay` (Sellersov algoritmus).
export function substringDistance(needle, hay) {
  let prev = new Uint8Array(hay.length + 1), cur = new Uint8Array(hay.length + 1);
  for (let i = 1; i <= needle.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= hay.length; j++)
      cur[j] = Math.min(prev[j - 1] + (needle[i - 1] === hay[j - 1] ? 0 : 1), prev[j] + 1, cur[j - 1] + 1);
    [prev, cur] = [cur, prev];
  }
  return Math.min(...prev);
}

// 0..1; dlhší zhodný názov vyhráva nad kratším ("Charizard ex" nad "Charizard").
export function nameScore(name, hay) {
  const n = norm(name);
  if (!n || !hay) return 0;
  const sim = 1 - substringDistance(n, hay) / n.length;
  return sim < .6 ? 0 : sim * (.72 + .28 * Math.min(1, n.length / 12));
}

const PROMO_SETS = { SWSH: 'swshp', SVP: 'svp', MEP: 'mep', SM: 'smp', XY: 'xyp', BW: 'bwp', HGSS: 'hgssp', DP: 'dpp' };

// cards: [{ id, localId, name, image, set }], sets: Map(id -> { official })
export function buildIndex(cards, sets) {
  const byNumber = new Map(), byName = new Map();
  for (const c of cards) {
    const k = normNumber(c.localId);
    (byNumber.get(k) ?? byNumber.set(k, []).get(k)).push(c);
    const n = norm(c.name);
    (byName.get(n) ?? byName.set(n, []).get(n)).push(c);
  }
  return { byNumber, byName, sets };
}

// Ako dobre sedí prečítané číslo a názov na konkrétnu kartu; score je 0..100.
function textScore(card, parsed, hay, index) {
  const name = nameScore(card.name, hay), key = normNumber(card.localId), official = index.sets.get(card.set)?.official;
  let best = { score: name * 45, name, numberHit: false, totalHit: false };
  for (const p of parsed) {
    if (key !== p.num && !(p.promo && key === p.promo + p.num)) continue;
    const totalHit = p.promo ? card.set === PROMO_SETS[p.promo] || key !== p.num : !!p.prefix || (p.total !== null && official === p.total);
    const score = p.weight * (totalHit ? p.prefix && p.total !== official ? 40 : 55 : 18) + name * 45;
    if (score > best.score) best = { score, name, numberHit: true, totalHit };
  }
  return best;
}

// Zoradení kandidáti podľa textu; `looks` sú karty nájdené podľa obrázka ({ card, visual }).
export function findCandidates(index, { numberText = '', nameText = '', looks = [] }, limit = 24) {
  const hay = norm(nameText).slice(0, 160), parsed = parseNumbers(numberText), found = new Map();
  const put = (card, visual) => { if (!found.has(card.id)) found.set(card.id, { card, visual: visual ?? null, ...textScore(card, parsed, hay, index) }); };
  for (const l of looks) put(l.card, l.visual);
  for (const p of parsed) for (const key of p.promo ? [p.num, p.promo + p.num] : [p.num]) for (const card of index.byNumber.get(key) ?? []) {
    const t = textScore(card, [p], hay, index);
    if (t.totalHit || (!p.promo && t.name >= .7)) put(card);
  }
  if (hay.length >= 3 && ![...found.values()].some(r => r.score >= 75)) {
    const names = [];
    for (const [n, cards] of index.byName) {
      if (n.length < 3) continue;
      const s = nameScore(n, hay);
      if (s > .6) names.push([s, cards]);
    }
    names.sort((a, b) => b[0] - a[0]);
    for (const [, cards] of names.slice(0, 4)) for (const card of cards) put(card);
  }
  const all = [...found.values()].sort((a, b) => b.score - a.score);
  return [...all.filter(r => r.visual !== null), ...all.filter(r => r.visual === null).slice(0, limit)];
}

const REPRINTS = new Set(['30th-c', 'cel25cc']);
// Spojí text s podobnosťou obrázka (visual: -1..1, null = kartu nemáme v obrazovom indexe).
export function decide(cands) {
  const ranked = cands.map(c => ({ ...c, final: c.score + (c.visual ?? .45) * 80 })).sort((a, b) => b.final - a.final);
  const [a, b] = ranked;
  if (!a) return { ranked, sure: false, byLook: false };
  const gap = b ? a.final - b.final : 99;
  const rival = Math.max(-1, ...ranked.slice(1).map(r => r.visual ?? -1));
  // Obrázok stačí, ak sa žiadna iná karta nepodobá; inak musí sedieť aj číslo alebo názov.
  const byLook = a.visual !== null && a.visual >= .6 && a.visual - rival >= .13;
  const sure = byLook
    || (a.visual !== null && a.visual >= .45 && a.totalHit && gap >= 25)
    || (a.visual === null && a.totalHit && a.name >= .7 && gap >= 12);
  // Výročné reprinty majú vytlačené aj pôvodné číslo, text ich od originálu neodlíši. Vtedy vyberie používateľ.
  const twin = sure && !REPRINTS.has(a.card.set) && ranked.find(r => REPRINTS.has(r.card.set) && r.visual >= .6 && r.visual > (a.visual ?? 0) - .13 && norm(r.card.name) === norm(a.card.name));
  if (twin) return { ranked: twin.visual > a.visual ? [twin, ...ranked.filter(r => r !== twin)] : [a, twin, ...ranked.filter(r => r !== a && r !== twin)], sure: false, byLook: false };
  return { ranked, sure, byLook };
}

/* ---------- ručné hľadanie ---------- */
// Slová v ľubovoľnom poradí: "umbreon mep", "110 umbreon", "pikachu 30th", "025/165".
const tokens = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').match(/[a-z]+|\d+(?:st|nd|rd|th)?|[^\x00-\x7f]+/g) ?? [];
export function makeSearch(cards, sets) {
  const setHay = new Map([...sets].map(([id, s]) => [id, `${tokens(s.name).join(' ')} ${tokens(id).join(' ')}`]));
  const hay = cards.map(c => ` ${tokens(c.name).join(' ')} ${tokens(c.localId).join(' ')} ${tokens(normNumber(c.localId)).join(' ')} ${setHay.get(c.set) ?? ''} `);
  return q => {
    const frac = q.match(/([a-z]*\d+)\s*\/\s*[a-z]*(\d+)/i), w = tokens(frac ? q.replace(frac[0], ' ') : q), whole = norm(q), hits = [];
    if (!frac && !w.length) return [];
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if (frac && (normNumber(c.localId) !== normNumber(frac[1]) || (sets.get(c.set)?.official !== +frac[2] && !/^[a-z]/i.test(frac[1])))) continue;
      if (!w.every(x => hay[i].includes(' ' + x))) continue;
      const n = norm(c.name);
      hits.push([(n === whole ? 0 : whole && n.startsWith(whole) ? 2 : 4) + w.reduce((s, x) => s + (hay[i].includes(` ${x} `) ? 0 : 3), 0), i]);
    }
    if (!hits.length && whole.length > 3 && !frac) for (let i = 0; i < cards.length; i++) { const n = norm(cards[i].name), d = n.includes(whole) ? 0 : n.length >= whole.length - 1 ? substringDistance(whole, n) : 9; if (d <= (whole.length > 6 ? 2 : 1)) hits.push([d, i]); }
    return hits.sort((a, b) => a[0] - b[0] || b[1] - a[1]).map(h => cards[h[1]]);
  };
}
makeSearch.words = tokens;
makeSearch.test = (words, text) => { if (!words.length) return true; const h = ' ' + tokens(text).join(' '); return words.every(w => h.includes(' ' + w)); };
