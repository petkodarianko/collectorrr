// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Päť šablón príspevku na Instagram. Všetko okolo karty je vlastná kresba, bez postáv a loga z hry.
// make(p, W, H) pripraví nehybné vrstvy a vráti (ctx, t) => nakreslí okamih t (0 až 1). Obrázok je okamih STILL.
//   p: { title, name, line, price, qty, note, types, box, pic, others: [obrázok], me: { name, pic }, app }
import { T } from './i18n.js';
import { APP } from './config.js';

export const SIZES = { story: [1080, 1920], post: [1080, 1350] };
export const STILL = .62, SECONDS = 6;
const INK = '#10131f', FOIL = ['#7ff0cf', '#7cc4ff', '#b79bff', '#ff9fc0', '#ffd98a'];
const UI = 'Onest, sans-serif', FAT = '"Titan One", Onest, sans-serif', PIX = '"Jersey 15", Onest, monospace';
export const loadFonts = () => Promise.all([`700 40px Onest`, `400 40px "Titan One"`, `400 40px "Jersey 15"`].map(f => document.fonts.load(f, 'Aľščť 0€').catch(() => {})));

/* ---------- pomôcky ---------- */
const layer = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => 1 - (1 - clamp(k)) ** 3, part = (t, a, b) => ease((t - a) / (b - a));
const back = k => { k = clamp(k); const c = 1.5; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };   // mierny prekmit
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const grad = (x, a, b, c, d, cols) => { const g = x.createLinearGradient(a, b, c, d); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
const glow = (x, cx, cy, r, c0, c1 = 'transparent') => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
const fade = hex => hex + '00';
function star(x, cx, cy, r, k = .22, n = 4) { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }
// Text, ktorý sa vždy zmestí: najprv sa zmenší, potom skráti.
function text(x, s, cx, y, { size, max, font = UI, weight = 700, fill = '#fff', align = 'center', min = .55, stroke, sw = 0, track = 0 }) {
  s = String(s ?? ''); let z = size; x.textAlign = align; x.textBaseline = 'alphabetic'; x.letterSpacing = `${track}px`;
  const set = () => { x.font = `${weight} ${z}px ${font}`; }; set();
  while (x.measureText(s).width > max && z > size * min) { z -= 2; set(); }
  if (x.measureText(s).width > max) { while (s.length > 2 && x.measureText(`${s}…`).width > max) s = s.slice(0, -1).trimEnd(); s += '…'; }
  if (stroke) { x.lineJoin = 'round'; x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(s, cx, y); }
  x.fillStyle = fill; x.fillText(s, cx, y); const w = x.measureText(s).width; x.letterSpacing = '0px'; return { w, z };
}
const lines = (x, s, max) => { const out = []; let l = ''; for (const w of String(s).split(' ')) { const n = l ? `${l} ${w}` : w; if (l && x.measureText(n).width > max) { out.push(l); l = w; } else l = n; } return l ? [...out, l] : out; };
function cover(x, im, a, b, w, h) { const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, a, b, w, h); }
function contain(x, im, a, b, w, h) { const k = Math.min(w / im.width, h / im.height); x.drawImage(im, a + (w - im.width * k) / 2, b + (h - im.height * k) / 2, im.width * k, im.height * k); }
// Karta (63 : 88) alebo krabica (1 : 1) ako hotový obrázok so zaoblenými rohmi.
export const ratio = p => p.box ? 1 : 88 / 63;
function cardPic(p, w) {
  const h = Math.round(w * ratio(p));
  return layer(w, h, x => {
    rr(x, 0, 0, w, h, p.box ? w * .07 : w * .045); x.clip(); x.fillStyle = p.box ? '#fff' : '#e8eaf0'; x.fillRect(0, 0, w, h);
    if (p.pic) p.box ? contain(x, p.pic, w * .05, h * .05, w * .9, h * .9) : cover(x, p.pic, 0, 0, w, h);
    else { x.fillStyle = grad(x, 0, 0, w, h, FOIL); x.fillRect(0, 0, w, h); x.font = `750 ${w * .1}px ${UI}`; lines(x, p.name, w * .8).slice(0, 5).forEach((l, i, a) => text(x, l, w / 2, h / 2 + (i - (a.length - 1) / 2) * w * .13, { size: w * .1, max: w * .86, fill: INK })); }
  });
}
// Pohyblivý odlesk fólie. k: 0 až 1 je poloha pruhu.
function shine(x, w, h, r, k, power = .5) {
  x.save(); rr(x, 0, 0, w, h, r); x.clip(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = power;
  const c = (k * 2.4 - .7) * w, g = x.createLinearGradient(c - w * .55, 0, c + w * .55, h * .5);
  ['#ffffff00', '#7ff0cf', '#7cc4ff', '#ffffff', '#b79bff', '#ff9fc0', '#ffffff00'].forEach((q, i, a) => g.addColorStop(i / (a.length - 1), q)); x.fillStyle = g; x.fillRect(0, 0, w, h); x.restore();
}
// Karta s rámikom a tieňom ako jeden hotový obrázok. Rozmazaný tieň je drahý, preto sa kreslí len raz, nie v každom okamihu videa.
function lifted(pic, { m = 0, fill, r, blur, dy, color }) {
  const w = pic.width, h = pic.height, pad = Math.ceil(blur * 1.5 + dy + m), c = layer(w + pad * 2, h + pad * 2, x => {
    x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetY = dy; rr(x, pad - m, pad - m, w + m * 2, h + m * 2, r ?? w * .045 + m); x.fillStyle = fill ?? '#000'; x.fill(); x.shadowColor = 'transparent'; x.drawImage(pic, pad, pad);
  });
  return x => x.drawImage(c, -w / 2 - pad, -h / 2 - pad);
}
// Podpis dole: profilovka, meno a názov appky.
function sign(x, p, cx, y, { fill = '#fff', soft = '#ffffffb8', font = UI, ring = '#fff', s = 1 } = {}) {
  const has = p.me?.name || p.me?.pic, r = 40 * s, name = p.me?.name || p.app; x.font = `700 ${36 * s}px ${font}`; x.letterSpacing = '0px';
  const w1 = Math.min(560 * s, x.measureText(name).width), w = (has && p.me.pic ? r * 2 + 20 * s : 0) + Math.max(w1, 200 * s); let a = cx - w / 2;
  if (!has) return text(x, p.app, cx, y + 12 * s, { size: 40 * s, max: 600, fill, font });
  if (p.me.pic) { x.save(); x.beginPath(); x.arc(a + r, y, r, 0, 7); x.fillStyle = ring; x.fill(); x.beginPath(); x.arc(a + r, y, r - 4 * s, 0, 7); x.clip(); cover(x, p.me.pic, a, y - r, r * 2, r * 2); x.restore(); a += r * 2 + 20 * s; }
  text(x, name, a, y - 3 * s, { size: 36 * s, max: 560 * s, align: 'left', fill, font }); text(x, p.app, a, y + 32 * s, { size: 25 * s, max: 400, align: 'left', fill: soft, weight: 500, font });
}
// Miesto na obsah: v story zakrýva Instagram vrch a spodok svojimi tlačidlami.
const zone = (W, H) => H > 1600 ? { top: 250, bottom: H - 300 } : { top: 76, bottom: H - 70 };

/* ---------- 1. Holo ---------- */
function holo(p, W, H) {
  const z = zone(W, H), story = H > 1600, cw = p.box ? (story ? 740 : 580) : story ? 600 : 512, card = cardPic(p, cw), ch = card.height, cy = z.top + (story ? 150 : 172) + ch / 2;
  const bg = layer(W, H, x => {
    x.fillStyle = '#080a12'; x.fillRect(0, 0, W, H);
    for (const [a, b, r, c] of [[.1, .2, .75, '#2340e8'], [.95, .3, .7, '#8a3fe0'], [.15, .8, .7, '#0fae8c'], [.95, .85, .75, '#e0457f'], [.5, .5, .5, '#3d5cff']]) glow(x, W * a, H * b, W * r, c + 'a0', fade(c));
    x.globalAlpha = .1; x.strokeStyle = '#fff'; x.lineWidth = 2; for (let i = -H; i < W; i += 46) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H * .6, 0); x.stroke(); } x.globalAlpha = 1;
  });
  const up = lifted(card, { m: 11, blur: 90, dy: 44, color: '#000b' });
  const q = rnd(7), dots = Array.from({ length: 46 }, () => ({ x: q() * W, y: q() * H, r: 5 + q() * 26, s: q() * 6.3, c: ['#fff', ...FOIL][Math.floor(q() * 6)] }));
  return (x, t) => {
    x.drawImage(bg, 0, 0, W, H);
    for (const d of dots) { x.globalAlpha = .25 + .75 * Math.abs(Math.sin(d.s + t * 9)); x.fillStyle = d.c; star(x, d.x, d.y, d.r, .16); } x.globalAlpha = 1;
    const k = back(part(t, 0, .2) * 1), tilt = -.07 + Math.sin(t * 6.3) * .025;
    glow(x, W / 2, cy, cw * 1.05, '#b79bff88', '#b79bff00');
    x.save(); x.translate(W / 2, cy + (1 - k) * H * .5); x.rotate(tilt + (1 - k) * .5);
    const m = 11; up(x); rr(x, -cw / 2 - m, -ch / 2 - m, cw + 2 * m, ch + 2 * m, cw * .045 + m); const s = Math.sin(t * 6.3) * 200; x.fillStyle = grad(x, -cw / 2 + s, -ch / 2, cw / 2 + s, ch / 2, FOIL); x.fill();
    x.translate(-cw / 2, -ch / 2); x.drawImage(card, 0, 0); shine(x, cw, ch, cw * .045, (t * 1.5 + .1) % 1, .62); x.restore();
    const a = part(t, .1, .26); x.globalAlpha = a;
    text(x, p.title, W / 2, z.top + (story ? 70 : 84) - (1 - a) * 40, { size: 92, max: W - 140, weight: 800, fill: grad(x, 160, 0, W - 160, 0, FOIL), track: -2 });
    const b = part(t, .2, .36), y = cy + ch / 2 + (story ? 112 : 92); x.globalAlpha = b;
    text(x, p.name, W / 2, y, { size: story ? 74 : 60, max: W - 130, weight: 800, track: -1.5 });
    text(x, p.line, W / 2, y + (story ? 54 : 44), { size: story ? 36 : 31, max: W - 130, weight: 500, fill: '#ffffffc4' });
    if (p.price) { const s2 = back(part(t, .3, .46)), py = story ? y + 134 : cy - ch / 2 + 40, px = story ? W / 2 : W / 2 + cw / 2 + 60; x.save(); x.translate(px, py); x.scale(s2, s2); if (!story) x.rotate(.1); x.font = `800 ${story ? 62 : 50}px ${UI}`; const w = x.measureText(p.price).width + 76, h = story ? 100 : 84; rr(x, -w / 2, -h / 2, w, h, h / 2); x.fillStyle = grad(x, -w / 2, 0, w / 2, 0, FOIL); x.fill(); text(x, p.price, 0, story ? 21 : 17, { size: story ? 62 : 50, max: 600, weight: 800, fill: INK }); x.restore(); }
    x.globalAlpha = 1; sign(x, p, W / 2, story ? H - 266 : H - 84, { s: story ? 1 : .86 });
  };
}

