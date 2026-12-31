// Basse-Lumière — passages : personne ne s'efface tant qu'on peut le voir. Portes et halls d'immeuble, parcs et marché, portières, bus, trams et ascenseurs.
// Un trajet scénarisé (étape 5 de la marche) mène l'habitant point par point ; il n'est retiré de l'image qu'une fois caché derrière un mur ou assis dans un véhicule. Aucun rendu.
import { makeDoor, linePos, P, H, ME, WALKTO } from './sim.js';
import { PARC } from './quartiers.js';
import { sortieNoel } from './noel-sim.js';
import { HORS, PORTES_BUS, PORTES_RAME, SEUIL, SOL_BUS, VOISINE, placeLibre, porteDe } from './places.js';
const WALK = 1, WAIT = 2, RIDE = 3, CAR = 4;
export const HALL = { l: 1.5, h: 2.35, prof: 2.5, larg: 3.6 }, SALLE = 9; // ouverture, puis hall derrière la façade ; SALLE : secondes laissées à un client pour se lever et gagner la porte
const DEDANS = [[0, 1], [0, -1], [1, 0], [-1, 0]], abs = Math.abs;
export const facade = b => { const n = DEDANS[b.door.side]; return b.door.side < 2 ? abs(b.z - n[1] * b.d / 2 - b.door.z) : abs(b.x - n[0] * b.w / 2 - b.door.x); }; // du milieu du trottoir à la façade
export const seuil = (b, d, u) => { const n = DEDANS[b.door.side], f = facade(b) + d; return [b.door.x + n[0] * f + n[1] * u, b.door.z + n[1] * f + n[0] * u]; }; // d : mètres derrière la façade ; u : écart à l'axe
const V = 3.2, PLACES = 8;
// Tour d'escalier, à côté de chaque cage : de u0 à u1 le long de la rue, porte entre u1 et um. On entre, on tourne derrière le panneau, on ressort en haut
export const TOUR = { u0: -3.55, um: -2.35, u1: -1.15, up: -1.8, uc: -3.05 };
const cageAt = (a, u, v) => a.hz ? [a.x + u, a.z + v * a.q] : [a.x + v * a.q, a.z + u];
// Portillon d'un arrêt de tram : sur le trottoir de sa cage d'ascenseur, pas sur celui d'en face
export function portillon(city, o) { if (o.dr) return o.dr; const D = city.stations[o.st].door; if (!o.pf) return o.dr = D; const { hz, q } = o.pf, bx = hz ? D.bx : Math.round(D.x / P) - (q < 0 ? 1 : 0), bz = hz ? Math.round(D.z / P) - (q < 0 ? 1 : 0) : D.bz; return o.dr = makeDoor(bx, bz, hz ? q > 0 ? 0 : 1 : q > 0 ? 2 : 3, hz ? D.x : D.z); }
export const attente = (o, D, c) => { const F = o.pf; if (F) { const a = (c * .618 % 1 - .5) * 21, b = (c * .377 % 1 - .5) * 1.9 + F.q * .3; return [F.x + (F.hz ? a : b), F.z + (F.hz ? b : a), F.y]; } const a = (c * .618 % 1 - .5) * 11, b = (c * .377 % 1 - .5) * 3; return [D.x + (D.side < 2 ? a : b), D.z + (D.side < 2 ? b : a), 0]; };

