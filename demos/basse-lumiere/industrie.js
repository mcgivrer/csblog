// Basse-Lumière — usines : chaque filière transforme des matières en produits, les camions les portent où ils manquent, le surplus part à l'export. Méthodes ajoutées à Sim, sans rendu.
import { SPM } from './sim.js';
import { REF } from './ville.js';
import { FIL, FILK, PRODUIT } from './services.js';
const zero = () => Object.fromEntries(FILK.map(k => [k, { q: 0, x: 0 }]));
export const INDUSTRIE = {
  initIndustrie() { this.pj = zero(); this.pv = null; this.serie = new Float32Array(24); this.serieH = -1; for (const b of this.city.B) if (b.type === 4) { b.stock = FIL[b.fil].max * .45; b.raw = 900; b.pj = 0; } else if (b.sub === 'epicerie') b.stock = 900; else if (b.sub === 'hopital') b.stock = 160; },
  produire() { // une fois par minute de jeu
    const n = this.pop, q = Math.max(1, (n / REF) ** .6), h = this.hour() | 0; if (h !== this.serieH) { this.serieH = h; this.serie[h] = 0; } let eau = 0;
    for (const b of this.city.B) { if (b.type !== 4) continue; const F = FIL[b.fil]; if (!F) continue; b.marche = 0; if (!this.pow[b.block] || b.al) continue;
      if (b.fil === 'eau') { const v = b.awake * F.k * n / REF * (this.res.v > this.res.cap * .96 ? .55 : 1); eau += v; b.pj = (b.pj || 0) + v; this.pj.eau.q += v; b.marche = b.jobs ? b.awake / b.jobs : 0; continue; }
      const v = Math.min(b.awake * F.k * q, b.raw / F.mat, F.max * Math.max(1, n / REF) - b.stock); if (v > 0) { b.stock += v; b.raw -= v * F.mat; b.pj = (b.pj || 0) + v; this.pj[b.fil].q += v; if (b.fil === 'alim') this.serie[h] += v; b.marche = b.jobs ? b.awake / b.jobs : 0; if (b.fm) this.transforme(b, v * F.mat); } }
    this.res.prod = eau;
  },
  jourUsines() { this.pv = this.pj; this.pj = zero(); for (const b of this.city.B) if (b.type === 4) { b.pv = b.pj || 0; b.pj = 0; } },
  source(b, n, f) { const D = q => Math.abs(q.x - b.x) + Math.abs(q.z - b.z), L = this.city.B.filter(q => q.type === 4 && q.fil === f && q.stock >= n && !q.al).sort((p, q) => D(p) - D(q)); return L[Math.min(L.length - 1, this.R() * 3 | 0)]; },
  logistics() {
    const { B } = this.city, R = this.R, q = Math.max(.6, (this.pop / REF) ** 1.35), D = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z), gate = () => this.gates[R() * this.gates.length | 0], round = (from, list, n, mk) => { const out = []; let p = from; const L = [...list]; while (L.length && out.length < n) { let bi = 0; for (let i = 1; i < L.length; i++) if (D(L[i].door, p) < D(L[bi].door, p)) bi = i; const b = L.splice(bi, 1)[0]; out.push(mk(b)); p = b.door; } return out; };
    const envoi = (kind, f, list, n, max) => { const J = round(f.door, list, Math.min(max, Math.floor(f.stock / n + .01)), b => ({ door: b.door, b, n, k: 'stock' })); if (J.length && this.tour(kind, f, [...J, { g: f, k: 'home' }])) { f.stock -= n * J.length; if (f.fm) J.forEach((j, i) => this.chargeFerme(f, j, J.length - i)); return true; } return false; };
    const veut = B.filter(b => !b.due && this.pow[b.block] && !b.al && (b.sub === 'epicerie' ? b.stock < 1300 * q : b.sub === 'hopital' || b.sub === 'clinic' ? b.stock < 90 : b.type === 2 ? b.stock < (b.sub ? 230 : 480) * q : b.type === 3 && b.stock < 170));
    // l'alimentation d'abord : camions vers les épiceries et les restaurants bas, vans pour les autres
    const A = veut.filter(b => PRODUIT(b) === 'alim'); if (A.length) { const gros = A.filter(b => b.sub === 'epicerie' ? b.stock < 900 * q : b.type === 2 && b.stock < 330 * q), s = gros.length ? gros.reduce((a, b) => b.stock < a.stock ? b : a) : A[R() * A.length | 0], n = gros.length ? 360 * q : 60 * q, f = this.source(s, n, 'alim'); if (f) { if (gros.length) envoi(1, f, [s, ...gros.filter(b => b !== s && D(b, s) < 260)].slice(0, 2), n, 2); else if (A.length > 3) envoi(2, f, A, n, 6); } }
    const G = veut.filter(b => PRODUIT(b) !== 'alim'); if (G.length && R() < .5) { const s = G[R() * G.length | 0], p = PRODUIT(s), f = this.source(s, 60 * q, p); if (f) envoi(2, f, G.filter(b => PRODUIT(b) === p), 60 * q, 4); }
    // commandes des foyers, depuis les entrepôts
    const C = B.filter(b => b.cm && !b.due && (b.cm.length > 2 || this.t - b.cmT > 150 * SPM)); if (C.length > 1) { const f = this.source(C[0], 120, 'log'); if (f) { const J = round(f.door, C, 6, b => ({ door: b.door, b, k: 'foyers', f })); this.tour(2, f, [...J, { g: f, k: 'home' }]); } }
    // matières : la recyclerie sert d'abord, le reste vient des portes de la ville
    for (let y = 0; y < (q > 1.5 ? 2 : 1); y++) { const dry = B.filter(b => b.type === 4 && FIL[b.fil].mat && b.fil !== 'recyc' && b.raw < 800 * q && !b.dueRaw); if (dry.length) { const b = dry[R() * dry.length | 0], r = b.fil !== 'alim' && b.fil !== 'sante' ? this.source(b, 220 * q, 'recyc') : null, g = r || gate(); if (this.tour(1, g, [{ door: b.door, b, n: 220 * q, k: 'raw' }, { g, k: 'home' }]) && r) r.stock -= 220 * q; } }
    const full = B.filter(b => b.type === 4 && FIL[b.fil].max && b.stock > FIL[b.fil].max * .8 * q); if (full.length && R() < .5) { const b = full[R() * full.length | 0], g = gate(); if (this.tour(1, b, [{ g, k: 'home' }])) { b.stock -= 200 * q; this.pj[b.fil].x += 200 * q; } } // export
    const dirty = B.filter(b => b.trash > 100 && !b.dueT && b.type < 5); if (dirty.length > 6) { const g = B.find(b => b.fil === 'recyc' && !b.al) || gate(), lot = { q: 0 }; this.tour(1, g, [...round(g.door, dirty, 7, b => ({ door: b.door, b, k: 'trash', lot })), { g, k: 'home', lot }]); }
  },
  bilanUsines() { const o = {}; for (const k of FILK) o[k] = { n: 0, la: 0, em: 0, st: 0, raw: 0, max: 0, q: this.pj[k].q, x: this.pj[k].x, v: this.pv?.[k].q ?? null, vx: this.pv?.[k].x ?? null, arret: 0 }; for (const b of this.city.B) if (b.type === 4 && o[b.fil]) { const p = o[b.fil]; p.n++; p.la += b.awake; p.em += b.jobs; p.st += b.stock; p.raw += b.raw; p.max += FIL[b.fil].max; if (!(b.marche > 0)) p.arret++; } return { f: o, serie: Array.from(this.serie), h: this.serieH }; },
};