/* ---------- 2. Z balíčka ---------- */
function pack(p, W, H) {
  const z = zone(W, H), story = H > 1600, cw = p.box ? (story ? 700 : 540) : story ? 600 : 452, card = cardPic(p, cw), ch = card.height, pw = story ? 820 : 640, packY = story ? H - 660 : H - 440, cy = z.top + (story ? 210 : 158) + ch / 2;
  const bg = layer(W, H, x => {
    x.fillStyle = grad(x, 0, 0, 0, H, ['#ffcf3f', '#ff8a3d', '#ff4f81']); x.fillRect(0, 0, W, H);
    glow(x, W / 2, cy, W * .9, '#fff6c8', '#fff6c800');
  });
  const rays = layer(H * 2, H * 2, x => { x.translate(H, H); x.fillStyle = '#ffffff30'; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, H * .98, i * Math.PI / 9, i * Math.PI / 9 + Math.PI / 18); x.fill(); } });
  const up = lifted(card, { m: 9, fill: '#fff', blur: 60, dy: 30, color: '#7a1a3a99' });
  const foil = layer(pw + 40, H - packY + 260, x => {   // roztrhnutý obal
    const w = pw, a = 20; x.beginPath(); x.moveTo(a, 90); const q = rnd(11); for (let i = 1; i <= 14; i++) x.lineTo(a + w * i / 14, (i % 2 ? 24 : 92) + q() * 30); x.lineTo(a + w, H); x.lineTo(a, H); x.closePath(); x.fillStyle = grad(x, a, 0, a + w, 500, ['#3d5cff', '#2340e8', '#1b2a8f']); x.fill(); x.save(); x.clip();
    x.globalAlpha = .9; x.fillStyle = '#5fe3c0'; x.beginPath(); x.moveTo(a, 230); x.lineTo(a + w, 50); x.lineTo(a + w, 150); x.lineTo(a, 330); x.fill(); x.fillStyle = '#ff8fb8'; x.beginPath(); x.moveTo(a, 350); x.lineTo(a + w, 170); x.lineTo(a + w, 205); x.lineTo(a, 385); x.fill();
    x.globalAlpha = .22; x.fillStyle = '#fff'; for (const k of [.08, .3, .74, .93]) x.fillRect(a + w * k, 0, w * .018 + 8, H); x.globalAlpha = .28; x.fillStyle = '#0a1250'; x.fillRect(a, 0, w * .05, H); x.fillRect(a + w * .95, 0, w * .05, H); x.restore();
  });
  const foilUp = layer(foil.width + 180, foil.height + 90, x => { x.shadowColor = '#5a0f2e88'; x.shadowBlur = 50; x.shadowOffsetY = -10; x.drawImage(foil, 90, 90); });
  const plate = layer(W, (story ? 184 : 150) + 120, (x, h = story ? 184 : 150) => { rr(x, 65, 60, W - 130, h, 40); x.fillStyle = '#fff'; x.shadowColor = '#0a125066'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fill(); });
  const q = rnd(21), bits = Array.from({ length: 34 }, () => ({ a: -Math.PI * (.05 + q() * .9), v: 260 + q() * 900, s: 14 + q() * 26, r: q() * 6, c: ['#2340e8', '#5fe3c0', '#ffffff', '#ff8fb8', '#ffe27a'][Math.floor(q() * 5)] }));
  return (x, t) => {
    x.drawImage(bg, 0, 0); x.save(); x.translate(W / 2, cy); x.rotate(t * .5); x.drawImage(rays, -H, -H); x.restore();
    const k = back(part(t, .08, .3)), shake = t < .08 ? Math.sin(t * 260) * 10 : 0, y = packY + 260 - k * (packY + 260 - cy);
    const fly = part(t, .1, .6); for (const b of bits) { x.save(); x.translate(W / 2 + Math.cos(b.a) * b.v * fly, packY + 40 + Math.sin(b.a) * b.v * 1.25 * fly + fly * fly * 190); x.rotate(b.r + t * 7); x.globalAlpha = t < .1 ? 0 : 1; x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 3.4, b.s, b.s / 1.7); x.restore(); } x.globalAlpha = 1;
    x.save(); x.translate(W / 2, y); x.rotate(.055 + Math.sin(t * 6.3) * .02); up(x); x.translate(-cw / 2, -ch / 2); shine(x, cw, ch, cw * .045, (t * 1.4 + .2) % 1, .45); x.restore();
    x.drawImage(foilUp, W / 2 - pw / 2 - 20 - 90 + shake, packY - 90);
    const a = back(part(t, .22, .36)); x.save(); x.translate(W / 2, z.top + (story ? 96 : 74)); x.rotate(-.045); x.scale(a, a); text(x, p.title, 0, 26, { size: story ? 128 : 104, max: W - 130, font: FAT, weight: 400, stroke: '#1b2a8f', sw: 30, fill: '#fff' }); x.restore();
    const b = part(t, .3, .44), by = packY + (story ? 160 : 140), bh = story ? 184 : 150, bw = W - 130; x.save(); x.globalAlpha = b; x.translate(0, (1 - b) * 60); x.drawImage(plate, 0, by - 60);
    const pr = p.price ? 330 : 0; text(x, p.name, 108, by + bh * .46, { size: story ? 64 : 52, max: bw - 86 - pr, font: FAT, weight: 400, align: 'left', fill: INK }); text(x, p.line, 108, by + bh * .77, { size: story ? 35 : 30, max: bw - 86 - pr, align: 'left', weight: 500, fill: '#5a6172' });
    if (p.price) text(x, p.price, 65 + bw - 42, by + bh * .62, { size: story ? 66 : 54, max: pr - 10, font: FAT, weight: 400, align: 'right', fill: '#e02f63' }); x.restore();
    sign(x, p, W / 2, story ? H - 232 : H - 76, { s: story ? 1 : .86 });
  };
}

