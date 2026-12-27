import * as P from './portfolio.js';
import * as db from './store.js';
import * as Scan from './scan.js';
import * as Page from './page.js';
import { loadDatabase, loadLooks, learnNew, img } from './api.js';
import { buildIndex, norm, normNumber } from './match.js';
import { variantLabel, defaultVariant } from './prices.js';
import { drawChart } from './chart.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eurF = new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' });
const eur = n => n == null ? 'bez ceny' : eurF.format(n);
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + eurF.format(Math.abs(n));
const karty = n => `${n} ${n === 1 ? 'karta' : n > 1 && n < 5 ? 'karty' : 'kariet'}`;
const LANGS = { en: 'Angličtina', de: 'Nemčina', fr: 'Francúzština', es: 'Španielčina', it: 'Taliančina', pt: 'Portugalčina' };

const S = { tab: 'portfolio', set: null, q: '', sort: 'value', range: 0, shown: 60, lang: 'en', data: null, index: null, looks: null, byId: new Map(), setMap: new Map(), dbError: false, sheet: null, pack: [], result: null, progress: '' };

let toastT;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); }

/* ---------- databáza kariet ---------- */
function useData(d) {
  S.data = d; S.dbError = false;
  S.setMap = new Map(d.sets.map(s => [s.id, s]));
  S.byId = new Map(d.cards.map(c => [c.id, c]));
  S.index = buildIndex(d.cards, S.setMap);
  teach();
  if (S.tab === 'browse') render();
}
async function initData(force = false) {
  const lang = S.lang;
  try { const d = await loadDatabase(lang, { force, onUpdate: n => n.lang === S.lang && useData(n) }); if (lang === S.lang) useData(d); return true; }
  catch (e) { console.warn(e); if (!S.data) S.dbError = true; render(); return false; }
}
const cardById = id => S.byId.get(id);
const teach = () => { if (S.looks && S.data) learnNew(S.looks, S.data.cards).then(n => n && Page.learned()).catch(console.warn); };
async function initLooks() { try { S.looks ??= await loadLooks(); teach(); } catch (e) { console.warn(e); } }

/* ---------- vykresľovanie ---------- */
const art = (c, q = 'low') => `<span class="art"><span>${esc(c.name)}</span>${img(c, q) ? `<img src="${esc(img(c, q))}" crossorigin="anonymous" loading="lazy" decoding="async" alt="">` : ''}</span>`;
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

const FAN = `<svg class="fan" viewBox="0 0 190 150" aria-hidden="true"><g transform="translate(95 140)"><g transform="rotate(-20)"><rect x="-38" y="-116" width="76" height="106" rx="6" fill="#2fb4ea"/></g><g transform="rotate(20)"><rect x="-38" y="-116" width="76" height="106" rx="6" fill="#a51725"/></g><rect x="-38" y="-124" width="76" height="106" rx="6" fill="#f6c945"/><rect x="-32" y="-112" width="64" height="44" rx="2" fill="#fff"/><path d="m0-106 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#c8202f"/><rect x="-32" y="-60" width="46" height="5" rx="2" fill="#1d191b"/><rect x="-32" y="-49" width="58" height="4" rx="2" fill="#1d191b" opacity=".45"/><rect x="-32" y="-40" width="52" height="4" rx="2" fill="#1d191b" opacity=".45"/></g></svg>`;
const GEAR = `<button class="icon" data-act="settings" aria-label="Nastavenia"><svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg></button>`;

