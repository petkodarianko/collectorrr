// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
import * as P from './portfolio.js';
import * as db from './store.js';
import * as Scan from './scan.js';
import * as Page from './page.js';
import * as Box from './box.js';
import * as Products from './products.js';
import * as Social from './social.js';
import { loadDatabase, loadLooks, learnNew, loadPictures, savePhoto, ownPhoto, dropPhoto, img } from './api.js';
import { buildIndex, normNumber, makeSearch } from './match.js';
import { variantLabel, defaultVariant } from './prices.js';
import { drawChart } from './chart.js';
import { APP } from './config.js';
import { LEGAL } from './legal.js';
import { $, esc, eur, signed, karty, produkty, kusy, icon, art, toast, openSheet, closeSheet, ask, theme, setTheme, beep, head, put, isIOS, isAndroid, inApp, installed, copy } from './ui.js';

const { isProduct } = Products;
const LANGS = { en: 'Angličtina', de: 'Nemčina', fr: 'Francúzština', es: 'Španielčina', it: 'Taliančina', pt: 'Portugalčina' };

export const S = { tab: 'portfolio', kind: '', trade: false, set: null, q: '', sort: 'value', type: '', range: 0, shown: 60, lang: 'en', me: { name: '', email: '' }, data: null, index: null, find: null, looks: null, byId: new Map(), setMap: new Map(), dbError: false, prodError: false, sheet: null, pack: [], result: null, progress: '' };
const label = v => v === 'sealed' ? 'Zapečatené' : variantLabel(v);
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
const teach = () => { if (S.looks && S.data) learnNew(S.looks, S.data.cards).then(n => n && Page.learned()).catch(console.warn); };
async function initLooks() { try { S.looks ??= await loadLooks(); teach(); } catch (e) { console.warn(e); } }

