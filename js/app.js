// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
import * as P from './portfolio.js';
import * as db from './store.js';
import * as Scan from './scan.js';
import * as Page from './page.js';
import * as Box from './box.js';
import * as Products from './products.js';
import * as Social from './social.js';
import * as Chat from './chat.js';
import * as Profile from './profile.js';
import * as Studio from './studio.js';
import { loadDatabase, loadLooks, learnNew, loadPictures, savePhoto, ownPhoto, dropPhoto, img, logoOf, released } from './api.js';
import { buildIndex, normNumber, makeSearch } from './match.js';
import { variantLabel, defaultVariant } from './prices.js';
import { pick, noFilters, filtered } from './mine.js';
import { drawChart, priceChart } from './chart.js';
import { euPoints, usPoints } from './trend.js';
import { APP } from './config.js';
import { LEGAL } from './legal.js';
import { $, esc, eur, pct, signed, karty, produkty, kusy, icon, art, toast, openSheet, closeSheet, ask, theme, setTheme, beep, head, put, isIOS, isAndroid, inApp, installed, copy } from './ui.js';
import { T, LANG, LOCALE, UI_LANGS, plural, saved, setLang } from './i18n.js';

const { isProduct } = Products;
const LANGS = { en: T('Angličtina'), de: T('Nemčina'), fr: T('Francúzština'), es: T('Španielčina'), it: T('Taliančina'), pt: T('Portugalčina') };

export const S = { tab: 'portfolio', kind: 'card', trade: false, set: null, q: '', sort: 'value', psort: 'newest', type: '', range: 0, shown: 60, lang: 'en', me: { name: '', email: '' }, data: null, index: null, find: null, looks: null, byId: new Map(), setMap: new Map(), dbError: false, prodError: false, sheet: null, pack: [], result: null, progress: '' };
const label = v => v === 'sealed' ? T('Zapečatené') : variantLabel(v);
const total = id => { let n = 0; for (const i of P.items.values()) if (i.cardId === id) n += i.qty; return n; };
const itemOf = id => [...P.items.values()].find(i => i.cardId === id);
export const anyById = id => isProduct(id) ? Products.byId.get(id) : S.byId.get(id);
export const setName = c => S.setMap.get(c?.set)?.name ?? c?.setName ?? '';

/* ---------- databáza ---------- */
function useData(d) {
  S.data = d; S.dbError = false;
  S.setMap = new Map(d.sets.map(s => [s.id, s]));
  S.byId = new Map(d.cards.map(c => [c.id, c]));
  S.index = buildIndex(d.cards, S.setMap);
  S.find = makeSearch(d.cards, S.setMap);
  teach(); render();
}
async function initData(force = false) {
  const lang = S.lang;
  try { const d = await loadDatabase(lang, { force, onUpdate: n => n.lang === S.lang && useData(n) }); if (lang === S.lang) useData(d); return true; }
  catch (e) { console.warn(e); if (!S.data) S.dbError = true; render(); return false; }
}
async function initProducts(force = false) {
  try { await Products.load(force); S.prodError = false; render(); return true; } catch (e) { console.warn(e); S.prodError = true; render(); return false; }
}
const cardById = id => S.byId.get(id);
// Edícia bez loga dostane začiatočné písmená názvu.
const short = n => { const w = n.split(/[\s:&-]+/).filter(x => /^[\p{L}\d]/u.test(x)); return w.length > 1 ? w.slice(0, 4).map(x => /^\d/.test(x) ? x : x[0].toUpperCase()).join('') : n.slice(0, 8); };
const teach = () => { if (S.looks && S.data) learnNew(S.looks, S.data.cards).then(n => n && Page.learned()).catch(console.warn); };
async function initLooks() { try { S.looks ??= await loadLooks(); teach(); } catch (e) { console.warn(e); } }