function portfolio() {
  const n = P.count(), g = P.gain(), list = [...P.items.values()];
  const pts = P.totals.filter(t => !S.range || t.date >= P.today(new Date(Date.now() - S.range * 864e5)));
  const val = i => P.price(i.cardId, i.variant)?.eur ?? -1;
  const q = norm(S.q);
  const sorts = { value: (a, b) => val(b) - val(a), newest: (a, b) => b.addedAt - a.addedAt, name: (a, b) => a.name.localeCompare(b.name) };
  const shown = list.filter(i => !q || norm(i.name + i.setName + i.localId).includes(q)).sort(sorts[S.sort]);
  const dir = Math.abs(g.eur) < .005 ? 'Ceny sa od pridania nezmenili' : `<b>${signed(g.eur)} (${g.pct > 0 ? '+' : '−'}${Math.abs(g.pct).toFixed(1).replace('.', ',')} %)</b> od pridania kariet`;
  return `<header class="hero"><div class="bar"><h1>Collector</h1>${GEAR}</div>
    <p>Hodnota portfólia</p><p class="total" id="total">${eur(P.value())}</p>
    <p class="delta">${n ? `${karty(n)}. ${dir}` : 'Zatiaľ bez kariet'}</p>
    ${pts.length > 1 ? '<div class="chart" id="chart"></div>' : ''}
    ${P.totals.length > 1 ? `<div class="ranges" role="group" aria-label="Obdobie grafu">${[[7, '7 dní'], [30, '30 dní'], [365, '1 rok'], [0, 'Všetko']].map(([d, t]) => `<button data-act="range" data-d="${d}" aria-pressed="${S.range === d}">${t}</button>`).join('')}</div>` : n ? '<p class="note">Graf hodnoty sa začne kresliť zajtra. Každý deň, keď otvoríš aplikáciu, pribudne jeden bod.</p>' : ''}
    <p class="note" id="progress">${esc(S.progress)}</p></header>
    ${n ? `<div class="tools"><input type="search" id="q" placeholder="Hľadať v zbierke" aria-label="Hľadať v zbierke" value="${esc(S.q)}"><select id="sort" aria-label="Zoradiť"><option value="value">Cena</option><option value="newest">Najnovšie</option><option value="name">Názov</option></select></div>
    <div class="binder" id="list">${shown.slice(0, S.shown).map(i => `<button class="slot" data-act="card" data-id="${esc(i.cardId)}">${i.qty > 1 ? `<span class="qty">${i.qty}×</span>` : ''}${art(i)}<span class="p">${eur(P.price(i.cardId, i.variant)?.eur)}</span><span class="n">${esc(i.name)}</span>${i.variant !== 'normal' ? `<span class="n">${esc(variantLabel(i.variant))}</span>` : ''}</button>`).join('') || '<p>Nič sa nenašlo.</p>'}</div>${more(shown.length)}`
    : `<section class="empty">${FAN}<h2>Otvor balíček a naskenuj prvú kartu</h2><p>Collector ju nájde v databáze, ukáže cenu a pridá ju sem.</p><button class="btn" data-act="scan">Skenovať kartu</button></section>`}`;
}
const more = n => n > S.shown ? `<p class="more"><button class="btn alt" data-act="more">Zobraziť ďalšie (${n - S.shown})</button></p>` : '';

const tile = (c, own) => `<button class="slot ${own ? '' : 'off'}" data-act="card" data-id="${esc(c.id)}">${own > 1 ? `<span class="qty">${own}×</span>` : ''}${art(c)}<span class="n">${esc(c.localId)} ${esc(c.name)}</span></button>`;
const ownedMap = () => { const m = new Map(); for (const i of P.items.values()) m.set(i.cardId, (m.get(i.cardId) ?? 0) + i.qty); return m; };