/* ---------- obrazovky ---------- */
const FAN = `<svg class="fan" viewBox="0 0 190 150" aria-hidden="true"><defs><linearGradient id="fg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7ff0cf"/><stop offset=".35" stop-color="#7cc4ff"/><stop offset=".65" stop-color="#b79bff"/><stop offset="1" stop-color="#ff9fc0"/></linearGradient></defs><g transform="translate(95 140)"><g transform="rotate(-20)"><rect x="-38" y="-116" width="76" height="106" rx="8" fill="#2340e8"/></g><g transform="rotate(20)"><rect x="-38" y="-116" width="76" height="106" rx="8" fill="#11141f"/></g><rect x="-38" y="-124" width="76" height="106" rx="8" fill="url(#fg)"/><rect x="-31" y="-114" width="62" height="48" rx="4" fill="#fff" opacity=".85"/><rect x="-31" y="-58" width="44" height="6" rx="3" fill="#11141f"/><rect x="-31" y="-46" width="58" height="4" rx="2" fill="#11141f" opacity=".5"/><rect x="-31" y="-37" width="50" height="4" rx="2" fill="#11141f" opacity=".5"/></g></svg>`;
const more = n => n > S.shown ? `<p class="more"><button class="btn alt" data-act="more">Zobraziť ďalšie (${n - S.shown})</button></p>` : '';
const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(([v, t, sub]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
const chip = (act, v, t, on) => `<button type="button" class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${!!on}">${t}</button>`;
const slot = (c, { price, qty, trade, off, sub } = {}) => `<button class="slot ${off ? 'off' : ''} ${isProduct(c.id ?? c.cardId) ? 'prod' : ''}" data-act="card" data-id="${esc(c.id ?? c.cardId)}">${qty > 1 ? `<span class="qty">${qty}×</span>` : ''}${trade ? `<span class="tag" aria-label="Na výmenu">${icon('swap')}</span>` : ''}${art({ ...c, id: c.id ?? c.cardId })}${price !== undefined ? `<span class="p">${eur(price)}</span>` : ''}<span class="n">${esc(sub ?? c.name)}</span></button>`;

// Nič sa nenašlo? Ponúkni výsledky z druhej časti databázy.
const cross = (where, hits) => hits.length ? `<button class="btn" data-act="cross" data-v="${where}">Zobraziť ${where === 'product' ? produkty(hits.length) : karty(hits.length)}</button>` : '';
const VIEWS = {
  portfolio() {
    const g = P.gain(S.kind), n = P.count(S.kind), nc = P.count('card'), np = P.count('product');
    const key = { '': 'value', product: 'products' }[S.kind];
    const pts = P.totals.map(t => ({ date: t.date, value: S.kind === 'card' ? t.value - (t.products ?? 0) : key === 'products' ? t.products ?? 0 : t.value })).filter(t => !S.range || t.date >= P.today(new Date(Date.now() - S.range * 864e5)));
    const val = i => P.price(i.cardId, i.variant)?.eur ?? -1, find = makeSearch.words(S.q);
    const sorts = { value: (a, b) => val(b) - val(a), newest: (a, b) => b.addedAt - a.addedAt, name: (a, b) => a.name.localeCompare(b.name) };
    const list = [...P.items.values()].filter(i => (!S.kind || (S.kind === 'product') === isProduct(i.cardId)) && (!S.trade || i.trade) && makeSearch.test(find, `${i.name} ${i.setName} ${i.localId ?? ''}`)).sort(sorts[S.sort]);
    const flat = Math.abs(g.eur) < .005, delta = !n ? 'Zatiaľ prázdne' : flat ? 'Ceny sa od pridania nezmenili' : `<b class="${g.eur > 0 ? 'plus' : 'minus'}">${signed(g.eur)} (${g.pct > 0 ? '+' : '−'}${Math.abs(g.pct).toFixed(1).replace('.', ',')} %)</b> od pridania`;
    const any = P.items.size;
    return {
      top: `<div class="bar"><h1>${APP.portfolio}</h1>${any ? `<button class="icon" data-act="share-sheet">${icon('share')}Zdieľať</button>` : ''}</div>
        <div class="foil"><div><p class="lab">${{ '': 'Celková hodnota', card: 'Hodnota kariet', product: 'Hodnota produktov' }[S.kind]}</p><p class="total">${eur(P.value(S.kind))}</p><p class="delta">${delta}</p>
        ${pts.length > 1 ? '<div class="chart" id="chart"></div>' : ''}${P.totals.length > 1 ? `<div class="ranges" role="group" aria-label="Obdobie grafu">${[[7, '7 dní'], [30, '30 dní'], [365, '1 rok'], [0, 'Všetko']].map(([d, t]) => `<button data-act="range" data-d="${d}" aria-pressed="${S.range === d}">${t}</button>`).join('')}</div>` : any ? '<p class="note">Graf sa začne kresliť zajtra.</p>' : ''}</div></div>
        ${any ? seg('kind', [['', 'Všetko', eur(P.value())], ['card', 'Karty', eur(P.value('card'))], ['product', 'Produkty', eur(P.value('product'))]], S.kind) : ''}
        <p class="note" id="progress">${esc(S.progress)}</p>`,
      find: any ? 'Hľadať v zbierke' : null, key: 'portfolio',
      filters: `<select id="sort" class="chip" aria-label="Zoradiť">${[['value', 'Od najdrahších'], ['newest', 'Najnovšie'], ['name', 'Podľa názvu']].map(([v, t]) => `<option value="${v}" ${v === S.sort ? 'selected' : ''}>${t}</option>`).join('')}</select>${chip('trade-filter', '', `${icon('swap')}Na výmenu`, S.trade)}`,
      body: any ? `<div class="binder ${S.kind === 'product' ? 'wide' : ''}">${list.slice(0, S.shown).map(i => slot(i, { price: P.price(i.cardId, i.variant)?.eur ?? null, qty: i.qty, trade: i.trade, sub: i.variant === 'normal' || i.variant === 'sealed' ? i.name : `${i.name}, ${label(i.variant)}` })).join('')
          || `<p>${S.trade ? 'Na výmenu zatiaľ nič nemáš. Otvor kartu a pri „Na výmenu“ nastav počet kusov.' : S.kind === 'product' && !np ? 'Zatiaľ žiadne produkty. V skeneri prepni na Produkt alebo ich nájdi v Databáze.' : S.kind === 'card' && !nc ? 'Zatiaľ žiadne karty.' : 'Nič sa nenašlo.'}</p>`}</div>${more(list.length)}`
        : `<section class="empty">${FAN}<h2>Otvor balíček a naskenuj prvú kartu</h2><p>Kartu aj zapečatený produkt nájdem v databáze, ukážem cenu a pridám ich sem.</p><button class="btn" data-act="scan">Spustiť skener</button></section>`,
    };
  },

  browse() {
    const swap = seg('browse', [['card', 'Karty'], ['product', 'Produkty']], S.set === 'p' ? 'product' : 'card');
    if (S.set === 'p') {
      const own = new Set([...P.items.values()].map(i => i.cardId));
      const hits = Products.list.length ? Products.search(S.q, S.type) : [];
      return {
        top: `<div class="bar"><h1>Databáza</h1></div>${swap}`, find: 'ETB, booster box, 30th…', key: 'browse-p',
        filters: chip('type', '', 'Všetko', !S.type) + Object.entries(Products.TYPES).map(([k, t]) => chip('type', k, t, S.type === k)).join(''),
        body: Products.list.length ? `<p class="note">${produkty(hits.length)}${S.q || S.type ? '' : ', najnovšie prvé'}</p><div class="binder wide">${hits.slice(0, S.shown).map(p => slot(p, { price: Products.price(p.id)?.eur ?? null, qty: total(p.id), trade: false, off: false, sub: (own.has(p.id) ? '✓ ' : '') + p.name })).join('') || '<p>Žiadny produkt sa nenašiel. Skús anglický názov, napríklad „elite trainer 151“.</p>'}</div>${!hits.length && S.q.trim() ? cross('card', S.find?.(S.q) ?? []) : ''}${more(hits.length)}`
          : S.prodError ? '<section class="empty"><h2>Katalóg sa nepodarilo stiahnuť</h2><p>Skontroluj internet a skús to znova.</p><button class="btn" data-act="reload-db">Skúsiť znova</button></section>' : '<p class="note" role="status">Sťahujem katalóg produktov…</p>',
      };
    }
    if (!S.data) return { top: `<div class="bar"><h1>Databáza</h1></div>${swap}`, find: null, key: 'browse', filters: '', body: S.dbError ? '<section class="empty"><h2>Databázu sa nepodarilo stiahnuť</h2><p>Skontroluj internet a skús to znova.</p><button class="btn" data-act="reload-db">Skúsiť znova</button></section>' : '<p class="note" role="status">Sťahujem databázu kariet. Prvýkrát to trvá dlhšie, potom je uložená v telefóne.</p>' };
    const own = new Map(); for (const i of P.items.values()) own.set(i.cardId, (own.get(i.cardId) ?? 0) + i.qty);
    const tiles = l => l.map(c => slot(c, { qty: own.get(c.id), off: !own.has(c.id), sub: `${c.localId} ${c.name}` })).join('');
    const set = S.set && S.setMap.get(S.set);
    if (set) {
      const all = S.data.cards.filter(c => c.set === set.id).sort((a, b) => a.localId.localeCompare(b.localId, 'en', { numeric: true })), have = all.filter(c => own.has(c.id)).length;
      const w = makeSearch.words(S.q), cards = all.filter(c => makeSearch.test(w, `${c.localId} ${normNumber(c.localId)} ${c.name}`));
      return { top: `<div class="bar"><button class="icon" data-act="back">${icon('back')}Edície</button></div><div class="bar"><h1>${esc(set.name)}</h1></div><p class="note">Máš ${have} z ${karty(all.length)}</p><div class="meter"><i style="width:${all.length ? have / all.length * 100 : 0}%"></i></div>`,
        find: 'Hľadať v edícii', key: 'set-' + set.id, filters: '', body: `<div class="binder">${tiles(cards) || '<p>Nič sa nenašlo.</p>'}</div>` };
    }
    const hits = S.q.trim() ? S.find(S.q) : null, have = {};
    for (const id of own.keys()) { const s = cardById(id)?.set; if (s) have[s] = (have[s] ?? 0) + 1; }
    return { top: `<div class="bar"><h1>Databáza</h1></div>${swap}`, find: 'Názov, číslo alebo edícia', key: 'browse', filters: '',
      body: hits ? `<p class="note">${karty(hits.length)}</p><div class="binder">${tiles(hits.slice(0, S.shown)) || '<p>Žiadna karta sa nenašla. Skús anglický názov, číslo 025/165 alebo edíciu.</p>'}</div>${!hits.length && Products.list.length ? cross('product', Products.search(S.q)) : ''}${more(hits.length)}`
        : `<p class="note">${karty(S.data.cards.length)} v ${S.data.sets.length} edíciách</p><ul class="sets">${[...S.data.sets].reverse().map(s => `<li><button data-act="set" data-id="${esc(s.id)}">${s.logo ? `<img src="${esc(s.logo)}.webp" crossorigin="anonymous" loading="lazy" alt="">` : `<span class="ph">${esc(s.id)}</span>`}<span>${esc(s.name)}${s.newSince > Date.now() - 45 * 864e5 ? '<span class="new">Nová</span>' : ''}<small>${karty(s.total)}</small></span><span>${have[s.id] ? `${have[s.id]} / ${s.total}` : ''}</span></button></li>`).join('')}</ul>` };
  },
  friends: () => Social.friendsView(),
  shared: () => Social.sharedView(),
};

let shownKey = null;
export function render() {
  const v = VIEWS[S.tab]();
  put($('top'), v.top);
  // Políčko sa len prepne na inú obrazovku; počas písania sa ho nič nedotkne.
  $('find').hidden = v.find == null;
  if (shownKey !== v.key) { shownKey = v.key; $('q').value = S.q; }
  if (v.find) $('q').placeholder = v.find;
  $('q-clear').hidden = !S.q;
  if (document.activeElement?.id !== 'sort') put($('filters'), v.filters ?? '');
  put($('body'), v.body);
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.dataset.tab === (S.tab === 'shared' ? 'friends' : S.tab) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  Social.pickbar();
  if ($('chart') && !$('chart').firstChild) drawChart($('chart'), chartPoints(), eur, 'Hodnota zbierky');
}
function chartPoints() {
  const from = S.range ? P.today(new Date(Date.now() - S.range * 864e5)) : '';
  return P.totals.filter(t => t.date >= from).map(t => ({ date: t.date, value: S.kind === 'card' ? t.value - (t.products ?? 0) : S.kind === 'product' ? t.products ?? 0 : t.value }));
}

/* ---------- detail karty alebo produktu ---------- */
async function openItem(id) {
  S.sheet = id; closeSheet(); S.sheet = id;
  itemSheet(id, true);
  if (isProduct(id)) return;
  let failed = false;
  try { await P.getDetail(id, itemOf(id)?.lang ?? S.lang); } catch { failed = true; }
  if (S.sheet === id) itemSheet(id, false, failed);
}
const asCard = id => isProduct(id) ? { ...(Products.byId.get(id) ?? itemOf(id)), id, set: { name: Products.TYPES[Products.byId.get(id)?.type] ?? 'Produkt' }, localId: '' }
  : P.details.get(id) ?? { ...(cardById(id) ?? itemOf(id)), id, set: { name: setName(cardById(id)) || itemOf(id)?.setName } };
function itemSheet(id, loading, failed) {
  const prod = isProduct(id), d = prod ? null : P.details.get(id), base = anyById(id) ?? itemOf(id) ?? { name: '' }, c = { ...base, ...(d ?? {}), id };
  const vs = new Set(prod ? ['sealed'] : d ? d.versions.map(v => v.key) : ['normal']);
  for (const i of P.items.values()) if (i.cardId === id) vs.add(i.variant);
  const dv = [...vs][0], p = (d || prod) && P.price(id, dv), official = d?.set?.cardCount?.official;
  const hist = Object.entries(P.history.get(id)?.points ?? {}).filter(([, x]) => x[dv] > 0).map(([date, x]) => ({ date, value: x[dv] })).sort((a, b) => a.date < b.date ? -1 : 1);
  const trend = p?.avg30 ? (p.eur / p.avg30 - 1) * 100 : null, ready = d || prod || failed;
  const sub = prod ? esc(Products.TYPES[base.type] ?? 'Produkt') : `${esc(d?.set?.name ?? setName(base))}, ${esc(c.localId)}${official ? '/' + official : ''}${d?.rarity && d.rarity !== 'None' ? `<br>${esc(d.rarity)}` : ''}`;
  openSheet(`${head(esc(c.name), sub)}<div class="big">${art(c, 'high')}</div>
    ${ownPhoto(id) ? `<button class="btn alt" style="width:100%" data-act="photo-del" data-id="${esc(id)}">Odstrániť moju fotku</button>` : !img(c) ? `<label class="btn alt" style="width:100%">${icon('camera')}Pridať vlastnú fotku<input type="file" id="own-photo" data-id="${esc(id)}" accept="image/*" hidden></label>` : ''}
    ${!d && !prod ? `<p role="status">${loading ? 'Zisťujem cenu…' : failed ? 'Cenu sa nepodarilo načítať. Skontroluj internet.' : 'Podrobnosti o tejto karte zatiaľ nie sú v databáze.'}</p>` : ''}
    ${ready ? [...vs].map(v => { const it = P.items.get(`${id}|${v}`), q = it?.qty ?? 0, t = it?.trade ?? 0, L = esc(label(v)), step = (act, n, lo, hi, what) => `<span class="step"><button data-act="${act}" data-id="${esc(id)}" data-v="${esc(v)}" data-n="-1" aria-label="${what}: menej, ${L}" ${n <= lo ? 'disabled' : ''}>−</button><output>${n}</output><button data-act="${act}" data-id="${esc(id)}" data-v="${esc(v)}" data-n="1" aria-label="${what}: viac, ${L}" ${n >= hi ? 'disabled' : ''}>+</button></span>`;
      return `<div class="vrow" ${q ? 'style="border:0"' : ''}><span>${L}</span><strong>${eur(P.price(id, v)?.eur)}</strong>${step('qty', q, 0, 9999, 'Počet')}</div>${q ? `<div class="vrow sw" style="border-bottom:1px solid var(--line)"><span>Z toho na výmenu</span>${step('trade', t, 0, q, 'Na výmenu')}</div>` : ''}`; }).join('') : ''}
    ${p?.avg30 || p?.avg7 || p?.low ? `<div class="stats">${[['Priemer 1 deň', p.avg1], ['Priemer 7 dní', p.avg7], ['Priemer 30 dní', p.avg30], ['Najnižšia ponuka', p.low]].filter(([, x]) => x).map(([t, x]) => `<div><small>${t}</small>${eur(x)}</div>`).join('')}</div>` : ''}
    ${trend !== null && Math.abs(trend) >= 1 ? `<p class="${trend > 0 ? 'up' : 'down'}" style="margin-top:12px"><b>${trend > 0 ? '▲' : '▼'} ${Math.abs(trend).toFixed(0)} %</b> oproti 30-dňovému priemeru</p>` : ''}
    ${hist.length > 1 ? '<div class="chart" id="hist"></div>' : ''}
    ${d || prod ? `<p class="src">${p ? `Zdroj ceny: ${esc(p.source)}${p.updated && !isNaN(new Date(p.updated)) ? `, ${new Date(p.updated).toLocaleDateString('sk-SK')}` : ''}. ` : 'Zatiaľ bez trhovej ceny. '}<a target="_blank" rel="noopener" href="https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=${encodeURIComponent(c.name)}">Hľadať na Cardmarkete</a></p>` : ''}`);
  if ($('hist')) drawChart($('hist'), hist, eur, 'Vývoj ceny');
}

/* ---------- skener: jedna karta ---------- */
const hint = t => { if ($('hint').textContent !== t) $('hint').textContent = t; };
const packTotal = () => S.pack.reduce((s, x) => s + (P.price(x.id, x.variant)?.eur ?? 0), 0);
const drawPack = () => { $('pack').textContent = Scan.mode === 'product' ? `${produkty(P.count('product'))}, ${eur(P.value('product'))}` : S.pack.length ? `Balíček: ${karty(S.pack.length)}, ${eur(packTotal())}` : 'Balíček: 0 kariet'; };
const boxOn = () => Scan.mode === 'box';
const paint = html => { delete $('result').dataset.page; $('result').innerHTML = html; };
function drawResult() {
  if (Scan.mode === 'page') return drawFound();
  const r = S.result, prod = Scan.mode === 'product';
  drawPack();
  if (boxOn()) return drawBox();
  if (!r) return paint(`<p class="idle">${prod ? 'Namier na čiarový kód. Ak ho nemáš po ruke, odfoť prednú stranu balenia aj s nápismi.' : `${APP.scanner} je pripravený. Polož kartu na jednofarebný podklad a namier na ňu fotoaparát.`}</p>`);
  if (r.pick) return paint(pickHtml(r));
  paint(gotHtml(r));
}
function pickHtml(r) {
  const prod = Scan.mode === 'product';
  return `<p><b>${r.pick.length ? (prod ? 'Ktorý produkt to je?' : 'Ktorá karta to je?') : prod ? 'Balenie som nerozpoznal.' : 'Kartu som nerozpoznal.'}</b></p>${r.pick.length ? `<div class="picks">${r.pick.map(c => `<button data-act="pick" data-id="${esc(c.id)}">${art(c)}<b>${esc(c.name)}</b>${prod ? eur(Products.price(c.id)?.eur) : `${esc(setName(c))} ${esc(c.localId)}`}</button>`).join('')}</div>` : ''}
    <div class="row"><button class="chip" data-act="manual">Nájsť podľa názvu</button><button class="chip" data-act="${boxOn() ? 'box-drop' : 'rescan'}">${boxOn() ? 'Vyradiť' : 'Skúsiť znova'}</button>${boxOn() ? '<button class="chip" data-act="box-back">Neskôr</button>' : ''}</div>`;
}
function gotHtml(r) {
  const id = r.card.id, d = P.details.get(id), q = P.items.get(`${id}|${r.variant}`)?.qty ?? 0;
  return `<div class="got">${art(r.card)}<div><span class="t">${esc(r.card.name)}</span><small>${isProduct(id) ? esc(Products.TYPES[r.card.type] ?? '') : `${esc(setName(r.card))} ${esc(r.card.localId)}`}</small><small>${r.added ? `V zbierke${q > 1 ? ` ${q}×` : ''}` : 'Pridávam…'}</small></div><span class="price">${r.added ? eur(P.price(id, r.variant)?.eur) : '…'}</span></div>
    ${r.added ? `<div class="row">${d?.versions.length > 1 ? d.versions.map(({ key: v }) => `<button class="chip" data-act="variant" data-v="${esc(v)}" aria-pressed="${v === r.variant}">${esc(label(v))}</button>`).join('') : ''}<button class="chip" data-act="again">Ešte ${isProduct(id) ? 'jeden' : 'jedna'}</button><button class="chip" data-act="wrong">Je to ${isProduct(id) ? 'iný' : 'iná'}</button><button class="chip" data-act="undo">Odobrať</button></div>` : ''}`;
}
const flash = () => { $('frame').classList.remove('hit'); void $('frame').offsetWidth; $('frame').classList.add('hit'); navigator.vibrate?.(30); };
async function add(card, shot, slot = {}) {
  const r = S.result = Object.assign(slot, { card, variant: 'normal', added: false, shot, pick: null });
  if (boxOn()) { if (!B.list.includes(r)) B.list.unshift(r); hint(`Mám ju: ${card.name}`); } else { flash(); hint('Mám ju! Polož ďalšiu kartu.'); }
  drawResult();
  let d = null;
  try { d = await P.getDetail(card.id, S.lang); } catch { hint('Cenu doplním, keď bude internet.'); }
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
  flash(); hint('Pridané do zbierky'); drawResult();
}
// Karta bez obrázka v databáze sa naučí z fotky, ktorú si používateľ sám priradil.
async function learnFrom(card, shot) {
  if (!shot?.card || S.looks?.has.has(card.id)) return;
  await savePhoto(card.id, shot.card, shot.looks?.[0], S.looks); Page.learned();
  toast('Túto kartu si odteraz pamätám podľa tvojej fotky');
}
const hooks = {
  db: () => S.index && S.looks && { index: S.index, looks: S.looks, byId: S.byId }, hint,
  get page() { return pageHooks; }, get box() { return boxHooks; },
  onSure: add,
  onUnsure(cards, shot) { S.result = { pick: cards, shot }; hint(cards.length ? 'Vyber správnu kartu' : 'Nájdi ju podľa názvu, nabudúce ju už spoznám'); drawResult(); },
  onProduct({ code, text, shot }) {
    if (code) {
      const hits = Products.byCode(code);
      if (hits.length === 1) { addProduct(hits[0]); return true; }
      S.code = code;
      if (!hits.length) { hint('Tento kód ešte nepoznám. Odfoť prednú stranu, nabudúce ho už spoznám.'); return; }
      S.result = { pick: hits }; hint('Vyber správny produkt'); drawResult(); return true;
    }
    S.result = { pick: Products.fromText(text).map(x => x.product), shot };
    hint(S.result.pick.length ? 'Vyber správny produkt' : 'Nápisy som neprečítal, nájdi produkt podľa názvu'); drawResult();
  },
  caps({ torch, zoom }) { $('torch').hidden = !torch; $('torch').setAttribute('aria-pressed', false); $('zoom').hidden = !zoom; $('zoom').textContent = '1×'; },
};

/* ---------- skener: krabica ---------- */
// list: karty z tejto krabice, najnovšia prvá. Istá karta { card, variant, added }, neistá { pick }.
const B = { list: [], queue: Promise.resolve() };
const small = (c, w) => { const k = document.createElement('canvas'); k.width = w; k.height = Math.round(w * c.height / c.width); k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); return k; };
function drawBox() {
  const r = S.result, open = B.list.filter(x => x.pick).length;
  $('shoot').classList.toggle('on', !Scan.isPaused()); $('shoot').setAttribute('aria-label', Scan.isPaused() ? 'Pokračovať' : 'Pozastaviť');
  const top = !r ? `<p class="idle">Telefón polož na podstavec asi 25 cm nad krabicu. Karty púšťaj po jednej, obrázkom hore. Do zbierky sa pridajú samy.</p>`
    : r.pick ? r.open ? pickHtml(r) : `<button class="got ask" data-act="box-open" data-i="${B.list.indexOf(r)}"><img src="${r.thumb}" alt=""><span><span class="t">Túto kartu neviem určiť</span><small>Klepni a vyber ju, alebo pokračuj a vráť sa k nej neskôr.</small></span></button>`
      : gotHtml(r);
  paint(`${top}${B.list.length && !(r?.pick && r.open) ? `<div class="found" aria-label="Karty z krabice">${B.list.slice(0, 60).map((x, i) => `<button data-act="box-open" data-i="${i}" aria-pressed="${x === r && !!x.open}" aria-label="${x.pick ? 'Neurčená karta' : esc(x.card.name)}">${x.pick ? `<span class="qty huh">?</span><span class="art"><img src="${x.thumb}" alt=""></span>` : art(x.card)}</button>`).join('')}</div>${open ? `<p class="huhs">${open === 1 ? 'Jedna karta čaká' : `${open} ${open < 5 ? 'karty čakajú' : 'kariet čaká'}`} na výber</p>` : ''}` : ''}`);
}
const boxHooks = {
  toggle() { if (Scan.isPaused()) { Scan.resume(); hint('Púšťaj karty do krabice'); } else { Scan.pause(); hint('Pozastavené'); } drawBox(); },
  onNote(w) { hint({ lost: 'Kartu nevidím celú. Posuň ju do záberu alebo pridaj svetlo.', back: 'Pripravené na ďalšiu kartu', ready: 'Púšťaj karty do krabice', fail: 'Obraz sa nedá spracovať. Zavri skener a otvor ho znova.' }[w]); },
  onCards(cards, src, first) {
    B.queue = B.queue.then(async () => {
      for (const c of cards) {
        // Po návrate do skenera leží v krabici karta, ktorá už je započítaná.
        if (first && c.seen.some(s => S.pack.some(x => x.id === s.id))) { hint('Pokračujem, púšťaj ďalšie karty'); continue; }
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
          hint('Túto si over neskôr, pokračuj ďalšou'); drawResult();
        }
        for (const x of B.list.slice(12)) if (!x.pick) x.shot = null;   // fotky istých kariet netreba držať v pamäti
      }
    }).catch(e => { console.warn(e); hint('Kartu sa nepodarilo prečítať. Polož ju znova.'); });
  },
};

