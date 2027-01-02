// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Spája názvy produktov Cardmarketu s názvami TCGplayer. Obchody ich píšu inak, preto sa najprv zjednotia.
//   pairs(items, offers) -> { same: Map(id -> ponuka), like: Map(id -> ponuka) }
//   same: ten istý produkt, like: rovnaký obal v inom balení (kartón krabíc, prázdna plechovka), v appke označený ako ilustračný
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DROP = new Set(['the', 'and', 'of', 'a', 'an', 'pokemon', 'tcg', 'pack', 'international', 'version', 'sealed', 'collection', 'with', 'featuring', 'boosters', 'cards', 'card', 'game', 'trading', 'expansion', 'english', 'edition', 'exclusive', 'us', 'line', 'pokeball', 'collector', 'stage']);
export function words(s) {
  s = plain(s).replace(/^wcd (\d+)/, '$1 world championship deck').replace(/['’.]/g, '').replace(/\bid\/th\b/g, 'idth').replace(/pokemon tcg:?/g, '').replace(/pokemon center/g, 'pokecenter').replace(/\((?:\d+ (?:boosters|cards|packs))\)/g, m => ` n${m.match(/\d+/)[0]} `)
    .replace(/\b(?:single|one|1)[- ]?(?:(?:pack|booster) )*blister/g, '1pk blister').replace(/\b(?:two|2)[- ]?(?:(?:pack|booster) )*blister/g, '2pk blister').replace(/\b(?:three|3)[- ]?(?:(?:pack|booster) )*blister/g, '3pk blister')
    .replace(/build (?:&|and) battle (?:kit|box)/g, 'buildbattle box').replace(/build (?:&|and) battle/g, 'buildbattle').replace(/booster (?:display|box) case/g, 'booster box case').replace(/booster display/g, 'booster box').replace(/booster pack/g, 'booster').replace(/elite trainer box(?:es)?/g, 'etb')
    .replace(/sword (?:&|and) shield/g, 'swsh').replace(/scarlet (?:&|and) violet/g, 'scvi').replace(/sun (?:&|and) moon/g, 'sumo').replace(/black (?:&|and) white/g, 'blwh').replace(/diamond (?:&|and) pearl/g, 'dipe').replace(/checklane/g, 'checklane').replace(/mini tins\b/g, 'mini tin').replace(/\bs\b/g, '').replace(/poke ball/g, 'pokeball').replace(/\bblisters\b/g, 'blister');
  return new Set((s.match(/[a-z]+\d*[a-z]*|\d+(?:st|nd|rd|th|pk)?/g) ?? []).filter(w => !DROP.has(w)).map(w => w.length > 3 && w !== 'plus' ? w.replace(/s$/, '') : w));
}
// Slová, ktoré menia produkt: musia byť na oboch stranách alebo na žiadnej.
const HARD = ['case', 'display', 'pokecenter', 'empty', 'coin', 'jp', 'chinese', 'japanese', 'korean', 'set', 'bundle', 'blister', 'tin', 'mini', 'ultra', 'premium', 'deck', 'box', 'booster', 'code', 'half', 'costco', 'plus', 'ex', 'gx', 'v', 'vmax', 'vstar', 'mega', 'figure', 'pin', 'poster', 'binder', 'buildbattle', 'battle', 'stadium', 'special', 'album', 'chest', 'vol', 'volume', 'series', 'etb', '1pk', '2pk', '3pk', '2', '3', '4', '5', '6', '8', '10', '1st', '36', '18', '24', 'jumbo', 'starter', 'theme', 'kit', 'sleeved', 'unlimited', 'idth', 'n18', 'n5', 'n6', 'n3', 'n10', 'x', 'y', 'alolan', 'galarian', 'hisuian', 'paldean', 'shiny', 'portfolio', 'sleeve', 'playmat', 'stacking', 'gift', 'checklane', 'dark', 'light', 'black', 'white', 'sleeves'];
const SHORT = w => new Set([...w].filter(x => !['ex', 'gx', 'v', 'mega', 'vmax', 'vstar'].includes(x)));
const FOREIGN = /\b(?:jp|chinese|korean|indonesian|thai|id\/th|s-ch|t-ch)\b|^c[a-z0-9.]{2,6}c:/i;
// Čím sa líši balenie, nie obal.
const PACKING = w => new Set([...w].filter(x => !['case', 'empty', 'n18', 'n5', 'n6', 'n3', 'n10', 'n36', 'display', 'pokecenter', 'jp', 'sleeved', '1st', 'unlimited', '10', '6', '12'].includes(x)));

export function pairs(items, offers) {
  const mine = items.map(([id, , name]) => ({ id, name, w: words(name), foreign: FOREIGN.test(name) })), freq = new Map(), by = new Map();
  for (const m of mine) for (const w of m.w) { freq.set(w, (freq.get(w) ?? 0) + 1); (by.get(w) ?? by.set(w, []).get(w)).push(m); }
  const idf = w => Math.log(1 + mine.length / (freq.get(w) ?? 3)), sum = s => [...s].reduce((n, x) => n + idf(x), 0);
  const same = new Map(), like = new Map(), put = (map, id, o, score) => { const old = map.get(id); if (!old || score > old.score || (score === old.score && o.code && !old.code)) map.set(id, { ...o, score }); };
  for (const o of offers) {
    // Názov balíčka v úvodzovkách a edícia zo skupiny raz na Cardmarkete sú a raz nie, preto sa skúsia všetky podoby.
    const g = o.group?.replace(/^[A-Z0-9a-z&+. ]{1,8}:\s*|^(?:SM|XY|BW|SWSH|EX)\s*-?\s*/, '') ?? '', plainName = o.name.replace(/^(?:XY|SM|SWSH|SV|EX|HGSS|BW|DP|HS)\s*-?\s+(?=\w)/, ''), noBox = plainName.replace(/\[[^\]]*\]/g, ' '), bare = plainName.replace(/["“][^"”]*["”]/g, ' ').replace(/\((?:\d+[- ]tab|reprint|new|old)\)/gi, ' ');
    const forms = [...new Set([o.name, plainName, bare, ...(/world champ/i.test(o.name) ? [o.name.replace(/:[^(]*\(/, ' (').replace(/(\d{4})s?/, '$1')] : []), ...(/["“]/.test(o.name) ? [noBox, `${g} ${noBox}`] : []), ...(g && !/misc|promo|world champ/i.test(g) ? [`${g} ${bare}`, `${o.group.replace(/^[^:]{1,8}:/, '')} ${bare}`] : [])])].map(words);
    const own = words(o.name), cand = new Set(forms.flatMap(w => [...w].sort((a, b) => (freq.get(a) ?? 1e9) - (freq.get(b) ?? 1e9)).slice(0, 3)).flatMap(x => by.get(x) ?? []));
    for (const m of cand) {
      if (m.foreign && (!o.jp || !/\bjp\b/i.test(m.name))) continue;
      for (let w of forms) {
        if (o.jp && m.w.has('jp')) w = new Set([...w, 'jp']);
        const s = (a, b) => HARD.some(h => a.has(h) !== b.has(h)) ? 0 : 2 * sum([...a].filter(x => b.has(x))) / (sum(a) + sum(b));
        const a = s(w, m.w); if (a >= .86) put(same, m.id, o, a);
        const u = PACKING(w), v = PACKING(m.w), off = ['case', 'pokecenter', 'sleeved', '1st'].reduce((n, h, i) => n + (w.has(h) !== m.w.has(h) ? [.03, .05, .02, .02][i] : 0), 0), b = s(u, v); if (b >= .9) put(like, m.id, o, b - off);
        // „Hoopa Tin“ a „Hoopa EX Tin“ je tá istá plechovka, len ju jeden obchod píše skrátene.
        else if (!m.w.has('display') && ['tin', 'blister', 'deck', 'etb'].some(h => v.has(h) && own.has(h))) { const c = s(SHORT(u), SHORT(v)); if (c >= .93) put(like, m.id, o, c - off - .1);
          // Celý náš názov je v dlhšom názve ponuky („Riolu Mini Tin“ a „Mini Tin [Riolu & Darumaka]“).
          else { const x = SHORT(v), y = SHORT(u); if (!y.has('booster') && [...x].filter(q => !HARD.includes(q)).length > 1 && [...x].every(q => y.has(q)) && !HARD.some(h => x.has(h) !== y.has(h)) && 2 * x.size > y.size) put(like, m.id, o, c - off - .2); } }
      }
    }
  }
  // Jeden produkt TCGplayer patrí len najpodobnejšiemu produktu Cardmarketu, ostatné ho dostanú ako ilustračný.
  const owner = new Map(); for (const [id, r] of same) if (!(owner.get(r.t)?.score >= r.score)) owner.set(r.t, { id, score: r.score });
  for (const [id, r] of same) if (owner.get(r.t).id !== id) same.delete(id);
  for (const id of same.keys()) if (same.get(id).pic) like.delete(id);
  return { same, like };
}
