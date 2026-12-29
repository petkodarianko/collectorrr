// © 2026 Darian. Všetky práva vyhradené. Kopírovanie bez súhlasu nie je dovolené (LICENSE).
// Oko krabice: porovná záber pred dopadom karty a po ňom. Čo sa zmenilo, je nová karta, aj keď leží na kôpke iných.
import { glance, change, share, changedIn, newShapes, guess, overlap, findQuads } from './multi.js';

const PAST = 24, BUDGET = 900;   // ms na jeden záber, aby telefón stíhal ďalšiu kartu
const known = r => r && r.visual >= .5 && r.gap >= (r.visual > .7 ? .08 : .12);
const slim = r => ({ quad: r.quad, visual: r.visual, seen: r.seen.slice(0, 8).map(s => ({ id: s.card.id, visual: s.visual })) });

export class Eye {
  constructor() { this.reset(); }
  reset() { this.base = null; this.past = []; this.placed = []; }
  settle(g) { if (this.base) { this.past.unshift(this.base); this.past.length = Math.min(this.past.length, PAST); } this.base = g; }

  // Výsledok: { cards: [{ quad, seen, visual }], unknown?, same?, back?, lost? }. last = posledný pokus o tento záber.
  inspect(src, db, last = false) {
    const g = glance(src), until = performance.now() + BUDGET;
    if (this.base && (this.base.w !== g.w || this.base.h !== g.h)) { this.past = []; this.placed = []; this.base = g; return { cards: [], same: true }; }   // zmenil sa výrez kamery
    if (!this.base) {
      // Prvý pohľad: krabica býva prázdna, stačí preveriť najvýraznejšie obrysy.
      const found = [];
      for (const q of findQuads(src).slice(0, 20)) { if (performance.now() > until) break; if (found.some(h => overlap(h.quad, q.quad))) continue; const r = guess(src, q.quad, db, .03); if (known(r)) found.push(r); }
      const cards = found.map(slim);
      this.base = g; this.placed = cards.map(c => ({ quad: c.quad, name: db.byId.get(c.seen[0].id).name }));
      return { cards, first: true };
    }
    const diff = change(this.base, g);
    if (share(diff) < .008) return { cards: [], same: true };
    const old = this.past.map(p => change(p, g));
    // Krabica je znova taká, aká už bola: kartu niekto vybral alebo celú krabicu vyprázdnil.
    const at = old.findIndex(d => share(d) < .012);
    if (at >= 0) { this.settle(g); return { cards: [], back: true }; }
    const { own, seen } = newShapes(src, g, diff), hits = [];
    let spare = null, moved = false;
    for (const [i, { quad, fit, fill }] of [...own, ...seen].entries()) {
      if (performance.now() > until) break;
      if (hits.some(h => overlap(h.quad, quad))) continue;
      if (old.some(d => changedIn(d, g, quad).changed < .12)) continue;   // odkrytá staršia karta
      const r = guess(src, quad, db, .03);
      if (!known(r)) { if (r && i < own.length && fit > .9 && fill > .93 && (!spare || r.visual > spare.visual)) spare = r; continue; }
      if (changedIn(diff, g, r.quad, null, 36).changed < .3 || hits.some(h => overlap(h.quad, r.quad))) continue;
      const name = r.seen[0].card.name, twin = this.placed.find(p => p.name === name && overlap(p.quad, r.quad));
      if (twin) {   // tá istá karta len popolezla, alebo na ňu dopadla druhá rovnaká?
        const rest = changedIn(diff, g, twin.quad, r.quad);
        if (rest.part < .05 || rest.changed > .5) { twin.quad = r.quad; moved = true; hits.push({ quad: r.quad, old: true }); continue; }
      }
      hits.push(r);
      // Zostalo ešte niečo zmenené mimo nájdených kariet?
      let left = 0, all = 0; const inHit = hits.map(h => changedIn(diff, g, h.quad)), area = hits.map(h => this.area(h.quad, g));
      for (const v of diff) if (v > 60) all++;
      left = all - inHit.reduce((s, c, j) => s + c.changed * area[j], 0);
      if (left < area[0] * .45) break;
    }
    const cards = hits.filter(h => !h.old);
    if (cards.length || moved) {
      this.settle(g); for (const c of cards) this.placed.unshift({ quad: c.quad, name: c.seen[0].card.name }); this.placed.length = Math.min(this.placed.length, 40);
      return { cards: cards.map(slim) };
    }
    if (!last) return { cards: [], retry: true };
    this.settle(g);
    return spare ? { cards: [], unknown: slim(spare) } : { cards: [], lost: true };
  }
  area(quad, g) { let s = 0; for (let i = 0; i < 4; i++) { const a = quad[i], b = quad[(i + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2 / g.k ** 2; }
}