/* ---------- 3. Karta v karte ---------- */
const ELEMENT = { Fire: ['#ff7a3d', '#d92b1f', 'fire'], Water: ['#5cc4ff', '#1e62d8', 'water'], Grass: ['#8fdc6a', '#1f8f4d', 'leaf'], Lightning: ['#ffe04a', '#f2a100', 'bolt'], Psychic: ['#d79bff', '#7a35c9', 'eye'], Fighting: ['#e8a566', '#9c4a1f', 'peak'], Darkness: ['#5f6f8f', '#151a2e', 'moon'], Metal: ['#c9d3de', '#66758a', 'hex'], Fairy: ['#ffb3dc', '#e0559f', 'heart'], Dragon: ['#f2c14a', '#2c6f5c', 'claw'], Colorless: ['#f1ead9', '#a89b82', 'star'] };
function symbol(x, kind, r) { // vlastné znaky živlov v kruhu s polomerom r
  x.save(); x.scale(r / 50, r / 50); x.beginPath();
  if (kind === 'fire') { x.moveTo(2, -44); x.bezierCurveTo(8, -22, 34, -12, 30, 14); x.bezierCurveTo(28, 34, 14, 44, 0, 44); x.bezierCurveTo(-18, 44, -32, 32, -30, 12); x.bezierCurveTo(-29, 0, -20, -6, -18, -18); x.bezierCurveTo(-10, -12, -8, -6, -7, 2); x.bezierCurveTo(2, -10, 4, -26, 2, -44); x.fill(); x.beginPath(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .55; x.moveTo(3, 2); x.bezierCurveTo(6, 14, 15, 17, 13, 28); x.bezierCurveTo(11, 42, -13, 42, -14, 27); x.bezierCurveTo(-13, 17, 0, 14, 3, 2); x.fill(); }
  else if (kind === 'water') { x.moveTo(0, -44); x.bezierCurveTo(16, -18, 30, -2, 30, 15); x.arc(0, 15, 30, 0, Math.PI); x.bezierCurveTo(-30, -2, -16, -18, 0, -44); x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .55; x.beginPath(); x.arc(-8, 18, 13, 1.2, 3.4); x.lineWidth = 7; x.lineCap = 'round'; x.stroke(); }
  else if (kind === 'leaf') { x.moveTo(-34, 36); x.bezierCurveTo(-46, -18, -4, -44, 40, -38); x.bezierCurveTo(44, 8, 18, 46, -24, 32); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .6; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(-30, 34); x.quadraticCurveTo(-8, 0, 20, -18); x.stroke(); }
  else if (kind === 'bolt') { x.moveTo(12, -46); x.lineTo(-28, 8); x.lineTo(-4, 8); x.lineTo(-12, 46); x.lineTo(30, -12); x.lineTo(5, -12); x.closePath(); x.fill(); }
  else if (kind === 'eye') { x.moveTo(-44, 0); x.quadraticCurveTo(0, -46, 44, 0); x.quadraticCurveTo(0, 46, -44, 0); x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .7; x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); }
  else if (kind === 'peak') { x.moveTo(-44, 34); x.lineTo(-12, -24); x.lineTo(2, -2); x.lineTo(14, -38); x.lineTo(44, 34); x.closePath(); x.fill(); }
  else if (kind === 'moon') { x.arc(0, 0, 40, .6, 5.1); x.quadraticCurveTo(-18, 2, 33, 22.6); x.fill(); }
  else if (kind === 'hex') { for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * Math.PI / 3) * 42, Math.sin(i * Math.PI / 3) * 42); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .7; x.beginPath(); x.arc(0, 0, 16, 0, 7); x.fill(); }
  else if (kind === 'heart') { x.moveTo(0, 40); x.bezierCurveTo(-60, -4, -34, -46, 0, -18); x.bezierCurveTo(34, -46, 60, -4, 0, 40); x.fill(); }
  else if (kind === 'claw') for (const a of [-22, 0, 22]) { x.beginPath(); x.moveTo(a + 12, -42); x.quadraticCurveTo(a + 10, 6, a - 14, 42); x.quadraticCurveTo(a - 4, 0, a - 2, -36); x.closePath(); x.fill(); }
  else star(x, 0, 0, 46, .45, 5);
  x.restore();
}
const symbolPic = (kind, r, color) => layer(r * 2, r * 2, x => { x.translate(r, r); x.fillStyle = x.strokeStyle = color; symbol(x, kind, r * .92); });
function frame(p, W, H) {
  const z = zone(W, H), story = H > 1600, [c1, c2, kind] = ELEMENT[p.types?.[0]] ?? ELEMENT[p.box ? 'Dragon' : 'Colorless'], dark = ['Darkness', 'Psychic', 'Water', 'Fire', 'Dragon'].includes(p.types?.[0]) || p.box;
  const fx = 62, fy = story ? 228 : 52, fw = W - 124, fh = (story ? H - 262 : H - 52) - fy, ih = story ? 790 : 690, iy = fy + 138, cw = Math.round(p.box ? ih - 90 : Math.min((ih - 56) * 63 / 88, fw - 200)), card = cardPic(p, cw), ch = card.height;
  const sym = symbolPic(kind, 34, '#fff'), big = symbolPic(kind, 150, '#ffffff'), back1 = layer(W, H, x => {
    x.fillStyle = grad(x, 0, 0, W, H, [c1, c2]); x.fillRect(0, 0, W, H); x.globalAlpha = .13; for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) { x.save(); x.translate(i * 270 + (j % 2 ? 135 : 0), j * 235 + 30); x.rotate(-.25); x.drawImage(big, -75, -75, 150, 150); x.restore(); } x.globalAlpha = 1;
  }), body = layer(W, H, x => {
    x.save(); x.shadowColor = '#0008'; x.shadowBlur = 70; x.shadowOffsetY = 30; rr(x, fx, fy, fw, fh, 54); x.fillStyle = grad(x, fx, fy, fx + fw, fy + fh, ['#f6f8fc', '#aab3c4', '#eef1f7', '#9aa4b8', '#f6f8fc']); x.fill(); x.restore();
    rr(x, fx + 22, fy + 22, fw - 44, fh - 44, 36); x.fillStyle = grad(x, 0, fy, 0, fy + fh, [c1, c2]); x.fill(); x.fillStyle = '#fff'; x.globalAlpha = .9; rr(x, fx + 22, iy + ih + 26, fw - 44, fh - (iy - fy) - ih - 48, [0, 0, 36, 36]); x.fill(); x.globalAlpha = 1;
    x.save(); rr(x, fx + 50, iy, fw - 100, ih, 22); x.clip(); x.fillStyle = grad(x, 0, iy, 0, iy + ih, [c2, '#10131f']); x.fillRect(fx, iy, fw, ih); glow(x, W / 2, iy + ih / 2, ih * .75, c1 + 'ee', fade(c1));
    x.translate(W / 2, iy + ih / 2); x.fillStyle = '#ffffff24'; for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, W, i * Math.PI / 12, i * Math.PI / 12 + .1); x.fill(); } x.restore();
    rr(x, fx + 50, iy, fw - 100, ih, 22); x.lineWidth = 10; x.strokeStyle = grad(x, fx, iy, fx + fw, iy + ih, ['#fff', '#8e99ad', '#fff']); x.stroke();
  });
  const up = lifted(card, { r: cw * .045, blur: 50, dy: 24, color: '#000a' });
  const rows = [p.line && [p.line, ''], p.rarity && [T('Vzácnosť'), p.rarity], p.note && p.note].filter(Boolean).slice(0, story ? 3 : 2);
  return (x, t) => {
    x.drawImage(back1, 0, 0); const k = part(t, 0, .18); x.save(); x.translate(W / 2, H / 2); x.scale(.86 + .14 * k, .86 + .14 * k); x.globalAlpha = k; x.translate(-W / 2, -H / 2); x.drawImage(body, 0, 0);
    const ink = dark ? '#fff' : INK; text(x, p.name, fx + 56, fy + 104, { size: 62, max: fw - 380, weight: 800, align: 'left', fill: ink, track: -1 });
    x.beginPath(); x.arc(fx + fw - 90, fy + 82, 36, 0, 7); x.fillStyle = dark ? '#ffffff33' : '#10131f'; x.fill(); x.drawImage(sym, fx + fw - 90 - 25, fy + 82 - 25, 50, 50);
    if (p.price) text(x, p.price, fx + fw - 144, fy + 102, { size: 54, max: 240, weight: 800, align: 'right', fill: ink, track: -1 });
    x.globalAlpha = 1; const j = back(part(t, .14, .34)); x.save(); x.translate(W / 2, iy + ih / 2 + Math.sin(t * 12.6) * 6); x.rotate((1 - j) * 3); x.scale(j, j); up(x); x.translate(-cw / 2, -ch / 2); shine(x, cw, ch, cw * .045, (t * 1.5) % 1, .4); x.restore();
    const r = part(t, .3, .45); x.globalAlpha = r; const y0 = iy + ih + 26; x.save(); x.translate(W / 2, y0); x.rotate(-.018); x.font = `400 58px ${FAT}`; const tw = Math.min(fw - 160, x.measureText(p.title).width + 90); rr(x, -tw / 2, -48, tw, 96, 24); x.fillStyle = INK; x.fill(); text(x, p.title, 0, 21, { size: 58, max: tw - 60, font: FAT, weight: 400, fill: '#ffe27a' }); x.restore();
    const gap = story ? 82 : 62, y1 = y0 + (story ? 132 : 108); rows.forEach(([a, b], i) => { const y = y1 + i * gap, sz = story ? 40 : 34; x.globalAlpha = part(t, .36 + i * .05, .5 + i * .05); text(x, a, fx + 66, y, { size: sz, max: b ? 360 : fw - 132, align: 'left', weight: b ? 500 : 700, fill: b ? '#5a6172' : INK }); if (b) text(x, b, fx + fw - 66, y, { size: sz, max: fw - 460, align: 'right', weight: 700, fill: INK }); x.fillStyle = '#10131f22'; if (i < rows.length - 1) x.fillRect(fx + 66, y + gap * .36, fw - 132, 2); });
    x.globalAlpha = 1; x.restore(); sign(x, p, W / 2, fy + fh - (story ? 90 : 74), { fill: INK, soft: '#5a6172', ring: c2, s: story ? .95 : .8 });
  };
}

