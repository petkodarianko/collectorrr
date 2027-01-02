// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Hlášky a popisy do príspevkov v troch jazykoch. Jazyk príspevku sa volí nezávisle od jazyka aplikácie.
// {n} je meno z karty. Oficiálne slogany a názvy filmov sem nepatria, sú to ochranné známky.
import { WORDS } from './lang.js';
export const POST_LANGS = { sk: 'SK', cs: 'CZ', en: 'EN' };
const LOC = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-IE' }, COL = { sk: 0, cs: 1, en: 2 };
const LINES = {
  new: [
    ['Môj nový hit!', 'Můj nový hit!', 'My new hit!'],
    ['Nový hitík do zbierky!', 'Nový hitík do sbírky!', 'New hit for the collection!'],
    ['Objavil sa divoký {n}!', 'Objevil se divoký {n}!', 'A wild {n} appeared!'],
    ['Nový úlovok!', 'Nový úlovek!', 'New pull!'],
    ['Hit rovno z balíčka!', 'Hit rovnou z balíčku!', 'Straight from the pack!'],
    ['{n} je v mojom tíme!', '{n} je v mém týmu!', '{n} joined my team!'],
    ['Kritický zásah!', 'Kritický zásah!', 'Critical hit!'],
    ['Mám ho!', 'Mám ho!', 'Got it!'],
    ['Tak toto je šťastie!', 'Tak tomu říkám štěstí!', 'Now that is luck!'],
  ],
  mine: [
    ['Pýcha zbierky', 'Pýcha sbírky', 'Pride of the collection'],
    ['Môj parťák {n}', 'Můj parťák {n}', 'My partner {n}'],
    ['Poklad trénera', 'Poklad trenéra', 'Trainer’s treasure'],
    ['Legenda môjho albumu', 'Legenda mého alba', 'Legend of my album'],
    ['Level 100!', 'Level 100!', 'Level 100!'],
    ['V mojej zbierke', 'V mé sbírce', 'In my collection'],
  ],
  trade: [
    ['Na výmenu', 'Na výměnu', 'For trade'],
    ['Hľadá nového trénera', 'Hledá nového trenéra', 'Looking for a new trainer'],
    ['Kto mení?', 'Kdo mění?', 'Who wants to trade?'],
  ],
  want: [
    ['Toto hľadám', 'Tohle hledám', 'Looking for this'],
    ['Posledný chýbajúci kúsok', 'Poslední chybějící kousek', 'The missing piece'],
    ['Lov pokračuje!', 'Lov pokračuje!', 'The hunt continues!'],
    ['Kde sa skrývaš, {n}?', 'Kde se schováváš, {n}?', 'Where are you hiding, {n}?'],
  ],
  box: [
    ['Nový hitík do zbierky!', 'Nový hitík do sbírky!', 'New hit for the collection!'],
    ['Otvoriť, či nechať?', 'Otevřít, nebo nechat?', 'Rip it or keep it?'],
    ['Čo sa skrýva vnútri?', 'Co se skrývá uvnitř?', 'What is hiding inside?'],
    ['Nový kúsok do vitríny', 'Nový kousek do vitríny', 'New one for the shelf'],
    ['Zapečatený poklad', 'Zapečetěný poklad', 'Sealed treasure'],
  ],
};
const SMALL = { rarity: ['Vzácnosť', 'Vzácnost', 'Rarity'], since: ['V zbierke od', 'Ve sbírce od', 'Collected since'], sealed: ['Zapečatené', 'Zapečetěné', 'Sealed'] };
// „Pikachu ex“ a „Umbreon VMAX“ sa v hláške volá len menom, inak by sa nezmestila.
export const nick = name => String(name).replace(/\s*[-–]?\s*(?:\b(?:ex|gx|v|vmax|vstar|v-union|break|lv\.?\s?x|prime|legend|star)\b|δ|☆).*$/i, '').trim() || String(name);
// Poradie skupín podľa toho, čo sa s kartou deje. Vráti [{ id, text }].
export function lines(kind, lang, name, box = false) {
  const n = nick(name), groups = box ? { new: ['box'], mine: ['box', 'mine'], trade: ['trade'], want: ['want'] }[kind] : { new: ['new', 'mine'], mine: ['mine', 'new'], trade: ['trade', 'mine'], want: ['want'] }[kind];
  return groups.flatMap(g => LINES[g].map((l, i) => ({ id: `${g}${i}`, raw: l[COL[lang]] }))).filter(l => !box && n.length <= 14 || !l.raw.includes('{n}')).map(l => ({ id: l.id, text: l.raw.replace('{n}', () => n) }));
}
export const small = (key, lang) => SMALL[key][COL[lang]];
export const money = (n, lang) => new Intl.NumberFormat(LOC[lang], { style: 'currency', currency: 'EUR' }).format(n);
export const day = (t, lang) => new Date(t).toLocaleDateString(LOC[lang]);
export const word = (sk, lang) => lang === 'sk' ? sk : WORDS[sk]?.[COL[lang] - 1] ?? sk;
export const ALL = { LINES, SMALL };