function browse() {
  if (S.dbError) return `<header class="hero"><div class="bar"><h1>Databáza</h1>${GEAR}</div></header><section class="empty"><h2>Databázu sa nepodarilo stiahnuť</h2><p>Skontroluj pripojenie na internet a skús to znova.</p><button class="btn" data-act="reload-db">Skúsiť znova</button></section>`;
  if (!S.data) return `<header class="hero"><div class="bar"><h1>Databáza</h1>${GEAR}</div><p class="note" role="status">Sťahujem databázu kariet. Prvýkrát to trvá dlhšie, potom je uložená v telefóne.</p></header>`;
  const own = ownedMap(), set = S.set && S.setMap.get(S.set);
  if (set) {
    const cards = S.data.cards.filter(c => c.set === set.id).sort((a, b) => a.localId.localeCompare(b.localId, 'en', { numeric: true }));
    const have = cards.filter(c => own.has(c.id)).length;
    return `<header class="hero"><div class="bar"><button class="icon" style="margin-left:-12px" data-act="back" aria-label="Späť na edície"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button>${GEAR}</div><h1 style="font-size:30px;line-height:1.1">${esc(set.name)}</h1><p class="delta">Máš ${have} z ${cards.length} kariet</p><div class="meter"><i style="width:${cards.length ? have / cards.length * 100 : 0}%"></i></div></header>
      <div class="binder" id="list">${cards.map(c => tile(c, own.get(c.id) ?? 0)).join('') || '<p>Karty tejto edície ešte nie sú zverejnené.</p>'}</div>`;
  }
  const q = norm(S.q);
  let body;
  if (q.length > 1) {
    const num = S.q.match(/(\S+)\s*\/\s*(\d+)/);
    const hits = S.data.cards.filter(c => num ? normNumber(c.localId) === normNumber(num[1]) && S.setMap.get(c.set)?.official === +num[2]
      : norm(c.name + c.localId).includes(q) || norm(c.name + (S.setMap.get(c.set)?.name ?? '')).includes(q)).reverse();
    body = `<div class="binder" id="list">${hits.slice(0, S.shown).map(c => tile(c, own.get(c.id) ?? 0)).join('') || '<p style="grid-column:1/-1">Žiadna karta sa nenašla. Skús anglický názov alebo číslo, napríklad 025/165.</p>'}</div>${more(hits.length)}`;
  } else {
    const have = {}; for (const id of own.keys()) { const s = cardById(id)?.set; if (s) have[s] = (have[s] ?? 0) + 1; }
    body = `<ul class="sets" id="list">${[...S.data.sets].reverse().map(s => `<li><button data-act="set" data-id="${esc(s.id)}">${s.logo ? `<img src="${esc(s.logo)}.webp" crossorigin="anonymous" loading="lazy" alt="">` : '<span></span>'}<span>${esc(s.name)}${s.newSince > Date.now() - 45 * 864e5 ? '<span class="new">Nová</span>' : ''}<small>${karty(s.total)}</small></span><span>${have[s.id] ? `${have[s.id]} / ${s.total}` : ''}</span></button></li>`).join('')}</ul>`;
  }
  return `<header class="hero"><div class="bar"><h1>Databáza</h1>${GEAR}</div><p class="delta">${S.data.cards.length.toLocaleString('sk-SK')} kariet v ${S.data.sets.length} edíciách</p></header><div class="tools"><input type="search" id="q" placeholder="Názov alebo číslo karty" aria-label="Hľadať kartu" value="${esc(S.q)}"></div>${body}`;
}

function render() {
  const el = document.activeElement, keep = el?.id === 'q' ? el.selectionStart : null;
  $('view').innerHTML = S.tab === 'portfolio' ? portfolio() : browse();
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.dataset.tab === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if ($('sort')) $('sort').value = S.sort;
  if ($('chart')) drawChart($('chart'), P.totals.filter(t => !S.range || t.date >= P.today(new Date(Date.now() - S.range * 864e5))), eur, 'Hodnota portfólia');
  if (keep !== null && $('q')) { $('q').focus(); $('q').setSelectionRange(keep, keep); }
}

