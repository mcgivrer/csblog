// Basse-Lumière — le haut du ciel : gros porteurs venus d'ailleurs et dirigeables publicitaires. Méthodes ajoutées à Sim, sans rendu.
// CD-HEAVY 1200 : il dépose des matières sur le toit d'un entrepôt et repart avec un conteneur de marchandises. VT-UAV 3200 : il livre un blindé acheté par une faction, au bout de ses câbles.
// Dirigeables : une tournée au-dessus des toits, des annonces achetées par de vrais établissements, et le mât d'amarrage quand le vent se lève.
import { P, SPM, LANES } from './sim.js';
import { FIL } from './services.js';
import { FACTIONS, MIL, milId } from './factions.js';
import { autour } from './voies.js';
export const LO0 = 29e5, CROIS = 244, ALT = 158, LOIN = 1500, DEMI = 31.4; // croisière des porteurs, des dirigeables ; distance où l'on perd un porteur de vue ; demi-longueur d'un dirigeable
const E = 640, C = E / 2, hyp = Math.hypot, abs = Math.abs, mi = Math.min, ma = Math.max, tour = a => a - Math.round(a / 6.283185) * 6.283185, vers = (a, b, m) => a + ma(-m, mi(m, b - a));
// sommet réel d'un immeuble, antenne, cheminées et cuves comprises
export const sommet = b => b.type === 6 || b.type === 5 ? 6 : b.h + (b.fil ? { alim: 22, meca: 22, recyc: 14, elec: 10, log: 6 }[b.fil] ?? 7 : b.sub === 'caserne' ? 13 : b.maison ? 1 : b.h > 40 ? 10 + b.h * .1 : 5);
export const pointe = b => b.h * 1.1 + 9.4; // tête du mât d'amarrage : le haut de l'antenne
export const CONT = { bas: .25, h: 2.15 }; // le conteneur sous le ventre du porteur : dessous et hauteur
export const quai = (b, k) => [b.x + (k ? 1 : -1) * b.w * .26, b.z - b.d * .2, b.h + .1];