/* ---------- 4. Retro ---------- */
function retro(p, W, H) {
  const z = zone(W, H), story = H > 1600, U = 9, w = Math.ceil(W / U), h = Math.ceil(H / U), G = ['#e9f7b8', '#b5d96a', '#5f9f4a', '#1f4a38'], ground = story ? Math.round(h * .615) : Math.round(h * .6);
  const pix = layer(w, h, x => {   // krajina po štvorčekoch
    const q = rnd(5), R = (c, a, b, d, e) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.round(d), Math.round(e)); };
    R(G[0], 0, 0, w, h); for (let y = 0; y < ground; y += 2) if (y > ground * .55) for (let i = y % 4; i < w; i += 4) R(G[1], i, y, 1, 1);
    const cloud = (a, b) => { R('#fff', a + 4, b, 12, 3); R('#fff', a, b + 3, 22, 4); R('#fff', a + 9, b - 3, 7, 3); R(G[1], a + 2, b + 7, 18, 1); }; cloud(8, story ? 44 : 20); cloud(88, story ? 58 : 34); cloud(66, story ? 30 : 9);
    for (let i = -2; i < w; i += 15) { const k = 12 + Math.floor(q() * 9); for (let r = 0; r < k; r++) R(G[2], i + (k - r) / 2.2, ground - k + r, r * .95 + 2, 1); }
    R(G[1], 0, ground, w, h); for (let i = 0; i < 90; i++) { const a = q() * w, b = ground + 4 + q() * (h - ground); R(G[2], a, b, 1, 2); R(G[2], a + 2, b, 1, 2); R(G[2], a + 1, b + 1, 1, 1); }
    const ex = (cx, cy, a, b, c) => { for (let y = -b; y <= b; y++) { const d = Math.round(a * Math.sqrt(1 - y * y / (b * b))); R(c, cx - d, cy + y, d * 2, 1); } }; ex(w / 2, ground + 8, 46, 8, G[2]); ex(w / 2, ground + 7, 43, 6, G[0]);
  });
  const base = (ground + 9) * U, cw = p.box ? (story ? 600 : 430) : story ? 560 : 400, card = cardPic(p, cw), ch = card.height, tiny = layer(Math.round(cw / 14), Math.round(ch / 14), x => x.drawImage(card, 0, 0, Math.round(cw / 14), Math.round(ch / 14))), mid = layer(Math.round(cw / 6), Math.round(ch / 6), x => x.drawImage(card, 0, 0, Math.round(cw / 6), Math.round(ch / 6)));
  const boxy = (x, a, b, d, e) => { x.fillStyle = G[3]; x.fillRect(a + 9, b, d - 18, e); x.fillRect(a, b + 9, d, e - 18); x.fillStyle = '#fbffe8'; x.fillRect(a + 18, b + 9, d - 36, e - 18); x.fillRect(a + 9, b + 18, d - 18, e - 36); x.fillStyle = G[2]; x.fillRect(a + 27, b + 18, d - 54, 5); x.fillRect(a + 27, b + e - 23, d - 54, 5); x.fillRect(a + 18, b + 27, 5, e - 54); x.fillRect(a + d - 23, b + 27, 5, e - 54); };
  const dlg = [p.title, p.say ?? p.name], all = dlg.join('\n').length;
  return (x, t) => {
    x.imageSmoothingEnabled = false; x.drawImage(pix, 0, 0, w, h, 0, 0, w * U, h * U);
    const k = part(t, .04, .22), jump = Math.abs(Math.sin(t * 19)) * (t > .22 && t < .4 ? 26 : 0), cx = W / 2 + (1 - k) * W, cy = base - ch / 2 - jump, im = t < .14 ? tiny : t < .22 ? mid : card;
    x.fillStyle = G[3]; x.fillRect(cx - cw / 2 - 9, cy - ch / 2, cw + 18, ch); x.fillRect(cx - cw / 2, cy - ch / 2 - 9, cw, ch + 18); x.imageSmoothingEnabled = im === card; x.drawImage(im, cx - cw / 2, cy - ch / 2, cw, ch); x.imageSmoothingEnabled = true;
    // panel s menom a hodnotou namiesto životov
    const b = part(t, .22, .34), py = story ? z.top + 16 : 52, ph = p.price ? 210 : 140; x.save(); x.translate((1 - b) * -W, 0); boxy(x, 56, py, 700, ph); text(x, p.name.toUpperCase(), 100, py + 72, { size: 52, max: 440, font: PIX, align: 'left', fill: G[3] }); if (p.number) text(x, `č. ${p.number}`.replace('č.', T('č.')), 712, py + 72, { size: 38, max: 160, font: PIX, align: 'right', fill: G[2] });
    text(x, p.set || p.line, 100, py + 112, { size: 30, max: 612, font: PIX, align: 'left', fill: G[2] });
    if (p.price) { const f = part(t, .34, .6); text(x, '€', 100, py + 173, { size: 40, max: 60, font: PIX, align: 'left', fill: G[3] }); x.fillStyle = G[3]; x.fillRect(140, py + 142, 330, 34); x.fillStyle = '#fbffe8'; x.fillRect(147, py + 149, 316, 20); x.fillStyle = '#e2553f'; x.fillRect(147, py + 149, Math.round(316 * .92 * f / 8) * 8, 20); text(x, p.price, 712, py + 175, { size: 46, max: 232, font: PIX, align: 'right', fill: G[3] }); } x.restore();
    const dh = story ? 284 : 236, dy = story ? 1318 : H - dh - 110; boxy(x, 40, dy, W - 80, dh); const n = Math.floor(clamp((t - .26) / .3) * all), one = dlg[0].slice(0, n), two = dlg[1].slice(0, Math.max(0, n - dlg[0].length - 1));
    text(x, one, 92, dy + 88, { size: story ? 60 : 52, max: W - 190, font: PIX, align: 'left', fill: '#b3321f' }); x.font = `700 ${story ? 46 : 39}px ${PIX}`; const full = lines(x, dlg[1], W - 190); let left = two.length; full.slice(0, 3).forEach((l, i) => { text(x, l.slice(0, Math.max(0, left)), 92, dy + 150 + i * (story ? 54 : 46), { size: story ? 46 : 39, max: W - 180, font: PIX, align: 'left', fill: G[3] }); left -= l.length + 1; });
    if (n >= all && Math.floor(t * 12) % 2 === 0) { x.fillStyle = G[3]; for (let i = 0; i < 4; i++) x.fillRect(W - 128 + i * 8, dy + dh - 62 + i * 8, 56 - i * 16, 8); }
    const sy = story ? H - 246 : H - 54, sw = story ? 500 : 420, sh = story ? 104 : 84; x.fillStyle = G[3]; x.fillRect(W / 2 - sw / 2, sy - sh / 2, sw, sh); x.fillStyle = '#fbffe8'; x.fillRect(W / 2 - sw / 2 + 7, sy - sh / 2 + 7, sw - 14, sh - 14); sign(x, p, W / 2, sy, { fill: G[3], soft: G[3], font: PIX, ring: G[3], s: story ? .9 : .78 });
  };
}