/* ---------- hľadanie v skeneri ---------- */
function openFinder() {
  $('finder-title').textContent = Scan.mode === 'product' ? 'Nájsť produkt' : 'Nájsť kartu';
  $('fq').placeholder = Scan.mode === 'product' ? 'Napríklad: 30th elite trainer box' : 'Názov alebo číslo, napr. umbreon mep';
  $('fq').value = ''; drawFinder(); $('finder').showModal(); $('fq').focus();
}
function drawFinder() {
  const q = $('fq').value, prod = Scan.mode === 'product';
  const hits = !q.trim() ? [] : prod ? Products.search(q) : S.find?.(q) ?? [];
  put($('finder-list'), `<div class="binder ${prod ? 'wide' : ''}">${hits.slice(0, 48).map(c => slot(c, { sub: prod ? c.name : `${c.localId} ${c.name}`, price: prod ? Products.price(c.id)?.eur ?? null : undefined }).replace('data-act="card"', 'data-act="found"')).join('') || `<p>${q.trim() ? 'Nič sa nenašlo. Skús anglický názov.' : 'Začni písať názov.'}</p>`}</div>`);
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
  label(t) { const f = F.map.get(t.id); if (!f) return '…'; const p = priceNow(f); return f.state === 'load' ? '…' : p == null ? 'bez ceny' : eur(p) + (f.sure ? '' : ' ?'); },
  onTracks(list, busy) {
    const n = new Map(); for (const t of list) n.set(t.id, (n.get(t.id) ?? 0) + 1);
    for (const t of list) if (!F.map.has(t.id) && S.byId.has(t.id)) {
      const f = { card: S.byId.get(t.id), variant: 'normal', qty: 1, options: t.options.map(id => S.byId.get(id)).filter(Boolean), sure: t.clear, state: 'load' };
      F.map.set(t.id, f); loadPrice(f);
    }
    // Skener si pri rovnakom obrázku edíciu ešte rozmyslel: starý odhad tej istej karty zahoď.
    for (const [id, f] of F.map) if (!n.has(id) && !f.fixed && !f.sure && list.some(t => t.options.includes(id))) F.map.delete(id);
    for (const [id, k] of n) { const f = F.map.get(id); if (f && k > f.qty && !f.fixed) f.qty = k; }
    hint(!S.looks ? 'Pripravujem skener…' : list.length ? `V zábere: ${karty(list.length)}` : busy && Page.isFrozen() ? 'Hľadám karty…' : Page.isFrozen() ? 'Na zábere som nenašiel žiadnu kartu' : 'Namier na stranu albumu alebo karty na stole');
    drawFound();
  },
};
const foundList = () => [...F.map.entries()].filter(([, f]) => f.qty > 0);
function drawFound() {
  if (Scan.mode !== 'page' || !Scan.isOpen()) return;
  const list = foundList(), n = list.reduce((s, [, f]) => s + f.qty, 0), sum = list.reduce((s, [, f]) => s + (priceNow(f) ?? 0) * f.qty, 0);
  const html = n ? `<div class="sum"><span><b>${eur(sum)}</b><small>${karty(n)}${list.some(([, f]) => !f.sure) ? ', pri ? vyber edíciu' : ''}</small></span><button class="btn" data-act="page-add">Pridať</button><button class="close" data-act="page-clear" aria-label="Vymazať nájdené">${icon('close')}</button></div>
    <div class="found">${list.map(([k, f]) => `<button data-act="page-card" data-id="${esc(k)}" aria-label="${esc(f.card.name)}">${f.qty > 1 ? `<span class="qty">${f.qty}×</span>` : ''}${art(f.card)}</button>`).join('')}</div>`
    : '<p class="idle">Ceny sa ukážu priamo na kartách. Do zbierky sa nič nepridá, kým to nepotvrdíš.</p>';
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
    ${f.options.length > 1 ? `<p style="margin-top:12px">${f.sure ? 'Karta vyšla aj v iných edíciách:' : 'Rovnaký obrázok má viac edícií. Porovnaj číslo dole na karte a vyber správnu:'}</p><div class="opts">${f.options.map(c => `<button data-act="page-pick" data-key="${esc(key)}" data-id="${esc(c.id)}" aria-pressed="${c.id === f.card.id}">${art(c)}<b>${esc(c.localId)}/${S.setMap.get(c.set)?.official || '–'}</b>${esc(setName(c))}</button>`).join('')}</div>` : `<div class="big">${art(f.card, 'high')}</div>`}
    ${(d?.versions ?? []).map(({ key: v }) => `<div class="vrow"><span>${esc(label(v))}</span><strong>${eur(P.price(f.card.id, v)?.eur)}</strong><button class="chip" data-act="page-variant" data-key="${esc(key)}" data-v="${esc(v)}" aria-pressed="${v === f.variant}">${v === f.variant ? 'Vybraná' : 'Vybrať'}</button></div>`).join('') || `<p>${f.state === 'load' ? 'Zisťujem cenu…' : 'Cenu sa nepodarilo načítať.'}</p>`}
    <div class="vrow"><span>Počet kusov</span><span></span><span class="step"><button data-act="page-qty" data-key="${esc(key)}" data-n="-1" aria-label="Menej">−</button><output>${f.qty}</output><button data-act="page-qty" data-key="${esc(key)}" data-n="1" aria-label="Viac">+</button></span></div>
    ${P.owned(f.card.id) ? `<p class="src">V zbierke už máš ${kusy(P.owned(f.card.id))}.</p>` : ''}`);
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
  if (inApp) return `<div class="set"><h3>Otvor v ${isAndroid ? 'Chrome' : 'Safari'}</h3><p>Si v prehliadači inej aplikácie, kde nefunguje fotoaparát ani inštalácia. Skopíruj odkaz a otvor ho v ${isAndroid ? 'Chrome' : 'Safari'}.</p><button class="btn" data-act="copy-app">${icon('copy')}Kopírovať odkaz</button></div>`;
  if (installEvent) return `<div class="set"><h3>Nainštalovať do telefónu</h3><p>Aplikácia sa pridá medzi ostatné a bude fungovať aj bez internetu.</p><button class="btn" data-act="install">Nainštalovať</button></div>`;
  return `<div class="set"><h3>Pridať na plochu</h3><p>${isIOS ? 'V Safari klepni na Zdieľať a potom na Pridať na plochu.' : isAndroid ? 'V Chrome klepni na ⋮ vpravo hore a potom na Pridať na plochu alebo Inštalovať aplikáciu.' : 'Otvor túto adresu v telefóne: na iPhone v Safari, na Androide v Chrome.'}${isIOS ? ' Urob to pred skenovaním, lebo aplikácia na ploche má vlastné úložisko.' : ''}</p></div>`;
}
function settings() {
  S.sheet = null;
  openSheet(`${head('Nastavenia')}${installHelp()}
    <div class="set"><h3>Vzhľad</h3>${seg('theme', [['', 'Podľa telefónu'], ['light', 'Svetlý'], ['dark', 'Tmavý']], theme())}</div>
    <div class="set"><h3>O mne</h3><label class="l" for="me-name">Meno alebo prezývka</label><input id="me-name" class="field" autocomplete="nickname" maxlength="40" value="${esc(S.me.name)}"><label class="l" for="me-email">E-mail (nepovinný)</label><input id="me-email" class="field" type="email" inputmode="email" autocomplete="email" autocapitalize="off" maxlength="120" value="${esc(S.me.email)}"><p style="margin:8px 0 0">Priateľom sa pošle, iba keď to pri zdieľaní zapneš.</p></div>
    <div class="set"><h3>Jazyk kariet</h3><p>Podľa neho sa číta názov karty.</p><select id="lang" class="field">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="set"><h3>Ceny a databáza</h3><p>Ceny a nové edície sa obnovujú samy.${S.data ? ` Karty: ${new Date(S.data.at).toLocaleString('sk-SK', { dateStyle: 'medium', timeStyle: 'short' })}.` : ''}${Products.at ? ` Produkty: ${new Date(Products.at).toLocaleDateString('sk-SK', { dateStyle: 'medium' })}.` : ''}</p><button class="btn alt" data-act="refresh">Obnoviť teraz</button></div>
    <div class="set"><h3>Záloha</h3><p>Zbierka je uložená iba v tomto telefóne. Zálohu si ulož na iCloud alebo Disk Google.</p><div class="btns" style="margin-top:0"><button class="btn alt" data-act="export">Uložiť zálohu</button><label class="btn alt">Obnoviť zo zálohy<input type="file" id="import" accept=".json,application/json" hidden></label></div></div>
    <div class="links" style="margin-top:12px">${Object.entries(LEGAL).map(([k, [t]]) => `<button data-act="legal" data-k="${k}">${t}${icon('next')}</button>`).join('')}<button data-act="wipe" class="down">Vymazať všetky moje údaje</button></div>
    <p class="src">© ${APP.year} ${esc(APP.author)}. Všetky práva vyhradené. Neoficiálna aplikácia, nie je spojená s Nintendo ani The Pokémon Company.</p>`);
}
function welcome() {
  if (S.renewed) return openSheet(`<img class="logo" src="icons/logo.svg" width="64" height="64" alt="">${head('Zmenili sme názov a podmienky')}<p style="margin-top:10px">Collector sa volá ${esc(APP.name)}. Skener je ${esc(APP.scanner)} a tvoje portfólio ${esc(APP.portfolio)}. Zbierka zostala, ako bola.</p><p class="src">V <a href="#" data-act="legal" data-k="terms">podmienkach používania</a> je po novom presnejšie napísané, čo sa s aplikáciou nesmie robiť. Pokračovaním s nimi súhlasíš.</p><div class="btns"><button class="btn" data-act="agree">Súhlasím a pokračovať</button></div>`);
  openSheet(`<img class="logo" src="icons/logo.svg" width="64" height="64" alt="">${head(`Vitaj v aplikácii ${esc(APP.name)}`)}<p style="margin-top:10px">Naskenuj kartu, celú stranu albumu alebo zapečatený produkt a sleduj, akú má tvoja zbierka hodnotu.</p>${installHelp()}
    <label class="l" for="me-name">Ako ťa majú vidieť priatelia?</label><input id="me-name" class="field" autocomplete="nickname" maxlength="40" placeholder="Meno alebo prezývka" value="${esc(S.me.name)}">
    <p class="src">Pokračovaním súhlasíš s <a href="#" data-act="legal" data-k="terms">podmienkami používania</a>. Zbierka zostáva v tvojom telefóne, viac v <a href="#" data-act="legal" data-k="privacy">ochrane súkromia</a>.</p>
    <div class="btns"><button class="btn" data-act="agree">Súhlasím a pokračovať</button></div>`);
}
async function backup() {
  const f = new File([JSON.stringify(await db.exportAll())], `zbierka-${P.today()}.json`, { type: 'application/json' });
  if ((isIOS || isAndroid) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return toast('Záloha je pripravená'); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
async function refreshPrices(maxAge) {
  if (!P.items.size) return;
  const set = t => { S.progress = t; if ($('progress')) $('progress').textContent = t; };
  const r = await P.refresh((i, n) => set(`Obnovujem ceny: ${i} z ${n}`), maxAge);
  set('');
  if (r.failed) toast(`Cenu sa nepodarilo obnoviť: ${karty(r.failed)}`);
  if (!Scan.isOpen()) render();
}
async function saveMe() { await db.setKV('me', S.me); }

/* ---------- udalosti ---------- */
export const go = tab => { S.tab = tab; S.set = null; S.q = ''; S.shown = 60; S.type = ''; render(); scrollTo(0, 0); };
const reset = () => { S.shown = 60; render(); };
let browseY = 0;
const acts = {
  tab: b => go(b.dataset.tab),
  kind(b) { S.kind = b.dataset.v; reset(); },
  browse(b) { S.set = b.dataset.v === 'product' ? 'p' : null; S.q = ''; S.type = ''; reset(); if (S.set && !Products.list.length) initProducts(); },
  type(b) { S.type = b.dataset.v; reset(); },
  'trade-filter'() { S.trade = !S.trade; reset(); },
  'q-clear'() { S.q = $('q').value = ''; reset(); $('q').focus(); },
  cross(b) { S.set = b.dataset.v === 'product' ? 'p' : null; S.type = ''; reset(); },
  back() { S.set = null; S.q = ''; render(); scrollTo(0, browseY); },
  set(b) { browseY = scrollY; S.set = b.dataset.id; S.q = ''; render(); scrollTo(0, 0); },
  more() { S.shown += 90; render(); },
  range(b) { S.range = +b.dataset.d; render(); },
  card: b => openItem(b.dataset.id),
  settings, export: backup, 'close-sheet': closeSheet, 'copy-app': async () => toast(await copy(APP.url) ? 'Odkaz je skopírovaný' : APP.url),
  async install() { if (!installEvent) return; installEvent.prompt(); await installEvent.userChoice; installEvent = null; closeSheet(); },
  legal(b) { const k = b.dataset.k, back = !S.agreed; S.sheet = null; openSheet(`${head(LEGAL[k][0])}<div class="prose">${LEGAL[k][1]}</div><div class="btns"><button class="btn alt" data-act="${back ? 'welcome' : 'settings'}">Späť</button></div>`); $('sheet-body').scrollTop = 0; },
  welcome,
  async agree() { S.agreed = true; await saveMe(); await db.setKV('terms', { v: APP.terms, at: Date.now() }); closeSheet(); render(); },
  async wipe(b) {
    if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Klepni znova: naozaj všetko vymazať?'; return toast('Zmaže sa celá zbierka, fotky aj priatelia. Bez zálohy sa nedá obnoviť.'); }
    for (const s of ['items', 'cards', 'history', 'totals', 'photos', 'friends', 'kv']) await db.clear(s);
    localStorage.clear(); location.reload();
  },
  async qty(b) {
    if (+b.dataset.n < 0 && !await askRemove((anyById(b.dataset.id) ?? itemOf(b.dataset.id))?.name, b.dataset.v, P.items.get(`${b.dataset.id}|${b.dataset.v}`)?.qty ?? 1)) return;
    await P.change(asCard(b.dataset.id), b.dataset.v, +b.dataset.n, S.lang); itemSheet(b.dataset.id, false, !P.details.get(b.dataset.id)); render();
  },
  async trade(b) { const k = `${b.dataset.id}|${b.dataset.v}`; await P.setTrade(k, (P.items.get(k)?.trade ?? 0) + +b.dataset.n); itemSheet(b.dataset.id, false, !P.details.get(b.dataset.id)); render(); },
  async 'photo-del'(b) { const id = b.dataset.id; await dropPhoto(id); S.looks = null; initLooks().then(() => Page.learned()); itemSheet(id, false, !P.details.get(id)); render(); toast('Fotka je odstránená'); },
  'reload-db'() { S.dbError = S.prodError = false; render(); initData(true); initProducts(true); },
  async refresh(b) { b.disabled = true; b.textContent = 'Obnovujem…'; const ok = [await initData(true), await initProducts(true)].every(Boolean); await refreshPrices(0); toast(ok ? 'Hotovo, všetko je aktuálne' : 'Databázu sa nepodarilo obnoviť'); if ($('sheet').open && $('lang')) settings(); },
  /* skener */
  scan() { S.result = null; B.list = []; beep(); closeSheet(); Scan.open(hooks); drawResult(); if (!S.looks) initLooks(); if (!S.index) initData(); if (!Products.list.length) initProducts(); if (!S.index || !S.looks) toast('Databáza kariet sa ešte sťahuje'); },
  'close-scan'() { Scan.close(); F.map.clear(); render(); },
  mode(b) {
    Scan.setMode(b.dataset.m, hooks); beep(); S.result = null; B.list = []; S.code = null; F.map.clear();
    $('scanner').dataset.mode = Scan.mode;
    document.querySelectorAll('.modes button').forEach(x => x.setAttribute('aria-pressed', x === b));
    hint({ page: 'Namier na stranu albumu alebo karty na stole', box: 'Púšťaj karty do krabice', product: 'Namier na čiarový kód alebo odfoť prednú stranu', one: 'Zarovnaj kartu do rámčeka' }[Scan.mode]); drawResult();
  },
  torch: async b => { const on = b.getAttribute('aria-pressed') !== 'true'; if (await Scan.torch(on)) b.setAttribute('aria-pressed', on); else toast('Svetlo sa nepodarilo zapnúť'); },
  zoom: async b => { b.textContent = `${await Scan.zoom()}×`; },
  'page-card': b => foundSheet(b.dataset.id),
  async 'page-pick'(b) { const f = F.map.get(b.dataset.key), c = f?.options.find(x => x.id === b.dataset.id); if (!c) return; f.card = c; f.sure = true; const l = loadPrice(f); foundSheet(b.dataset.key); await l; if ($('sheet').open) foundSheet(b.dataset.key); },
  'page-variant'(b) { const f = F.map.get(b.dataset.key); if (!f) return; f.variant = b.dataset.v; foundSheet(b.dataset.key); drawFound(); },
  'page-qty'(b) { const f = F.map.get(b.dataset.key); if (!f) return; f.qty = Math.max(0, f.qty + +b.dataset.n); f.fixed = true; foundSheet(b.dataset.key); drawFound(); },
  'page-clear'() { F.map.clear(); Page.reset(); drawFound(); },
  async 'page-add'(b) {
    const list = foundList().map(([, f]) => f), unsure = list.filter(f => !f.sure).length;
    if (list.some(f => f.state === 'load')) return toast('Počkaj chvíľu, ešte zisťujem ceny');
    if (unsure && !b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Aj tak pridať'; return toast(`Pri ${unsure === 1 ? 'jednej karte' : unsure + ' kartách'} s otáznikom over edíciu`); }
    b.disabled = true;
    const n = list.reduce((s, f) => s + f.qty, 0), before = P.value();
    for (const f of list) await P.change(asCard(f.card.id), f.variant, f.qty, S.lang);
    F.map.clear(); Page.reset(); drawFound();
    toast(`Do zbierky pribudlo: ${karty(n)}, ${eur(P.value() - before)}`);
  },
  async 'new-pack'() { if (!S.pack.length) return; toast(`Balíček uzavretý: ${karty(S.pack.length)}, ${eur(packTotal())}`); S.pack = []; await db.setKV('pack', []); drawPack(); },
  shoot: () => Scan.shoot(hooks), lens: () => Scan.nextLens(hooks),
  async pick(b) { const r = S.result, c = r?.pick?.find(x => x.id === b.dataset.id); if (c) await choose(c, r.shot); },
  async found(b) { const c = anyById(b.dataset.id), shot = S.result?.shot; $('finder').close(); if (c) await choose(c, shot); },
  'box-open'(b) { const r = B.list[+b.dataset.i]; if (!r) return; const same = S.result === r && r.open; for (const x of B.list) x.open = false; r.open = !same; S.result = r; drawResult(); },
  'box-card'() { const r = B.list[0]; if (r) acts['box-open']({ dataset: { i: 0 } }); },
  'box-back'() { S.result.open = false; drawResult(); },
  'box-drop'() { B.list = B.list.filter(x => x !== S.result); S.result = B.list[0] ?? null; drawResult(); },
  theme(b) { setTheme(b.dataset.v); settings(); },
  rescan() { S.result = null; S.code = null; drawResult(); hint(Scan.mode === 'product' ? 'Namier na čiarový kód alebo odfoť prednú stranu' : 'Zarovnaj kartu do rámčeka'); Scan.forget(); Scan.resume(); },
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
    B.list = B.list.filter(x => x !== r); if (S.result === r) S.result = null; await packChange(r, -1); hint('Odobrané zo zbierky'); drawResult();
  },
  ...Social.acts,
};
// Každé odobratie zo zbierky treba potvrdiť.
const askRemove = (name, variant, qty) => ask({ title: `Odobrať ${name}?`, text: qty > 1 ? `Z ${kusy(qty).replace(/kusy$/, 'kusov')} (${label(variant).toLowerCase()}) zostane ${kusy(qty - 1)}.` : 'Je to tvoj posledný kus. Zo zbierky zmizne.', yes: 'Odobrať', no: 'Nechať' });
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
  if (b.tagName === 'A') e.preventDefault();
  Promise.resolve(acts[b.dataset.act]?.(b)).catch(err => { console.error(err); toast(err.userText ?? 'Niečo sa nepodarilo. Skús to znova.'); });
});
$('sheet').addEventListener('close', () => { S.sheet = null; });
$('finder').addEventListener('close', () => { $('fq').blur(); if (S.result?.replaces) { S.result = S.result.replaces; drawResult(); Scan.resume(); return; } if (S.result?.pick && !S.result.pick.length) Scan.pause(); else if (!S.result?.pick) Scan.resume(); });
let qT, fT;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { S.q = t.value; $('q-clear').hidden = !S.q; clearTimeout(qT); qT = setTimeout(reset, 140); }
  if (t.id === 'fq') { clearTimeout(fT); fT = setTimeout(() => { drawFinder(); $('finder-list').scrollTop = 0; }, 140); }
  if (t.id === 'me-name') { S.me.name = t.value.trim(); if (S.agreed) { saveMe(); render(); } }
  if (t.id === 'me-email') { S.me.email = t.value.trim(); saveMe(); }
});
// Tlačidlo Hľadať na klávesnici ju len schová.
for (const [f, i] of [['find', 'q'], ['finder-form', 'fq']]) $(f).addEventListener('submit', e => { e.preventDefault(); $(i).blur(); });
document.addEventListener('focusin', e => document.body.classList.toggle('typing', /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/file|checkbox|radio/.test(e.target.type)));
document.addEventListener('focusout', () => document.body.classList.remove('typing'));
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'sort') { S.sort = t.value; t.blur(); reset(); }
  if (t.id === 'lang') { S.lang = t.value; await db.setKV('lang', S.lang); S.data = S.index = S.find = null; S.byId = new Map(); toast('Sťahujem databázu v zvolenom jazyku'); render(); await initData(); }
  if (t.id === 'photo' && t.files[0]) { const f = t.files[0]; t.value = ''; if (Scan.mode === 'page') { F.map.clear(); drawFound(); } await Scan.photo(f, hooks); }
  if (t.id === 'own-photo' && t.files[0]) {
    const id = t.dataset.id;
    try { const s = await Scan.shotFromFile(t.files[0], isProduct(id)); await savePhoto(id, s.card, isProduct(id) ? null : s.looks[0], S.looks); if (!isProduct(id)) Page.learned(); itemSheet(id, false); render(); toast('Fotka je uložená'); }
    catch (err) { console.warn(err); toast('Túto fotku sa nepodarilo otvoriť.'); }
  }
  if (t.id === 'import' && t.files[0]) {
    try { await db.importAll(JSON.parse(await t.files[0].text())); await P.load(); await loadPictures(); await Social.load(); closeSheet(); go('portfolio'); toast(`Záloha obnovená: ${kusy(P.count())}`); refreshPrices(); }
    catch (err) { toast(err instanceof SyntaxError ? 'Súbor sa nedá prečítať.' : err.message); }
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
  S.lang = await db.getKV('lang') ?? 'en';
  S.pack = await db.getKV('pack') ?? [];
  S.me = await db.getKV('me') ?? S.me;
  const seen = (await db.getKV('terms'))?.v ?? 0; S.agreed = seen >= APP.terms; S.renewed = seen > 0;
  await P.load(); await Social.load();
  navigator.storage?.persist?.();
} catch (e) { console.error(e); toast('Úložisko telefónu nie je dostupné, zbierka sa neuloží.'); }
await loadPictures().catch(console.warn);
render();
if (!await Social.openHash() && !S.agreed) welcome();
initData(); initLooks();
initProducts().then(() => refreshPrices());
