// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Profil: meno, e-mail a profilovka. Zostáva v telefóne, ostatní ho uvidia iba v tom, čo používateľ sám pošle.
import * as P from './portfolio.js';
import * as db from './store.js';
import { S, render } from './app.js';
import { $, esc, eur, karty, produkty, icon, toast, openSheet, head } from './ui.js';
import { AVATARS, avatarUrl } from './avatars.js';
import { T, LOCALE } from './i18n.js';

export const facePic = () => S.me.avatar === 'photo' && /^data:image\/(jpeg|png|webp);base64,/.test(S.me.photo ?? '') ? S.me.photo : avatarUrl(S.me.avatar);
export const myFace = (cls = '') => { const u = facePic(); return `<span class="face ${cls}" aria-hidden="true">${u ? `<img src="${esc(u)}" alt="">` : esc([...(S.me.name ?? '')][0]?.toUpperCase() ?? '') || icon('user')}</span>`; };
export const faceButton = () => `<button class="me-btn" data-act="profile" aria-label="${T`Môj profil`}">${myFace()}</button>`;
export const save = () => db.setKV('me', S.me);

// Štvorec zo stredu fotky, malý a len pre profil.
export async function squarePhoto(file, size = 320) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode(); const k = Math.min(im.naturalWidth, im.naturalHeight), c = Object.assign(document.createElement('canvas'), { width: size, height: size }), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, size, size);
    return c.toDataURL('image/jpeg', .86);
  } finally { URL.revokeObjectURL(url); }
}

export function profile() {
  S.sheet = null;
  const since = Math.min(...[...P.items.values()].map(i => i.addedAt)), own = S.me.avatar === 'photo', pic = own || S.me.photo;
  openSheet(`${head(T('Môj profil'))}
    <div class="me-top">${myFace('huge')}<div><b id="me-big">${esc(S.me.name) || T`Zberateľ`}</b><small>${P.items.size ? T`Zbieram od ${new Date(since).toLocaleDateString(LOCALE)}` : T`Zbierka je zatiaľ prázdna.`}</small></div></div>
    ${P.items.size ? `<div class="stats three"><div>${T`Karty`}<b>${P.count('card').toLocaleString(LOCALE)}</b></div><div>${T`Sealed`}<b>${P.count('product').toLocaleString(LOCALE)}</b></div><div>${T`Hodnota`}<b>${eur(P.value())}</b></div></div>` : ''}
    <h3 class="me-h">${T`Profilovka`}</h3>
    <div class="avatars" role="group" aria-label="${T`Profilovka`}">${AVATARS.map(a => `<button data-act="avatar" data-v="${a.id}" aria-pressed="${S.me.avatar === a.id}" aria-label="${esc(a.name)}"><img src="${esc(avatarUrl(a.id))}" alt=""></button>`).join('')}</div>
    <div class="btns me-pic"><label class="btn alt">${icon('camera')}${pic ? T`Iná fotka z galérie` : T`Vlastná fotka z galérie`}<input type="file" id="me-photo" accept="image/*" hidden></label>${!own && S.me.photo ? `<button class="btn alt" data-act="avatar" data-v="photo">${T`Použiť moju fotku`}</button>` : ''}${S.me.avatar ? `<button class="btn alt" data-act="avatar" data-v="">${T`Bez profilovky`}</button>` : ''}</div>
    <label class="l" for="me-name">${T`Meno alebo prezývka`}</label><input id="me-name" class="field" autocomplete="nickname" maxlength="40" value="${esc(S.me.name)}">
    <label class="l" for="me-email">${T`E-mail (nepovinný)`}</label><input id="me-email" class="field" type="email" inputmode="email" autocomplete="email" autocapitalize="off" maxlength="120" value="${esc(S.me.email)}">
    <p class="src">${T`Profil je uložený iba v tomto telefóne. Meno a profilovka sa objavia v príspevku, ktorý vytvoríš. E-mail sa priateľom pošle, iba keď to pri zdieľaní zapneš.`}</p>`);
}
// Prekreslí okno, ale nechá ho na tom istom mieste.
function again() { const y = $('sheet-body').scrollTop; profile(); $('sheet-body').scrollTop = y; render(); }

export const acts = {
  profile,
  async avatar(b) { S.me.avatar = b.dataset.v; await save(); again(); },
};
export async function change(t) {
  if (t.id !== 'me-photo' || !t.files[0]) return;
  try { S.me.photo = await squarePhoto(t.files[0]); S.me.avatar = 'photo'; await save(); again(); } catch (e) { console.warn(e); toast(T('Túto fotku sa nepodarilo otvoriť.')); }
  t.value = '';
}