/* ---------- 5. Album ---------- */
function album(p, W, H) {
  const z = zone(W, H), story = H > 1600, cols = 3, rows = story ? 4 : 3, gx = 24, x0 = 150, pw = (W - x0 - 60 - gx * (cols - 1)) / cols, ph = pw * 88 / 63, y0 = story ? 236 : 60, cw = p.box ? (story ? 680 : 600) : story ? 620 : 510, card = cardPic(p, cw), ch = card.height, cx = W / 2 + 30, cy = story ? z.top + 205 + ch / 2 : 188 + ch / 2;
  const bg = layer(W, H, x => {
    x.fillStyle = grad(x, 0, 0, W, H, ['#22306e', '#131a3c']); x.fillRect(0, 0, W, H); x.fillStyle = '#0b1030'; x.fillRect(0, 0, 96, H); x.fillStyle = '#ffffff12'; x.fillRect(96, 0, 4, H);
    for (const k of story ? [.2, .5, .8] : [.25, .75]) { x.fillStyle = '#05081c'; x.beginPath(); x.arc(118, H * k, 20, 0, 7); x.fill(); x.lineWidth = 20; x.lineCap = 'round'; x.strokeStyle = grad(x, 0, 0, 120, 0, ['#7c869c', '#f4f6fb', '#9aa4b8']); x.beginPath(); x.moveTo(20, H * k); x.quadraticCurveTo(70, H * k - 46, 118, H * k); x.stroke(); }
    let n = 0; for (let j = 0; j < rows + (story ? 1 : 0); j++) for (let i = 0; i < cols; i++) { const a = x0 + i * (pw + gx), b = y0 - (story ? ph * .55 : 0) + j * (ph + gx); rr(x, a, b, pw, ph, 14); x.fillStyle = '#ffffff10'; x.fill(); const im = p.others?.length ? p.others[n++ % p.others.length] : null; if (im) { x.save(); x.clip(); x.globalAlpha = .62; im.width / im.height > .85 ? (x.fillStyle = '#fff', x.fillRect(a, b, pw, ph), contain(x, im, a + 8, b, pw - 16, ph)) : cover(x, im, a, b, pw, ph); x.restore(); } x.save(); rr(x, a, b, pw, ph, 14); x.clip(); x.fillStyle = grad(x, a, b, a + pw, b + ph, ['#ffffff38', '#ffffff05', '#ffffff14']); x.fillRect(a, b, pw, ph); x.restore(); rr(x, a, b, pw, ph, 14); x.lineWidth = 2; x.strokeStyle = '#ffffff2e'; x.stroke(); }
    x.fillStyle = grad(x, 0, 0, 0, H, ['#0b1030cc', '#0b103055', '#0b1030f2']); x.fillRect(0, 0, W, H);
  });
  const up = lifted(card, { m: 20, fill: '#f7f8fc', r: 34, blur: 80, dy: 40, color: '#000c' });
  return (x, t) => {
    x.drawImage(bg, 0, 0); const k = back(part(t, .06, .28)); glow(x, cx, cy, cw * 1.1, '#ffd98a99', '#ffd98a00');
    x.save(); x.translate(cx, cy); x.rotate(-.035 + Math.sin(t * 6.3) * .012); const s = .55 + .45 * k; x.scale(s, s); x.globalAlpha = clamp(t / .1); up(x); x.translate(-cw / 2, -ch / 2); shine(x, cw, ch, cw * .045, (t * 1.5 + .15) % 1, .4); x.restore(); x.globalAlpha = 1;
    // nálepka s nadpisom
    const a = back(part(t, .24, .38)); x.save(); x.translate(cx, story ? z.top + 92 : 96); x.rotate(-.03); x.scale(a, a); x.font = `400 ${story ? 76 : 64}px ${FAT}`; const tw = Math.min(W - 230, x.measureText(p.title).width + 100), th = story ? 128 : 108; rr(x, -tw / 2, -th / 2, tw, th, 18); x.fillStyle = '#0005'; x.translate(0, 8); x.fill(); x.translate(0, -8); x.fillStyle = '#ffd24a'; x.fill(); text(x, p.title, 0, story ? 27 : 22, { size: story ? 76 : 64, max: tw - 70, font: FAT, weight: 400, fill: INK }); x.restore();
    const b = part(t, .32, .46), y = cy + ch / 2 + (story ? 122 : 92); x.globalAlpha = b; text(x, p.name, cx, y, { size: story ? 72 : 58, max: W - 210, weight: 800, track: -1.5 }); text(x, [p.line, p.note && p.note.join(': ')].filter(Boolean).slice(0, story ? 2 : 1).join('  •  '), cx, y + (story ? 54 : 44), { size: story ? 35 : 30, max: W - 210, weight: 500, fill: '#ffffffc4' });
    if (p.price) { const q = back(part(t, .4, .54)), px = cx + cw / 2 - 10, py = cy + ch / 2 - 96, r = story ? 112 : 92; x.save(); x.translate(px, py); x.rotate(.14); x.scale(q, q); x.fillStyle = '#ff4f81'; star(x, 0, 0, r * 1.24, .86, 14); text(x, p.price, 0, 15, { size: story ? 50 : 42, max: r * 1.85, weight: 800 }); x.restore(); }
    x.globalAlpha = 1; sign(x, p, cx, story ? H - 262 : H - 84, { s: story ? 1 : .86 });
  };
}

export const TEMPLATES = [{ id: 'holo', name: T('Holo'), make: holo }, { id: 'pack', name: T('Z balíčka'), make: pack }, { id: 'frame', name: T('Živel'), make: frame }, { id: 'retro', name: T('Retro hra'), make: retro }, { id: 'album', name: T('Album'), make: album }];
export function render(id, p, size, scale = 1) {
  const [W, H] = SIZES[size], make = TEMPLATES.find(t => t.id === id).make({ app: APP.name, ...p }, W, H), c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
  const x = c.getContext('2d'); x.scale(scale, scale); return { canvas: c, at(t) { x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowColor = 'transparent'; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; make(x, t); return c; } };
}