export const PASSAGES = {
  enVue(x, z, r = 175) { return this.vx !== undefined && abs(x - this.vx) < r && abs(z - this.vz) < r; }, // à portée de vue
  // Met un habitant sur un trajet : p, liste de [x, z, y] ; f : ce qu'il fait au bout. x, z : position exacte de départ
  sur(c, x, z, p, f, o = {}) { const e = p[p.length - 1]; if (f === 'rue' && e && !(e[2] > 2)) p[p.length - 1] = [...this.contour(e[0], e[1]), 0]; this.x[c] = x; this.z[c] = z; this.leg[c] = 5; (this.rt ||= new Map()).set(c, { p, i: 0, f, w: 0, y: 0, ...o }); },
  lache(c) { const r = this.rt?.get(c); if (!r) return; this.rt.delete(c); this.leg[c] = 0; }, // heurté, évanoui, éjecté : le trajet s'arrête là
  vuEn(c) { if (this.leg[c] === 5) return [this.x[c], this.z[c]]; return this.contour(this.x[c] + this.ox[c], this.z[c] + this.oz[c]); }, // position affichée
  trajet(c, dt) {
    const r = this.rt?.get(c); if (!r) { this.leg[c] = 2; const D = this.target(c); this.tx[c] = D.x; this.tz[c] = D.z; return true; } if (r.w > this.t || r.cab) return true; let m = (r.v || Math.min(1.9, this.sp[c])) * dt;
    while (r.i < r.p.length) { const q = r.p[r.i]; if (q.length > 3) { [this.x[c], this.z[c], r.y] = q; r.w = this.t + q[3]; r.cache = 1; r.i++; return true; } const dx = q[0] - this.x[c], dz = q[1] - this.z[c], d = Math.hypot(dx, dz), y = q[2] ?? r.y; if (d > m) { this.x[c] += dx / d * m; this.z[c] += dz / d * m; r.y += (y - r.y) * m / d; return true; } m -= d; this.x[c] = q[0]; this.z[c] = q[1]; r.y = y; r.i++; }
    if (r.f === 'cage') { r.q = 1; return true; } if (r.f === 'cabine') { r.cab = 1; r.e = 0; return true; } this.rt.delete(c);
    if (r.f === 'siege' || r.f === 'nav') return this.finPort(c, r); // spaceport
    if (r.f === 'rue') { this.x[c] -= this.ox[c]; this.z[c] -= this.oz[c]; this.path(c, r.d, this.target(c)); return true; }
    if (r.f === 'attend') { const [l, i, j] = r.g; this.st[c] = WAIT; this.city.lines[l].wait[i].push({ c, j }); return 2; }
    if (r.f === 'bus' || r.f === 'rame') { this.st[c] = RIDE; return 2; }
    if (r.f === 'garage') { this.st[c] = CAR; const B = this.city.B; this.gq.push({ c, b: B[r.b], to: B[this.dest[c]], kind: r.k, t: this.t }); return 2; }
    return false; // 'entre', 'voiture' : la suite est celle d'une marche ordinaire
  },
  // --- Immeubles : on franchit la porte, on fait un pas dans le hall, on tourne du côté que la caméra ne voit pas
  cote(b) { const n = DEDANS[b.door.side]; return this.vx === undefined || (this.vx - b.door.x) * n[1] + (this.vz - b.door.z) * n[0] >= 0 ? 1 : -1; },
  sort(c, b, d = b.door) { // quitte un lieu à pied ; d : la porte d'où part le chemin
    if (b.sub === 'port') return this.sortPort(c);
    this.st[c] = WALK; this.walkers.push(c); const but = [d.x + this.ox[c], d.z + this.oz[c]];
    if (b.type === PARC) { const o = this.vu?.get(c), ici = o && this.t - o[2] < 4; this.vu?.delete(c); const [x, z] = ici ? o : but; return this.sur(c, x, z, b.sub === 'noel' && ici ? [...sortieNoel(x, z), but] : [but], 'rue', { d }); }
    if (b.al || b.type > PARC) return this.sur(c, ...but, [], 'rue', { d }); if (b.sub === 'ecole' && this.dansLaCour(c)) { const o = this.vu.get(c); this.vu.delete(c); return this.sur(c, o[0], o[1], [this.porteCour(b, c), [...seuil(b, 1.3, this.cote(b) * 1.5), 0, 7], seuil(b, 1.15, -.32), seuil(b, -.6, -.32), but], 'rue', { d }); } const s = this.cote(b), salle = this.room === b.id, p = [seuil(b, 1.15, -.32), seuil(b, -.6, -.32), but]; if (salle) { this.emit('sort', { c, t: this.t + SALLE }); return this.sur(c, ...p[0], p, 'rue', { d, w: this.t + SALLE, cache: 1 }); }
    this.sur(c, ...seuil(b, 1.3, s * 1.5), p, 'rue', { d });
  },
  entre(c) { // arrivé devant la porte de sa destination ; renvoie faux s'il n'y a rien à montrer
    const b = this.city.B[this.dest[c]], [x, z] = this.vuEn(c); if (b.sub === 'port') return this.entrePort(c); if (b.type === PARC) { (this.vu ||= new Map()).set(c, [x, z, this.t]); this.presT = -9; return false; } if (b.al || b.type > PARC) return false;
    this.sur(c, x, z, [seuil(b, -.6, .32), seuil(b, 1.15, .32), ...(this.room === b.id ? [] : [seuil(b, 1.3, this.cote(b) * 1.5)])], 'entre'); return true;
  },
  parking(b) { const g = b.gar, n = DEDANS[g.side]; return [g.x + n[0] * 2.9, g.z + n[1] * 2.9]; }, // derrière la porte du parking
  dansLaCour(c) { const o = this.vu?.get(c); return !!o && this.t - o[2] < 4; },
  partCour(i) { const M = this.parts ||= new Map(); if (!M.has(i)) M.set(i, Math.min(1, 240 / (this.cour_?.get(i) || 1))); return M.get(i); },
  auGarage(c, b, k) { // parti d'un parc avec sa moto : il rejoint d'abord l'entrée du parking
    if (b.sub === 'port') return this.sortPort(c, k);
    const g = b.gar, o = this.vu?.get(c), [x, z] = o && this.t - o[2] < 4 ? o : [b.door.x, b.door.z]; this.vu?.delete(c); this.st[c] = WALK; this.walkers.push(c); this.sur(c, x, z, b.type === PARC ? [[g.x, g.z], this.parking(b)] : [this.porteCour(b, c)], 'garage', { b: b.id, k });
  },
  // --- Voitures garées : la portière côté trottoir, puis le siège
  portiere(o) { const lx = Math.cos(o.h), lz = -Math.sin(o.h), s = (o.door.x - o.x) * lx + (o.door.z - o.z) * lz > 0 ? 1 : -1; return d => [o.x + lx * s * d, o.z + lz * s * d]; },
  monte(c) { const o = this.city.slots[this.gate[c] - WALKTO]; if (this.vs[c] !== this.gate[c] - WALKTO || !this.enVue(o.x, o.z)) return false; const [x, z] = this.vuEn(c), q = this.portiere(o), A = this.seuilDe({ kind: 0, id: 1e6 + c, h: o.h, p: this.coteTrottoir(o) }, o.x, o.z); if (A) { this.sur(c, x, z, [A], 'voiture', { v: 1.25 }); return true; } /* de près, portieres.js montre la suite */ this.sur(c, x, z, [q(1.4), q(.42)], 'voiture', { as: 1, v: 1.25 }); return true; }, // as : s'assoit pendant la dernière étape
  descend(c, o) { // le conducteur sort de la voiture qu'il vient de garer
    if (!this.enVue(o.x, o.z)) return this.walkOn(c, o.door); const p = this.coteTrottoir(o); if (this.parLaPorte(c, { kind: 0, id: 1e6 + c, h: o.h, p }, o.x, o.z, o.door)) return this.emit('po', { c, id: 1e6 + c, p }); const q = this.portiere(o); this.gate[c] = -1; this.md[c] = 0; this.st[c] = WALK; this.walkers.push(c); this.sur(c, ...q(.42), [q(1.4), [o.door.x + this.ox[c], o.door.z + this.oz[c]]], 'rue', { d: o.door, w: this.t + .8, as: 2, v: 1.25 });
  },
  // --- Arrêts : l'abribus, ou l'ascenseur puis le quai
  versArret(c) {
    const g = this.gate[c], l = g / 10000 | 0, i = (g / 100 | 0) % 100, L = this.city.lines[l], o = L.stops[i], D = portillon(this.city, o); if (!this.enVue(D.x, D.z)) return false; const [x, z] = this.vuEn(c), G = [l, i, g % 100];
    if (L.bus) { this.sur(c, x, z, [attente(o, D, c)], 'attend', { g: G }); return true; } this.quai(c, this.cages().find(a => a.l === l && a.j === i), 0, x, z, [], { g: G }); return true;
  },
  // Montée et descente d'un bus ou d'une rame. X, Z, h : la caisse où s'ouvre la porte ; s : 1 si le quai est à droite
  porte(X, Z, h, s) { const fx = Math.sin(h), fz = Math.cos(h); return (al, la, y) => [X + fx * al - fz * la * s, Z + fz * al + fx * la * s, y]; },
  faitMonter(q, f, x, z, y, pts, k) { this.st[q] = WALK; this.walkers.push(q); this.sur(q, x, z, pts, f, { y, w: this.t + .9 + k * .3, v: 1.6 }); },
  enCours(u, f) { return !!u.emb?.length && !!(u.emb = u.emb.filter(c => this.st[c] === WALK && this.rt?.get(c)?.f === f)).length; },
  auBus(u, k, L, j, gens, descend) { // gens : voyageurs { c, j, s } ; renvoie faux si trop loin pour être vu
    const o = L.stops[j], D = this.city.stations[o.st].door; if (!this.enVue(k.x, k.z)) return false; const s = (D.x - k.x) * -Math.cos(k.h) + (D.z - k.z) * Math.sin(k.h) > 0 ? 1 : -1, T = this.porte(k.x, k.z, k.h, s), la = abs((D.x - k.x) * -Math.cos(k.h) + (D.z - k.z) * Math.sin(k.h)), F = [0, 0, 0], pris = this.prises(0, u.pax);
    for (const q of gens) { const c = q.c;
      if (descend) { const d = porteDe(0, q.s ?? c % 28), a = PORTES_BUS[d], t = T(a, la, 0); this.gate[c] = -1; this.st[c] = WALK; this.walkers.push(c); this.sur(c, ...T(a, .55).slice(0, 2), [T(a, 1.25, SOL_BUS), T(a, 1.7, 0), [t[0] + this.ox[c], t[1] + this.oz[c], 0]], 'rue', { d: D, y: SOL_BUS, w: this.t + .5 + F[d]++ * .6, cache: 1, v: 1.4, bus: k.id, pd: d }); continue; }
      const [x, z] = attente(o, D, c), d = PORTES_BUS.reduce((p, _, q) => { const f = v => Math.hypot(T(PORTES_BUS[v], 1.8)[0] - x, T(PORTES_BUS[v], 1.8)[1] - z); return f(q) < f(p) ? q : p; }, 0), a = PORTES_BUS[d]; pris.add(q.s = placeLibre(0, pris, d, c)); this.faitMonter(c, 'bus', x, z, 0, [T(a, 1.85, 0), T(a, 1.3, .1), T(a, .75, SOL_BUS)], F[d]++); } if (!descend) u.emb = gens.map(q => q.c); return true;
  },
  auTram(r, L, j, gens, descend) {
    const o = L.stops[j], f = o.pf; if (!this.enVue(f.x, f.z)) return false; const K = [0, 1, 2].map(n => linePos(L, r.s + 9.5 - n * 9.6)), h = K[1][2], s = (f.x - K[1][0]) * -Math.cos(h) + (f.z - K[1][1]) * Math.sin(h) > 0 ? 1 : -1, T = K.flatMap(q => PORTES_RAME.map(a => (la, y) => this.porte(q[0], q[1], q[2], s)(a, la, y))), a = this.cages().find(a => a.l === r.l && a.j === j), sol = f.y + .39, F = [0, 0, 0, 0, 0, 0], pris = this.prises(1, r.pax);
    for (const q of gens) { const c = q.c;
      if (descend) { const d = porteDe(1, q.s ?? c % 84), t = T[d]; this.gate[c] = -1; this.st[c] = WALK; this.walkers.push(c); this.quai(c, a, 1, ...t(.45).slice(0, 2), [t(1.2, sol), t(1.75, f.y), t(2.9, f.y)], { y: sol, w: this.t + .5 + F[d]++ * .6, cache: 1, v: 1.5, rame: r.id, pd: d }); continue; }
      const [x, z] = attente(o, null, c), d = T.reduce((p, _, q) => q && Math.hypot(T[q](1.9)[0] - x, T[q](1.9)[1] - z) < Math.hypot(T[p](1.9)[0] - x, T[p](1.9)[1] - z) ? q : p, 1), t = T[d]; pris.add(q.s = placeLibre(1, pris, d, c)); this.faitMonter(c, 'rame', x, z, f.y, [t(1.85, f.y), t(1.3, f.y + .1), t(.7, sol)], F[d]++); } if (!descend) r.emb = gens.map(q => q.c); return true;
  },
  // Places prises ; celle du coursier en fait partie, avec l'autre siège de sa paire : personne ne passe par-dessus lui
  prises(tram, pax) { const p = new Set(pax.map(q => q.s)), m = pax.find(q => q.c === ME)?.s; if (m !== undefined) p.add(VOISINE(tram, m)); return p; },
  // Prochain arrêt d'un véhicule s'il en approche ou s'y trouve, sinon -1 : ceux qui y descendent se lèvent alors
  approche(v) { if (!this.city.lines[v.l].bus) { const L = this.city.lines[v.l], d = (L.stops[v.nx].s - v.s + L.len) % L.len; return v.dwell > 0 || d < 42 ? v.nx : -1; } const k = v.car; if (!k) return -1; const D = this.city.stations[this.city.lines[v.l].stops[v.at].st].door; return k.dwell > 0 || abs(D.x - k.x) + abs(D.z - k.z) < 38 ? v.at : -1; },
  assieds(s) { // le coursier prend un siège, ou le rend (s < 0) ; refusé s'il est à quelqu'un d'autre
    const m = this.mv; if (!m) return false; if (!(s >= 0)) { m.q.s = undefined; return true; } const j = this.approche(m.v); if (m.v.pax.some(q => q !== m.q && q.s === s && !(j >= 0 && q.j === j))) return false; m.q.s = s; return true;
  },
  // Qui est assis où, dans ce qu'on peut voir : [véhicule, habitant, place]. Rame n : -1 - n ; voiture garée : 5e6 + case ; place ≥ SEUIL : debout devant sa porte
  aBord() {
    const o = [], E = new Map(), R = 78, range = (key, tram, pax, j) => { const pris = this.prises(tram, pax); for (const q of pax) { if (q.c < 0 || this.st[q.c] === WALK) continue; /* le coursier va où il veut : la page le dessine */ if (q.s === undefined || HORS(tram, q.s)) { q.s = placeLibre(tram, pris, undefined, abs(q.c)); if (q.s === undefined) continue; pris.add(q.s); } o.push(key, q.c, q.j === j ? SEUIL + porteDe(tram, q.s) : q.s); } };
    for (const c of this.walkers) if (this.leg[c] === 5) { const r = this.rt.get(c); if (r?.cache && !r.i && r.w > this.t && r.pd !== undefined) { const k = r.bus ?? `r${r.rame}`; E.has(k) || E.set(k, []); E.get(k).push(c, SEUIL + r.pd); } }
    this.trains.forEach((r, n) => { const L = this.city.lines[r.l], [x, z] = linePos(L, r.s); if (!this.enVue(x, z, R)) return; range(-1 - n, 1, r.pax, this.approche(r)); const e = E.get(`r${r.id}`); if (e) for (let i = 0; i < e.length; i += 2) o.push(-1 - n, e[i], e[i + 1]); });
    for (const u of this.buses) { const k = u.car; if (!k || k.x === undefined || !this.enVue(k.x, k.z, R)) continue; range(k.id, 0, u.pax, this.approche(u)); const e = E.get(k.id); if (e) for (let i = 0; i < e.length; i += 2) o.push(k.id, e[i], e[i + 1]); }
    for (const k of this.cars) if (k.eq?.length && k.x !== undefined && this.enVue(k.x, k.z, R)) k.eq.forEach((c, i) => o.push(k.id, c, i)); for (const f of this.aer) if (f.c >= 0 && this.enVue(f.x, f.z, R)) o.push(f.id, f.c, 1);
    for (const q of this.pq) { const s = this.city.slots[q.s]; if (this.st[q.c] === CAR && this.enVue(s.x, s.z, R)) o.push(5e6 + q.s, q.c, 0); } if (this.cp) this.aBordCampagne(o); return o;
  },
  // --- Ascenseurs des stations : même ordre que ascenseurs.js, qui ne fait plus que les dessiner
  cages() {
    if (this.asc) return this.asc; const A = this.asc = []; this.city.lines.forEach((L, l) => { if (!L.bus) L.stops.forEach((o, j) => { const p = o.pf; A.push({ k: A.length, l, j, st: o.st, hz: p.hz, q: p.q, x: p.x + (p.hz ? 0 : p.q * 3.1), z: p.z + (p.hz ? p.q * 3.1 : 0), y1: p.y, cy: 0, vers: 0, bas: 0, haut: 0, ouvre: 0, pause: 5 + (l * 7 + j * 11) % 30, t: 0, tp: 0, dep: 0, f: [[], []], in: [], ex: [] }); }); }); return A;
  },
  file(c, a, n, x, z, y, avant, o) { // rejoint la file d'une cage, au niveau n
    const pris = new Set(a.f[n].map(q => this.rt.get(q)?.qi)); let i = 0; while (pris.has(i)) i++; const s = i % 2 ? 1 : -1, k = i >> 1, [u, v] = n ? [s * (.85 + .55 * (k % 6)), -2.05 - .5 * (k / 6 | 0)] : [s * (1.5 + .58 * (k % 5)), 1.2 - .62 * (k / 5 | 0)], [qx, qz] = cageAt(a, u, v); this.sur(c, x, z, [...avant, [qx, qz, y]], 'cage', { y, a: a.k, n, qi: i, ...o }); a.f[n].push(c);
  },
  // L'ascenseur s'il y a peu de monde, sinon l'escalier. n : niveau de départ ; avant : ce qu'il reste à parcourir jusque-là
  quai(c, a, n, x, z, avant, o) {
    const y = n ? a.y1 : 0; if (a.f[n].length + a.in.length < (this.age[c] > 64 ? 9 : 5) && (this.age[c] > 64 || c % 5 < 2)) return this.file(c, a, n, x, z, y, avant, o); const T = TOUR, s = n ? -1 : 1, stop = this.city.lines[a.l].stops[a.j], b = v => [...cageAt(a, T.up, v * s), y], h = v => [...cageAt(a, T.up, -v * s), n ? 0 : a.y1], D = portillon(this.city, stop);
    this.sur(c, x, z, [...avant, b(1.7), b(.45), [...cageAt(a, T.uc, .5 * s), y], [...cageAt(a, T.uc, -.5 * s), n ? 0 : a.y1, a.y1 * 1.25 + 3], h(.45), h(1.7), n ? [...this.contour(D.x + this.ox[c], D.z + this.oz[c]), 0] : attente(stop, null, c)], n ? 'rue' : 'attend', { y, d: D, ...o });
  },
  appelle(k, n) { const a = this.cages()[k]; if (!a) return; if (a.vers === n) { a.ouvre = Math.max(a.ouvre, 5); return; } a.appel = n; },
  stepAsc(dt) {
    if (this.vx === undefined) return; const R = this.rt ||= new Map(), me = this.me, t = this.t;
    for (const a of this.cages()) {
      if (!this.enVue(a.x, a.z, 185)) { if (a.f[0].length + a.f[1].length + a.in.length + a.ex.length) this.videCage(a); continue; }
      const ok = c => R.get(c)?.a === a.k; for (const L of a.f) for (let i = L.length; i--;) if (!ok(L[i])) L.splice(i, 1); a.in = a.in.filter(ok); a.ex = a.ex.filter(c => ok(c) && R.get(c).i === 0);
      const n = a.cy < .02 ? 0 : a.cy > a.y1 - .02 ? 1 : -1, but = a.vers ? a.y1 : 0, d = Math.hypot(a.x - me.x, a.z - me.z), ici = me.asc === a.k; let ob = 0, oh = 0;
      if (abs(a.cy - but) > .001) { if (a.bas < .01 && a.haut < .01) { const r = abs(but - a.cy), v = Math.min(V, .35 + Math.sqrt(3.2 * r), a.t += dt * 1.8); a.cy = r < v * dt ? but : a.cy + Math.sign(but - a.cy) * v * dt; if (a.cy === but) { a.t = 0; a.ouvre = 2.5; a.tp = t; } } }
      else {
        a.t = 0; if (a.ouvre > 0) a.ouvre -= dt; const F = a.f[n].filter(c => R.get(c).q), S = a.in.filter(c => R.get(c).n !== n && !R.get(c).e), passe = a.ex.length > 0 || a.in.some(c => R.get(c).e), moi = d < 3.4 && (n ? me.plat === a.st && abs((me.y || 0) - a.y1) < 1 : me.on !== false && (me.y || 0) < 1 && !(me.plat >= 0)); /* sur le quai, « on » est faux : seul le numéro de station compte */ const plein = a.in.length >= (ici || moi ? 5 : PLACES) || a.in.length && t - a.dep > 8; /* le joueur a besoin de sa place */
        if (a.appel !== undefined && a.appel !== n && !passe) { a.vers = a.appel; a.appel = undefined; a.ouvre = 0; }
        else {
          if (a.appel === n) { a.appel = undefined; a.ouvre = 5; } if (S.length || passe || F.length && !plein || ici || moi) a.ouvre = Math.max(a.ouvre, .7);
          if ((n ? a.haut : a.bas) > .75 && t >= a.tp) { if (S.length) { this.quitteCage(S[0], a, n); a.tp = t + .5; } else if (F.length && !plein && !a.ex.length) { const c = F[0], r = R.get(c), pris = new Set(a.in.map(c => R.get(c).ci)); let i = 0; while (pris.has(i)) i++; a.f[n].splice(a.f[n].indexOf(c), 1); if (!a.in.length) a.dep = t; a.in.push(c); Object.assign(r, { p: [[...cageAt(a, 0, n ? -1.55 : 1.55), r.y], [...cageAt(a, 0, n ? -.8 : .8), r.y], [...cageAt(a, (i % 3 - 1) * .5, (n ? 1 : -1) * [.5, 0, -.5][i / 3 | 0]), r.y]], i: 0, f: 'cabine', q: 0, e: 1, ci: i, v: 1.3 }); a.tp = t + .55; } }
          if (a.ouvre <= 0 && !passe) { if (a.in.length || a.f[1 - n].length && !F.length) a.vers = 1 - n; else if (d > 14 && !ici && (a.pause -= dt) < 0) { a.pause = 16 + this.R() * 40; a.vers = 1 - n; } } if (a.ouvre > 0) n ? oh = 1 : ob = 1;
        }
      }
      const f = (v, o) => Math.max(0, Math.min(1, v + (o ? dt : -dt) * 1.5)); a.bas = f(a.bas, ob); a.haut = f(a.haut, oh);
    }
  },
  quitteCage(c, a, n) { const r = this.rt.get(c), o = this.city.lines[a.l].stops[a.j]; a.in.splice(a.in.indexOf(c), 1); a.ex.push(c); const y = n ? a.y1 : 0; Object.assign(r, { i: 0, cab: 0, e: 0, y, n: undefined, q: 0, v: 0 }); if (n) { r.f = 'attend'; r.p = [[...cageAt(a, 0, -1.7), y], attente(o, null, c)]; } else { const D = portillon(this.city, o), [x, z] = this.contour(D.x + this.ox[c], D.z + this.oz[c]); r.f = 'rue'; r.d = D; r.p = [[...cageAt(a, 0, 1.75), 0], [x, z, 0]]; } },
  videCage(a) { const o = this.city.lines[a.l].stops[a.j]; for (const c of [...a.f[0], ...a.f[1], ...a.in, ...a.ex]) { const r = this.rt.get(c); if (r?.a !== a.k) continue; const up = r.f === 'attend' || r.g && r.f !== 'rue', D = portillon(this.city, o); if (up) this.sur(c, ...attente(o, null, c).slice(0, 2), [], 'attend', { g: r.g }); else this.sur(c, D.x + this.ox[c], D.z + this.oz[c], [], 'rue', { d: D }); } a.f = [[], []]; a.in = []; a.ex = []; },
  // --- Dehors : un promeneur ne saute jamais d'un point à un autre, il y va
  montre(p, c, x, z, h, cap) {
    const M = this.vu ||= new Map(), o = M.get(c), t = this.t; let l = 0; if (o && t - o[2] < 4) { const dt = t - o[2], dx = x - o[0], dz = z - o[1], d = Math.hypot(dx, dz), m = 2.3 * dt; if (d > (o[3] ? m : 4.2 * dt + .12)) { l = 1; h = 1; x = o[0] + dx / d * m; z = o[1] + dz / d * m; } } M.set(c, [x, z, t, l]); p.push(c, x, z, h, 0); if (cap !== undefined && !l) this.capN.push(c, cap); return l;
  },
  // Récréation : les élèves sortent par la porte de la cour, puis y retournent
  porteCour(b, c) { return [b.x + 3.5 + (c % 5 - 2) * .35, b.z + b.d / 2 - .7]; },
};