/* ---------- obrazovky ---------- */
const FAN = `<svg class="fan" viewBox="0 0 190 150" aria-hidden="true"><defs><linearGradient id="fg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7ff0cf"/><stop offset=".35" stop-color="#7cc4ff"/><stop offset=".65" stop-color="#b79bff"/><stop offset="1" stop-color="#ff9fc0"/></linearGradient></defs><g transform="translate(95 140)"><g transform="rotate(-20)"><rect x="-38" y="-116" width="76" height="106" rx="8" fill="#2340e8"/></g><g transform="rotate(20)"><rect x="-38" y="-116" width="76" height="106" rx="8" fill="#11141f"/></g><rect x="-38" y="-124" width="76" height="106" rx="8" fill="url(#fg)"/><rect x="-31" y="-114" width="62" height="48" rx="4" fill="#fff" opacity=".85"/><rect x="-31" y="-58" width="44" height="6" rx="3" fill="#11141f"/><rect x="-31" y="-46" width="58" height="4" rx="2" fill="#11141f" opacity=".5"/><rect x="-31" y="-37" width="50" height="4" rx="2" fill="#11141f" opacity=".5"/></g></svg>`;
const more = n => n > S.shown ? `<p class="more"><button class="btn alt" data-act="more">${T`Zobraziť ďalšie (${n - S.shown})`}</button></p>` : '';
const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(([v, t, sub]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
const chip = (act, v, t, on) => `<button type="button" class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${!!on}">${t}</button>`;
const slot = (c, { price, qty, trade, off, sub } = {}) => `<button class="slot ${off ? 'off' : ''} ${isProduct(c.id ?? c.cardId) ? 'prod' : ''}" data-act="card" data-id="${esc(c.id ?? c.cardId)}">${qty > 1 ? `<span class="qty">${qty}×</span>` : ''}${trade ? `<span class="tag" aria-label="${T`Na výmenu`}">${icon('swap')}</span>` : ''}${art({ ...c, id: c.id ?? c.cardId })}${price !== undefined ? `<span class="p">${eur(price)}</span>` : ''}<span class="n">${esc(sub ?? c.name)}</span></button>`;

// Nič sa nenašlo? Ponúkni výsledky z druhej časti databázy.
const cross = (where, hits) => hits.length ? `<button class="btn" data-act="cross" data-v="${where}">${T`Zobraziť ${where === 'product' ? produkty(hits.length) : karty(hits.length)}`}</button>` : '';
const VIEWS = {
  portfolio() {
    // Karty a sealed produkty majú vlastnú hodnotu, graf aj zoznam. Spolu sa ukážu len v Prehľade.
    const any = P.items.size, kind = S.kind, g = P.gain(kind), n = P.count(kind);
    const flat = Math.abs(g.eur) < .005, delta = !n ? T`Zatiaľ prázdne` : flat ? T`Ceny sa od pridania nezmenili` : T`${`<b class="${g.eur > 0 ? 'plus' : 'minus'}">${signed(g.eur)} (${pct(g.pct)})</b>`} od pridania`;
    const top = `<div class="bar"><h1>${APP.portfolio}</h1>${any ? `<button class="icon" data-act="share-sheet" style="margin-left:auto">${icon('share')}${T`Zdieľať`}</button>` : ''}${Profile.faceButton()}</div>
      ${any ? seg('kind', [['card', T`Karty`, eur(P.value('card'))], ['product', T`Sealed`, eur(P.value('product'))], ['', T`Prehľad`, T`všetko spolu`]], kind) : ''}
      <div class="foil"><div><p class="lab">${{ '': T`Karty a sealed spolu`, card: T`Hodnota kariet`, product: T`Hodnota sealed produktov` }[kind]}</p><p class="total">${eur(P.value(kind))}</p><p class="delta">${n ? `${kind === 'card' ? karty(n) : kind ? produkty(n) : kusy(n)}, ` : ''}${n ? delta : esc(delta)}</p>
      ${chartPoints().length > 1 ? '<div class="chart" id="chart"></div>' : ''}${P.totals.length > 1 ? `<div class="ranges" role="group" aria-label="${T`Obdobie grafu`}">${[[7, T`7 dní`], [30, T`30 dní`], [365, T`1 rok`], [0, T`Všetko`]].map(([d, t]) => `<button data-act="range" data-d="${d}" aria-pressed="${S.range === d}">${t}</button>`).join('')}</div>` : any ? `<p class="note">${T`Graf sa začne kresliť zajtra.`}</p>` : ''}</div></div>
      <p class="note" id="progress">${esc(S.progress)}</p>`;
    if (!any) return { top, find: null, key: 'portfolio', filters: '', body: `<section class="empty">${FAN}<h2>${T`Otvor balíček a naskenuj prvú kartu`}</h2><p>${T`Kartu aj zapečatený produkt nájdem v databáze, ukážem cenu a pridám ich sem.`}</p><div class="btns"><button class="btn" data-act="scan">${T`Spustiť skener`}</button><button class="btn alt" data-act="look" data-v="card">${icon('find')}${T`Vyhľadať ručne`}</button></div></section>` };
    const val = i => P.price(i.cardId, i.variant)?.eur ?? -1;
    const tile = i => slot(i, { price: P.price(i.cardId, i.variant)?.eur ?? null, qty: i.qty, trade: i.trade, sub: i.variant === 'normal' || i.variant === 'sealed' ? i.name : `${i.name}, ${label(i.variant)}` });
    if (!kind) return { top, find: null, key: 'portfolio-all', filters: '', body: overview([...P.items.values()], val, tile) };
    const prod = kind === 'product', typeOf = i => Products.byId.get(i.cardId)?.type, { own, list, trade } = pick(P.items.values(), kind, S, { isProduct, typeOf, val });
    const types = prod ? Object.entries(Products.TYPES).filter(([k]) => own.some(i => typeOf(i) === k)) : [];
    return {
      top, find: prod ? T`Hľadať v mojich produktoch` : T`Hľadať v mojich kartách`, key: 'portfolio-' + kind,
      filters: `<select id="sort" class="chip" aria-label="${T`Zoradiť`}">${[['value', T`Od najdrahších`], ['newest', T`Najnovšie`], ['name', T`Podľa názvu`]].map(([v, t]) => `<option value="${v}" ${v === S.sort ? 'selected' : ''}>${t}</option>`).join('')}</select>${trade || S.trade ? chip('trade-filter', '', `${icon('swap')}${T`Na výmenu`} ${trade}`, S.trade) : ''}${types.length > 1 ? types.map(([k, t]) => chip('type', S.type === k ? '' : k, t, S.type === k)).join('') : ''}`,
      body: `<button class="btn alt wide" data-act="look" data-v="${kind}">${icon('plus')}${prod ? T`Vyhľadať a pridať produkt` : T`Vyhľadať a pridať kartu`}</button>
        <div class="binder ${prod ? 'wide' : ''}">${list.slice(0, S.shown).map(tile).join('') || (own.length && filtered(S) ? `<div class="none"><p>${prod ? T`Filter skryl všetky tvoje produkty (${own.length}).` : T`Filter skryl všetky tvoje karty (${own.length}).`}</p><button class="btn" data-act="no-filter">${T`Zrušiť filter`}</button></div>` : `<p>${prod ? T`Zatiaľ žiadne boxy, ETB ani boostery. Vyhľadaj ich v databáze alebo naskenuj čiarový kód cez Holodar → Produkt.` : T`Zatiaľ žiadne karty.`}</p>`)}</div>${more(list.length)}`,
    };
  },

  browse() {
    const swap = seg('browse', [['card', T('Karty')], ['product', T('Sealed produkty')]], S.set === 'p' ? 'product' : 'card');
    if (S.set === 'p') {
      const own = new Set([...P.items.values()].map(i => i.cardId));
      const hits = Products.list.length ? Products.search(S.q, S.type) : [], cost = p => Products.price(p.id)?.eur ?? null;
      if (S.psort === 'dear') hits.sort((a, b) => (cost(b) ?? -1) - (cost(a) ?? -1)); else if (S.psort === 'cheap') hits.sort((a, b) => (cost(a) ?? 1e9) - (cost(b) ?? 1e9)); else if (S.psort === 'name') hits.sort((a, b) => a.name.localeCompare(b.name));
      return {
        top: `<div class="bar"><h1>${T`Databáza`}</h1></div>${swap}`, find: 'ETB, booster box, 151…', key: 'browse-p',
        filters: `<select id="psort" class="chip" aria-label="${T`Zoradiť`}">${[['newest', S.q ? T`Najlepšia zhoda` : T`Najnovšie`], ['dear', T`Od najdrahších`], ['cheap', T`Od najlacnejších`], ['name', T`Podľa názvu`]].map(([v, t]) => `<option value="${v}" ${v === S.psort ? 'selected' : ''}>${t}</option>`).join('')}</select>` + chip('type', '', T('Všetko'), !S.type) + Object.entries(Products.TYPES).map(([k, t]) => chip('type', k, t, S.type === k)).join(''),
        body: Products.list.length ? `<p class="note">${produkty(hits.length)}</p><div class="binder wide">${hits.slice(0, S.shown).map(p => slot(p, { price: Products.price(p.id)?.eur ?? null, qty: total(p.id), trade: false, off: false, sub: (own.has(p.id) ? '✓ ' : '') + p.name })).join('') || `<p>${T`Žiadny produkt sa nenašiel. Skús anglický názov, napríklad „elite trainer 151“.`}</p>`}</div>${!hits.length && S.q.trim() ? cross('card', S.find?.(S.q) ?? []) : ''}${more(hits.length)}`
          : S.prodError ? `<section class="empty"><h2>${T`Katalóg sa nepodarilo stiahnuť`}</h2><p>${T`Skontroluj internet a skús to znova.`}</p><button class="btn" data-act="reload-db">${T`Skúsiť znova`}</button></section>` : `<p class="note" role="status">${T`Sťahujem katalóg produktov…`}</p>`,
      };
    }
    if (!S.data) return { top: `<div class="bar"><h1>${T`Databáza`}</h1></div>${swap}`, find: null, key: 'browse', filters: '', body: S.dbError ? `<section class="empty"><h2>${T`Databázu sa nepodarilo stiahnuť`}</h2><p>${T`Skontroluj internet a skús to znova.`}</p><button class="btn" data-act="reload-db">${T`Skúsiť znova`}</button></section>` : `<p class="note" role="status">${T`Sťahujem databázu kariet. Prvýkrát to trvá dlhšie, potom je uložená v telefóne.`}</p>` };
    const own = new Map(); for (const i of P.items.values()) own.set(i.cardId, (own.get(i.cardId) ?? 0) + i.qty);
    const tiles = l => l.map(c => slot(c, { qty: own.get(c.id), off: !own.has(c.id), sub: `${c.localId} ${c.name}` })).join('');
    const set = S.set && S.setMap.get(S.set);
    if (set) {
      const all = S.data.cards.filter(c => c.set === set.id).sort((a, b) => a.localId.localeCompare(b.localId, 'en', { numeric: true })), have = all.filter(c => own.has(c.id)).length;
      const w = makeSearch.words(S.q), cards = all.filter(c => makeSearch.test(w, `${c.localId} ${normNumber(c.localId)} ${c.name}`));
      return { top: `<div class="bar"><button class="icon" data-act="back">${icon('back')}${T`Edície`}</button></div><div class="bar"><h1>${esc(set.name)}</h1></div><p class="note">${T`Máš ${have} z ${all.length}`}</p><div class="meter"><i style="width:${all.length ? have / all.length * 100 : 0}%"></i></div>`,
        find: T('Hľadať v edícii'), key: 'set-' + set.id, filters: '', body: `<div class="binder">${tiles(cards) || `<p>${T`Nič sa nenašlo.`}</p>`}</div>` };
    }
    const hits = S.q.trim() ? S.find(S.q) : null, have = {};
    for (const id of own.keys()) { const s = cardById(id)?.set; if (s) have[s] = (have[s] ?? 0) + 1; }
    return { top: `<div class="bar"><h1>${T`Databáza`}</h1></div>${swap}`, find: T('Názov, číslo alebo edícia'), key: 'browse', filters: '',
      body: hits ? `<p class="note">${karty(hits.length)}</p><div class="binder">${tiles(hits.slice(0, S.shown)) || `<p>${T`Žiadna karta sa nenašla. Skús anglický názov, číslo 025/165 alebo edíciu.`}</p>`}</div>${!hits.length && Products.list.length ? cross('product', Products.search(S.q)) : ''}${more(hits.length)}`
        : `<p class="note">${karty(S.data.cards.length)} ${T`v ${S.data.sets.length} edíciách`}</p><ul class="sets">${[...S.data.sets].reverse().map(s => `<li><button data-act="set" data-id="${esc(s.id)}">${logoOf(s) ? `<img src="${esc(logoOf(s))}" data-ph="${esc(short(s.name))}" crossorigin="anonymous" loading="lazy" alt="">` : `<span class="ph">${esc(short(s.name))}</span>`}<span>${esc(s.name)}${s.newSince > Date.now() - 45 * 864e5 ? `<span class="new">${T`Nová`}</span>` : ''}<small>${karty(s.total)}</small></span><span>${have[s.id] ? `${have[s.id]} / ${s.total}` : ''}</span></button></li>`).join('')}</ul>` };
  },
  friends: () => Social.friendsView(),
  shared: () => Social.sharedView(),
};

let shownKey = null;
function overview(all, val, tile) {
  const vc = P.value('card'), vp = P.value('product'), sum = vc + vp;
  const row = (kind, name, count, v) => { const g = P.gain(kind); return `<button data-act="kind" data-v="${kind}"><span><i class="${kind}"></i>${name}</span><b>${eur(v)}</b><small>${count}${Math.abs(g.eur) >= .005 ? `, <em class="${g.eur > 0 ? 'up' : 'down'}">${pct(g.pct)}</em>` : ''}</small></button>`; };
  return `<div class="duo">${row('card', T`Karty`, karty(P.count('card')), vc)}${row('product', T`Sealed`, produkty(P.count('product')), vp)}</div>
    ${sum ? `<div class="meter two" role="img" aria-label="${T`Karty tvoria ${Math.round(vc / sum * 100)} % hodnoty`}"><i style="width:${vc / sum * 100}%"></i></div>` : ''}
    <h2 class="h">${T`Najcennejšie`}</h2><div class="binder">${[...all].sort((a, b) => val(b) - val(a)).slice(0, 6).map(tile).join('')}</div>
    <h2 class="h">${T`Naposledy pridané`}</h2><div class="binder">${[...all].sort((a, b) => b.addedAt - a.addedAt).slice(0, 6).map(tile).join('')}</div>`;
}
export function render() {
  const v = VIEWS[S.tab]();
  put($('top'), v.top);
  // Políčko sa len prepne na inú obrazovku; počas písania sa ho nič nedotkne.
  $('find').hidden = v.find == null;
  if (shownKey !== v.key) { shownKey = v.key; $('q').value = S.q; }
  if (v.find) $('q').placeholder = v.find;
  $('q-clear').hidden = !S.q;
  if (!/^p?sort$/.test(document.activeElement?.id)) put($('filters'), v.filters ?? '');
  put($('body'), v.body);
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.dataset.tab === (S.tab === 'shared' ? 'friends' : S.tab) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  Social.pickbar(); Social.badge();
  if ($('chart') && !$('chart').firstChild) drawChart($('chart'), chartPoints(), eur, T`Hodnota zbierky`);
}
function chartPoints() {
  const from = S.range ? P.today(new Date(Date.now() - S.range * 864e5)) : '';
  return P.totals.filter(t => t.date >= from).map(t => ({ date: t.date, value: S.kind === 'card' ? t.value - (t.products ?? 0) : S.kind === 'product' ? t.products ?? 0 : t.value }));
}

/* ---------- detail karty alebo produktu ---------- */
async function openItem(id, name) {
  S.named = name ? { id, name } : null;   // karta alebo produkt z chatu, ktorý ešte nie je v katalógu
  S.sheet = id; closeSheet(); S.sheet = id;
  itemSheet(id, true);
  if (isProduct(id)) return;
  let failed = false;
  try { await P.getDetail(id, itemOf(id)?.lang ?? S.lang); } catch { failed = true; }
  if (S.sheet === id) itemSheet(id, false, failed);
}
const named = id => S.named?.id === id ? S.named : null;
const asCard = id => isProduct(id) ? { ...(Products.byId.get(id) ?? itemOf(id) ?? named(id)), id, set: { name: Products.TYPES[Products.byId.get(id)?.type] ?? T('Produkt') }, localId: '' }
  : P.details.get(id) ?? { ...(cardById(id) ?? itemOf(id) ?? named(id)), id, set: { name: setName(cardById(id)) || itemOf(id)?.setName } };
function itemSheet(id, loading, failed) {
  const prod = isProduct(id), d = prod ? null : P.details.get(id), base = anyById(id) ?? itemOf(id) ?? named(id) ?? { name: '' }, c = { ...base, ...(d ?? {}), id };
  const vs = new Set(prod ? ['sealed'] : d ? d.versions.map(v => v.key) : ['normal']);
  for (const i of P.items.values()) if (i.cardId === id) vs.add(i.variant);
  const dv = [...vs][0], p = (d || prod) && P.price(id, dv), official = d?.set?.cardCount?.official;
  const trend = p?.avg30 ? (p.eur / p.avg30 - 1) * 100 : null, ready = d || prod || failed;
  const sub = prod ? esc(Products.TYPES[base.type] ?? T('Produkt')) : `${esc(d?.set?.name ?? setName(base))}, ${esc(c.localId)}${official ? '/' + official : ''}${d?.rarity && d.rarity !== 'None' ? `<br>${esc(d.rarity)}` : ''}${released(d?.set?.id ?? base.set) ? `<br>${T`Vydané ${new Date(released(d?.set?.id ?? base.set)).toLocaleDateString(LOCALE)}`}` : ''}`;
  openSheet(`${head(esc(c.name), sub, `<button class="close" data-act="post" data-id="${esc(id)}" aria-label="${T`Zdieľať`}">${icon('share')}</button>`)}<div class="big">${art(c, 'high')}</div>
    ${ownPhoto(id) ? `<button class="btn alt" style="width:100%" data-act="photo-del" data-id="${esc(id)}">${T`Odstrániť moju fotku`}</button>` : !img(c) || c.like ? `${c.like ? `<p class="note like">${T`Ilustračná fotka: rovnaký druh v podobnom balení.`}</p>` : ''}<label class="btn alt" style="width:100%">${icon('camera')}${T`Pridať vlastnú fotku`}<input type="file" id="own-photo" data-id="${esc(id)}" accept="image/*" hidden></label>` : ''}
    ${!d && !prod ? `<p role="status">${loading ? T('Zisťujem cenu…') : failed ? T('Cenu sa nepodarilo načítať. Skontroluj internet.') : T('Podrobnosti o tejto karte zatiaľ nie sú v databáze.')}</p>` : ''}
    ${ready ? [...vs].map(v => { const it = P.items.get(`${id}|${v}`), q = it?.qty ?? 0, t = it?.trade ?? 0, L = esc(label(v)), step = (act, n, lo, hi, what) => `<span class="step"><button data-act="${act}" data-id="${esc(id)}" data-v="${esc(v)}" data-n="-1" aria-label="${T`${what}: menej, ${L}`}" ${n <= lo ? 'disabled' : ''}>−</button><output>${n}</output><button data-act="${act}" data-id="${esc(id)}" data-v="${esc(v)}" data-n="1" aria-label="${T`${what}: viac, ${L}`}" ${n >= hi ? 'disabled' : ''}>+</button></span>`;
      return `<div class="vrow" ${q ? 'style="border:0"' : ''}><span>${L}</span><strong>${eur(P.price(id, v)?.eur)}</strong>${step('qty', q, 0, 9999, T('Počet'))}</div>${q ? `<div class="vrow sw" style="border-bottom:1px solid var(--line)"><span>${T`Z toho na výmenu`}</span>${step('trade', t, 0, q, T('Na výmenu'))}</div>` : ''}`; }).join('') : ''}
    ${ready ? [...P.items.values()].filter(i => i.cardId === id).map(costRow).join('') : ''}
    ${ready || P.owned(id) ? `<div class="btns" style="margin-top:14px"><button class="btn alt" data-act="post" data-id="${esc(id)}">${icon('share')}${T`Príspevok na Instagram`}</button></div>` : ''}
    ${ready ? `<section id="trend" class="pc"><p class="note" role="status">${T`Načítavam históriu cien…`}</p></section>` : ''}
    ${p?.avg30 || p?.avg7 || p?.low ? `<div class="stats">${[[T('Priemer 1 deň'), p.avg1], [T('Priemer 7 dní'), p.avg7], [T('Priemer 30 dní'), p.avg30], [T('Najnižšia ponuka'), p.low]].filter(([, x]) => x).map(([t, x]) => `<div><small>${t}</small>${eur(x)}</div>`).join('')}</div>` : ''}
    ${trend !== null && Math.abs(trend) >= 1 ? `<p class="${trend > 0 ? 'up' : 'down'}" style="margin-top:12px"><b>${trend > 0 ? '▲' : '▼'} ${Math.abs(trend).toFixed(0)} %</b> ${T`oproti 30-dňovému priemeru`}</p>` : ''}
    ${d || prod ? `<p class="src">${p ? T`Zdroj ceny: ${esc(p.source)}${p.updated && !isNaN(new Date(p.updated)) ? `, ${new Date(p.updated).toLocaleDateString(LOCALE)}` : ''}. ` : T('Zatiaľ bez trhovej ceny. ')}<a target="_blank" rel="noopener" href="https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=${encodeURIComponent(c.name)}">${T`Hľadať na Cardmarkete`}</a></p>` : ''}`);
  if ($('trend')) drawTrend(id, c);
}
// Koľko karta stála. Bez zadanej sumy platí trhová cena v deň pridania.
function costRow(i) {
  const now = P.price(i.cardId, i.variant)?.eur, was = i.addPrice, g = now != null && was ? now - was : null, many = [...P.items.values()].filter(x => x.cardId === i.cardId).length > 1;
  return `<div class="vrow cost"><label for="cost-${esc(i.key)}">${T`Kúpené za kus`}<small>${many ? `${esc(label(i.variant))}, ` : ''}${T`v zbierke od ${new Date(i.addedAt).toLocaleDateString(LOCALE)}`}${g != null && Math.abs(g) >= .005 ? `<br><em class="${g > 0 ? 'up' : 'down'}">${g > 0 ? '▲' : '▼'} ${signed(g * i.qty)} (${pct((now / was - 1) * 100)})</em>` : ''}</small></label><span class="money"><input id="cost-${esc(i.key)}" class="field" data-cost="${esc(i.key)}" inputmode="decimal" autocomplete="off" maxlength="12" value="${was == null ? '' : was.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}"><b>€</b></span></div>`;
}
async function drawTrend(id, c) {
  const el = $('trend'), prod = isProduct(id), d = P.details.get(id), own = [...P.items.values()].filter(i => i.cardId === id).sort((a, b) => b.qty - a.qty)[0];
  const key = own?.variant ?? (prod ? 'sealed' : d?.versions[0]?.key ?? 'normal'), version = d?.versions.find(v => v.key === key) ?? { key, type: key.split('~')[0] };
  const local = Object.entries(P.history.get(id)?.points ?? {}).filter(([, x]) => x[key] > 0).map(([date, x]) => ({ date, value: x[key] }));
  let late = false; const card = { id, localId: c.localId, set: c.set?.id ?? cardById(id)?.set };
  const [eu, us] = await Promise.all([euPoints(id, prod ? null : version, local).catch(() => local), usPoints(card, version).catch(() => { late = true; return []; })]);
  if ($('trend') !== el) return;
  const since = eu[0] && new Date(eu[0].date).toLocaleDateString(LOCALE);
  const ok = priceChart(el, { label: `${T`Vývoj ceny`}${prod || d?.versions.length < 2 ? '' : `, ${label(key)}`}`, fmt: eur, pct, signed, added: own && P.today(new Date(own.addedAt)), cost: own?.addPrice, markets: [
    { k: 'eu', name: T('EÚ'), points: eu, src: T`Zdroj: Cardmarket. Ceny v eurách zbierame od ${since}, každý deň pribudnú ďalšie.` },
    { k: 'us', name: T('USA'), points: us, src: T`Zdroj: TCGplayer (USA), v eurách podľa kurzu ECB v danom mesiaci. Archív ${'<a target="_blank" rel="noopener" href="https://github.com/novaoc/rarebox-price-history">Rarebox Price History</a>'} cez ${'<a target="_blank" rel="noopener" href="https://tcgcsv.com">TCGCSV</a>'}. V USA bývajú iné ceny než u nás.` }] });
  if (!ok) { el.hidden = false; el.innerHTML = `<p class="note">${late ? T`Históriu cien sa teraz nepodarilo načítať. Skús to neskôr.` : P.price(id, key) ? T`Históriu tejto ceny začíname zbierať. Graf sa ukáže po ďalšej zmene.` : ''}</p>`; }
}

/* ---------- skener: jedna karta ---------- */
const hint = t => { if ($('hint').textContent !== t) $('hint').textContent = t; };
const packTotal = () => S.pack.reduce((s, x) => s + (P.price(x.id, x.variant)?.eur ?? 0), 0);
const drawPack = () => { $('pack').textContent = Scan.mode === 'product' ? `${produkty(P.count('product'))}, ${eur(P.value('product'))}` : S.pack.length ? T`Balíček: ${karty(S.pack.length)}, ${eur(packTotal())}` : T('Balíček: 0 kariet'); };
const boxOn = () => Scan.mode === 'box';
const paint = html => { delete $('result').dataset.page; $('result').innerHTML = html; };
function drawResult() {
  if (Scan.mode === 'page') return drawFound();
  const r = S.result, prod = Scan.mode === 'product';
  drawPack();
  if (boxOn()) return drawBox();
  if (!r) return paint(`<p class="idle">${prod ? T('Namier na čiarový kód. Ak ho nemáš po ruke, odfoť prednú stranu balenia aj s nápismi.') : T`${APP.scanner} je pripravený. Polož kartu na jednofarebný podklad a namier na ňu fotoaparát.`}</p>`);
  if (r.pick) return paint(pickHtml(r));
  paint(gotHtml(r));
}
function pickHtml(r) {
  const prod = Scan.mode === 'product';
  return `<p><b>${r.pick.length ? (prod ? T('Ktorý produkt to je?') : T('Ktorá karta to je?')) : prod ? T('Balenie som nerozpoznal.') : T('Kartu som nerozpoznal.')}</b></p>${r.pick.length ? `<div class="picks">${r.pick.map(c => `<button data-act="pick" data-id="${esc(c.id)}">${art(c)}<b>${esc(c.name)}</b>${prod ? eur(Products.price(c.id)?.eur) : `${esc(setName(c))} ${esc(c.localId)}`}</button>`).join('')}</div>` : ''}
    <div class="row"><button class="chip" data-act="manual">${T`Nájsť podľa názvu`}</button><button class="chip" data-act="${boxOn() ? 'box-drop' : 'rescan'}">${boxOn() ? T('Vyradiť') : T('Skúsiť znova')}</button>${boxOn() ? `<button class="chip" data-act="box-back">${T`Neskôr`}</button>` : ''}</div>`;
}
function gotHtml(r) {
  const id = r.card.id, d = P.details.get(id), q = P.items.get(`${id}|${r.variant}`)?.qty ?? 0;
  return `<div class="got">${art(r.card)}<div><span class="t">${esc(r.card.name)}</span><small>${isProduct(id) ? esc(Products.TYPES[r.card.type] ?? '') : `${esc(setName(r.card))} ${esc(r.card.localId)}`}</small><small>${r.added ? T`V zbierke${q > 1 ? ` ${q}×` : ''}` : T('Pridávam…')}</small></div><span class="price">${r.added ? eur(P.price(id, r.variant)?.eur) : '…'}</span></div>
    ${r.added ? `<div class="row">${d?.versions.length > 1 ? d.versions.map(({ key: v }) => `<button class="chip" data-act="variant" data-v="${esc(v)}" aria-pressed="${v === r.variant}">${esc(label(v))}</button>`).join('') : ''}<button class="chip" data-act="again">${isProduct(id) ? T`Ešte jeden` : T`Ešte jedna`}</button><button class="chip" data-act="wrong">${isProduct(id) ? T`Je to iný` : T`Je to iná`}</button>${boxOn() ? '' : `<button class="chip" data-act="post" data-id="${esc(id)}">${icon('share')}${T`Na Instagram`}</button>`}<button class="chip" data-act="undo">${T`Odobrať`}</button></div>` : ''}`;
}
const flash = () => { $('frame').classList.remove('hit'); void $('frame').offsetWidth; $('frame').classList.add('hit'); navigator.vibrate?.(30); };
async function add(card, shot, slot = {}) {
  const r = S.result = Object.assign(slot, { card, variant: 'normal', added: false, shot, pick: null });
  if (boxOn()) { if (!B.list.includes(r)) B.list.unshift(r); hint(T`Mám ju: ${card.name}`); } else { flash(); hint(T('Mám ju! Polož ďalšiu kartu.')); }
  drawResult();
  let d = null;
  try { d = await P.getDetail(card.id, S.lang); } catch { hint(T('Cenu doplním, keď bude internet.')); }
  r.variant = defaultVariant(d);
  await P.change(asCard(card.id), r.variant, 1, S.lang);
  r.added = true;
  S.pack.push({ id: card.id, variant: r.variant });
  await db.setKV('pack', S.pack);
  if (S.result === r || boxOn()) drawResult(); else drawPack();
  return r;
}
async function addProduct(p, shot) {
  if (S.code) { await Products.learnCode(S.code, p.id); S.code = null; }
  if (shot && !img(p)) await savePhoto(p.id, shot).catch(console.warn);
  await P.change(asCard(p.id), 'sealed', 1, S.lang);
  S.result = { card: p, variant: 'sealed', added: true, shot };
  flash(); hint(T('Pridané do zbierky')); drawResult();
}
// Karta bez obrázka v databáze sa naučí z fotky, ktorú si používateľ sám priradil.
async function learnFrom(card, shot) {
  if (!shot?.card || S.looks?.has.has(card.id)) return;
  await savePhoto(card.id, shot.card, shot.looks?.[0], S.looks); Page.learned();
  toast(T('Túto kartu si odteraz pamätám podľa tvojej fotky'));
}
const hooks = {
  db: () => S.index && S.looks && { index: S.index, looks: S.looks, byId: S.byId }, hint,
  get page() { return pageHooks; }, get box() { return boxHooks; },
  onSure: add,
  onUnsure(cards, shot) { S.result = { pick: cards, shot }; hint(cards.length ? T('Vyber správnu kartu') : T('Nájdi ju podľa názvu, nabudúce ju už spoznám')); drawResult(); },
  onProduct({ code, text, shot }) {
    if (code) {
      const hits = Products.byCode(code);
      if (hits.length === 1) { addProduct(hits[0]); return true; }
      S.code = code;
      if (!hits.length) { hint(T('Tento kód ešte nepoznám. Odfoť prednú stranu, nabudúce ho už spoznám.')); return; }
      S.result = { pick: hits }; hint(T('Vyber správny produkt')); drawResult(); return true;
    }
    S.result = { pick: Products.fromText(text).map(x => x.product), shot };
    hint(S.result.pick.length ? T('Vyber správny produkt') : T('Nápisy som neprečítal, nájdi produkt podľa názvu')); drawResult();
  },
  caps({ torch, zoom }) { $('torch').hidden = !torch; $('torch').setAttribute('aria-pressed', false); $('zoom').hidden = !zoom; $('zoom').textContent = '1×'; },
};

/* ---------- skener: krabica ---------- */
// list: karty z tejto krabice, najnovšia prvá. Istá karta { card, variant, added }, neistá { pick }.
const B = { list: [], queue: Promise.resolve() };
const small = (c, w) => { const k = document.createElement('canvas'); k.width = w; k.height = Math.round(w * c.height / c.width); k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); return k; };
function drawBox() {
  const r = S.result, open = B.list.filter(x => x.pick).length;
  $('shoot').classList.toggle('on', !Scan.isPaused()); $('shoot').setAttribute('aria-label', Scan.isPaused() ? T('Pokračovať') : T('Pozastaviť'));
  const top = !r ? `<p class="idle">${T`Telefón polož na podstavec asi 25 cm nad krabicu. Karty púšťaj po jednej, obrázkom hore. Do zbierky sa pridajú samy.`}</p>`
    : r.pick ? r.open ? pickHtml(r) : `<button class="got ask" data-act="box-open" data-i="${B.list.indexOf(r)}"><img src="${r.thumb}" alt=""><span><span class="t">${T`Túto kartu neviem určiť`}</span><small>${T`Klepni a vyber ju, alebo pokračuj a vráť sa k nej neskôr.`}</small></span></button>`
      : gotHtml(r);
  paint(`${top}${B.list.length && !(r?.pick && r.open) ? `<div class="found" aria-label="${T`Karty z krabice`}">${B.list.slice(0, 60).map((x, i) => `<button data-act="box-open" data-i="${i}" aria-pressed="${x === r && !!x.open}" aria-label="${x.pick ? T('Neurčená karta') : esc(x.card.name)}">${x.pick ? `<span class="qty huh">?</span><span class="art"><img src="${x.thumb}" alt=""></span>` : art(x.card)}</button>`).join('')}</div>${open ? `<p class="huhs">${open} ${plural(open, 'karta čaká na výber', 'karty čakajú na výber', 'kariet čaká na výber')}</p>` : ''}` : ''}`);
}
const boxHooks = {
  toggle() { if (Scan.isPaused()) { Scan.resume(); hint(T('Púšťaj karty do krabice')); } else { Scan.pause(); hint(T('Pozastavené')); } drawBox(); },
  onNote(w) { hint({ lost: T('Kartu nevidím celú. Posuň ju do záberu alebo pridaj svetlo.'), back: T('Pripravené na ďalšiu kartu'), ready: T('Púšťaj karty do krabice'), fail: T('Obraz sa nedá spracovať. Zavri skener a otvor ho znova.') }[w]); },
  onCards(cards, src, first) {
    B.queue = B.queue.then(async () => {
      for (const c of cards) {
        // Po návrate do skenera leží v krabici karta, ktorá už je započítaná.
        if (first && c.seen.some(s => S.pack.some(x => x.id === s.id))) { hint(T('Pokračujem, púšťaj ďalšie karty')); continue; }
        Box.mark(c.quad, src, '…');
        const shot = Box.cut(src, c.quad), out = await Scan.recognise(shot, hooks.db(), [0, 1, 2]).catch(() => null);
        const cands = out?.ranked ?? [], keep = { card: small(shot.card, 420), looks: shot.looks };
        if (out?.sure) {
          beep(true); navigator.vibrate?.(30);
          const card = cands[0].card; Box.mark(c.quad, src, '…', card.id);
          add(card, keep).then(r => { if (S.result === r) Box.mark(c.quad, src, eur(P.price(card.id, r.variant)?.eur), card.id); }).catch(console.warn);
        } else {
          beep(false); Box.mark(c.quad, src, '?');
          const ids = new Map(cands.slice(0, 8).filter(x => x.score > 20 || (x.visual ?? 0) > .3).map(x => [x.card.id, x.card]));
          S.result = { pick: [...ids.values()], shot: keep, thumb: small(shot.card, 120).toDataURL('image/jpeg', .7) }; B.list.unshift(S.result);
          hint(T('Túto si over neskôr, pokračuj ďalšou')); drawResult();
        }
        for (const x of B.list.slice(12)) if (!x.pick) x.shot = null;   // fotky istých kariet netreba držať v pamäti
      }
    }).catch(e => { console.warn(e); hint(T('Kartu sa nepodarilo prečítať. Polož ju znova.')); });
  },
};

/* ---------- hľadanie v skeneri ---------- */
function openFinder() {
  $('finder-title').textContent = Scan.mode === 'product' ? T('Nájsť produkt') : T('Nájsť kartu');
  $('fq').placeholder = Scan.mode === 'product' ? T('Napríklad: 30th elite trainer box') : T('Názov alebo číslo, napr. umbreon mep');
  $('fq').value = ''; drawFinder(); $('finder').showModal(); $('fq').focus();
}
function drawFinder() {
  const q = $('fq').value, prod = Scan.mode === 'product';
  const hits = !q.trim() ? [] : prod ? Products.search(q) : S.find?.(q) ?? [];
  put($('finder-list'), `<div class="binder ${prod ? 'wide' : ''}">${hits.slice(0, 48).map(c => slot(c, { sub: prod ? c.name : `${c.localId} ${c.name}`, price: prod ? Products.price(c.id)?.eur ?? null : undefined }).replace('data-act="card"', 'data-act="found"')).join('') || `<p>${q.trim() ? T('Nič sa nenašlo. Skús anglický názov.') : T('Začni písať názov.')}</p>`}</div>`);
}

/* ---------- skener: celá strana ---------- */
// found: prvá určená karta -> { card, variant, qty, options, sure, state }
const F = { map: new Map(), drawn: '' };
const priceNow = f => P.price(f.card.id, f.variant)?.eur;
async function loadPrice(f) {
  const id = f.card.id; f.state = 'load';
  try { const d = await P.getDetail(id, S.lang); if (f.card.id !== id) return; f.variant = defaultVariant(d); f.state = 'ok'; } catch { f.state = 'fail'; }
  drawFound();
}
const pageHooks = {
  label(t) { const f = F.map.get(t.id); if (!f) return '…'; const p = priceNow(f); return f.state === 'load' ? '…' : p == null ? T('bez ceny') : eur(p) + (f.sure ? '' : ' ?'); },
  onTracks(list, busy) {
    const n = new Map(); for (const t of list) n.set(t.id, (n.get(t.id) ?? 0) + 1);
    for (const t of list) if (!F.map.has(t.id) && S.byId.has(t.id)) {
      const f = { card: S.byId.get(t.id), variant: 'normal', qty: 1, options: t.options.map(id => S.byId.get(id)).filter(Boolean), sure: t.clear, state: 'load' };
      F.map.set(t.id, f); loadPrice(f);
    }
    // Skener si pri rovnakom obrázku edíciu ešte rozmyslel: starý odhad tej istej karty zahoď.
    for (const [id, f] of F.map) if (!n.has(id) && !f.fixed && !f.sure && list.some(t => t.options.includes(id))) F.map.delete(id);
    for (const [id, k] of n) { const f = F.map.get(id); if (f && k > f.qty && !f.fixed) f.qty = k; }
    hint(!S.looks ? T('Pripravujem skener…') : list.length ? T`V zábere: ${karty(list.length)}` : busy && Page.isFrozen() ? T('Hľadám karty…') : Page.isFrozen() ? T('Na zábere som nenašiel žiadnu kartu') : T('Namier na stranu albumu alebo karty na stole'));
    drawFound();
  },
};
const foundList = () => [...F.map.entries()].filter(([, f]) => f.qty > 0);
function drawFound() {
  if (Scan.mode !== 'page' || !Scan.isOpen()) return;
  const list = foundList(), n = list.reduce((s, [, f]) => s + f.qty, 0), sum = list.reduce((s, [, f]) => s + (priceNow(f) ?? 0) * f.qty, 0);
  const html = n ? `<div class="sum"><span><b>${eur(sum)}</b><small>${karty(n)}${list.some(([, f]) => !f.sure) ? T(', pri ? vyber edíciu') : ''}</small></span><button class="btn" data-act="page-add">${T`Pridať`}</button><button class="close" data-act="page-clear" aria-label="${T`Vymazať nájdené`}">${icon('close')}</button></div>
    <div class="found">${list.map(([k, f]) => `<button data-act="page-card" data-id="${esc(k)}" aria-label="${esc(f.card.name)}">${f.qty > 1 ? `<span class="qty">${f.qty}×</span>` : ''}${art(f.card)}</button>`).join('')}</div>`
    : `<p class="idle">${T`Ceny sa ukážu priamo na kartách. Do zbierky sa nič nepridá, kým to nepotvrdíš.`}</p>`;
  if (html === F.drawn && $('result').dataset.page) return;
  const x = $('result').querySelector('.found')?.scrollLeft ?? 0;
  F.drawn = html; $('result').dataset.page = '1'; $('result').innerHTML = html;
  const row = $('result').querySelector('.found'); if (row) row.scrollLeft = x;
}
function foundSheet(key) {
  const f = F.map.get(key); if (!f) return;
  S.sheet = null;
  const d = P.details.get(f.card.id);
  openSheet(`${head(esc(f.card.name), `${esc(setName(f.card))} ${esc(f.card.localId)}`)}
    ${f.options.length > 1 ? `<p style="margin-top:12px">${f.sure ? T('Karta vyšla aj v iných edíciách:') : T('Rovnaký obrázok má viac edícií. Porovnaj číslo dole na karte a vyber správnu:')}</p><div class="opts">${f.options.map(c => `<button data-act="page-pick" data-key="${esc(key)}" data-id="${esc(c.id)}" aria-pressed="${c.id === f.card.id}">${art(c)}<b>${esc(c.localId)}/${S.setMap.get(c.set)?.official || '–'}</b>${esc(setName(c))}</button>`).join('')}</div>` : `<div class="big">${art(f.card, 'high')}</div>`}
    ${(d?.versions ?? []).map(({ key: v }) => `<div class="vrow"><span>${esc(label(v))}</span><strong>${eur(P.price(f.card.id, v)?.eur)}</strong><button class="chip" data-act="page-variant" data-key="${esc(key)}" data-v="${esc(v)}" aria-pressed="${v === f.variant}">${v === f.variant ? T('Vybraná') : T('Vybrať')}</button></div>`).join('') || `<p>${f.state === 'load' ? T('Zisťujem cenu…') : T('Cenu sa nepodarilo načítať.')}</p>`}
    <div class="vrow"><span>${T`Počet kusov`}</span><span></span><span class="step"><button data-act="page-qty" data-key="${esc(key)}" data-n="-1" aria-label="${T`Menej`}">−</button><output>${f.qty}</output><button data-act="page-qty" data-key="${esc(key)}" data-n="1" aria-label="${T`Viac`}">+</button></span></div>
    ${P.owned(f.card.id) ? `<p class="src">${T`V zbierke už máš ${kusy(P.owned(f.card.id))}.`}</p>` : ''}`);
}
async function packChange(r, delta, variant = r.variant) {
  await P.change(asCard(r.card.id), variant, delta, S.lang);
  if (isProduct(r.card.id)) return;
  if (delta > 0) S.pack.push({ id: r.card.id, variant });
  else { const i = S.pack.findLastIndex(x => x.id === r.card.id && x.variant === variant); if (i >= 0) S.pack.splice(i, 1); }
  await db.setKV('pack', S.pack);
}

/* ---------- viac: nastavenia, inštalácia, práva ---------- */
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (S.tab === 'friends') render(); });
function installHelp() {
  if (installed()) return '';
  if (inApp) return `<div class="set"><h3>${T`Otvor v ${isAndroid ? 'Chrome' : 'Safari'}`}</h3><p>${T`Si v prehliadači inej aplikácie, kde nefunguje fotoaparát ani inštalácia. Skopíruj odkaz a otvor ho v ${isAndroid ? 'Chrome' : 'Safari'}.`}</p><button class="btn" data-act="copy-app">${icon('copy')}${T`Kopírovať odkaz`}</button></div>`;
  if (installEvent) return `<div class="set"><h3>${T`Nainštalovať do telefónu`}</h3><p>${T`Aplikácia sa pridá medzi ostatné a bude fungovať aj bez internetu.`}</p><button class="btn" data-act="install">${T`Nainštalovať`}</button></div>`;
  return `<div class="set"><h3>${T`Pridať na plochu`}</h3><p>${isIOS ? T('V Safari klepni na Zdieľať a potom na Pridať na plochu.') : isAndroid ? T('V Chrome klepni na ⋮ vpravo hore a potom na Pridať na plochu alebo Inštalovať aplikáciu.') : T('Otvor túto adresu v telefóne: na iPhone v Safari, na Androide v Chrome.')}${isIOS ? T(' Urob to pred skenovaním, lebo aplikácia na ploche má vlastné úložisko.') : ''}</p></div>`;
}
function settings() {
  S.sheet = null;
  openSheet(`${head(T('Nastavenia'))}${installHelp()}
    <div class="set"><h3>${T`Vzhľad`}</h3>${seg('theme', [['', T('Podľa telefónu')], ['light', T('Svetlý')], ['dark', T('Tmavý')]], theme())}</div>
    <div class="set"><h3>${T`Jazyk aplikácie`}</h3>${seg('ui-lang', Object.entries(UI_LANGS), LANG)}</div>
    <button class="friend me-row" data-act="profile">${Profile.myFace()}<span><b>${esc(S.me.name) || T`Môj profil`}</b><small>${S.me.name ? esc(S.me.email) || T`Meno, profilovka a e-mail` : T`Doplň si meno a profilovku`}</small></span>${icon('next')}</button>
    <div class="set"><h3>${T`Jazyk kariet`}</h3><p>${T`Podľa neho sa číta názov karty.`}</p><select id="lang" class="field">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="set"><h3>${T`Ceny a databáza`}</h3><p>${T`Ceny a nové edície sa obnovujú samy.`}${S.data ? T` Karty: ${new Date(S.data.at).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })}.` : ''}${Products.at ? T` Produkty: ${new Date(Products.at).toLocaleDateString(LOCALE, { dateStyle: 'medium' })}.` : ''}</p><button class="btn alt" data-act="refresh">${T`Obnoviť teraz`}</button></div>
    <div class="set"><h3>${T`Záloha`}</h3><p>${T`Zbierka je uložená iba v tomto telefóne. Zálohu si ulož na iCloud alebo Disk Google.`}</p><div class="btns" style="margin-top:0"><button class="btn alt" data-act="export">${T`Uložiť zálohu`}</button><label class="btn alt">${T`Obnoviť zo zálohy`}<input type="file" id="import" accept=".json,application/json" hidden></label></div></div>
    <div class="links" style="margin-top:12px">${Object.entries(LEGAL).map(([k, [t]]) => `<button data-act="legal" data-k="${k}">${t}${icon('next')}</button>`).join('')}<button data-act="wipe" class="down">${T`Vymazať všetky moje údaje`}</button></div>
    <p class="src">${T`© ${APP.year} ${esc(APP.author)}. Všetky práva vyhradené. Neoficiálna aplikácia, nie je spojená s Nintendo ani The Pokémon Company.`}</p>`);
}
const LOGO = '<img class="logo" src="icons/logo.svg" width="64" height="64" alt="">';
const langs = () => `<div style="margin:6px 0 14px">${seg('ui-lang', Object.entries(UI_LANGS), LANG)}</div>`;
let under = [[], 0];
function welcome() {
  const terms = `<a href="#" data-act="legal" data-k="terms">${T`podmienky používania`}</a>`, privacy = `<a href="#" data-act="legal" data-k="privacy">${T`ochrana súkromia`}</a>`;
  const ok = `<div class="btns"><button class="btn" data-act="agree">${T`Súhlasím a pokračovať`}</button></div>`;
  if (S.renewed) return openSheet(`${langs()}${LOGO}${head(T`Čo je nové`)}<ul class="steps"><li>${T`Z každej karty spravíš príspevok alebo video na Instagram. Vyberieš si z troch šablón, jazyk aj hlášku.`}</li><li>${T`Pri karte a produkte uvidíš graf ceny a ako sa zmenila od kúpy.`}</li><li>${T`V profile si nastavíš meno a profilovku.`}</li>${Chat.available ? `<li>${T`S priateľmi si môžeš písať a dostávať upozornenia. Chat si zapneš v časti Priatelia.`}</li>` : ''}</ul><p class="src">${T`Zmenili sa preto ${terms} aj ${privacy}. Pokračovaním s nimi súhlasíš. Zbierka zostala, ako bola.`}</p>${ok}`);
  openSheet(`${langs()}${LOGO}${head(T`Vitaj v aplikácii ${esc(APP.name)}`)}<p style="margin-top:10px">${T`Naskenuj kartu, celú stranu albumu alebo zapečatený produkt a sleduj, akú má tvoja zbierka hodnotu.`}</p>${installHelp()}
    <label class="l" for="me-name">${T`Ako ťa majú vidieť priatelia?`}</label><input id="me-name" class="field" autocomplete="nickname" maxlength="40" placeholder="${T`Meno alebo prezývka`}" value="${esc(S.me.name)}">
    <p class="src">${T`Pokračovaním súhlasíš s týmito dokumentmi: ${terms}, ${privacy}. Zbierka zostáva v tvojom telefóne.`}</p>${ok}`);
}
async function backup() {
  const f = new File([JSON.stringify(await db.exportAll())], `zbierka-${P.today()}.json`, { type: 'application/json' });
  if ((isIOS || isAndroid) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return toast(T('Záloha je pripravená')); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
async function refreshPrices(maxAge) {
  if (!P.items.size) return;
  const set = t => { S.progress = t; if ($('progress')) $('progress').textContent = t; };
  const r = await P.refresh((i, n) => set(T`Obnovujem ceny: ${i} z ${n}`), maxAge);
  set('');
  if (r.failed) toast(T`Cenu sa nepodarilo obnoviť: ${karty(r.failed)}`);
  if (!Scan.isOpen()) render();
}
async function saveMe() { await db.setKV('me', S.me); }

/* ---------- udalosti ---------- */
export const go = tab => { S.tab = tab; S.set = null; Object.assign(S, noFilters()); $('q').value = ''; render(); scrollTo(0, 0); };
const reset = () => { S.shown = 60; render(); };
let browseY = 0;
const acts = {
  tab: b => go(b.dataset.tab),
  kind(b) { S.kind = b.dataset.v; Object.assign(S, noFilters()); $('q').value = ''; render(); },
  'no-filter'() { Object.assign(S, noFilters()); $('q').value = ''; render(); },
  look(b) { go('browse'); if (b.dataset.v === 'product') { S.set = 'p'; if (!Products.list.length) initProducts(); render(); } $('q').focus(); },
  browse(b) { S.set = b.dataset.v === 'product' ? 'p' : null; S.q = ''; S.type = ''; reset(); if (S.set && !Products.list.length) initProducts(); },
  type(b) { S.type = b.dataset.v; reset(); },
  'trade-filter'() { S.trade = !S.trade; reset(); },
  'q-clear'() { S.q = $('q').value = ''; reset(); $('q').focus(); },
  cross(b) { S.set = b.dataset.v === 'product' ? 'p' : null; S.type = ''; reset(); },
  back() { S.set = null; S.q = ''; render(); scrollTo(0, browseY); },
  set(b) { browseY = scrollY; S.set = b.dataset.id; S.q = ''; render(); scrollTo(0, 0); },
  more() { S.shown += 90; render(); },
  range(b) { S.range = +b.dataset.d; render(); },
  card: b => openItem(b.dataset.id, b.dataset.name),
  settings, export: backup, 'close-sheet': closeSheet, 'copy-app': async () => toast(await copy(APP.url) ? T('Odkaz je skopírovaný') : APP.url),
  async install() { if (!installEvent) return; installEvent.prompt(); await installEvent.userChoice; installEvent = null; closeSheet(); },
  // Späť vráti okno presne tak, ako bolo, aj s rozpísaným menom alebo pozvánkou.
  legal(b) { const k = b.dataset.k, s = $('sheet-body'); under = [[...s.childNodes], s.scrollTop]; S.sheet = null; openSheet(`${head(LEGAL[k][0])}<div class="prose">${LEGAL[k][1]}</div><div class="btns"><button class="btn alt" data-act="legal-back">${T`Späť`}</button></div>`); $('sheet-body').scrollTop = 0; },
  'legal-back'() { const [kids, y] = under; $('sheet-body').replaceChildren(...kids); $('sheet-body').scrollTop = y; },
  welcome,
  async agree() { S.agreed = true; if (!saved()) setLang(LANG); await saveMe(); await db.setKV('terms', { v: APP.terms, at: Date.now() }); closeSheet(); render(); },
  async wipe(b) {
    if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = T('Klepni znova: naozaj všetko vymazať?'); return toast(T('Zmaže sa celá zbierka, fotky aj priatelia. Bez zálohy sa nedá obnoviť.')); }
    if (Chat.me) try { await Chat.disable(); } catch { if (!await ask({ title: T`Chat sa nepodarilo vymazať zo servera`, text: T`Skús to s internetom. Ak budeš pokračovať teraz, zašifrované správy zmiznú zo servera do 30 dní.`, yes: T`Vymazať aj tak`, no: T`Počkať` })) return closeSheet(); }
    for (const s of ['items', 'cards', 'history', 'totals', 'photos', 'friends', 'msgs', 'kv']) await db.clear(s);
    localStorage.clear(); location.reload();
  },
  async qty(b) {
    if (+b.dataset.n < 0 && !await askRemove((anyById(b.dataset.id) ?? itemOf(b.dataset.id))?.name, b.dataset.v, P.items.get(`${b.dataset.id}|${b.dataset.v}`)?.qty ?? 1)) return;
    await P.change(asCard(b.dataset.id), b.dataset.v, +b.dataset.n, S.lang); itemSheet(b.dataset.id, false, !P.details.get(b.dataset.id)); render();
  },
  async trade(b) { const k = `${b.dataset.id}|${b.dataset.v}`; await P.setTrade(k, (P.items.get(k)?.trade ?? 0) + +b.dataset.n); itemSheet(b.dataset.id, false, !P.details.get(b.dataset.id)); render(); },
  async 'photo-del'(b) { const id = b.dataset.id; await dropPhoto(id); S.looks = null; initLooks().then(() => Page.learned()); itemSheet(id, false, !P.details.get(id)); render(); toast(T('Fotka je odstránená')); },
  'reload-db'() { S.dbError = S.prodError = false; render(); initData(true); initProducts(true); },
  async refresh(b) { b.disabled = true; b.textContent = T('Obnovujem…'); const ok = [await initData(true), await initProducts(true)].every(Boolean); await refreshPrices(0); toast(ok ? T('Hotovo, všetko je aktuálne') : T('Databázu sa nepodarilo obnoviť')); if ($('sheet').open && $('lang')) settings(); },
  /* skener */
  scan() { S.result = null; B.list = []; beep(); closeSheet(); Scan.open(hooks); drawResult(); if (!S.looks) initLooks(); if (!S.index) initData(); if (!Products.list.length) initProducts(); if (!S.index || !S.looks) toast(T('Databáza kariet sa ešte sťahuje')); },
  'close-scan'() { Scan.close(); F.map.clear(); render(); Chat.sendNews().catch(console.warn); },
  mode(b) {
    Scan.setMode(b.dataset.m, hooks); beep(); S.result = null; B.list = []; S.code = null; F.map.clear();
    $('scanner').dataset.mode = Scan.mode;
    document.querySelectorAll('.modes button').forEach(x => x.setAttribute('aria-pressed', x === b));
    hint({ page: T('Namier na stranu albumu alebo karty na stole'), box: T('Púšťaj karty do krabice'), product: T('Namier na čiarový kód alebo odfoť prednú stranu'), one: T('Zarovnaj kartu do rámčeka') }[Scan.mode]); drawResult();
  },
  torch: async b => { const on = b.getAttribute('aria-pressed') !== 'true'; if (await Scan.torch(on)) b.setAttribute('aria-pressed', on); else toast(T('Svetlo sa nepodarilo zapnúť')); },
  zoom: async b => { b.textContent = `${await Scan.zoom()}×`; },
  'page-card': b => foundSheet(b.dataset.id),
  async 'page-pick'(b) { const f = F.map.get(b.dataset.key), c = f?.options.find(x => x.id === b.dataset.id); if (!c) return; f.card = c; f.sure = true; const l = loadPrice(f); foundSheet(b.dataset.key); await l; if ($('sheet').open) foundSheet(b.dataset.key); },
  'page-variant'(b) { const f = F.map.get(b.dataset.key); if (!f) return; f.variant = b.dataset.v; foundSheet(b.dataset.key); drawFound(); },
  'page-qty'(b) { const f = F.map.get(b.dataset.key); if (!f) return; f.qty = Math.max(0, f.qty + +b.dataset.n); f.fixed = true; foundSheet(b.dataset.key); drawFound(); },
  'page-clear'() { F.map.clear(); Page.reset(); drawFound(); },
  async 'page-add'(b) {
    const list = foundList().map(([, f]) => f), unsure = list.filter(f => !f.sure).length;
    if (list.some(f => f.state === 'load')) return toast(T('Počkaj chvíľu, ešte zisťujem ceny'));
    if (unsure && !b.dataset.ok) { b.dataset.ok = '1'; b.textContent = T('Aj tak pridať'); return toast(T('Pri kartách s otáznikom over edíciu')); }
    b.disabled = true;
    const n = list.reduce((s, f) => s + f.qty, 0), before = P.value();
    for (const f of list) await P.change(asCard(f.card.id), f.variant, f.qty, S.lang);
    F.map.clear(); Page.reset(); drawFound();
    toast(T`Do zbierky pribudlo: ${karty(n)}, ${eur(P.value() - before)}`);
  },
  async 'new-pack'() { if (!S.pack.length) return; toast(T`Balíček uzavretý: ${karty(S.pack.length)}, ${eur(packTotal())}`); S.pack = []; await db.setKV('pack', []); drawPack(); },
  shoot: () => Scan.shoot(hooks), lens: () => Scan.nextLens(hooks),
  async pick(b) { const r = S.result, c = r?.pick?.find(x => x.id === b.dataset.id); if (c) await choose(c, r.shot); },
  async found(b) { const c = anyById(b.dataset.id), shot = S.result?.shot; $('finder').close(); if (c) await choose(c, shot); },
  'box-open'(b) { const r = B.list[+b.dataset.i]; if (!r) return; const same = S.result === r && r.open; for (const x of B.list) x.open = false; r.open = !same; S.result = r; drawResult(); },
  'box-card'() { const r = B.list[0]; if (r) acts['box-open']({ dataset: { i: 0 } }); },
  'box-back'() { S.result.open = false; drawResult(); },
  'box-drop'() { B.list = B.list.filter(x => x !== S.result); S.result = B.list[0] ?? null; drawResult(); },
  theme(b) { setTheme(b.dataset.v); settings(); },
  async 'ui-lang'(b) { if (b.dataset.v === LANG) return; setLang(b.dataset.v); await db.setKV('ui', b.dataset.v); location.reload(); },
  rescan() { S.result = null; S.code = null; drawResult(); hint(Scan.mode === 'product' ? T('Namier na čiarový kód alebo odfoť prednú stranu') : T('Zarovnaj kartu do rámčeka')); Scan.forget(); Scan.resume(); },
  manual() { Scan.pause(); openFinder(); },
  'finder-close': () => $('finder').close(),
  async variant(b) { const r = S.result, v = b.dataset.v; if (!r?.added || v === r.variant) return; await packChange(r, -1); await packChange(r, 1, v); r.variant = v; drawResult(); },
  async again() { const r = S.result; if (r?.added) { await packChange(r, 1); drawResult(); } },
  // Pôvodná karta zostane v zbierke, kým nie je vybraná náhrada.
  wrong() { const r = S.result; if (!r?.added) return; S.result = { pick: [], shot: r.shot, replaces: r }; Scan.pause(); openFinder(); },
  async undo() {
    const r = S.result; if (!r?.added) return;
    const was = Scan.isPaused(); Scan.pause();
    const yes = await askRemove(r.card.name, r.variant, P.items.get(`${r.card.id}|${r.variant}`)?.qty ?? 1);
    if (!was) Scan.resume();
    if (!yes) return drawResult();
    B.list = B.list.filter(x => x !== r); if (S.result === r) S.result = null; await packChange(r, -1); hint(T('Odobrané zo zbierky')); drawResult();
  },
  ...Social.acts, ...Profile.acts, ...Studio.acts,
};
// Každé odobratie zo zbierky treba potvrdiť.
const askRemove = (name, variant, qty) => ask({ title: T`Odobrať ${name}?`, text: qty > 1 ? T`${label(variant)}: zostane ${kusy(qty - 1)}.` : T('Je to tvoj posledný kus. Zo zbierky zmizne.'), yes: T('Odobrať'), no: T('Nechať') });
async function choose(c, shot) {
  const from = S.result, old = from?.replaces;
  if (old) { S.result = null; await packChange(old, -1); }
  if (isProduct(c.id)) { await addProduct(c, shot?.card ?? shot); Scan.resume(); return; }
  await add(c, shot, boxOn() ? old ?? (from?.pick ? from : {}) : {}); await learnFrom(c, shot).catch(console.warn); Scan.accept(c.id);
}
document.addEventListener('click', e => {
  if (e.target === $('sheet') || e.target === $('finder') || e.target === $('ask')) return e.target.close();
  const b = e.target.closest('[data-act]');
  if (!b) return;
  // iPhone necháva výber zoradenia aktívny aj po klepnutí inam, filtre by sa potom neprekreslili.
  if (/^p?sort$/.test(document.activeElement?.id)) document.activeElement.blur();
  if (b.tagName === 'A') e.preventDefault();
  Promise.resolve(acts[b.dataset.act]?.(b)).catch(err => { console.error(err); toast(err.userText ?? T('Niečo sa nepodarilo. Skús to znova.')); });
});
$('sheet').addEventListener('close', () => { S.sheet = null; });
$('finder').addEventListener('close', () => { $('fq').blur(); if (S.result?.replaces) { S.result = S.result.replaces; drawResult(); Scan.resume(); return; } if (S.result?.pick && !S.result.pick.length) Scan.pause(); else if (!S.result?.pick) Scan.resume(); });
let qT, fT;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { S.q = t.value; $('q-clear').hidden = !S.q; clearTimeout(qT); qT = setTimeout(reset, 140); }
  if (t.id === 'fq') { clearTimeout(fT); fT = setTimeout(() => { drawFinder(); $('finder-list').scrollTop = 0; }, 140); }
  Studio.input(t);
  if (t.id === 'me-name') { S.me.name = t.value.trim(); if ($('me-big')) $('me-big').textContent = S.me.name || T('Zberateľ'); if (S.agreed) { saveMe(); render(); } }
  if (t.id === 'me-email') { S.me.email = t.value.trim(); saveMe(); }
});
// Tlačidlo Hľadať na klávesnici ju len schová.
for (const [f, i] of [['find', 'q'], ['finder-form', 'fq']]) $(f).addEventListener('submit', e => { e.preventDefault(); $(i).blur(); });
document.addEventListener('focusin', e => document.body.classList.toggle('typing', /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/file|checkbox|radio/.test(e.target.type)));
document.addEventListener('focusout', () => document.body.classList.remove('typing'));
document.addEventListener('change', async e => {
  const t = e.target;
  await Studio.change(t); await Profile.change(t);
  if (t.id === 'sort' || t.id === 'psort') { S[t.id] = t.value; t.blur(); reset(); }
  if (t.id === 'lang') { S.lang = t.value; await db.setKV('lang', S.lang); S.data = S.index = S.find = null; S.byId = new Map(); toast(T('Sťahujem databázu v zvolenom jazyku')); render(); await initData(); }
  if (t.id === 'photo' && t.files[0]) { const f = t.files[0]; t.value = ''; if (Scan.mode === 'page') { F.map.clear(); drawFound(); } await Scan.photo(f, hooks); }
  if (t.id === 'own-photo' && t.files[0]) {
    const id = t.dataset.id;
    try { const s = await Scan.shotFromFile(t.files[0], isProduct(id)); await savePhoto(id, s.card, isProduct(id) ? null : s.looks[0], S.looks); if (!isProduct(id)) Page.learned(); itemSheet(id, false); render(); toast(T('Fotka je uložená')); }
    catch (err) { console.warn(err); toast(T('Túto fotku sa nepodarilo otvoriť.')); }
  }
  if (t.dataset.cost) {
    const n = Number(t.value.replace(/\s/g, '').replace(',', '.')), i = P.items.get(t.dataset.cost);
    if (t.value.trim() && !(n >= 0 && n < 1e7)) { toast(T('Napíš sumu číslom, napríklad 12,50')); return; }
    if (i) { await P.setCost(i.key, t.value.trim() ? n : null); if (S.sheet === i.cardId) itemSheet(i.cardId, false, !P.details.get(i.cardId)); render(); }
  }
  if (t.id === 'import' && t.files[0]) {
    try { await db.importAll(JSON.parse(await t.files[0].text())); S.me = { ...S.me, ...await db.getKV('me') }; await P.load(); await loadPictures(); await Social.load(); closeSheet(); go('portfolio'); toast(T`Záloha obnovená: ${kusy(P.count())}`); refreshPrices(); }
    catch (err) { toast(err instanceof SyntaxError ? T('Súbor sa nedá prečítať.') : err.message); }
    t.value = '';
  }
});
let hiddenAt = 0, reopen = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); reopen = Scan.isOpen(); if (reopen) Scan.close(); return; }
  if (reopen) { reopen = false; Scan.open(hooks); }
  if (Date.now() - hiddenAt > 36e5) { initData(); initProducts(true).then(() => refreshPrices()); }
});
addEventListener('hashchange', () => Social.openHash());