/* ---------- detail karty ---------- */
function openSheet(html) { $('sheet-body').innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); }
async function openCard(id) {
  S.sheet = id;
  const base = cardById(id) ?? [...P.items.values()].find(i => i.cardId === id);
  $('sheet-body').scrollTop = 0;
  cardSheet(id, base, true);
  let failed = false;
  try { await P.getDetail(id, [...P.items.values()].find(i => i.cardId === id)?.lang ?? S.lang); } catch { failed = true; }
  if (S.sheet === id) cardSheet(id, base, false, failed);
}
function cardSheet(id, base, loading, failed) {
  const d = P.details.get(id), c = d ?? { id, ...base }, vs = new Set(d ? d.versions.map(v => v.key) : ['normal']);
  for (const i of P.items.values()) if (i.cardId === id) vs.add(i.variant);
  const dv = [...vs][0], p = d && P.price(id, dv), total = d?.set?.cardCount?.official;
  const hist = Object.entries(P.history.get(id)?.points ?? {}).filter(([, x]) => x[dv] > 0).map(([date, x]) => ({ date, value: x[dv] })).sort((a, b) => a.date < b.date ? -1 : 1);
  const trend = p?.avg30 ? (p.eur / p.avg30 - 1) * 100 : null;
  openSheet(`<div class="head"><div><h2>${esc(c.name)}</h2><p class="sub">${esc(d?.set?.name ?? base?.setName ?? S.setMap.get(base?.set)?.name ?? '')}, ${esc(c.localId)}${total ? '/' + total : ''}${d?.rarity && d.rarity !== 'None' ? `<br>${esc(d.rarity)}` : ''}</p></div><button class="close" data-act="close-sheet" aria-label="Zavrieť">✕</button></div>
    <div class="big">${art(c, 'high')}</div>
    ${!d ? `<p role="status">${loading ? 'Zisťujem cenu…' : failed ? 'Cenu sa nepodarilo načítať. Skontroluj internet.' : 'Podrobnosti o tejto karte zatiaľ nie sú v databáze.'}</p>` : ''}
    ${d || failed ? [...vs].map(v => { const q = P.items.get(`${id}|${v}`)?.qty ?? 0; return `<div class="vrow"><span>${esc(variantLabel(v))}</span><strong>${eur(P.price(id, v)?.eur)}</strong><span class="step"><button data-act="qty" data-id="${esc(id)}" data-v="${esc(v)}" data-n="-1" aria-label="Odobrať: ${esc(variantLabel(v))}" ${q ? '' : 'disabled'}>−</button><output>${q}</output><button data-act="qty" data-id="${esc(id)}" data-v="${esc(v)}" data-n="1" aria-label="Pridať: ${esc(variantLabel(v))}">+</button></span></div>`; }).join('') : ''}
    ${p?.avg30 || p?.low ? `<div class="stats">${[['Priemer 1 deň', p.avg1], ['Priemer 7 dní', p.avg7], ['Priemer 30 dní', p.avg30], ['Najnižšia', p.low]].map(([t, x]) => `<div><small>${t}</small>${x ? eur(x) : '–'}</div>`).join('')}</div>` : ''}
    ${trend !== null && Math.abs(trend) >= 1 ? `<p class="${trend > 0 ? 'up' : 'down'}" style="margin-top:12px"><b>${trend > 0 ? '▲' : '▼'} ${Math.abs(trend).toFixed(0)} %</b> oproti 30-dňovému priemeru</p>` : ''}
    ${hist.length > 1 ? '<div class="chart" id="hist"></div>' : ''}
    ${d ? `<p class="src">${p ? `Zdroj ceny: ${esc(p.source)}${p.updated && !isNaN(new Date(p.updated)) ? `, ${new Date(p.updated).toLocaleDateString('sk-SK')}` : ''}. ` : 'Táto karta zatiaľ nemá trhovú cenu. '}<a target="_blank" rel="noopener" href="https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=${encodeURIComponent(c.name)}">Hľadať na Cardmarkete</a></p>` : ''}`);
  if ($('hist')) drawChart($('hist'), hist, eur, 'Vývoj ceny');
}

