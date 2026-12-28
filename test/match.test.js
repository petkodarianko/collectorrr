import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumbers, normNumber, nameScore, norm, buildIndex, findCandidates, decide } from '../js/match.js';

const sets = new Map([['sv01', { official: 198 }], ['sv03', { official: 197 }], ['sv03.5', { official: 165 }], ['swsh9', { official: 172 }], ['swshp', { official: 307 }], ['base1', { official: 102 }], ['base4', { official: 130 }]]);
const C = (set, localId, name) => ({ id: `${set}-${localId}`, localId, name, set });
const cards = [C('sv01', '025', 'Fletchinder'), C('sv03.5', '025', 'Pikachu'), C('sv03.5', '006', 'Charizard ex'), C('sv03.5', '199', 'Charizard ex'),
  C('sv03', '125', 'Charizard ex'), C('swsh9', 'TG05', 'Vaporeon V'), C('swshp', 'SWSH020', 'Pikachu'), C('base1', '4', 'Charizard'), C('base4', '4', 'Charizard'), C('base1', '58', 'Pikachu')];
const ix = buildIndex(cards, sets);
const best = (numberText, nameText) => findCandidates(ix, { numberText, nameText })[0]?.card.id;

test('čísla', () => {
  assert.equal(normNumber('025'), '25'); assert.equal(normNumber('TG05'), 'TG5');
  assert.deepEqual(parseNumbers('Illus. Foo  MEW EN 025/165 ©2023')[0], { num: '25', total: 165, prefix: '', promo: null, weight: 1 });
  assert.equal(parseNumbers('G O25 / l65')[0].num, '25');
  assert.equal(parseNumbers('0257165')[0].total, 165);
  assert.equal(parseNumbers('TG05/TG30')[0].num, 'TG5');
  assert.equal(parseNumbers('SWSH020')[0].promo, 'SWSH');
  assert.equal(parseNumbers('4/102')[0].total, 102);
  assert.equal(parseNumbers('©1995 96 98 Nintendo').length, 0);
});
test('názvy', () => {
  assert.ok(nameScore('Charizard ex', norm('STAGE2 Charizard ex HP330')) > nameScore('Charizard', norm('STAGE2 Charizard ex HP330')));
  assert.ok(nameScore('Charizard', norm('Charlzard')) > .7);
  assert.equal(nameScore('Pikachu', norm('Fletchinder')), 0);
});
test('výber karty', () => {
  assert.equal(best('025/165', 'Pikachu HP60'), 'sv03.5-025');
  assert.equal(best('025/198', 'Fletchinder'), 'sv01-025');
  assert.equal(best('199/165', 'Charizard ex'), 'sv03.5-199');
  assert.equal(best('TG05/TG30', 'Vaporeon V'), 'swsh9-TG05');
  assert.equal(best('SWSH020', 'Pikachu'), 'swshp-SWSH020');
  assert.equal(best('4/102', 'Charizard'), 'base1-4');
  assert.equal(best('4/130', 'Charizard'), 'base4-4');
  assert.equal(best('', 'xx'), undefined);
});
test('istota', () => {
  const d = (a, b) => decide(findCandidates(ix, { numberText: a, nameText: b }));
  assert.equal(d('025/165', 'Pikachu').sure, true);
  assert.equal(d('025/165', '').sure, false);
  assert.equal(d('', 'Charizard').sure, false);
});

test('výročný reprint s pôvodným číslom sa nepridá naslepo', () => {
  const o = { card: { id: 'dp6-43', set: 'dp6', name: 'Raichu' }, visual: .86, score: 92, name: 1, totalHit: true }, r = { card: { id: '30th-c-010', set: '30th-c', name: 'Raichu' }, visual: .94, score: 37, name: 1, totalHit: false };
  const d = decide([o, r]); assert.equal(d.sure, false); assert.equal(d.ranked[0].card.id, '30th-c-010');
  assert.equal(decide([o]).sure, true);
});
