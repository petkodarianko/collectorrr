import test from 'node:test';
import assert from 'node:assert/strict';
import { priceOf, defaultVariant, versionsOf, variantLabel } from '../js/prices.js';
const D = c => ({ versions: versionsOf(c) });
const cm = { idProduct: 1, trend: .18, 'trend-holo': 1.33 };
test('normálna a reverse zdieľajú produkt, špeciálne verzie majú vlastný', () => {
  const d = D({ variants_detailed: [
    { type: 'reverse', size: 'standard', pricing: { cardmarket: cm } }, { type: 'normal', size: 'standard', pricing: { cardmarket: cm } },
    { type: 'reverse', foil: 'cosmos', pricing: { cardmarket: { idProduct: 2, trend: 0, 'trend-holo': 17.86 } } },
    { type: 'reverse', foil: 'masterball', pricing: { cardmarket: { idProduct: 3, trend: 1.39, 'trend-holo': 2.41 } } },
    { type: 'holo', subtype: '1999-2000-copyright' }] });
  assert.equal(defaultVariant(d), 'normal');
  assert.equal(d.versions.length, 4);
  assert.equal(priceOf(d, 'normal').eur, .18);
  assert.equal(priceOf(d, 'reverse').eur, 1.33);
  assert.equal(priceOf(d, 'reverse~cosmos').eur, 17.86);
  assert.equal(priceOf(d, 'reverse~masterball').eur, 1.39);
  assert.equal(variantLabel('reverse~masterball'), 'Reverse holo, Master Ball vzor');
});
test('len holo a 1. edícia', () => {
  const d = D({ variants_detailed: [{ type: 'holo', subtype: 'unlimited', pricing: { cardmarket: { idProduct: 5, trend: 372, 'trend-holo': 123 } } }, { type: 'holo', subtype: 'shadowless', stamp: ['1st-edition'], pricing: { cardmarket: { idProduct: 6, trend: 3096 } } }] });
  assert.equal(defaultVariant(d), 'holo');
  assert.equal(priceOf(d, 'holo').eur, 372);
  assert.equal(priceOf(d, 'holo~shadowless~1st-edition').eur, 3096);
});
test('náhradná cena a chýbajúca cena', () => {
  const d = D({ variants: { normal: true }, pricing: { cardmarket: { trend: 0 }, tcgplayer: { normal: { marketPrice: 10 } } } });
  assert.equal(priceOf(d, 'normal', .9).eur, 9);
  assert.equal(priceOf(d, 'normal', null), null);
  assert.equal(priceOf(D({}), 'normal'), null);
});
test('predvolená je verzia z hlavného produktu', () => {
  const pack = { idProduct: 1, trend: .13, 'trend-holo': .22 };
  const d = D({ pricing: { cardmarket: pack }, variants_detailed: [{ type: 'holo', pricing: { cardmarket: pack } }, { type: 'reverse', pricing: { cardmarket: pack } }, { type: 'normal', pricing: { cardmarket: { idProduct: 2, trend: 8.39 } } }] });
  assert.equal(defaultVariant(d), 'holo');
  assert.equal(priceOf(d, 'holo').eur, .13);
  assert.equal(priceOf(d, 'reverse').eur, .22);
});
test('cena len súhrnne na karte', () => {
  const d = D({ pricing: { cardmarket: { idProduct: 1, trend: .04, 'trend-holo': .1 } }, variants_detailed: [{ type: 'normal', pricing: {} }, { type: 'reverse' }, { type: 'normal', stamp: ['staff'] }] });
  assert.equal(priceOf(d, 'normal').eur, .04);
  assert.equal(priceOf(d, 'reverse').eur, .1);
  assert.equal(d.versions.length, 2);
});