/* ---------- skenovanie ---------- */
const hint = t => { $('hint').textContent = t; };
const packTotal = () => S.pack.reduce((s, x) => s + (P.price(x.id, x.variant)?.eur ?? 0), 0);
function drawPack() { $('pack').textContent = S.pack.length ? `Balíček: ${karty(S.pack.length)}, ${eur(packTotal())}` : 'Balíček: 0 kariet'; }
function drawResult() {
  if (Scan.mode === 'page') return drawFound();
  const r = S.result;
  drawPack();
  if (!r) return void ($('result').innerHTML = '<p class="idle">Polož kartu na jednofarebný podklad a namier na ňu fotoaparát.</p>');
  if (r.pick) return void ($('result').innerHTML = r.pick.length
    ? `<p><b>Ktorá karta to je?</b></p><div class="picks">${r.pick.map(c => `<button data-act="pick" data-id="${esc(c.id)}">${art(c)}<b>${esc(c.name)}</b><br>${esc(S.setMap.get(c.set)?.name ?? '')} ${esc(c.localId)}</button>`).join('')}</div><div class="row"><button class="chip" data-act="rescan">Skenovať znova</button><button class="chip" data-act="manual">Nájsť ručne</button></div>`
    : '<p><b>Kartu som nerozpoznal.</b></p><div class="row"><button class="chip" data-act="rescan">Skúsiť znova</button><button class="chip" data-act="manual">Nájsť ručne</button></div>');
  const d = P.details.get(r.card.id), q = P.items.get(`${r.card.id}|${r.variant}`)?.qty ?? 0;
  $('result').innerHTML = `<div class="got">${art(r.card)}<div><span class="t">${esc(r.card.name)}</span><small>${esc(S.setMap.get(r.card.set)?.name ?? '')} ${esc(r.card.localId)}</small><small>${r.added ? `V portfóliu${q > 1 ? ` ${q}×` : ''}` : 'Pridávam…'}</small></div><span class="price">${r.added ? eur(P.price(r.card.id, r.variant)?.eur) : '…'}</span></div>
    ${r.added ? `<div class="row">${d?.versions.length > 1 ? d.versions.map(({ key: v }) => `<button class="chip" data-act="variant" data-v="${esc(v)}" aria-pressed="${v === r.variant}">${esc(variantLabel(v))}</button>`).join('') : ''}<button class="chip" data-act="again">Ešte jedna</button><button class="chip" data-act="undo">Odobrať</button></div>` : ''}`;
}
async function add(card) {
  const r = S.result = { card, variant: 'normal', added: false };
  $('frame').classList.remove('hit'); void $('frame').offsetWidth; $('frame').classList.add('hit');
  hint('Mám ju! Polož ďalšiu kartu.');
  drawResult();
  let d = null;
  try { d = await P.getDetail(card.id, S.lang); } catch { hint('Cenu doplním, keď bude internet.'); }
  r.variant = defaultVariant(d);
  await P.change(d ?? { ...card, set: { name: S.setMap.get(card.set)?.name } }, r.variant, 1, S.lang);
  r.added = true;
  S.pack.push({ id: card.id, variant: r.variant });
  await db.setKV('pack', S.pack);
  if (S.result === r) drawResult(); else drawPack();
}
const hooks = {
  db: () => S.index && S.looks && { index: S.index, looks: S.looks, byId: S.byId }, hint,
  get page() { return pageHooks; },
  onSure: add,
  onUnsure: cards => { S.result = { pick: cards }; hint(cards.length ? 'Vyber správnu kartu' : 'Skús lepšie svetlo a menej odleskov'); drawResult(); },
};
/* ---------- celá strana ---------- */
// found: prvá určená karta -> { card, variant, qty, options, sure, state }
const F = { map: new Map(), drawn: '' };
const setOf = c => S.setMap.get(c.set)?.name ?? '';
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
    for (const [id, k] of n) { const f = F.map.get(id); if (f && k > f.qty && !f.fixed) f.qty = k; }
    const h = !S.looks ? 'Pripravujem skener…' : list.length ? `V zábere: ${karty(list.length)}` : busy && Page.isFrozen() ? 'Hľadám karty…' : Page.isFrozen() ? 'Na zábere som nenašiel žiadnu kartu' : 'Namier na stranu albumu alebo karty na stole';
    if ($('hint').textContent !== h) hint(h);
    drawFound();
  },
};
const foundList = () => [...F.map.entries()].filter(([, f]) => f.qty > 0);
function drawFound() {
  if (Scan.mode !== 'page' || !Scan.isOpen()) return;
  const list = foundList(), n = list.reduce((s, [, f]) => s + f.qty, 0), sum = list.reduce((s, [, f]) => s + (priceNow(f) ?? 0) * f.qty, 0);
  const html = n ? `<div class="sum"><span>${karty(n)}${list.some(([, f]) => !f.sure) ? '<br><small>Pri cene s ? klepni a vyber edíciu</small>' : ''}</span><b>${eur(sum)}</b></div>
    <div class="found">${list.map(([k, f]) => `<button data-act="page-card" data-id="${esc(k)}" aria-label="${esc(f.card.name)}">${f.qty > 1 ? `<span class="qty">${f.qty}×</span>` : ''}${art(f.card)}${f.state === 'load' ? '…' : priceNow(f) == null ? '–' : eur(priceNow(f))}</button>`).join('')}</div>
    <div class="two"><button class="btn" data-act="page-add">Pridať do portfólia</button><button class="btn alt" data-act="page-clear">Vymazať</button></div>`
    : '<p class="idle">Ceny sa ukážu priamo na kartách. Do portfólia sa nič nepridá, kým to nepotvrdíš.</p>';
  if (html === F.drawn && $('result').dataset.page) return;
  const x = $('result').querySelector('.found')?.scrollLeft ?? 0;
  F.drawn = html; $('result').dataset.page = '1'; $('result').innerHTML = html;
  const row = $('result').querySelector('.found'); if (row) row.scrollLeft = x;
}
function foundSheet(key) {
  const f = F.map.get(key); if (!f) return;
  S.sheet = null;
  const d = P.details.get(f.card.id);
  openSheet(`<div class="head"><div><h2>${esc(f.card.name)}</h2><p class="sub">${esc(setOf(f.card))} ${esc(f.card.localId)}</p></div><button class="close" data-act="close-sheet" aria-label="Zavrieť">✕</button></div>
    ${f.options.length > 1 ? `<p style="margin-top:12px">${f.sure ? 'Karta vyšla aj v iných edíciách:' : 'Rovnaký obrázok má viac edícií. Porovnaj číslo dole na karte a vyber správnu:'}</p><div class="opts">${f.options.map(c => `<button data-act="page-pick" data-key="${esc(key)}" data-id="${esc(c.id)}" aria-pressed="${c.id === f.card.id}">${art(c)}<b>${esc(c.localId)}/${S.setMap.get(c.set)?.official || '–'}</b>${esc(setOf(c))}</button>`).join('')}</div>` : `<div class="big">${art(f.card, 'high')}</div>`}
    ${(d?.versions ?? []).map(({ key: v }) => `<div class="vrow"><span>${esc(variantLabel(v))}</span><strong>${eur(P.price(f.card.id, v)?.eur)}</strong><button class="chip" data-act="page-variant" data-key="${esc(key)}" data-v="${esc(v)}" aria-pressed="${v === f.variant}">${v === f.variant ? 'Vybraná' : 'Vybrať'}</button></div>`).join('') || `<p>${f.state === 'load' ? 'Zisťujem cenu…' : 'Cenu sa nepodarilo načítať.'}</p>`}
    <div class="vrow"><span>Počet kusov</span><span></span><span class="step"><button data-act="page-qty" data-key="${esc(key)}" data-n="-1" aria-label="Menej">−</button><output>${f.qty}</output><button data-act="page-qty" data-key="${esc(key)}" data-n="1" aria-label="Viac">+</button></span></div>
    ${P.owned(f.card.id) ? `<p class="src">V portfóliu už máš ${karty(P.owned(f.card.id))} tohto druhu.</p>` : ''}`);
}

