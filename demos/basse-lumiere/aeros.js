// Basse-Lumière — trafic aérien : navettes privées et aérotaxis. Chaque vol porte quelqu'un, ou va le chercher. Méthodes ajoutées à Sim, sans rendu.
// Couloirs au-dessus des rues : trois étages, une altitude par direction, chacun à sa droite. On suit celui qui précède, on cède le passage pour entrer dans une voie,
// et une seule machine à la fois occupe la colonne d'air d'un toit.
import { P, N, SPM } from './sim.js';
import { VILLE, AMB } from './ville.js';
export const AE0 = 25e5, ETAGE = [42, 66, 92], PAS_Y = 5, VOIE = 5.2, FLOTTE_AE = VILLE.aero; const PAS = 4, CH = 5, IN = 0, FLY = 5, ME = -2;
// Chaque toit desservi porte un hangar : CREUX, le plancher où l'on gare ; DESSUS, les volets fermés où un aérotaxi se pose le temps d'une course
export const CREUX = .32, DESSUS = 2.98, aire = b => [b.x + b.w * .15, b.z + b.d * .15], toit = b => b && !b.maison && b.type < 4 && b.sub !== 'rue' && b.sub !== 'hopital' && b.sub !== 'caserne' && b.sub !== 'noel' && b.h > 13;
export const enPente = b => VILLE.pentes && !!b && !b.maison && b.vol > 0 && b.type < (AMB === 1 ? 1 : 4) && b.h <= 13 && !['hopital', 'caserne', 'ecole'].includes(b.sub) && !(b.type === 2 && !b.sub && b.id % 3 === 0); // toits en pente des petites villes et des quartiers anciens ; dans une ville d'affaires, seulement les logements ; un commerce sur trois garde un toit plat pour ses drones
const DIRX = [1, -1, 0, 0], DIRZ = [0, 0, 1, -1], DROITE = [1, -1, -1, 1]; // sens 0 : +x, 1 : -x, 2 : +z, 3 : -z ; décalage à droite de l'axe
export const traverse = y => { for (const e of ETAGE) if (y > e - 3.3 && y < e + 3 * PAS_Y + 3.3) return e + 3 * PAS_Y + 3.3; return y; }; // passer du toit à la rue sans couper une voie
export const colonne = (b, p) => b.door.side < 2 ? [p[0], Math.round(b.door.z / P) * P] : [Math.round(b.door.x / P) * P, p[1]]; // au milieu de la rue, face au toit
const sens = (dx, dz) => Math.abs(dx) > Math.abs(dz) ? dx > 0 ? 0 : 1 : dz > 0 ? 2 : 3, abs = Math.abs, hyp = Math.hypot;

// Angle vif remplacé par un arc : trois points donnent une petite courbe
function arrondi(P0, R0) {
  const o = [P0[0]]; for (let i = 1; i < P0.length - 1; i++) { const a = P0[i - 1], b = P0[i], c = P0[i + 1], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], lu = hyp(...u), lv = hyp(...v); if (lu < .05 || lv < .05) continue; const co = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / lu / lv; if (co < -.9995) { o.push(b); continue; } const th = Math.PI - Math.acos(Math.max(-1, Math.min(1, co))), t = Math.min(R0[i] * Math.tan(th / 2), lu * .48, lv * .48), n = Math.max(3, Math.ceil(th * 5)); for (let k = 0; k <= n; k++) { const q = k / n, m = 1 - q; o.push([0, 1, 2].map(j => (b[j] + u[j] / lu * t) * m * m + 2 * m * q * b[j] + (b[j] + v[j] / lv * t) * q * q)); } }
  o.push(P0[P0.length - 1]); return o;
}

