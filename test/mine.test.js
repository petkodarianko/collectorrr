import test from 'node:test';
import assert from 'node:assert/strict';
import { pick, noFilters, filtered } from '../js/mine.js';

const item = (cardId, name, extra = {}) => ({ cardId, name, setName: 'Prvá edícia', localId: '1', addedAt: 1, qty: 1, trade: 0, ...extra });
const items = [item('a-1', 'Drak'), item('a-2', 'Líška', { trade: 1, addedAt: 3 }), item('p:5', 'Booster Box', { type: 'Display', addedAt: 2 }), item('p:6', 'Elite Trainer Box', { type: 'ETB' })];
const env = { isProduct: id => id.startsWith('p:'), typeOf: i => i.type, val: i => i.addedAt };
const ids = (kind, s = {}) => pick(items, kind, { ...noFilters(), sort: 'value', ...s }, env).list.map(i => i.cardId);

test('bez filtrov je každá položka z Prehľadu v Kartách alebo v Sealed', () => {
  assert.deepEqual([...ids('card'), ...ids('product')].sort(), items.map(i => i.cardId).sort());
});
test('zabudnutý filter sa nepreniesie do druhej časti', () => {
  const s = { trade: true, type: 'ETB', q: 'drak', sort: 'value' };
  assert.equal(pick(items, 'product', s, env).list.length, 0);   // presne toto vyzeralo ako prázdna zbierka
  assert.ok(filtered(s)); Object.assign(s, noFilters()); assert.ok(!filtered(s));
  assert.equal(pick(items, 'product', s, env).list.length, 2);
  assert.equal(pick(items, 'card', s, env).list.length, 2);
});
test('filtre a zoradenie', () => {
  assert.deepEqual(ids('card', { trade: true }), ['a-2']);
  assert.deepEqual(ids('product', { type: 'ETB' }), ['p:6']);
  assert.deepEqual(ids('card', { q: 'lis' }), ['a-2']);
  assert.deepEqual(ids('card', { sort: 'neznáme' }), ['a-2', 'a-1']);
  assert.equal(pick(items, 'card', noFilters(), env).trade, 1);
});
