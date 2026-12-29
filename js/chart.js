// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Čiarový graf jednej hodnoty v čase s dotykovým odčítaním.
import { LOCALE } from './i18n.js';
export function drawChart(el, points, fmt, label) {
  const W = el.clientWidth, H = el.clientHeight, pad = { l: 18, r: 18, t: 30, b: 22 };
  const t = points.map(p => new Date(p.date + 'T12:00').getTime()), v = points.map(p => p.value);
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