export const loin = (a, b) => { const p = colonne(a, aire(a)), q = colonne(b, aire(b)); return abs(p[0] - q[0]) + abs(p[1] - q[1]); };
export const AEROS = {
  initAeros() {
    this.aer = []; this.adone = [0, 0]; const L = this.stations(); if (L.length)
    for (let i = 0; i < FLOTTE_AE; i++) { const b = L[i % L.length], [x, z] = aire(b); this.aer.push({ id: AE0 + i * 5 + 2, base: b.id, b: b.id, e: 'base', t: 0, c: -1, cli: -1, x, y: b.h + CREUX, z, h: 0, v: 0, s: 0, w: null }); }
  },
  stations() { // les tours des compagnies de taxis, puis huit toits bien répartis
    const L = this.cabs.filter(b => VILLE.origine || toit(b)), B = this.city.B.filter(b => toit(b) && !b.sub && b.type && b.type < 4 && b.h > 14 && b.h < 62 && b.w > 18 && b.d > 18); while (L.length < VILLE.stationsAero && B.length) { let m = null, md = -1; for (const b of B) { let d = 1e9; for (const q of L) d = Math.min(d, hyp(q.x - b.x, q.z - b.z)); if (d > md) { md = d; m = b; } } if (md < 60) break; L.push(m); } return (this.aeroSt = L.map(b => b.id), L);
  },
  // Tracé d'un toit à l'autre : échantillons tous les 4 m [x, y, z, cap, vitesse permise], voies empruntées, points d'attente
  trace(a, b, ya, yb) {
    const R = this.R, pa = aire(a), pb = aire(b), A = colonne(a, pa), Z = colonne(b, pb), ah = a.door.side < 2, bh = b.door.side < 2, m = (a.h + b.h) / 2, E = ETAGE[m < 44 ? 0 : m < 92 ? 1 : 2], ha = traverse(Math.max(a.h, ya) + 5), hb = traverse(b.h + 5), K = [A];
    if (ah && bh) { if (abs(A[1] - Z[1]) > 1) { let q = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const x = i * P; if (abs(x - A[0]) < 15 || abs(x - Z[0]) < 15) continue; const d = abs(x - A[0]) + abs(x - Z[0]) + R() * 30; if (d < bd) { bd = d; q = x; } } K.push([q, A[1]], [q, Z[1]]); } }
    else if (!ah && !bh) { if (abs(A[0] - Z[0]) > 1) { let q = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const z = i * P; if (abs(z - A[1]) < 15 || abs(z - Z[1]) < 15) continue; const d = abs(z - A[1]) + abs(z - Z[1]) + R() * 30; if (d < bd) { bd = d; q = z; } } K.push([A[0], q], [Z[0], q]); } }
    else K.push(ah ? [Z[0], A[1]] : [A[0], Z[1]]); K.push(Z);
    const S = []; for (let i = 1; i < K.length; i++) { const dx = K[i][0] - K[i - 1][0], dz = K[i][1] - K[i - 1][1], L = abs(dx) + abs(dz); if (L > 1) S.push({ a: K[i - 1], b: K[i], e: sens(dx, dz), L }); } if (S.reduce((s, q) => s + q.L, 0) < 45) return null; // trop près pour voler
    const off = e => DROITE[e] * VOIE, Y = S.map(q => E + q.e * PAS_Y), pt = (q, u, o, y) => [q.a[0] + DIRX[q.e] * u + (q.e > 1 ? o : 0), y, q.a[1] + DIRZ[q.e] * u + (q.e < 2 ? o : 0)], W = [], r = [], H = [], V = [], put = (p, ra) => { W.push(p); r.push(ra); return W.length - 1; };
    put([pa[0], ya, pa[1]], 0); put([pa[0], ha, pa[1]], 3); let y = S.length > 1 && S[0].L < 74 ? Y[1] : Y[0]; put([A[0], ha, A[1]], 3); H.push({ i: put([A[0], y, A[1]], 3), k: 'V', q: 0, y }); // colonne de départ, puis entrée dans la voie
    S.forEach((q, i) => {
      const o = off(q.e), first = i === 0, last = i === S.length - 1, u0 = first ? Math.min(20, q.L * .4) : off(S[i - 1].e) * (q.e % 2 ? -1 : 1) * 1, coin = last ? 0 : off(S[i + 1].e) * (q.e % 2 ? -1 : 1), uf = last ? q.L - Math.min(40, q.L * .55) : q.L + coin; if (first) put(pt(q, u0, o, y), 14);
      const v0 = W.length - 1, yn = last ? Y[i] : Y[i + 1]; if (abs(yn - y) > .1) { const d1 = last ? uf : uf - 17, d0 = Math.max(first ? u0 + 2 : u0 + 13, d1 - 46); put(pt(q, d0, o, y), 26); put(pt(q, Math.max(d0 + 4, d1), o, yn), 26); y = yn; }
      if (last) { put(pt(q, uf, o, y), 14); V.push({ i0: v0, i1: W.length - 1, e: q.e, l: Math.round((q.e < 2 ? q.a[1] : q.a[0]) / P) }); H.push({ i: put(pt(q, q.L - Math.min(16, q.L * .25), 0, y), 14), k: 'C' }); }
      else { V.push({ i0: v0, i1: W.length, e: q.e, l: Math.round((q.e < 2 ? q.a[1] : q.a[0]) / P) }); H.push({ i: put(pt(q, uf, o, y), 12), k: 'V', q: i + 1, y, av: 13 }); }
    });
    put([Z[0], y, Z[1]], 3); put([Z[0], hb, Z[1]], 3); put([pb[0], hb, pb[1]], 3); put([pb[0], yb, pb[1]], 0);
    // échantillonnage : abscisse, cap, puis vitesse permise par la courbure, la pente et le freinage
    const q = arrondi(W, r), D = [0]; for (let i = 1; i < q.length; i++) D.push(D[i - 1] + hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2])); const L = D[D.length - 1], n = Math.max(2, Math.ceil(L / PAS)), ds = L / n, w = new Float32Array((n + 1) * CH);
    for (let i = 0, k = 1; i <= n; i++) { const s = i * ds; while (k < q.length - 1 && D[k] < s) k++; const f = Math.max(0, Math.min(1, (s - D[k - 1]) / Math.max(1e-6, D[k] - D[k - 1]))); for (let j = 0; j < 3; j++) w[i * CH + j] = q[k - 1][j] + (q[k][j] - q[k - 1][j]) * f; }
    const T = []; for (let i = 0; i <= n; i++) { const a0 = Math.max(0, i - 1) * CH, b0 = Math.min(n, i + 1) * CH, d = [0, 1, 2].map(j => w[b0 + j] - w[a0 + j]), l = hyp(...d) || 1; T.push(d.map(v => v / l)); }
    let cap = null; for (let i = 0; i <= n; i++) if (hyp(T[i][0], T[i][2]) > .5) { cap ??= i; w[i * CH + 3] = Math.atan2(T[i][0], T[i][2]); } else w[i * CH + 3] = NaN; { let i1 = W.length - 1; const hc = Math.atan2(DIRX[S[0].e], DIRZ[S[0].e]); let g = hc; for (let i = 0; i <= n; i++) { const s = i * ds; if (Number.isNaN(w[i * CH + 3])) w[i * CH + 3] = g; else g = w[i * CH + 3]; } } // à la verticale, on garde le cap
    for (let i = 0; i <= n; i++) { const t0 = T[Math.max(0, i - 1)], t1 = T[Math.min(n, i + 1)], cu = hyp(t1[0] - t0[0], t1[1] - t0[1], t1[2] - t0[2]) / (2 * ds), ve = abs(T[i][1]); w[i * CH + 4] = Math.min(m < 92 ? 19 : 23, Math.sqrt(5.5 / Math.max(.008, cu)), ve > .2 ? (T[i][1] > 0 ? 10 : 9) / ve : 99); }
    w[4] = 1.4; w[n * CH + 4] = .5; for (let i = 1; i <= n; i++) w[i * CH + 4] = Math.min(w[i * CH + 4], Math.sqrt(w[i * CH - 1] ** 2 + 2 * 4.2 * ds)); for (let i = n - 1; i >= 0; i--) w[i * CH + 4] = Math.min(w[i * CH + 4], Math.sqrt(w[(i + 1) * CH + 4] ** 2 + 2 * 3.4 * ds));
    const sur = p => { let b = 0, bd = 1e9; for (let i = 0; i <= n; i++) { const d = (w[i * CH] - p[0]) ** 2 + (w[i * CH + 1] - p[1]) ** 2 + (w[i * CH + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b * ds; };
    return { w, n, ds, L, V: V.map(v => ({ s0: sur(W[v.i0]), s1: sur(W[v.i1]), e: v.e, l: v.l })), H: H.map(h => { const s = Math.max(.1, sur(W[h.i]) - (h.av || 0)); if (h.k === 'C') return { s, k: 'C' }; const g = S[h.q]; return { s, k: 'V', q: h.q, e: g.e, l: Math.round((g.e < 2 ? g.a[1] : g.a[0]) / P), u: (h.q ? (g.e < 2 ? S[h.q].a[0] + off(S[h.q - 1].e) : S[h.q].a[1] + off(S[h.q - 1].e)) : (g.e < 2 ? A[0] : A[1]) + 12 * (g.e % 2 ? -1 : 1)) * (g.e % 2 ? -1 : 1), y: h.y }; }), A, Z };
  },
  decolle(f, a, b, ya, yb) { const w = this.trace(a, b, ya, yb); if (!w) return false; f.w = w; f.s = 0; f.v = 0; f.vi = f.hi = 0; f.ok = false; f.a = a.id; f.b = b.id; f.e = 'vol'; f.col = null; f.dit = false; f.en = null; f.im = 0; delete f.wc; f.x = w.w[0]; f.y = w.w[1]; f.z = w.w[2]; f.att = 0; return true; },
  libre(x, z, f) { for (const c of this.colo.values()) if (c.f !== f.id && abs(c.x - x) + abs(c.z - z) < (c.r || 13) && !(c.r && f.y > this.city.B[f.a].h + 2 && hyp(c.x - f.x, c.z - f.z) < c.r)) return false; return true; }, // colonne d'air : une machine à la fois
  sortie(f) { for (const q of this.aer) if (q.b === f.a && q.e === 'pose') { if (q.cli < 0 && q.cli !== ME) q.t = Math.min(q.t, this.t); return false; } for (const q of this.vols_) if (q !== f && (q.a === f.a && q.s < 14 && (q.col !== null || q.y > this.city.B[f.a].h + 2) || q.b === f.a && q.col === 3)) return false; return true; }, // on ne sort du hangar que si l'aire est dégagée
  aireLibre(f) { // l'aire visée : personne posé dessus, personne qui en sort ; celui qui attend un client laisse la place
    for (const q of this.aer) if (q !== f && q.b === f.b && q.e === 'pose') { if (q.cli < 0 && q.cli !== ME) q.t = Math.min(q.t, this.t); return false; } for (const q of this.vols_) if (q !== f && q.a === f.b && q.s < 14) return false; return true;
  },
  occupe(f, x, z) { this.colo.set(f.id, { x, z, f: f.id }); },
  stepFly(dt) {
    const t = this.t; this.colo ||= new Map(); if (!this.aer) this.initAeros(); const vols = [...this.fly, ...this.aer.filter(f => f.e === 'vol')], LN = new Map(); this.vols_ = vols;
    for (const f of vols) { const v = f.w.V[f.vi]; f.ln = null; if (v && f.s > v.s0 - 1 && f.s < v.s1 + 1) { const k = v.e * 32 + v.l; f.u = (v.e < 2 ? f.x : f.z) * (v.e % 2 ? -1 : 1); f.ln = k; let l = LN.get(k); if (!l) LN.set(k, l = []); l.push(f); } if (f.en) { if (f.s > f.en.s) f.en = null; else { let l = LN.get(f.en.k); if (!l) LN.set(f.en.k, l = []); l.push({ u: f.en.u, y: f.en.y, v: f.v, f }); } } } // une entrée accordée occupe déjà sa place dans la voie
    const gene = (this.obh || []).filter(o => o[5] > 12), bas = this.basCiel(); let fini = false; for (const g of this.gros) if (bas.includes(g)) this.colo.set(g.id, { x: g.x, z: g.z, f: g.id, r: g.k ? 27 : 20 }); else this.colo.delete(g.id);
    for (const f of vols) {
      const w = f.w, i = Math.min(w.n - 1, f.s / w.ds | 0), fr = f.s / w.ds - i, o = i * CH; let lim = w.w[o + 4] + (w.w[o + 4 + CH] - w.w[o + 4]) * fr; const stop = d => { lim = Math.min(lim, Math.sqrt(Math.max(0, 2 * 3.2 * (d - .4)))); };
      if (f.col === null) { if (!this.libre(...w.A, f) || f.y < this.city.B[f.a].h + 2 && !this.sortie(f)) { f.v = 0; f.att += dt; continue; } this.occupe(f, ...w.A); f.col = 1; } else if (f.col === 1 && w.H.length && f.hi > 0 && hyp(f.x - w.A[0], f.z - w.A[1]) > 9) { this.colo.delete(f.id); f.col = 2; } // la colonne de départ est rendue une fois quittée
      while (f.vi < w.V.length && f.s > w.V[f.vi].s1 + 1) f.vi++;
      if (f.col === 2 && f.s > w.L - 170 && !f.dit) { f.dit = true; this.aireLibre(f); } const h = w.H[f.hi]; if (h) { const d = h.s - f.s; if (d < (h.k === 'C' ? 17 : 34)) { let ok = f.ok; if (!ok) { if (h.k === 'C') { f.wc ??= t; ok = f.col === 2 && this.aireLibre(f) && this.libre(...w.Z, f) && (f.im > 30 || !vols.some(q => q !== f && q.wc !== undefined && abs(q.x - f.x) + abs(q.z - f.z) < 34 && (q.wc < f.wc || (q.x - f.x) * Math.sin(f.h) + (q.z - f.z) * Math.cos(f.h) > 2))); if (ok) { this.occupe(f, ...w.Z); f.col = 3; delete f.wc; } } else if (d < 12) { ok = true; for (const q of LN.get(h.e * 32 + h.l) || []) if (q !== f && q.f !== f && abs(q.y - h.y) < 4.2) { const e = q.u - h.u; if (e > -9 - q.v * 1.5 && e < 11) { ok = false; break; } } if (ok) { const k = h.e * 32 + h.l; f.en = { k, u: h.u, y: h.y, s: (w.V[h.q] || w.V[0]).s0 + 3 }; let l = LN.get(k); if (!l) LN.set(k, l = []); l.push({ u: h.u, y: h.y, v: f.v, f }); } } f.ok = ok; } if (!ok) { stop(d); if (f.v < .3) f.att += dt; } if (f.s >= h.s && ok) { f.hi++; f.ok = false; } } }
      if (f.ln !== null) for (const q of LN.get(f.ln)) if (q !== f && q.f !== f && abs(q.y - f.y) < 4 && q.u > f.u && q.u - f.u < 60) { const g = q.u - f.u - 8.5; lim = Math.min(lim, Math.sqrt(Math.max(0, q.v * q.v + 2 * 3 * g)), Math.max(0, g + q.v * .9)); }
      if (f.s > 6 && f.col >= 1 && !(f.im > 30)) { const sx = Math.sin(f.h), cz = Math.cos(f.h); for (const q of vols) if (q !== f && (f.ln === null || q.ln !== f.ln) && abs(q.x - f.x) + abs(q.z - f.z) < 26 && abs(q.y - f.y) < 3.6) { const dx = q.x - f.x, dz = q.z - f.z, a = dx * sx + dz * cz; if (a > .5 && abs(dx * cz - dz * sx) < 3.2 && Math.cos(q.h - f.h) > -.5 && (q.ln !== null || f.ln === null || q.col === 3 || q.wc !== undefined)) stop(a - 7); } } // hors des voies : on regarde devant
      for (const g of gene) { const dx = g[0] - f.x, dz = g[1] - f.z, d = hyp(dx, dz); if (d < 18 && abs((g[5] || 0) - f.y) < 4 && dx * Math.sin(f.h) + dz * Math.cos(f.h) > 0) stop(d - 7); } // le joueur, s'il vole devant
      for (const g of bas) { const r = g.k ? 17 : 13, dx = g.x - f.x, dz = g.z - f.z, d = hyp(dx, dz); if (d > r - 1 && d < r + 16 && f.y > g.y - 6 && f.y < g.y + 10 && dx * Math.sin(f.h) + dz * Math.cos(f.h) > 0) stop(d - r); } // un gros porteur travaille devant
      f.v = f.v < lim ? Math.min(lim, f.v + 4 * dt) : Math.max(lim, f.v - 7 * dt); f.im = f.v < .15 ? (f.im || 0) + dt : f.im > 30 && f.v < 3 ? f.im : 0; f.s = Math.min(w.L, f.s + f.v * dt); { const i = Math.min(w.n - 1, f.s / w.ds | 0), fr = f.s / w.ds - i, o = i * CH, W = w.w; f.x = W[o] + (W[o + CH] - W[o]) * fr; f.y = W[o + 1] + (W[o + 1 + CH] - W[o + 1]) * fr; f.z = W[o + 2] + (W[o + 2 + CH] - W[o + 2]) * fr; let e = W[o + 3] + (() => { let q = W[o + 3 + CH] - W[o + 3]; return q - Math.round(q / 6.2832) * 6.2832; })() * fr - f.h; e -= Math.round(e / 6.2832) * 6.2832; f.h += e * Math.min(1, dt * 3.2); }
      if (f.s >= w.L - .05) { f.w = null; this.colo.delete(f.id); if (f.k === undefined) { f.e = 'pose'; f.t = t + 3.5; this.pose_(f); } else { f.dead = fini = true; this.vb[f.c] = f.b; this.arrive(f.c, this.city.B[f.b].door); this.done.fly++; this.adone[0]++; } }
    }
    if (fini) this.fly = this.fly.filter(f => !f.dead); this.vols_ = null; this.taxisVol();
  },
  addFly(c, a, b) { const [x, z] = aire(a), f = { id: 2e6 + c * 5, c, k: 0, x, y: a.h + CREUX, z, h: 0, v: 0, s: 0 }; if (!this.colo) this.colo = new Map(); if (!this.decolle(f, a, b, a.h + CREUX, b.h + CREUX)) return this.arrive(c, b.door); f.h = f.w.w[3]; this.fly.push(f); },
  // Aérotaxis : appelés sur un toit, ils déposent sur un autre, attendent un peu, puis reprennent un client ou rentrent
  tarif(a, b) { return Math.round(11 + (abs(a.door.x - b.door.x) + abs(a.door.z - b.door.z)) / 24); },
  visee(i, f, max = 0) { let n = 0; for (const q of this.fly) if (q !== f && q.b === i) n++; for (const q of this.aer) if (q !== f && (q.b === i && q.e === 'vol' || (q.cli >= 0 || q.cli === ME) && q.dest === i)) n++; return n > max; }, // trop d'appareils déjà en route vers ce toit
  hele(c, a, b) { // vrai si une machine accepte la course
    this.appels = (this.appels || 0) + 1; if (!toit(a) || !toit(b) || a === b || loin(a, b) < 60 || a.al || b.al || this.sky.storm > .45) return false; let m = null, md = 1e9; for (const f of this.aer) { if (f.cli >= 0 || f.cli === ME || f.c >= 0 || f.c === ME || f.e === 'vol' || !this.ouvert(this.city.B[f.b])) continue; const o = this.city.B[f.b]; if (o !== a && loin(o, a) < 60) continue; const d = o === a ? 0 : abs(o.x - a.x) + abs(o.z - a.z) + (f.e === 'base' ? 60 : 0); if (d < md) { md = d; m = f; } }
    if (!m || c !== ME && (md > 520 || this.visee(b.id, null, 1))) return false; if (this.visee(a.id)) return false; for (const f of this.aer) if (f !== m && (f.b === a.id && f.e !== 'base' || f.b === a.id && f.cli >= 0)) return false; // un client à la fois par toit
    m.cli = c; m.dest = b.id; m.prix = this.tarif(a, b); if (m.b === a.id && m.e !== 'base') { m.e = 'pose'; m.t = this.t + 3; } else { const o = this.city.B[m.b]; if (!this.decolle(m, o, a, m.y, a.h + DESSUS)) { if (o !== a) { m.cli = -1; return false; } m.y = a.h + DESSUS; m.e = 'pose'; m.t = this.t + 5; } } if (c === ME && m.e === 'pose') { m.t = this.t + 90 * SPM; this.emit('aerola', { id: m.id, b: m.b }); } return true;
  },
  pose_(f) { // l'appareil vient de toucher le toit
    if (f.c >= 0) { const c = f.c, b = this.city.B[f.b]; f.c = -1; this.arrive(c, b.door); this.done.fly++; this.adone[1]++; } else if (f.c === ME) { f.c = -1; this.emit('arrive', { x: this.city.B[f.b].door.x, z: this.city.B[f.b].door.z, aero: 1, b: f.b }); this.adone[1]++; } else if (f.cli === ME) this.emit('aerola', { id: f.id, b: f.b });
    if (f.rentre) { f.rentre = false; f.e = 'base'; f.y = this.city.B[f.b].h + CREUX; } f.t = this.t + (f.cli === ME ? 90 * SPM : f.cli >= 0 ? 4 : 50 + f.id % 60);
  },
  taxisVol() {
    const t = this.t, B = this.city.B; for (const f of this.aer) if (f.e === 'pose' && t > f.t) {
      if (f.cli >= 0) { const c = f.cli, a = B[f.b], b = B[f.dest]; f.cli = -1; if (this.st[c] !== FLY) continue; this.money[c] -= f.prix; if (!b || b.al || !this.decolle(f, a, b, f.y, b.h + DESSUS)) { this.st[c] = IN; this.arrive(c, a.door); continue; } f.c = c; continue; }
      if (f.cli === ME) { f.cli = -1; this.emit('aeropart', {}); }
      const a = B[f.b]; if (!this.ouvert(B[f.base])) f.base = this.aeroSt.find(i => this.ouvert(B[i])) ?? a.id; let b = B[f.base]; if (a !== b && this.visee(b.id)) { let bd = 1e9; b = null; for (const i of this.aeroSt) { const q = B[i], d = abs(q.x - a.x) + abs(q.z - a.z); if (d < bd && (q === a || loin(q, a) > 60 && this.ouvert(q) && !this.visee(i))) { bd = d; b = q; } } if (!b) { f.t = t + 4; continue; } f.base = b.id; } if (a === b) { f.e = 'base'; f.y = b.h + CREUX; continue; } if (this.decolle(f, a, b, f.y, b.h + CREUX)) f.rentre = true; else { f.e = 'base'; f.b = f.base; } }
  },
  embarque() { const f = this.aer.find(f => f.cli === ME && f.e === 'pose'); if (!f) return false; const a = this.city.B[f.b], b = this.city.B[f.dest]; f.cli = -1; if (b.al || !this.decolle(f, a, b, f.y, b.h + DESSUS)) { f.t = this.t; return false; } f.c = ME; return true; }, // le joueur monte à bord
  volDe(c) { return this.fly.find(f => f.c === c) || this.aer.find(f => f.c === c || f.cli === c); },
  quiVol(id) { const B = this.city.B, W = ['rentre dormir', 'rentre chez lui', 'va au travail', 'va manger', 'sort se détendre'], f = this.aer.find(f => f.id === id); if (!f) return null; const o = { id, t: 'Aérotaxi', from: B[f.base].name }; if (f.c === ME) return { ...o, w: 'C\'est le vôtre', d: `Vers ${B[f.b].name}` }; if (f.c >= 0) return { ...o, w: this.name(f.c), d: `${W[this.next[f.c]]} : ${B[f.b].name}`, c: f.c }; if (f.cli >= 0) return { ...o, w: 'Va chercher un client', d: `${this.name(f.cli)} attend sur le toit de ${B[f.b].name}.` }; if (f.cli === ME) return { ...o, w: 'Vient vous chercher', d: `Rendez-vous sur le toit de ${B[f.b].name}.` }; return { ...o, w: f.e === 'pose' ? 'Attend un client' : 'Libre, rentre à sa tour', d: '' }; },
};
