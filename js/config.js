// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Jediné miesto s názvom aplikácie a autorom (názov je ešte v index.html a manifest.webmanifest).
export const APP = { name: 'Cardarian', scanner: 'Holodar', portfolio: 'Pullfolio', author: 'Darian', year: 2026, terms: 2, url: new URL('../', import.meta.url).href, contact: 'https://github.com/petkodarianko/collectorrr/issues' };

// Aplikácia beží len na oficiálnej adrese. Pri zmene domény ju sem pridaj, inak sa neotvorí.
export const OFFICIAL = 'https://petkodarianko.github.io/collectorrr/';
const HOSTS = [new URL(OFFICIAL).hostname, 'localhost', '127.0.0.1'];
if (typeof location !== 'undefined' && (!HOSTS.includes(location.hostname) || window.top !== window.self)) {
  document.body.innerHTML = `<main style="padding:48px 24px;max-width:520px;margin:auto"><h1>${APP.name}</h1><p style="margin:12px 0 20px">Toto nie je oficiálna adresa aplikácie. © ${APP.year} ${APP.author}, všetky práva vyhradené.</p><a class="btn" target="_top" href="${OFFICIAL}">Otvoriť oficiálnu aplikáciu</a></main>`;
  throw new Error('Neoficiálna adresa');
}