/* ---------- štart ---------- */
// Nová verzia sa stiahne na pozadí a použije, keď práve nič nerobíš.
let fresh = false;
const swap = () => { if (fresh && !Scan.isOpen() && !document.querySelector('dialog[open]') && !document.body.classList.contains('typing') && S.tab !== 'shared') location.reload(); };
if ('serviceWorker' in navigator && !location.hash.includes('nosw')) {
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had; had = true; swap(); });
  $('sheet').addEventListener('close', () => setTimeout(swap, 300));
  document.addEventListener('visibilitychange', () => document.hidden && swap());
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
try {
  // Kto appku používal pred prekladmi, zostáva pri slovenčine.
  if (!saved() && await db.getKV('terms') && LANG !== 'sk') { setLang('sk'); if (saved() === 'sk') { location.reload(); await new Promise(() => {}); } }
  db.setKV('ui', LANG).catch(() => {});
  S.lang = await db.getKV('lang') ?? 'en';
  S.pack = await db.getKV('pack') ?? [];
  S.me = await db.getKV('me') ?? S.me;
  const seen = (await db.getKV('terms'))?.v ?? 0; S.agreed = seen >= APP.terms; S.renewed = seen > 0;
  await P.load(); await Social.load(); P.on.change = Chat.added;
  navigator.storage?.persist?.();
} catch (e) { console.error(e); toast(T('Úložisko telefónu nie je dostupné, zbierka sa neuloží.')); }
await loadPictures().catch(console.warn);
render();
if (!await Social.openHash() && !S.agreed) welcome();
initData(); initLooks();
initProducts().then(() => refreshPrices());
