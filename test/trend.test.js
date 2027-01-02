import test from 'node:test';
import assert from 'node:assert/strict';
import { keep, addDay } from '../tools/trend.mjs';
import { match } from '../tools/sets.mjs';
import { usNames, toEur } from '../js/trend.js';
import { windowStats, ticks } from '../js/chart.js';

test('ukladanie dní: rovnaký deň sa prepíše, nový produkt dostane prázdnu minulosť', () => {
  let s = addDay(null, 100, { 1: 500 }, 45); s = addDay(s, 101, { 1: 510, 2: 90 }, 45); s = addDay(s, 101, { 1: 520, 2: 95 }, 45);
  assert.deepEqual(s, { days: [100, 101], p: { 1: [500, 520], 2: [0, 95] } });
  assert.deepEqual(addDay(s, 102, {}, 45).p, { 1: [500, 520], 2: [0, 95] });   // produkt bez ceny o nič nepríde
  assert.throws(() => addDay(s, 99, {}, 45));
});
test('staré dni sa riedia, prvý aj posledný zostanú', () => {
  const days = Array.from({ length: 900 }, (_, i) => 20000 + i), i = keep(days, 45), kept = i.map(k => days[k]);
  assert.equal(kept[0], 20000); assert.equal(kept.at(-1), 20899); assert.ok(kept.length > 100 && kept.length < 125, String(kept.length));
  let s = null; for (let d = 0; d < 500; d++) s = addDay(s, 20000 + d, { 7: d + 1 }, 45);
  assert.equal(s.p[7].length, s.days.length); s.days.forEach((d, k) => assert.equal(s.p[7][k], d - 19999));
});
test('párovanie edícií medzi databázami', () => {
  const o = ['sv3pt5', 'sv5', 'swsh12pt5', 'swsh45sv', 'sm35', 'mcd21', 'x-mep', 'me55'].map(id => ({ id, name: id })); o.at(-1).name = '30th Celebration';
  const m = (id, name = 'x') => match({ id, name }, o);
  assert.deepEqual(['sv03.5', 'sv05', 'swsh12.5', 'swsh4.5sv', 'sm3.5', '2021swsh', 'mep'].map(x => m(x)), ['sv3pt5', 'sv5', 'swsh12pt5', 'swsh45sv', 'sm35', 'mcd21', 'x-mep']);
  assert.equal(m('30th', '30th Celebration'), 'me55'); assert.equal(m('nic'), null);
});
test('ceny z USA: správna verzia a kurz toho mesiaca', () => {
  assert.deepEqual(usNames({ key: 'holo', type: 'holo' }), ['holofoil', 'unlimited holofoil']);
  assert.deepEqual(usNames({ key: 'holo~1st-edition', type: 'holo' }), ['1st edition holofoil']);
  assert.deepEqual(usNames({ key: 'reverse~masterball', type: 'reverse' }), []);
  assert.deepEqual(toEur([[19761, 100], [20089, 10], [20089, 0]], { '2024-02': .9, '2024-12': .95 }), [{ date: '2024-02-08', value: 90 }, { date: '2025-01-01', value: 9.5 }]);
});
test('štatistiky okna a okrúhle čísla na osi', () => {
  const p = [['2024-01-01', 10], ['2025-01-01', 30], ['2026-01-01', 40]].map(([date, value]) => ({ date, value })), T = d => new Date(d + 'T12:00').getTime();
  const s = windowStats(p, T('2024-01-01'), T('2026-01-01'));
  assert.equal(s.eur, 30); assert.equal(Math.round(s.pct), 300); assert.equal(Math.round(s.yearly), 100); assert.equal(s.max.value, 40);
  assert.equal(windowStats(p, T('2025-06-01'), T('2025-07-01')).last.value, 30);   // v okne nič nie je: platí posledná známa cena
  assert.deepEqual(ticks(3, 47), [20, 40]); assert.deepEqual(ticks(.9, 1.35), [1, 1.2]);
});
