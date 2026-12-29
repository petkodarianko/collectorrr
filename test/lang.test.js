import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { WORDS } from '../js/lang.js';
const dir = new URL('../js/', import.meta.url), HOLE = /\{\d+\}/g;

// Kľúče z T`…${x}…`: výrazy v ${} sa nahradia za {0}, {1}. Vnorené šablóny sa spracujú samostatne.
function keys(src) {
  const out = [];
  const template = i => { // i = za úvodným ` ; vráti [text, koniec]
    let text = '', n = 0;
    for (;;) { const c = src[i]; if (c === '`') return [text, i + 1]; if (c === '\\') { text += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (c === '$' && src[i + 1] === '{') { text += `{${n++}}`; i = code(i + 2, true); } else { text += c; i++; } }
  };
  function code(i, inner) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "'" || c === '"') { let j = i + 1; while (src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1; if (/\bT\($/.test(src.slice(i - 3, i))) out.push(src.slice(i + 1, j)); i = j + 1; }
      else if (c === '`') { const tag = /\bT$/.test(src.slice(i - 2, i)); const [t, e] = template(i + 1); if (tag) out.push(t); i = e; }
      else if (c === '/' && src[i + 1] === '/') i = src.indexOf('\n', i); else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i) + 2;
      else if (c === '/' && /[(,=:[!&|?{};\n]\s*$/.test(src.slice(Math.max(0, i - 3), i))) { let j = i + 1, set = false; while (src[j] !== '/' || set) { if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false; j++; } i = j + 1; }
      else if (inner && c === '}' && !depth) return i + 1; else { if (c === '{') depth++; if (c === '}') depth--; i++; }
    }
    return i;
  }
  code(0); return out;
}
test('každý text má český a anglický preklad s rovnakými miestami na hodnoty', () => {
  let n = 0;
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'lang.js' && f !== 'i18n.js')) for (const k of keys(readFileSync(new URL(f, dir), 'utf8')).map(k => k.trim()).filter(Boolean)) {
    n++; const w = WORDS[k]; assert.ok(w, `${f}: chýba „${k}“`); assert.equal(w.length, 2, k);
    for (const t of w) assert.deepEqual([...t.matchAll(HOLE)].map(String).sort(), [...k.matchAll(HOLE)].map(String).sort(), k);
  }
  assert.ok(n > 350, `nájdených len ${n} textov`);
});
test('v kóde nezostal slovenský text bez prekladu', () => {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js') && !['lang.js', 'legal.js', 'i18n.js', 'config.js'].includes(f))) {
    const src = readFileSync(new URL(f, dir), 'utf8').replace(/console\.\w+\([^)]*\)/g, '').replace(/^\s*\/\/.*$|\/\*[\s\S]*?\*\/|\s\/\/ .*$/gm, '');
    for (const m of src.matchAll(/>([^<>`${}]*[áäčďéíľĺňóôŕšťúýž][^<>`${}]*)</gi)) assert.fail(`${f}: „${m[1]}“`);
  }
});
test('texty v index.html majú preklad', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>|<noscript>[\s\S]*?<\/noscript>|<!--[\s\S]*?-->/g, ''), body = html.slice(html.indexOf('<body'));
  for (const m of [...body.matchAll(/>([^<]*[a-zá-ž]{2}[^<]*)</gi), ...body.matchAll(/(?:aria-label|placeholder)="([^"]*[a-zá-ž]{2}[^"]*)"/gi)]) assert.ok(WORDS[m[1].trim()], m[1]);
});
