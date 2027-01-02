// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Grafy: malý graf hodnoty zbierky a veľký graf ceny v detaile.
import { LOCALE, T } from './i18n.js';
const time = d => new Date(d + 'T12:00').getTime(), DAY = 864e5;

/* ---------- hodnota zbierky ---------- */
export function drawChart(el, points, fmt, label) {
  const W = el.clientWidth, H = el.clientHeight, pad = { l: 18, r: 18, t: 30, b: 22 };
  const t = points.map(p => time(p.date)), v = points.map(p => p.value);
  let lo = Math.min(...v), hi = Math.max(...v);
  if (hi - lo < hi * .04 || hi === lo) { const m = Math.max(hi * .04, .05); lo = Math.max(0, lo - m); hi += m; }
  const x = i => pad.l + (t[i] - t[0]) / (t.at(-1) - t[0] || 1) * (W - pad.l - pad.r);
  const y = i => pad.t + (hi - v[i]) / (hi - lo) * (H - pad.t - pad.b);
  const line = points.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(i).toFixed(1)}`).join('');
  const day = i => new Date(t[i]).toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric', year: '2-digit' });
  const n = points.length - 1;
  el.innerHTML = `<svg role="img" viewBox="0 0 ${W} ${H}"><path d="${line}L${x(n)},${H - pad.b}L${x(0)},${H - pad.b}Z" fill="currentColor" stroke="none" opacity=".12"/>
    <path d="${line}" stroke-width="2"/><line y1="${pad.t}" y2="${H - pad.b}" stroke-width="1" opacity="0"/><circle r="4.5" cx="${x(n)}" cy="${y(n)}" fill="currentColor" stroke="none"/>
    <text x="${pad.l}" y="${H - 4}" fill="currentColor" stroke="none" font-size="13">${day(0)}</text><text x="${W - pad.r}" y="${H - 4}" text-anchor="end" fill="currentColor" stroke="none" font-size="13">${day(n)}</text></svg><div class="tip" hidden></div>`;
  el.firstChild.setAttribute('aria-label', `${label}: ${day(0)} ${fmt(v[0])}, ${day(n)} ${fmt(v[n])}`);
  const tip = el.lastChild, cur = el.querySelector('line'), dot = el.querySelector('circle');
  const at = i => { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(i)); cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); };
  el.onpointerdown = el.onpointermove = e => {
    const px = e.clientX - el.getBoundingClientRect().left;
    let i = 0; for (let k = 1; k <= n; k++) if (Math.abs(x(k) - px) < Math.abs(x(i) - px)) i = k;
    at(i); cur.setAttribute('opacity', '.6'); tip.hidden = false; tip.textContent = `${day(i)}  ${fmt(v[i])}`;
    tip.style.left = Math.max(74, Math.min(W - 74, x(i))) + 'px';
  };
  el.onpointerleave = el.onpointerup = el.onpointercancel = () => { at(n); cur.setAttribute('opacity', '0'); tip.hidden = true; };
}

/* ---------- výpočty pre veľký graf ---------- */
// Okno [a, b] v čase: body v ňom, hodnota na začiatku a na konci, najnižšia, najvyššia a zmena.
export function windowStats(points, a, b) {
  const t = points.map(p => time(p.date)), inside = points.map((p, i) => i).filter(i => t[i] >= a && t[i] <= b);
  const before = points.findLastIndex((p, i) => t[i] < a), list = inside.length ? inside : [Math.max(0, before)];
  const first = points[list[0]], last = points[list.at(-1)], vals = list.map(i => points[i].value);
  const min = list[vals.indexOf(Math.min(...vals))], max = list[vals.indexOf(Math.max(...vals))], years = (time(last.date) - time(first.date)) / (365.25 * DAY);
  return { from: list[0], to: list.at(-1), first, last, min: points[min], max: points[max], eur: last.value - first.value, pct: (last.value / first.value - 1) * 100, yearly: years >= 1 ? ((last.value / first.value) ** (1 / years) - 1) * 100 : null };
}
// Pekné okrúhle čísla na osi.
export function ticks(lo, hi, n = 3) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw), out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(+v.toPrecision(12));
  return out;
}
export const RANGES = [[30, T('1 M')], [91, T('3 M')], [182, T('6 M')], [365, T('1 R')], [0, T('Všetko')]];

/* ---------- veľký graf ceny ---------- */
// markets: [{ k, name, points, src }], added: deň pridania do zbierky, cost: nákupná cena v eurách
const view = { market: null, days: 0 };
export function priceChart(el, { markets, added, cost, fmt, pct, signed, label }) {
  const good = markets.filter(m => m.points.length > 1);
  if (!good.length) { el.innerHTML = ''; el.hidden = true; return false; }
  el.hidden = false;
  // Kým vlastná európska história nemá ani mesiac, viac povie dlhší trh.
  const span = m => time(m.points.at(-1).date) - time(m.points[0].date), eu = good.find(m => m.k === 'eu');
  let m = good.find(x => x.k === view.market) ?? (eu && span(eu) >= 30 * DAY ? eu : [...good].sort((a, b) => span(b) - span(a))[0]);
  const day = (d, o = { day: 'numeric', month: 'numeric', year: 'numeric' }) => new Date(typeof d === 'number' ? d : time(d)).toLocaleDateString(LOCALE, o);
  const short = v => v >= 100 ? Math.round(v).toLocaleString(LOCALE) : v.toLocaleString(LOCALE, { maximumFractionDigits: v < 10 ? 2 : 1 });
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  el.innerHTML = `<div class="pc-head"><div><h3>${esc(label)}</h3><output class="pc-val" aria-live="off"></output><p class="pc-delta"></p></div>${good.length > 1 ? `<div class="seg" role="group" aria-label="${T`Trh`}">${good.map(x => `<button type="button" data-market="${x.k}">${esc(x.name)}</button>`).join('')}</div>` : ''}</div>
    <div class="pc-plot" tabindex="0" role="application" aria-label="${T`Graf ceny. Šípkami vľavo a vpravo prejdeš jednotlivé dni.`}"></div><div class="pc-nav" aria-hidden="true"></div>
    <div class="ranges" role="group" aria-label="${T`Obdobie grafu`}"></div><dl class="pc-stats"></dl>
    <details class="pc-table"><summary>${T`Ceny v tabuľke`}</summary><div></div></details><p class="src"></p>`;
  const q = s => el.querySelector(s), plot = q('.pc-plot'), nav = q('.pc-nav');
  let t = [], v = [], a = 0, b = 0, cur = null, anim = 0;

  const geo = () => ({ W: plot.clientWidth, H: plot.clientHeight, l: 0, r: 46, t: 14, b: 24 });
  function draw() {
    const g = geo(); if (!g.W) return;
    const s = windowStats(m.points, a, b), showCost = m.k === 'eu' && cost > 0;
    let lo = Math.min(s.min.value, showCost ? cost : Infinity), hi = Math.max(s.max.value, showCost ? cost : 0);
    // Bod pred oknom a za ním, aby čiara siahala až po okraj.
    const i0 = Math.max(0, s.from - 1), i1 = Math.min(t.length - 1, s.to + 1);
    const room = Math.max((hi - lo) * .12, hi * .015, .01); lo = Math.max(0, lo - room); hi += room;
    const X = x => g.l + (x - a) / (b - a || 1) * (g.W - g.l - g.r), Y = y => g.t + (hi - y) / (hi - lo) * (g.H - g.t - g.b), base = g.H - g.b;
    let d = ''; for (let i = i0; i <= i1; i++) d += `${i === i0 ? 'M' : 'L'}${X(t[i]).toFixed(1)},${Y(v[i]).toFixed(1)}`;
    const long = b - a > 300 * DAY, n = 3, marks = Array.from({ length: n }, (_, k) => a + (b - a) * k / (n - 1));
    const add = added && time(added) >= a && time(added) <= b ? X(time(added)) : null;
    const c = cur ?? (s.to === t.length - 1 ? s.to : null), on = cur != null;
    plot.innerHTML = `<svg viewBox="0 0 ${g.W} ${g.H}" aria-hidden="true"><defs><linearGradient id="pc-g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><clipPath id="pc-c"><rect x="0" y="0" width="${g.W - g.r + 6}" height="${g.H}"/></clipPath></defs>
      ${ticks(lo, hi).filter(y => Y(y) > g.t - 4 && Y(y) < base - 4).map(y => `<path class="grid" d="M0,${Y(y).toFixed(1)}H${g.W - g.r + 4}"/><text class="ax" x="${g.W}" y="${(Y(y) + 4).toFixed(1)}" text-anchor="end">${short(y)}</text>`).join('')}
      <g clip-path="url(#pc-c)"><path d="${d}L${X(t[i1]).toFixed(1)},${base}L${X(t[i0]).toFixed(1)},${base}Z" fill="url(#pc-g)" stroke="none"/>
      ${add != null ? `<path class="ref" d="M${add.toFixed(1)},${g.t}V${base}"/>` : ''}${showCost ? `<path class="ref" d="M0,${Y(cost).toFixed(1)}H${g.W - g.r}"/>` : ''}
      <path class="ln" d="${d}"/></g>
      ${showCost ? `<text class="ax b" x="4" y="${(Y(cost) < 30 ? Y(cost) + 15 : Y(cost) - 6).toFixed(1)}">${T`Moja kúpa ${esc(fmt(cost))}`}</text>` : ''}
      ${add != null ? `<text class="ax b" x="${(add > g.W * .6 ? add - 6 : add + 6).toFixed(1)}" y="${base - 6}" text-anchor="${add > g.W * .6 ? 'end' : 'start'}">${T`Pridané`}</text>` : ''}
      ${marks.map((x, k) => `<text class="ax" x="${X(x).toFixed(1)}" y="${g.H - 5}" text-anchor="${['start', 'middle', 'end'][k]}">${esc(day(x, long ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'numeric' }))}</text>`).join('')}
      ${on ? `<path class="hair" d="M${X(t[c]).toFixed(1)},${g.t - 8}V${base}"/>` : ''}${c != null ? `<circle class="dot" cx="${X(t[c]).toFixed(1)}" cy="${Y(v[c]).toFixed(1)}" r="5"/>` : ''}</svg>`;
    // hlavička: pod prstom vybraný deň, inak posledná cena
    const now = on ? { ...m.points[c], pct: (v[c] / s.first.value - 1) * 100, eur: v[c] - s.first.value } : { ...s.last, pct: s.pct, eur: s.eur }, flat = Math.abs(now.eur) < .005;
    q('.pc-val').textContent = fmt(now.value);
    const p = q('.pc-delta'); p.replaceChildren();
    const em = Object.assign(document.createElement('b'), { className: flat ? '' : now.eur > 0 ? 'up' : 'down', textContent: flat ? T('bez zmeny') : `${now.eur > 0 ? '▲' : '▼'} ${signed(now.eur)} (${pct(now.pct)})` });
    p.append(em, ' ', on ? T`od ${day(s.first.date)} do ${day(now.date)}` : T`od ${day(s.first.date)}`);
    return s;
  }
  function stats(s) {
    const rows = [[T('Začiatok'), s.first], [T('Najvyššia'), s.max], [T('Najnižšia'), s.min]].map(([n, p]) => `<div><dt>${n}</dt><dd>${esc(fmt(p.value))}<small>${esc(day(p.date))}</small></dd></div>`);
    q('.pc-stats').innerHTML = rows.join('') + (s.yearly != null ? `<div><dt>${T`Priemerne za rok`}</dt><dd>${esc(pct(s.yearly))}<small>${T`v tomto období`}</small></dd></div>` : `<div><dt>${T`Zmena`}</dt><dd>${esc(pct(s.pct))}<small>${T`v tomto období`}</small></dd></div>`);
    const d = q('.pc-table');
    d.ontoggle = () => { if (d.open) table(windowStats(m.points, a, b)); }; if (d.open) table(s);
  }
  function table(s) { // najviac 40 riadkov, rovnomerne po celom období
    const idx = []; for (let i = s.to; i >= s.from; i--) idx.push(i); const k = Math.ceil(idx.length / 40);
    q('.pc-table div').innerHTML = `<table>${idx.filter((_, i) => i % k === 0 || i === idx.length - 1).map(i => `<tr><td>${esc(day(m.points[i].date))}</td><td>${esc(fmt(v[i]))}</td></tr>`).join('')}</table>`;
  }
  function drawNav() {
    const all = !view.days || b - a >= t.at(-1) - t[0]; nav.hidden = all || t.length < 3; if (nav.hidden) return;
    const W = nav.clientWidth, H = nav.clientHeight, lo = Math.min(...v), hi = Math.max(...v), X = x => (x - t[0]) / (t.at(-1) - t[0]) * W, Y = y => 5 + (hi - y) / (hi - lo || 1) * (H - 10);
    if (!nav.firstChild) nav.innerHTML = '<svg aria-hidden="true"><path/></svg><i></i>';
    nav.querySelector('svg').setAttribute('viewBox', `0 0 ${W} ${H}`); nav.querySelector('path').setAttribute('d', t.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(v[i]).toFixed(1)}`).join(''));
    const w = Math.max(44, X(b) - X(a)), x = Math.min(W - w, Math.max(0, (X(a) + X(b)) / 2 - w / 2)); Object.assign(nav.querySelector('i').style, { left: `${x}px`, width: `${w}px` });
  }
  const full = () => { const s = draw(); if (s) stats(s); drawNav(); };
  function range(days, move = true) {
    view.days = days; const end = t.at(-1), want = days ? Math.max(t[0], end - days * DAY) : t[0], from = [a, b];
    q('.ranges').innerHTML = RANGES.filter(([d]) => !d || end - t[0] > d * DAY).map(([d, n]) => `<button type="button" data-days="${d}" aria-pressed="${d === view.days}">${n}</button>`).join('');
    cur = null; cancelAnimationFrame(anim);
    if (!move || !b || matchMedia('(prefers-reduced-motion:reduce)').matches) { a = want; b = end; return full(); }
    const t0 = performance.now(); b = end;
    (function step(now) { const k = Math.min(1, Math.max(0, now - t0) / 260), e = 1 - (1 - k) ** 3; a = from[0] + (want - from[0]) * e; b = from[1] + (end - from[1]) * e; if (k < 1 && plot.isConnected) { draw(); drawNav(); anim = requestAnimationFrame(step); } else { a = want; b = end; full(); } })(t0);
  }
  function use(next) {
    m = next; t = m.points.map(p => time(p.date)); v = m.points.map(p => p.value); nav.replaceChildren();
    el.querySelectorAll('[data-market]').forEach(x => x.setAttribute('aria-pressed', x.dataset.market === m.k));
    q('.src').innerHTML = m.src; const d = view.days; a = b = 0; range(d && t.at(-1) - t[0] > d * DAY ? d : 0, false); view.days = d;
  }
  const near = e => { const g = geo(), x = a + (e.clientX - plot.getBoundingClientRect().left - g.l) / (g.W - g.l - g.r) * (b - a), s = windowStats(m.points, a, b); let i = s.from; for (let k = s.from; k <= s.to; k++) if (Math.abs(t[k] - x) < Math.abs(t[i] - x)) i = k; return i; };
  const show = i => { if (i !== cur) { cur = i; draw(); } }, hide = () => { if (cur != null) { cur = null; draw(); } };
  plot.onpointerdown = e => { if (e.pointerType !== 'mouse') try { plot.setPointerCapture(e.pointerId); } catch { /* prst už je preč */ } show(near(e)); };
  plot.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) show(near(e)); };
  plot.onpointerup = e => { if (e.pointerType !== 'mouse') hide(); }; plot.onpointerleave = plot.onpointercancel = plot.onblur = hide;
  plot.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); const s = windowStats(m.points, a, b); show(Math.max(s.from, Math.min(s.to, (cur ?? s.to) + k))); };
  // Pásik pod grafom: okno sa dá potiahnuť do minulosti a späť.
  let grab = null;
  nav.onpointerdown = e => { const r = nav.getBoundingClientRect(), x = t[0] + (e.clientX - r.left) / r.width * (t.at(-1) - t[0]); try { nav.setPointerCapture(e.pointerId); } catch { /* prst už je preč */ } if (x < a || x > b) slide(x - (a + b) / 2); grab = { x: e.clientX, a, b, k: (t.at(-1) - t[0]) / r.width }; };
  nav.onpointermove = e => { if (!grab) return; const by = (e.clientX - grab.x) * grab.k; a = grab.a; b = grab.b; slide(by); };
  nav.onpointerup = nav.onpointercancel = () => { if (grab) { grab = null; full(); } };
  function slide(by) { const k = Math.max(t[0] - a, Math.min(t.at(-1) - b, by)); a += k; b += k; draw(); drawNav(); }
  el.onclick = e => { const d = e.target.closest('[data-days]'), x = e.target.closest('[data-market]'); if (d) range(+d.dataset.days); else if (x) { view.market = x.dataset.market; use(good.find(y => y.k === view.market)); } };
  new ResizeObserver(() => { if (plot.isConnected) full(); }).observe(plot);
  use(m);
  return true;
}