const etage = d => ALT + d.i * 27; // chacun sa couche : deux tournées peuvent se croiser sans se gêner
export const CIEL = {
  initCiel() {
    const R = this.R, B = this.city.B; this.gros = []; for (let i = 0; i < 3; i++) this.gros.push({ id: LO0 + i, k: 0, e: 'loin', t: this.t + (20 + i * 70 + R() * 40) * SPM, x: 0, y: -99, z: 0, h: 0, v: 0, tr: 0, ch: 0 }); for (let i = 0; i < 2; i++) this.gros.push({ id: LO0 + 10 + i, k: 1, e: 'loin', t: this.t, x: 0, y: -99, z: 0, h: 0, v: 0, tr: 0, ch: 0 });
    for (const b of B) if (b.fil === 'log') { b.qa = null; b.qb = null; }
    this.mats = this.choixMats().map(b => b.id); this.dirig = []; const T = this.tournees(); T.slice(0, mi(3, this.mats.length)).forEach((L, i) => { const d = { id: LO0 + 20 + i, i, e: 'route', L, s: L.len * (.13 + i * .31), x: 0, z: 0, y: ALT + i * 27, h: 0, v: 6.4, mat: this.mats[i], pub: [], pt: 0 }; const p = suivre(L, d.s); d.x = p[0]; d.z = p[1]; d.h = p[2]; this.dirig.push(d); }); this.renouvelle();
  },
  hmax(x, z, r, sauf) { let h = 0; for (const b of this.city.B) if (b !== sauf && abs(b.x - x) < b.w / 2 + r && abs(b.z - z) < b.d / 2 + r) { const s = sommet(b); if (s > h) h = s; } return h; },
  // --- Gros porteurs. Une ligne droite, haute tant qu'il le faut : le profil d'altitude suit le relief des toits et finit à l'aplomb.
  ligne(x0, z0, y0, x1, z1, y1) {
    const L = hyp(x1 - x0, z1 - z0) || 1, n = ma(2, Math.ceil(L / 10)), Y = new Float32Array(n + 1), pas = L / n; for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, s = f * L, ville = ma(-x, x - E, -z, z - E) < 12; Y[i] = ma(ville ? this.hmax(x, z, 13) + 9 : CROIS, mi(CROIS, y1 + (L - s) * .62 + 4, y0 + s * .62 + 4)); } Y[0] = y0; Y[n] = y1;
    for (let i = 1; i <= n; i++) Y[i] = ma(Y[i], Y[i - 1] - 1.1 * pas); for (let i = n - 1; i >= 0; i--) Y[i] = ma(Y[i], Y[i + 1] - 1.1 * pas); Y[n] = y1; return { /* le reste de la descente se fait à la verticale */ x0, z0, x1, z1, L, n, Y, ux: (x1 - x0) / L, uz: (z1 - z0) / L };
  },
  cap(g, a, dt, m = .55) { g.h += ma(-m * dt, mi(m * dt, tour(a - g.h) * 1.4 * dt)); },
  avance(g, dt, vm = 36) { // suit la ligne ; vrai quand il est à l'aplomb et à la bonne hauteur
    const l = g.w, s = g.s, y = q => { const f = ma(0, mi(l.n - .001, q / l.L * l.n)), i = f | 0; return l.Y[i] + (l.Y[i + 1] - l.Y[i]) * (f - i); }, loin = l.L - s, haut = ma(y(s), y(s + g.v * 1.6)), dy = haut - g.y; let v = mi(vm, Math.sqrt(2 * 2.4 * ma(0, loin)) + .15); if (dy > 3) v = mi(v, ma(0, 9 - dy) * 1.6); if (s < 60) v = mi(v, ma(0, 4 + (g.y - l.Y[0]) * .8)); // on prend de la hauteur avant d'avancer
    const route = (q, R) => q !== g && [0, 2, 4, 6].some(k => { const r = mi(loin, g.v * k), w = q.k === undefined || q.e !== 'vient' && q.e !== 'part' ? 0 : q.v * k; return hyp(q.x + (w && q.w.ux * w) - g.x - l.ux * r, q.z + (w && q.w.uz * w) - g.z - l.uz * r) < R; }) && abs(q.y - g.y) < 60, gene = this.dirig.find(q => route(q, 60)) || this.gros.find(q => q.e !== 'loin' && route(q, 32)), dessus = gene && (gene.k === undefined ? g.y > gene.y - 14 : g.y > gene.y || g.y === gene.y && g.id > gene.id); if (gene && (dessus ? g.y < gene.y + 21 : g.y > gene.y - 21 || haut > gene.y - 21)) v = mi(v, 2.5); // un dirigeable ou un autre porteur sur la route : on passe franchement au-dessus, ou l'on attend
    g.v += ma(-4.5 * dt, mi(3 * dt, v - g.v)); g.s = mi(l.L, s + g.v * dt); g.x = l.x0 + l.ux * g.s; g.z = l.z0 + l.uz * g.s; const bas = loin < 1 ? l.Y[l.n] : haut, vy = bas > g.y ? 8 : mi(9, 1.2 + (g.y - bas) * .5); let d = bas - g.y; if (gene) d = dessus ? ma(d, gene.y + 24 - g.y) : mi(d, ma(0, gene.y - 24 - g.y)); else if (d < 0 && this.vols().some(f => hyp(f.x - g.x, f.z - g.z) < (g.k ? 16 : 12) && f.y < g.y + 4 && f.y > g.y - 14)) d = 0; // on laisse passer dirigeables et voitures volantes avant de descendre
    g.y += ma(-vy * dt, mi(vy * dt, d)); if (g.v > 3) this.cap(g, Math.atan2(l.ux, l.uz), dt); return loin < .4 && abs(g.y - l.Y[l.n]) < .15;
  },
  horizon(x, z, dirs) { // d'où il arrive : la direction la plus dégagée parmi quelques-unes
    let m = null; for (let k = 0; k < 4; k++) { const a = this.R() * 6.2832, d = [Math.cos(a), Math.sin(a)]; let q = 0; for (let s = 0; s < 260; s += 26) q = ma(q, this.hmax(x + d[0] * s, z + d[1] * s, 13) - s * .5); if (!m || q < m.q) m = { q, d }; } return [C + m.d[0] * LOIN, C + m.d[1] * LOIN];
  },
  vols() { return [...this.fly, ...this.aer.filter(f => f.e === 'vol')]; },
  basCiel() { return this.gros.filter(g => g.e !== 'loin' && g.y < 118); }, // porteurs mêlés au trafic
  place_(p, g) { return !this.dirig.some(d => d.e !== 'route' && hyp(d.x - p[0], d.z - p[1]) < 85) && !this.gros.some(q => q !== g && q.e !== 'loin' && q.px !== undefined && hyp(q.px - p[0], q.pz - p[1]) < 42); }, // deux porteurs ne travaillent jamais l'un sous l'autre
  calme() { const W = this.sky; return W.storm < .35 && W.snow < .7 && W.wind < 15; },
  stepCiel(dt) {
    const t = this.t, B = this.city.B; for (const g of this.gros) (g.k ? this.titan(g, dt) : this.fret(g, dt)); for (const d of this.dirig) this.vole(d, dt);
    for (const b of this.log_ ||= B.filter(b => b.fil === 'log')) { // monte-charge des toits : l'arrivage descend, l'expédition se prépare
      if (b.qa && t > b.qa.t) { b.qa.d += dt * .45; if (b.qa.d > CONT.h + .2) { b.raw += 260; b.qa = null; } } if (b.qb && b.qb.d > 0) b.qb.d = ma(0, b.qb.d - dt * .45); else if (!b.qb && b.stock > 900 && !b.al && this.pow[b.block]) { b.stock -= 260; b.qb = { d: CONT.h + .2, c: this.R() * 5 | 0 }; } }
  },
  // Fret : horizon → toit d'un entrepôt → horizon
  fret(g, dt) {
    const t = this.t, B = this.city.B; if (g.e === 'loin') { if (t < g.t) return; const h = this.hour(); if (!this.calme() || (h < 5 || h > 23) && this.R() < .8) { g.t = t + 25 * SPM; return; } const L = this.log_.filter(b => !b.al && !b.qa && this.pow[b.block] && this.place_(quai(b, 0), g)); if (!L.length) { g.t = t + 8 * SPM; return; } const b = L.sort((a, c) => (a.raw - (a.qb ? 600 : 0)) - (c.raw - (c.qb ? 600 : 0)))[0], [x, z] = quai(b, 0), [X, Z] = this.horizon(x, z); g.b = b.id; g.px = x; g.pz = z; g.w = this.ligne(X, Z, CROIS, x, z, this.hmax(x, z, 11) + 8); g.s = 0; g.x = X; g.z = Z; g.y = CROIS; g.v = 34; g.h = Math.atan2(g.w.ux, g.w.uz); g.e = 'vient'; g.ch = 1 + (this.R() * 5 | 0); g.tr = 0; return; }
    const b = B[g.b], perdu = b.al || b.type !== 4, lon = Math.PI / 2, face = abs(tour(lon - g.h)) < 1.571 ? lon : lon + Math.PI; if (g.e === 'vient') { if (this.avance(g, dt) && g.v < .3) { g.e = perdu ? 'part' : 'aligne'; if (perdu) this.rentreFret(g); } else if (g.w.L - g.s < 30) this.cap(g, face, dt); return; }
    const [qx, qz, qy] = quai(b, g.e === 'glisse' || g.e === 'croche' || g.e === 'accroche' ? 1 : 0), sol = g.y + CONT.bas - qy, file = v => mi(sol, g.tr + mi(v, .6 + (sol - g.tr) * .8) * dt); // sol : longueur de câble qui pose le conteneur
    if (g.e === 'aligne') { this.cap(g, face, dt); if (abs(tour(face - g.h)) < .03) { g.h = face; g.e = 'pose'; } }
    else if (g.e === 'pose') { g.tr = file(5); if (g.tr >= sol - .03) { b.qa = { t: t + (18 + this.R() * 20) * SPM, d: 0, c: g.ch - 1 }; g.ch = 0; g.t = t + 2.2; g.e = 'decroche'; } }
    else if (g.e === 'decroche') { if (t > g.t) { g.tr = ma(0, g.tr - 6 * dt); if (!g.tr) { if (b.qb && !(b.qb.d > 0) && !perdu) g.e = 'glisse'; else this.rentreFret(g); } } }
    else if (g.e === 'glisse') { const dx = qx - g.x, dz = qz - g.z, d = hyp(dx, dz), v = mi(d, mi(2.2, .25 + d * .7) * dt); if (d > .04) { g.x += dx / d * v; g.z += dz / d * v; } else g.e = 'croche'; }
    else if (g.e === 'croche') { if (!b.qb) { g.e = 'remonte'; return; } g.tr = file(6); if (g.tr >= sol - .03) { g.t = t + 2.2; g.e = 'accroche'; } }
    else if (g.e === 'accroche') { if (t > g.t) { if (b.qb) { g.ch = 1 + b.qb.c; b.qb = null; this.pj.log.x += 260; } g.e = 'remonte'; } }
    else if (g.e === 'remonte') { g.tr = ma(0, g.tr - 5 * dt); if (!g.tr) this.rentreFret(g); }
    else if (g.e === 'part') { this.coince(g, dt); if (this.avance(g, dt, 40) || g.w.L - g.s < 80) { g.e = 'loin'; g.y = -99; g.b = -1; g.t = t + (35 + this.R() * 45) * SPM; } }
  },
  coince(g, dt) { g.att = g.v < .3 ? (g.att || 0) + dt : 0; if (g.att > 25) { g.att = 0; this.rentreFret(g); } }, // la voie est prise au-dessus de lui : il cherche une autre sortie
  rentreFret(g) { const [X, Z] = this.horizon(g.x, g.z); g.w = this.ligne(g.x, g.z, g.y, X, Z, CROIS); g.s = 0; g.v = 0; g.e = 'part'; },
  // Blindés : la faction paie, le porteur descend la machine au bout de ses câbles, dans la voie qui passe devant un de ses immeubles
  sites(f) { // devant quel garage du fief la livraison est-elle la plus facile ?
    this.sit ||= {}; if (this.sit[f]) return this.sit[f]; const L = []; for (const b of this.city.B) { if (b.zone !== FACTIONS[f].zone || b.type === 6 || b.maison || !b.gar || b.sub === 'rue' || b.sub === 'noel' || b.sub === 'caserne' || b.sub === 'hopital') continue; const k = this.poseDe(b), [x, z] = k; let ko = false; autour(x, z, (Q, s, lat) => { if (abs(lat) < Q.d + 14) ko = true; }); if (ko || ma(-x, x - E, -z, z - E) > -6) continue; for (const l of this.city.lines) if (!l.bus) for (let i = 1; i <= l.pts.length; i++) { const a = l.pts[i - 1], c = l.pts[i % l.pts.length], t = ma(0, mi(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / ((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2 || 1))); if (hyp(a[0] + (c[0] - a[0]) * t - x, a[1] + (c[1] - a[1]) * t - z) < 14) { ko = true; break; } } if (ko) continue; L.push({ b: b.id, y: this.hmax(x, z, 13) + 9, x, z, h: k[2] }); }
    return this.sit[f] = L.sort((a, b) => a.y - b.y).slice(0, 6).map(q => q.b);
  },
  pDe: b => mi(P - 26, b.gar.pg + 7), poseDe(b) { return this.pathPos({ kind: 1, seg: b.gar.seg, lane: 1, lat: LANES[1], lat0: LANES[1], p: this.pDe(b), from: -1, tl: 0 }); },
  livraison(f, m, pts) { // appelée par une faction : vrai si un porteur prend la commande
    if (m > 2 || !this.gros || !this.calme()) return false; const g = this.gros.find(g => g.k === 1 && g.e === 'loin' && this.t > g.t); if (!g) return false; const S = this.sites(f).filter(i => !this.city.B[i].al && this.place_(this.poseDe(this.city.B[i]), g)); if (!S.length) return false; const b = this.city.B[S[this.R() * S.length | 0]], [x, z, h] = this.poseDe(b), [X, Z] = this.horizon(x, z);
    g.px = x; g.pz = z; g.w = this.ligne(X, Z, CROIS, x, z, this.hmax(x, z, 13) + 9); g.s = 0; g.x = X; g.z = Z; g.y = CROIS; g.v = 34; g.h = Math.atan2(g.w.ux, g.w.uz); g.b = b.id; g.f = f; g.m = m; g.vid = milId(m, f, this.fac.q++); g.fin = h; g.pts = pts.map(q => q.id); g.ch = 1; g.tr = 0; g.e = 'vient'; g.car = null; this.emit('news', { m: `${FACTIONS[f].s} fait venir ${MIL[m].dit} par les airs` }); return true;
  },
  titan(g, dt) {
    const t = this.t, B = this.city.B; if (g.e === 'loin') return; const b = B[g.b];
    if (g.e === 'vient') { if (this.avance(g, dt, 32) && g.v < .3) g.e = 'aligne'; else if (g.w.L - g.s < 30) this.cap(g, g.fin, dt, .4); return; }
    if (g.e === 'aligne') { this.cap(g, g.fin, dt, .4); if (abs(tour(g.fin - g.h)) < .02) { g.h = g.fin; g.e = 'pose'; g.t = t; } return; }
    if (g.e === 'pose') { // les sept derniers mètres demandent une place dans la file
      const bas = g.y + .75, reste = bas - g.tr, garde = g.car ? 0 : 7; if (!g.car && reste < 7.6) { const k = this.place(b, g); if (k) { g.car = k.id; } else if (t > g.t + 90 && garde) { this.remonte(g); return; } } const k = g.car && this.cars.find(k => k.id === g.car); if (g.car && !k) { g.ch = 0; g.e = 'remonte'; return; } g.tr += mi(4.5, .5 + ma(0, reste - garde) * .7) * dt; g.tr = mi(g.tr, bas - garde); if (k) { k.y = ma(0, bas - g.tr); if (bas - g.tr < .04) { k.y = 0; k.susp = false; k.v = 0; g.ch = 0; g.car = null; g.t = t + 1.6; g.e = 'remonte'; } } return; }
    if (g.e === 'remonte') { if (t > g.t) { g.tr = ma(0, g.tr - 6 * dt); if (!g.tr) this.rentreFret(g); } return; }
    if (g.e === 'part') { this.coince(g, dt); if (this.avance(g, dt, 38) || g.w.L - g.s < 80) { g.e = 'loin'; g.y = -99; g.b = -1; g.ch = 0; g.t = t + (50 + this.R() * 60) * SPM; } }
  },
  remonte(g) { g.e = 'remonte'; g.t = this.t; }, // rue encombrée : il garde sa charge et repart
  place(b, g) { // la machine prend sa place dans la voie, encore suspendue : ceux qui arrivent derrière s'arrêtent
    const s = b.gar, kind = MIL[g.m].kind, p = this.pDe(b), l = this.seg[s.seg * 2 + 1], i = this.slot(l, p, 9, 13, 5); if (i < 0 || this.cars.some(k => k.ph && k.gb === b)) return null; const [x, z] = this.poseDe(b); if (this.me.on && hyp(this.me.x - x, this.me.z - z) < 7) return null; for (const o of this.obs) if (hyp(o[0] - x, o[1] - z) < 9) return null;
    const L = g.pts.map(i => this.city.B[i]).filter(q => !q.al), Q = this.city.B[this.fac.hq[g.f]], J = [...L.map(b => ({ door: b.door, k: 'pat', bl: b.block })), { door: this.dock(Q, kind), k: 'home' }], car = { id: g.vid, c: -1, kind, seg: s.seg, lane: 1, lat: LANES[1], p, v: 0, from: -1, tl: 0, wait: 0, to: J[0].door, odo: 0, go: false, mil: g.m, fac: g.f, base: Q, job: J[0], tour: J.slice(1), susp: true, y: 7 }; l.splice(i, 0, car); this.cars.push(car); this.nk[kind]++; this.pose(car); return car;
  },
  // --- Dirigeables
  choixMats() { // des tours dont l'antenne domine tout à 72 m à la ronde : la coque peut tourner librement au vent
    const L = this.city.B.filter(b => b.type < 4 && !b.maison && b.sub !== 'hopital' && b.h > 58 && b.h < 135), ok = L.filter(b => { const y = pointe(b); return this.city.B.every(q => q === b || ma(abs(q.x - b.x) - q.w / 2, 0) ** 2 + ma(abs(q.z - b.z) - q.d / 2, 0) ** 2 > 72 ** 2 || sommet(q) < y - 12.5); }), o = []; for (const b of ok.sort((a, b) => b.h - a.h)) if (o.every(q => hyp(q.x - b.x, q.z - b.z) > 150) && o.length < 3) o.push(b); return o;
  },
  degage(x, z, y = ALT) { return this.hmax(x, z, 25) < y - 13; },
  chemin(a, b) { // A* sur une grille de 16 m, au-dessus des toits, entre les plus hautes tours
    const G = 16, M = 6, W = Math.ceil(E / G) + M * 2, k = (i, j) => i * W + j, ij = p => [mi(W - 1, ma(0, Math.round(p[0] / G) + M)), mi(W - 1, ma(0, Math.round(p[1] / G) + M))], L = this.gril ||= Uint8Array.from({ length: W * W }, (_, q) => this.degage((Math.floor(q / W) - M) * G, (q % W - M) * G) ? 1 : 0), [ai, aj] = ij(a), [bi, bj] = ij(b), g = new Float32Array(W * W).fill(1e9), de = new Int32Array(W * W).fill(-1), O = [[0, k(ai, aj)]]; g[k(ai, aj)] = 0;
    while (O.length) { let m = 0; for (let i = 1; i < O.length; i++) if (O[i][0] < O[m][0]) m = i; const [, q] = O.splice(m, 1)[0]; if (q === k(bi, bj)) break; const i = q / W | 0, j = q % W; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= W || J >= W || !L[k(I, J)] && k(I, J) !== k(bi, bj)) continue; const c = g[q] + hyp(di, dj); if (c < g[k(I, J)] - 1e-4) { g[k(I, J)] = c; de[k(I, J)] = q; O.push([c + hyp(I - bi, J - bj), k(I, J)]); } } }
    const o = []; for (let q = k(bi, bj); q >= 0; q = de[q]) o.push([(Math.floor(q / W) - M) * G, (q % W - M) * G]); o.reverse(); if (o.length < 2) return [a, b]; o[0] = a; o[o.length - 1] = b; const clair = (p, q) => { const d = hyp(q[0] - p[0], q[1] - p[1]), n = Math.ceil(d / 8); for (let i = 1; i < n; i++) if (!this.degage(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)) return false; return true; }, r = [o[0]]; for (let i = 0; i < o.length - 1;) { let j = o.length - 1; while (j > i + 1 && !clair(o[i], o[j])) j--; r.push(o[j]); i = j; } return r;
  },
  tournees() { // trois boucles : le tour des quartiers, le parc et la grande place, l'est et les Forges
    const T = [[[70, 90], [330, 60], [585, 110], [560, 330], [330, 250], [90, 300]], [[256, 256], [300, 400], [150, 560], [40, 400]], [[470, 190], [600, 300], [560, 560], [380, 590], [330, 400]]]; return T.map(W => { const Q = W.map(p => this.proche(p)), o = []; Q.forEach((p, i) => { const L = this.chemin(p, Q[(i + 1) % Q.length]); o.push(...L.slice(0, -1)); }); return lisse(o, true); });
  },
  proche([x, z]) { for (let r = 0; r < 200; r += 12) for (let a = 0; a < 6.28; a += .7) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.degage(X, Z)) return [X, Z]; } return [x, z]; },
  ventDe() { const w = 2.2 + Math.sin(this.sky.doy * .9) * 1.2 + .5 * Math.sin(this.t / 700); return Math.atan2(-Math.cos(w), -Math.sin(w)) + Math.PI; }, // cap d'un dirigeable qui fait face au vent, avec les mêmes nuages que le ciel
  renouvelle() { const B = this.city.B, L = B.filter(b => (b.type === 2 || b.type === 3) && !b.al && this.pow[b.block] && b.sub !== 'noel' && b.stock > 20); this.pubT = this.t + 6 * 60 * SPM; for (const d of this.dirig) { d.pub = []; for (let i = 0; i < 2 && L.length; i++) d.pub.push(L.splice(this.R() * L.length | 0, 1)[0].id); } },
  annonce(b, x, z) { for (const d of this.dirig || []) if (d.e !== 'amarre' && (d.pub[0] === b || d.pub[1] === b) && abs(d.x - x) < 230 && abs(d.z - z) < 230) return true; return false; }, // l'affiche est-elle au-dessus de cette personne ?
  vole(d, dt) {
    const t = this.t, ALT = etage(d), h = this.hour(), b = this.city.B[d.mat], y = pointe(b) + .2, repos = h > 3 + d.i * .5 && h < 5 + d.i * .4, veut = this.sky.wind > 12.5 || this.sky.storm > .3 || this.sky.snow > .75 || repos, face = this.ventDe(), u = [Math.sin(d.fa ?? face), Math.cos(d.fa ?? face)]; if (b.al && d.e !== 'route') { d.e = 'route'; }
    if (d.e === 'route') { if (t > this.pubT) this.renouvelle(); d.s = (d.s + d.v * dt) % d.L.len; const p = suivre(d.L, d.s), q = suivre(d.L, d.s + 26); d.x = p[0]; d.z = p[1]; d.v = vers(d.v, 6.4, .3 * dt); d.y = vers(d.y, ALT, .8 * dt); this.vire(d, Math.atan2(q[0] - d.x, q[1] - d.z), dt); if (veut && !b.al && t > (d.pt || 0)) { d.fa = face; const v = [Math.sin(face), Math.cos(face)], loin = [b.x - v[0] * 150, b.z - v[1] * 150], pres = [b.x - v[0] * (DEMI + 4), b.z - v[1] * (DEMI + 4)]; d.w = lisse([[d.x, d.z], [d.x + Math.sin(d.h) * 45, d.z + Math.cos(d.h) * 45], ...this.chemin([d.x + Math.sin(d.h) * 45, d.z + Math.cos(d.h) * 45], loin).slice(1), pres], false); d.q = 0; d.e = 'approche'; } return; }
    if (d.e === 'approche') { const L = d.w, r = L.len - d.q, gene = this.gros.some(q => q.e !== 'loin' && abs(q.y - d.y) < 46 && hyp(q.x - d.x - Math.sin(d.h) * 25, q.z - d.z - Math.cos(d.h) * 25) < 75); d.v = vers(d.v, mi(6.4, .5 + r * .055), .5 * dt); d.q = mi(L.len, d.q + d.v * dt); const p = suivre(L, d.q), q = suivre(L, mi(L.len, d.q + 24)); d.x = p[0]; d.z = p[1]; const D = hyp(d.x - b.x, d.z - b.z); if (!gene) d.y = vers(d.y, D < 190 ? y + (ALT - y) * ma(0, mi(1, (D - 95) / 95)) : ALT, 1.6 * dt); this.vire(d, r < 30 ? d.fa : Math.atan2(q[0] - d.x, q[1] - d.z), dt); if (r < .3) { d.e = 'accoste'; } return; }
    if (d.e === 'accoste') { const X = b.x - u[0] * DEMI, Z = b.z - u[1] * DEMI, D = hyp(X - d.x, Z - d.z); this.vire(d, d.fa, dt); d.x = vers(d.x, X, .5 * dt); d.z = vers(d.z, Z, .5 * dt); d.y = vers(d.y, y, .6 * dt); d.v = 0; if (D < .1 && abs(d.y - y) < .1 && abs(tour(d.fa - d.h)) < .05) { d.e = 'amarre'; d.mt = t; } return; }
    if (d.e === 'amarre') { d.h += tour(face - d.h) * mi(1, dt * .02); d.fa = d.h; d.x = b.x - Math.sin(d.h) * DEMI; d.z = b.z - Math.cos(d.h) * DEMI; d.y = y; d.v = 0; if (!veut && t > d.mt + 60 * SPM) { d.e = 'recule'; d.q = 0; } return; } // le nez au mât, il pivote avec le vent
    if (d.e === 'recule') { d.v = vers(d.v, 2.6, .25 * dt); d.q += d.v * dt; d.x -= Math.sin(d.h) * d.v * dt; d.z -= Math.cos(d.h) * d.v * dt; d.y = vers(d.y, ALT, 1.6 * dt); if (d.q > 62 && d.y > ALT - 1) { d.v = 0; let m = 0, bd = 1e9; for (let s = 0; s < d.L.len; s += 12) { const p = suivre(d.L, s), e = hyp(p[0] - d.x, p[1] - d.z) - 40 * Math.cos(tour(Math.atan2(p[0] - d.x, p[1] - d.z) - d.h)); if (e < bd) { bd = e; m = s; } } const p = suivre(d.L, m), q = suivre(d.L, m + 30), a = [d.x + Math.sin(d.h) * 40, d.z + Math.cos(d.h) * 40]; d.w = lisse([[d.x, d.z], ...(this.degage(...a) ? [a] : []), ...this.chemin(this.degage(...a) ? a : [d.x, d.z], [p[0], p[1]]).slice(1), [q[0], q[1]]], false); d.s = (m + 30) % d.L.len; d.q = 0; d.e = 'reprend'; } return; }
    if (d.e === 'reprend') { d.v = vers(d.v, 6.4, .3 * dt); d.q += d.v * dt; if (d.q >= d.w.len) { d.e = 'route'; d.s += d.q - d.w.len; d.w = null; d.pt = t + 30 * SPM; return; } const p = suivre(d.w, d.q), q = suivre(d.w, mi(d.w.len, d.q + 24)); d.x = p[0]; d.z = p[1]; d.y = vers(d.y, ALT, .8 * dt); if (d.w.len - d.q > 2) this.vire(d, Math.atan2(q[0] - d.x, q[1] - d.z), dt); }
  },
  vire(d, a, dt) { const e = tour(a - d.h), m = .16; d.vh = vers(d.vh || 0, ma(-m, mi(m, e * .5)), .05 * dt); d.h += d.vh * dt; },
  // --- Ce que la page reçoit
  hautDuCiel(k) { // rangs de 10 : numéro, sorte, x, y, z, cap, vitesse, câble, charge, état ; k reçoit les blindés encore en l'air
    const o = []; for (const g of this.gros) if (g.e !== 'loin') { o.push(g.id - LO0, g.k, g.x, g.y, g.z, g.h, g.v, g.tr, g.ch, g.e === 'part' || g.e === 'vient' ? 1 : 0); if (g.k && g.ch && !g.car) k.push(g.vid, g.x, g.z, g.h, MIL[g.m].kind, 0, 12, 0, 0, g.y + .75 - g.tr, 0); }
    for (const d of this.dirig) o.push(d.id - LO0, 2, d.x, d.y, d.z, d.h, d.v, 0, d.i, d.e === 'amarre' ? 1 : 0); return new Float32Array(o);
  },
  toitsLog() { const o = []; for (const b of this.log_ || []) for (const [q, k] of [[b.qa, 0], [b.qb, 1]]) if (q) { const [x, z, y] = quai(b, k); o.push(x, y - q.d, z, q.c); } return new Float32Array(o); },
  quiCiel(id) {
    const B = this.city.B, i = id - LO0, d = i >= 20 && this.dirig.find(d => d.id === id); if (d) return { id, t: 'Dirigeable publicitaire', from: B[d.mat].name, w: d.e === 'amarre' ? `Amarré à ${B[d.mat].name}` : d.e === 'route' ? 'En tournée au-dessus des toits' : 'Rejoint ou quitte son mât', d: d.pub.length ? `Annonces : ${d.pub.map(i => B[i].name).join(' et ')}.` : '' };
    const g = this.gros.find(g => g.id === id); if (!g || g.e === 'loin') return null; const b = B[g.b]; if (g.k) return { id, t: 'VT-UAV 3200 Titan-Hauler', from: 'une autre ville', w: g.ch ? `Livre ${MIL[g.m].dit}` : 'Repart à vide', d: g.ch ? `Pour ${FACTIONS[g.f].s}, devant ${b.name}.` : '' }; return { id, t: 'CD-HEAVY 1200 Cargo-Hauler', from: 'une autre ville', w: g.e === 'part' || g.e === 'remonte' ? g.ch ? 'Emporte un conteneur' : 'Repart à vide' : g.ch ? 'Apporte des matières' : 'Prend un conteneur', d: b ? `${b.name}, sur le toit.` : '' };
  },
};
// Courbe lisse par des points, échantillonnée tous les 4 m : rangs [x, z] et longueur
function lisse(Q, ferme) {
  const p = Q.filter((q, i) => !i || hyp(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]) > 6), n = p.length, at = i => ferme ? p[(i + n) % n] : p[mi(n - 1, ma(0, i))], R = 58; // chaque coude devient un arc, aussi large que les côtés le permettent
  const o = []; for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), lu = hyp(a[0] - b[0], a[1] - b[1]), lv = hyp(c[0] - b[0], c[1] - b[1]); if (!ferme && (i === 0 || i === n - 1)) { o.push(b); continue; } const t = mi(R, lu * .48, lv * .48), m = ma(4, Math.ceil(t / 5)); for (let k = 0; k <= m; k++) { const q = k / m, w = 1 - q; o.push([0, 1].map(j => (b[j] + (a[j] - b[j]) / lu * t) * w * w + 2 * w * q * b[j] + (b[j] + (c[j] - b[j]) / lv * t) * q * q)); } }
  if (ferme) o.push([...o[0]]); const D = [0]; for (let i = 1; i < o.length; i++) D.push(D[i - 1] + hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const len = D[D.length - 1], m = ma(2, Math.round(len / 4)), w = new Float32Array((m + 1) * 2); for (let i = 0, k = 1; i <= m; i++) { const s = len * i / m; while (k < o.length - 1 && D[k] < s) k++; const f = (s - D[k - 1]) / ma(1e-6, D[k] - D[k - 1]); w[i * 2] = o[k - 1][0] + (o[k][0] - o[k - 1][0]) * f; w[i * 2 + 1] = o[k - 1][1] + (o[k][1] - o[k - 1][1]) * f; } return { w, n: m, len, ferme };
}
export function suivre(L, s) { if (L.ferme) s = (s % L.len + L.len) % L.len; const f = ma(0, mi(L.n - 1e-3, s / L.len * L.n)), i = f | 0, k = f - i, w = L.w, x = w[i * 2] + (w[i * 2 + 2] - w[i * 2]) * k, z = w[i * 2 + 1] + (w[i * 2 + 3] - w[i * 2 + 1]) * k; return [x, z, Math.atan2(w[i * 2 + 2] - w[i * 2], w[i * 2 + 3] - w[i * 2 + 1])]; }
