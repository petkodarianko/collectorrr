import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeShare, decodeShare, shareCode, isEmail } from '../js/share.js';
import * as Products from '../js/products.js';
import { makeSearch } from '../js/match.js';

const list = [{ id: 'sv03.5-199', variant: 'holo', qty: 2, trade: true, price: 329.77 }, { id: 'mep-110', variant: 'holo', qty: 1, trade: false, price: null }, { id: 'swsh12.5gg-GG05', variant: 'reverse~masterball', qty: 1, trade: false, price: .13 }, { id: 'p:895551', variant: 'sealed', qty: 3, trade: true, price: 105.29 }];
const by = l => [...l].sort((a, b) => a.id < b.id ? -1 : 1);
test('odkaz so zbierkou sa vráti rovnaký', async () => {
  const code = await encodeShare({ name: 'Miro <b>', email: 'miro@example.com', only: 'all', at: '2026-12-28', list });
  assert.match(code, /^[\w-]+$/);
  const d = await decodeShare(shareCode(`Ahoj https://x.y/#z=${code} čau`));
  assert.deepEqual(by(d.list), by(list)); assert.equal(d.name, 'Miro <b>'); assert.equal(d.email, 'miro@example.com');
});
test('poškodený alebo podvrhnutý odkaz neprejde', async () => {
  await assert.rejects(decodeShare('abcdefghijklmnopqrstuvwxyz'));
  const bad = await encodeShare({ name: 'x', at: 'zajtra"><script>', list: [{ id: 'a-1', variant: 'normal', qty: 1e9, price: -5 }] }), d = await decodeShare(bad);
  assert.equal(d.at, ''); assert.equal(d.list[0].qty, 9999); assert.equal(d.list[0].price, null);
  assert.ok(isEmail('a@b.sk')); for (const e of ['a@b', 'a b@c.sk', 'a@b.sk?bcc=x@y.z', '']) assert.ok(!isEmail(e), e);
});
test('500 kariet sa zmestí do bežnej správy', async () => {
  const l = Array.from({ length: 500 }, (_, i) => ({ id: `sv${String(i % 9 + 1).padStart(2, '0')}-${String(i * 7 % 250).padStart(3, '0')}`, variant: i % 3 ? 'normal' : 'reverse', qty: 1, trade: i % 5 === 0, price: i * .37 }));
  assert.ok((await encodeShare({ name: 'A', at: '2026-12-28', list: l })).length < 8000);
});
test('produkty: hľadanie, ceny a nápisy z obalu', () => {
  Products.use({ cats: ['Coins', 'Elite Trainer Boxes', 'Display'], items: [[1, 1, '30th Celebration Elite Trainer Box'], [2, 1, 'Celebrations Elite Trainer Box'], [3, 0, '30th Celebration: Elite Trainer Box Coin'], [4, 2, 'Prismatic Evolutions Booster Bundle'], [5, 1, '30th Celebration 10 Elite Trainer Box Case']] }, { at: 'x', p: { 1: [105.29, 29.99], 2: [0, 250, 260], 4: [60] } });
  assert.equal(Products.search('30 etb')[0].id, 'p:1'); assert.equal(Products.search('výročie etb')[0].id, 'p:1');
  assert.equal(Products.price('p:1').eur, 105.29); assert.equal(Products.price('p:2').eur, 260); assert.equal(Products.price('p:3'), null);
  assert.equal(Products.fromText('POKÉMON TRADING CARD GAME 30TH CELEBRATI0N ELITE TRA1NER BOX')[0].product.id, 'p:1');
  assert.equal(Products.fromText('Prlsmatic Evolutions\nBOOSTER BUNDLE')[0].product.id, 'p:4'); assert.deepEqual(Products.fromText('xx yy'), []);
});
test('ručné hľadanie karty', () => {
  const cards = [['mep', '110', 'Umbreon ex'], ['sv08.5', '161', 'Umbreon ex'], ['sv03.5', '025', 'Pikachu'], ['swshp', 'SWSH020', 'Pikachu'], ['base1', '4', 'Charizard']].map(([set, localId, name]) => ({ id: `${set}-${localId}`, set, localId, name }));
  const f = makeSearch(cards, new Map([['mep', { name: 'MEP Black Star Promos', official: 0 }], ['sv08.5', { name: 'Prismatic Evolutions', official: 131 }], ['sv03.5', { name: '151', official: 165 }], ['swshp', { name: 'SWSH Black Star Promos', official: 307 }], ['base1', { name: 'Base Set', official: 102 }]])), id = q => f(q)[0]?.id;
  assert.equal(id('umbreon mep'), 'mep-110'); assert.equal(id('110 Umbreon'), 'mep-110'); assert.equal(id('umbreon prism'), 'sv08.5-161'); assert.equal(id('25/165'), 'sv03.5-025');
  assert.equal(id('swsh020'), 'swshp-SWSH020'); assert.equal(id('charzard'), 'base1-4'); assert.equal(id('Pikáchu 151'), 'sv03.5-025'); assert.deepEqual(f(''), []); assert.deepEqual(f('zzzz'), []);
});
