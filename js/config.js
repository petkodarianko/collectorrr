// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Jediné miesto s názvom aplikácie a autorom (názov je ešte v index.html a manifest.webmanifest).
export const APP = { name: 'Cardarian', scanner: 'Holodar', portfolio: 'Pullfolio', author: 'Darian', year: 2026, terms: 4, url: new URL('../', import.meta.url).href, contact: 'https://github.com/petkodarianko/collectorrr/issues' };

// Aplikácia beží len na oficiálnej adrese. Pri zmene domény ju sem pridaj, inak sa neotvorí.
export const OFFICIAL = 'https://petkodarianko.github.io/collectorrr/';
const HOSTS = [new URL(OFFICIAL).hostname, 'localhost', '127.0.0.1'], CLOUD = /^(cardarian|collectorrr)\.[\w-]+\.workers\.dev$/;
const here = typeof location !== 'undefined' ? location : null, cloud = !!here && (CLOUD.test(here.hostname) || (HOSTS.slice(1).includes(here.hostname) && /^(8787|8797)$/.test(here.port)));
// Server pre chat a upozornenia (server/worker.js). Prázdne = chat je skrytý. Na Cloudflare beží na tej istej adrese ako aplikácia.
export const SERVER = cloud ? here.origin : '';
if (here && (!(HOSTS.includes(here.hostname) || cloud) || window.top !== window.self)) {
  document.body.innerHTML = `<main style="padding:48px 24px;max-width:520px;margin:auto"><h1>${APP.name}</h1><p style="margin:12px 0 20px">Toto nie je oficiálna adresa aplikácie. © ${APP.year} ${APP.author}, všetky práva vyhradené.</p><a class="btn" target="_top" href="${OFFICIAL}">Otvoriť oficiálnu aplikáciu</a></main>`;
  throw new Error('Neoficiálna adresa');
}