async function packChange(r, delta, variant = r.variant) {
  await P.change(P.details.get(r.card.id) ?? { ...r.card, set: { name: S.setMap.get(r.card.set)?.name } }, variant, delta, S.lang);
  if (delta > 0) S.pack.push({ id: r.card.id, variant });
  else { const i = S.pack.findLastIndex(x => x.id === r.card.id && x.variant === variant); if (i >= 0) S.pack.splice(i, 1); }
  await db.setKV('pack', S.pack);
}

/* ---------- nastavenia ---------- */
async function settings() {
  S.sheet = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  openSheet(`<div class="head"><h2>Nastavenia</h2><button class="close" data-act="close-sheet" aria-label="Zavrieť">✕</button></div>
    ${standalone ? '' : '<div class="set"><h3>Pridať na plochu iPhonu</h3><p>V Safari klepni na Zdieľať a potom na Pridať na plochu. Urob to ešte pred skenovaním, lebo aplikácia na ploche má vlastné úložisko.</p></div>'}
    <div class="set"><h3>Jazyk kariet</h3><p>Podľa neho sa číta názov karty.</p><select id="lang" class="field">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="set"><h3>Ceny a databáza</h3><p>Ceny sa obnovujú pri otvorení aplikácie, nové edície raz denne.${S.data ? ` Databáza je z ${new Date(S.data.at).toLocaleString('sk-SK', { dateStyle: 'medium', timeStyle: 'short' })}.` : ''}</p><button class="btn alt" data-act="refresh">Obnoviť teraz</button></div>
    <div class="set"><h3>Záloha</h3><p>Zbierka je uložená iba v tomto telefóne. Zálohu si ulož do Súborov alebo na iCloud.</p><button class="btn alt" data-act="export">Uložiť zálohu</button><label class="btn alt">Obnoviť zo zálohy<input type="file" id="import" accept=".json,application/json" hidden></label></div>
    <p class="src">Karty a ceny: TCGdex, Cardmarket a TCGplayer. Collector nie je spojený s The Pokémon Company ani Nintendo.</p>`);
}
async function backup() {
  const f = new File([JSON.stringify(await db.exportAll())], `collector-${P.today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return toast('Záloha je pripravená'); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
async function refreshPrices(maxAge) {
  if (!P.items.size) return;
  const set = t => { S.progress = t; if ($('progress')) $('progress').textContent = t; };
  const r = await P.refresh((i, n) => { set(`Obnovujem ceny: ${i} z ${n}`); }, maxAge);
  set('');
  if (r.failed) toast(`Cenu sa nepodarilo obnoviť: ${karty(r.failed)}`);
  if (!Scan.isOpen()) render();
}

/* ---------- udalosti ---------- */
const go = tab => { S.tab = tab; S.set = null; S.q = ''; S.shown = 60; render(); scrollTo(0, 0); };
let browseY = 0;
const acts = {
  tab: b => go(b.dataset.tab),
  back() { S.set = null; render(); scrollTo(0, browseY); },
  set(b) { browseY = scrollY; S.set = b.dataset.id; render(); scrollTo(0, 0); },
  more() { S.shown += 90; render(); },
  range(b) { S.range = +b.dataset.d; render(); },
  card: b => openCard(b.dataset.id),
  settings, export: backup,
  'close-sheet': () => $('sheet').close(),
  async qty(b) {
    const id = b.dataset.id, base = [...P.items.values()].find(i => i.cardId === id) ?? cardById(id);
    await P.change(P.details.get(id) ?? { ...base, id }, b.dataset.v, +b.dataset.n, S.lang);
    cardSheet(id, base, false, !P.details.get(id)); render();
  },
  'reload-db'() { S.dbError = false; render(); initData(true); },
  async refresh(b) { b.disabled = true; b.textContent = 'Obnovujem…'; const ok = await initData(true); await refreshPrices(0); toast(ok ? 'Hotovo, všetko je aktuálne' : 'Databázu sa nepodarilo obnoviť'); if ($('sheet').open && $('lang')) settings(); },
  scan() { S.result = null; drawResult(); $('sheet').open && $('sheet').close(); Scan.open(hooks); if (!S.looks) initLooks(); if (!S.index) initData(); if (!S.index || !S.looks) toast('Databáza kariet sa ešte sťahuje'); },
  'close-scan'() { Scan.close(); F.map.clear(); render(); },
  mode(b) {
    Scan.setMode(b.dataset.m); S.result = null; F.map.clear(); delete $('result').dataset.page;
    const page = Scan.mode === 'page'; $('scanner').classList.toggle('page', page);
    document.querySelectorAll('.modes button').forEach(x => x.setAttribute('aria-pressed', x === b));
    hint(page ? 'Namier na stranu albumu alebo karty na stole' : 'Zarovnaj kartu do rámčeka'); drawResult();
  },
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
    for (const f of list) await P.change(P.details.get(f.card.id) ?? { ...f.card, set: { name: setOf(f.card) } }, f.variant, f.qty, S.lang);
    F.map.clear(); Page.reset(); drawFound();
    toast(`Do portfólia pribudlo: ${karty(n)}, ${eur(P.value() - before)}`);
  },
  async 'new-pack'() { if (!S.pack.length) return; toast(`Balíček uzavretý: ${karty(S.pack.length)}, ${eur(packTotal())}`); S.pack = []; await db.setKV('pack', []); drawPack(); },
  shoot: () => Scan.shoot(hooks), lens: () => Scan.nextLens(hooks),
  async pick(b) { const c = S.result?.pick?.find(x => x.id === b.dataset.id); if (!c) return; await add(c); Scan.accept(c.id); },
  rescan() { S.result = null; drawResult(); hint('Zarovnaj kartu do rámčeka'); Scan.forget(); Scan.resume(); },
  manual() { Scan.close(); go('browse'); $('q')?.focus(); },
  async variant(b) { const r = S.result, v = b.dataset.v; if (!r?.added || v === r.variant) return; await packChange(r, -1); await packChange(r, 1, v); r.variant = v; drawResult(); },
  async again() { const r = S.result; if (r?.added) { await packChange(r, 1); drawResult(); } },
  async undo() { const r = S.result; if (!r?.added) return; S.result = null; await packChange(r, -1); hint('Karta odobraná'); drawResult(); },
};
document.addEventListener('click', e => {
  if (e.target === $('sheet')) return $('sheet').close();
  const b = e.target.closest('[data-act]');
  if (b) Promise.resolve(acts[b.dataset.act]?.(b)).catch(err => { console.error(err); toast('Niečo sa nepodarilo. Skús to znova.'); });
});
$('sheet').addEventListener('close', () => { S.sheet = null; });
let qT;
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; S.shown = 60; clearTimeout(qT); qT = setTimeout(render, 180); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'sort') { S.sort = t.value; render(); }
  if (t.id === 'lang') { S.lang = t.value; await db.setKV('lang', S.lang); S.data = S.index = null; S.byId = new Map(); toast('Sťahujem databázu v zvolenom jazyku'); render(); await initData(); }
  if (t.id === 'photo' && t.files[0]) { const f = t.files[0]; t.value = ''; if (Scan.mode === 'page') { F.map.clear(); drawFound(); } await Scan.photo(f, hooks); }
  if (t.id === 'import' && t.files[0]) {
    try { await db.importAll(JSON.parse(await t.files[0].text())); await P.load(); $('sheet').close(); go('portfolio'); toast(`Záloha obnovená: ${karty(P.count())}`); refreshPrices(); }
    catch (err) { toast(err instanceof SyntaxError ? 'Súbor sa nedá prečítať.' : err.message); }
    t.value = '';
  }
});
let hiddenAt = 0, reopen = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); reopen = Scan.isOpen(); if (reopen) Scan.close(); return; }
  if (reopen) { reopen = false; Scan.open(hooks); }
  if (Date.now() - hiddenAt > 36e5) { initData(); refreshPrices(); }
});

/* ---------- štart ---------- */
if ('serviceWorker' in navigator && !location.hash.includes('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
try {
  S.lang = await db.getKV('lang') ?? 'en';
  S.pack = await db.getKV('pack') ?? [];
  await P.load();
  navigator.storage?.persist?.();
} catch (e) { console.error(e); toast('Úložisko telefónu nie je dostupné, zbierka sa neuloží.'); }
render();
initData();
initLooks();
refreshPrices();
