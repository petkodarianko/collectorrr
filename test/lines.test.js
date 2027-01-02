import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, lines, nick, money } from '../js/lines.js';
import { pairs } from '../tools/match.mjs';
test('hlášky majú tri jazyky a rovnaké miesto na meno', () => {
  for (const l of [...Object.values(ALL.LINES).flat(), ...Object.values(ALL.SMALL)]) { assert.equal(l.length, 3, l[0]); for (const t of l) { assert.ok(t); assert.equal(t.includes('{n}'), l[0].includes('{n}'), t); assert.ok(t.replace('{n}', 'x'.repeat(14)).length <= 40, t); } }
  for (const k of ['new', 'mine', 'trade', 'want']) for (const box of [true, false]) for (const l of ['sk', 'cs', 'en']) { const a = lines(k, l, 'Pikachu', box); assert.ok(a.length >= 3); assert.equal(new Set(a.map(x => x.id)).size, a.length); assert.ok(a.every(x => !x.text.includes('{'))); }
});
test('meno v hláške je bez prípony', () => {
  assert.equal(nick('Charizard ex'), 'Charizard'); assert.equal(nick('Umbreon VMAX'), 'Umbreon'); assert.equal(nick('Exeggcute'), 'Exeggcute'); assert.equal(nick('Mewtwo V-UNION'), 'Mewtwo');
  assert.ok(!lines('new', 'sk', 'Team Rocket’s Mewtwo ex').some(l => l.text.includes('Rocket'))); assert.match(money(5, 'en'), /€/);
});
test('produkty sa spájajú s fotkou aj pri inom zápise názvu', () => {
  const items = [[1, 0, 'Burning Shadows: Alolan Ninetales Theme Deck'], [2, 0, 'Evolving Skies 6 Booster Box Case'], [3, 0, 'Evolving Skies Booster Box'], [4, 0, 'CS2C: Evolving Skies Booster Box'], [5, 0, 'Evolving Skies Booster']];
  const o = (t, name, group, jp = false) => ({ t, name, group, jp, pic: true, code: '' });
  const { same, like } = pairs(items, [o(10, 'Burning Shadows Theme Deck - "Luminous Frost" [Alolan Ninetales]', 'SM - Burning Shadows'), o(11, 'Evolving Skies Booster Box', 'SWSH07: Evolving Skies')]);
  assert.equal(same.get(1)?.t, 10); assert.equal(same.get(3)?.t, 11); assert.equal(like.get(2)?.t, 11); assert.ok(!same.has(2) && !same.has(4) && !like.has(4) && !same.has(5) && !like.has(5));
});
