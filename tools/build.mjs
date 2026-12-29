// © 2026 Darian. Všetky práva vyhradené.
// Zostaví aplikáciu do dist/: spojený a zmenšený kód bez komentárov. Spúšťa sa sám pri nasadení na Cloudflare (npm run build).
import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'dist'), at = (...p) => join(ROOT, ...p);
const banner = { js: '/* © 2026 Darian. Všetky práva vyhradené. All rights reserved. */', css: '/* © 2026 Darian. Všetky práva vyhradené. */' };
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });

// Knižnice, databáza a písma sa kopírujú tak, ako sú.
for (const d of ['vendor', 'data', 'fonts', 'icons', 'feed']) await cp(at(d), join(OUT, d), { recursive: true });
for (const f of ['manifest.webmanifest', 'LICENSE']) await cp(at(f), join(OUT, f));
const common = { bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16'], legalComments: 'none', banner, charset: 'utf8', logLevel: 'warning' };
await build({ ...common, entryPoints: [at('js/app.js'), at('js/page-worker.js')], outdir: join(OUT, 'js'), external: ['../vendor/*'] });
await build({ ...common, bundle: false, format: undefined, entryPoints: [at('js/sealed.js')], outdir: join(OUT, 'js') });
await build({ ...common, entryPoints: [at('css/app.css')], outdir: join(OUT, 'css'), external: ['../fonts/*'] });
await writeFile(join(OUT, 'index.html'), (await readFile(at('index.html'), 'utf8')).replace(/<!--[\s\S]*?-->\s*/g, ''));

// Číslo verzie v sw.js je odtlačok všetkých súborov okrem denných cien, takže sa telefóny aktualizujú samy.
async function files(dir) { const out = []; for (const e of await readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); e.isDirectory() ? out.push(...await files(p)) : out.push(p); } return out.sort(); }
const hash = createHash('sha256');
for (const f of await files(OUT)) if (!relative(OUT, f).startsWith('feed')) hash.update(relative(OUT, f)).update(await readFile(f));
const sw = (await readFile(at('sw.js'), 'utf8')).replace(/'shell-\d+'/, `'shell-${hash.digest('hex').slice(0, 10)}'`).replace(/ 'js\/(?!app\.js|page-worker\.js|sealed\.js)[\w-]+\.js',?/g, '');
await writeFile(join(OUT, 'sw.tmp.js'), sw);
await build({ ...common, bundle: false, format: undefined, entryPoints: [join(OUT, 'sw.tmp.js')], outfile: join(OUT, 'sw.js') }); await rm(join(OUT, 'sw.tmp.js'));
await writeFile(join(OUT, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Robots-Tag: noai, noimageai\n`);
console.log('dist/ hotové:', (await files(OUT)).length, 'súborov');
