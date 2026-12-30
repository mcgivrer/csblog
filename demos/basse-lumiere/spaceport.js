// Basse-Lumière — spaceport : emplacement, plan, horaire et trajectoires. Fonctions pures, sans rendu ni DOM : la simulation et la page lisent le même plan.
// Le plan vient de la SPEC-021 d'Infinity Network City (STT). Repère du port : lx le long du terminal (0 à 200), lz vers le large ; le terminal est côté ville, face au parvis.
import { SPM, makeDoor } from './sim.js';
import { EMPRISE, autour, piles } from './voies.js';
import { N, P, E, SITE, VILLE, PLACE, CHOIX } from './ville.js';
import { UNIVERS, lire as lirePlanete } from './planete.js';
import { CREW } from './navette-stt.js';
const abs = Math.abs, hyp = Math.hypot, mi = Math.min, ma = Math.max, PI = Math.PI;
export const H0 = 32, AXE = 88; // lz = 0 à 32 m du bord de la ville ; l'entrée du terminal est à lx = 88
export const SOL = -CREW.ground; // hauteur du centre d'une navette posée
export const PLAN = {
  clos: [20, 180, 180], // clôture : lx de 20 à 180, jusqu'à lz = 180
  term: { x0: 20, x1: 156, z0: 20, z1: 44, h: 16 }, hall: { x0: 40, x1: 136 }, entree: { x: AXE, l: 7 }, mezz: { y: 3.6, z: 36 },
  monte: 76.5, descend: 99.5, pied: 27.4, tete: 36.2, // escaliers de la mezzanine : départs à gauche, arrivées à droite
  postes: [{ n: 'A1', x: 44 }, { n: 'A2', x: 76 }, { n: 'A3', x: 108 }, { n: 'A4', x: 140 }, { n: 'B1', x: 50, z: 140, r: 16 }, { n: 'B2', x: 92, z: 140, r: 16 }],
  h1: { x: 146, z: 140, r: 20 }, voie: 100, nez: 55, // aire H1, axe de la voie de circulation, barre d'arrêt des postes au contact
  tour: { x: 168, z: 31, h: 46 }, mats: [[26.6, 84], [176, 84], [26.6, 176], [176, 176]], depot: { x0: 160, x1: 179, z0: 54, z1: 76 }, rot: { dx: -14, z: 46.5, r: 2.6 },
};
export const ZC = PLAN.nez - CREW.box[2]; // centre d'une navette garée au contact
export const PORTE = { x: CREW.door.x, z: CREW.door.z, y: SOL + CREW.door.y0 }; // porte de la navette, flanc gauche : seuil à 2,23 m
export const RANGS = [-2.8, -1.75, -.7, .35, 1.4, 2.45], SIEGES = RANGS.flatMap(z => [[-1.52, z], [1.52, z]]).concat(RANGS.flatMap(z => [[-.86, z], [.86, z]])); // les places près des hublots d'abord
const NOMS = ['Orbita', 'Kairos', 'Helix', 'Lumen', 'Synapse', 'Néo-Lyra', 'Vega', 'Altaïr', 'Cassini', 'Halo'];
export const VILLES = ['Arcadia', 'Hélios-Port', 'Polaris-Sud', 'Néo-Thalassa', 'Station Halo', 'Vieux-Paris', 'Obliqua', 'Ember'];
export const CIES = [{ n: 'Hélion Air', c: ['#e4e7ea', '#2f86ff'] }, { n: 'Ambre Express', c: ['#cfd4d9', '#ffb454'] }, { n: 'Ligne Rouge', c: ['#f2f2ee', '#ff4a5a'] }, { n: 'Orme Transit', c: ['#9aa3ad', '#5eead4'] }, { n: 'Axone Lignes', c: ['#e8e2d4', '#7a5cff'] }, { n: 'Lumen Vols', c: ['#d9dde3', '#3ddc84'] }];
const h01 = (...a) => { let h = 2166136261; for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ h >>> 16, 0x85ebca6b); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
export const hasard = h01;

// --- Où le poser : au bord de la ville, hors de la grille. On garde les endroits où ni bretelle ni pile ne gênent le parvis, puis la graine choisit
const DEHORS = [[0, -1], [0, 1], [-1, 0], [1, 0]]; let PIL = null, dernier = null; const memo = new Map();
const repere = (cote, axe) => { const [nx, nz] = DEHORS[cote], cap = Math.atan2(nx, nz), c = Math.round(Math.cos(cap)), s = Math.round(Math.sin(cap)), bx = nx < 0 ? 0 : nx > 0 ? E : axe, bz = nz < 0 ? 0 : nz > 0 ? E : axe, ox = bx - AXE * c + H0 * s, oz = bz + AXE * s + H0 * c; return { cote, axe, cap, c, s, ox, oz, monde: (x, z) => [ox + x * c + z * s, oz - x * s + z * c], local: (x, z) => { const a = x - ox, b = z - oz; return [a * c - b * s, a * s + b * c]; } }; };
function convient(R) { // 0 : refusé ; sinon, distance de l'axe à la pile la plus proche
  const q = (R.axe % P + P) % P; if (q < 17 || q > 47) return 0; for (let x = 16; x <= 184; x += 6) for (let z = 18; z <= 186; z += 6) if (EMPRISE(...R.monde(x, z), 2)) return 0; let ko = false; for (let x = 46; x <= 130; x += 4) for (let z = -22; z <= 18; z += 2) autour(...R.monde(x, z), (Q, s, lat, y) => { if (y < 6 && abs(lat) < Q.d + 1) ko = true; }); if (ko) return 0;
  let d = 60; for (const [x, z] of PIL ||= piles()) { const [a, b] = R.local(x, z); if (abs(b) < 14) d = mi(d, abs(a - AXE)); } return d > 7 ? d : 0;
}
export function port(seed) { // renvoie le repère du port, son nom et sa porte sur le trottoir extérieur de la rue de ceinture ; null si aucun bord ne convient
  if (!VILLE.port) return null; if (memo.has(seed)) return memo.get(seed); const L = []; for (let cote = 0; cote < 4; cote++) { let m = null; for (let axe = 70; axe <= E - 70; axe++) { const R = repere(cote, axe), d = convient(R); if (d && (!m || d > m.d)) m = { ...R, d }; } if (m) L.push(m); }
  const R = L.length ? L[h01(seed, 71) * L.length | 0] : null; if (R) { const b = Math.floor(R.axe / P), D = [[b, -1, 1], [b, N, 0], [-1, b, 3], [N, b, 2]][R.cote], place = o => makeDoor(D[0], D[1], D[2], o); R.nom = 'Spaceport ' + (CHOIX.seed === UNIVERS ? NOMS[seed % NOMS.length] : lirePlanete(CHOIX).ville); /* dans un univers de STT, le port porte le nom de sa ville, comme sur les cartes du vaisseau */ R.porte = place(R.axe); R.gar = place(R.axe + (R.axe % P > 32 ? -20 : 20)); R.ilot = [mi(N - 1, ma(0, D[0])), mi(N - 1, ma(0, D[1]))]; R.porte.suite = [[AXE, 24.4], [AXE, -20]].map(q => R.monde(...q)); } memo.set(seed, R); if (R) { const [a, b] = R.monde(PLAN.clos[0], -24), [c, d] = R.monde(PLAN.clos[1], PLAN.clos[2]); SITE.port = [mi(a, c), mi(b, d), ma(a, c), ma(b, d)]; } return dernier = R;
}
export function batiment(seed, zone) { // l'entrée du port dans la liste des immeubles : un lieu sans volume, comme les parcs
  const R = port(seed); if (!R) return null; const [x, z] = R.monde(100, 100), [bx, bz] = R.ilot, sur = zone.findIndex((q, i) => q === 0 && i !== PLACE[1] * N + PLACE[0]), D = R.porte; const g = R.gar, d = g.seg & 3, hz = g.side < 2, i = (g.seg >> 2) % (N + 1), j = (g.seg >> 2) / (N + 1) | 0;
  return { sides: [D.side], x, z, w: 172, d: 172, h: .2, type: 6, sub: 'port', plein: 0, zone: zone[bz * N + bx], block: sur, name: R.nom, seed: .5, door: D, vol: 0, fd: [D.x, D.z], gar: { ...g, pg: ma(9, mi(P - 22, (g.x - i * P) * [1, 0, -1, 0][d] + (g.z - j * P) * [0, 1, 0, -1][d] - 8)), o: hz ? g.x : g.z } }; // courant pris dans la Couronne : le port n'est jamais délesté
}
export const dansPort = (R, x, z, m = 0) => { if (!R) return false; const [a, b] = R.local(x, z), C = PLAN.clos; return a > C[0] - m && a < C[1] + m && b > PLAN.term.z0 - m && b < C[2] + m; };
export const dansHall = (R, x, z, m = 0) => { if (!R) return false; const [a, b] = R.local(x, z), T = PLAN.term; return a > T.x0 - m && a < T.x1 + m && b > T.z0 - m && b < T.z1 + m; };
// GPS : celui qui est dans le port en ressort d'abord par l'entrée ; vers le port, on s'arrête dans le hall
export function sortieDuPort(x, z, door) { const R = dernier; if (!R) return null; const [a, b] = R.local(x, z), T = PLAN.term; if (a < 14 || a > 186 || b < -21 || b > T.z1) return null; const L = [[x, z]], la = door === R.porte || door.suite && door.x === R.porte.x && door.z === R.porte.z; if (la) { if (b < T.z0) L.push(R.monde(AXE, mi(T.z0 - 2, ma(b, 8)))); L.push(R.monde(AXE, 24.4)); return { fini: true, pts: L }; } if (b > T.z0) L.push(R.monde(AXE, 24.4), R.monde(AXE, 18)); return { pts: L, porte: R.porte }; }
export const touffes = seed => { const R = port(seed), o = []; if (R) for (const x of [58, 118]) for (let k = 0; k < 64; k++) o.push([...R.monde(x - 3.6 + h01(k, x, 1) * 7.2, 11.75 + h01(k, x, 2) * 1.5), .5 + h01(k, x, 3) * .5, h01(k, x, 4) < .22 ? 2 : 0]); return o; }; // plantes des bacs du parvis, dessinées avec celles des parcs
export const surParvis = (R, x, z) => { if (!R) return false; const [a, b] = R.local(x, z); return a > 20 && a < 156 && b > -24 && b <= PLAN.term.z0; };

// --- Le hall : cent places assises et quelques curieux devant la baie. [lx, lz, cap dans le repère du port, assis]
export const BANCS = [104, 110, 116, 122, 128], PLACES = []; for (const x of BANCS) for (const z0 of [25.8, 30.2]) for (let k = 0; k < 5; k++) for (const s of [-1, 1]) PLACES.push([x + s * .34, z0 + .31 + k * .62, s * PI / 2, 1]);
PLACES.sort((a, b) => (a[0] * 7.31 + a[1] * 3.77) % 1 - (b[0] * 7.31 + b[1] * 3.77) % 1); for (let k = 0; k < 24; k++) PLACES.push([84 + k * 1.9, 42.6 - (k % 3) * .5, 0, 0]);
export const COMPTOIRS = [48, 52, 56, 60, 64].map(x => [x, 32.7]); // les agents d'accueil, face aux voyageurs
const BAS = 24.1; // allée du hall, juste après l'entrée
export const versPlace = (i, e) => { const [x, z, h, a] = PLACES[i], c = a ? x + Math.sin(h) * 1.05 : x; return a ? [[c, BAS + e * .3], [c, z], [x + Math.sin(h) * .3, z]] : [[92.5, BAS + e * .3], [92.5, 41], [x, 41 + e * .3], [x, z]]; };
export const quittePlace = i => { const [x, z, h, a] = PLACES[i], c = a ? x + Math.sin(h) * 1.05 : x; return a ? [[c, z], [c, BAS]] : [[x, 40.8], [92.5, 40.8], [92.5, BAS]]; };
export const entreHall = e => [[AXE + 1.3 + e, -20.5], [AXE + 1.3 + e, 18.2], [AXE + 1.3 + e, BAS]], sortHall = e => [[AXE - 1.3 + e, BAS], [AXE - 1.3 + e, 18.2], [AXE - 1.3 + e, -20.5]];

// --- Horaire du jour : une rotation toutes les 80 minutes environ, la même grille chaque jour ; un poste au large sur trois
const ORDRE = [1, 3, 4, 0, 2, 5], RYTHME = 81, DEBUT = 340; export const ESCALE = 330, ROTATIONS = 13;
export const horaire = (seed, k) => { const a = 5 * Math.round((DEBUT + k * RYTHME) / 5); return { k, s: ORDRE[k % 6], ha: a, hd: a + ESCALE / SPM, co: h01(seed, k, 5) * CIES.length | 0, de: h01(seed, k, 11) * VILLES.length | 0, vers: h01(seed, k, 17) * VILLES.length | 0, no: 101 + k * 17 + (h01(seed, k, 23) * 9 | 0) }; }; // minutes du jour
export const vol = (h, dep) => `${CIES[h.co].n.split(' ')[0].slice(0, 2).toUpperCase()} ${h.no * 2 + (dep ? 1 : 0)}`;

// --- Trajectoires. Coudes arrondis, échantillonnés tous les 25 cm environ : [lx, lz] et longueur
function arrondi(V, R0) { const o = [V[0]]; for (let i = 1; i < V.length - 1; i++) { const a = V[i - 1], b = V[i], c = V[i + 1], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = hyp(...u), lv = hyp(...v), th = Math.acos(ma(-1, mi(1, (u[0] * v[0] + u[1] * v[1]) / lu / lv))), t = mi(R0 / Math.tan(th / 2), lu * .49, lv * .49), n = 16; for (let k = 0; k <= n; k++) { const q = k / n, w = 1 - q; o.push([0, 1].map(j => (b[j] + u[j] / lu * t) * w * w + 2 * w * q * b[j] + (b[j] + v[j] / lv * t) * q * q)); } } o.push(V[V.length - 1]); const D = [0]; for (let i = 1; i < o.length; i++) D.push(D[i - 1] + hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); return { p: o, D, L: D[D.length - 1] }; }
export function sur(T, s) { s = ma(0, mi(T.L, s)); let a = 0, b = T.D.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T.D[m] <= s) a = m; else b = m; } const l = T.D[b] - T.D[a] || 1e-6, f = (s - T.D[a]) / l, p = T.p[a], q = T.p[b]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }
const cap = (T, s, e = 2.2) => { const a = sur(T, ma(0, s - e)), b = sur(T, mi(T.L, s + e)); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
export const lisse = u => { u = ma(0, mi(1, u)); return u * u * (3 - 2 * u); }, tourne = (a, b, u) => { let d = b - a; d -= Math.round(d / (2 * PI)) * 2 * PI; return a + d * u; };
export const VOL = { D: 1950, haut: 690, palier: 62, plane: 46, pose: 57, leve: 12, monte: 62 }; // approche et départ : distance et hauteur où l'on perd l'appareil de vue
const V1 = 5, V2 = 2.6, H = PLAN.h1, VO = PLAN.voie, ROUL = PLAN.postes.map((p, s) => { if (s > 3) return null; const pres = abs(p.x - H.x) < 20, va = arrondi(pres ? [[H.x, H.z], [H.x, 122], [p.x, 90], [p.x, ZC]] : [[H.x, H.z], [H.x, VO], [p.x, VO], [p.x, ZC]], pres ? 40 : 12), r = 7, rec = arrondi([[p.x, ZC], [p.x, VO], [p.x - r - .01, VO]], r), part = arrondi([[p.x - r, VO], [H.x, VO], [H.x, H.z]], 9); return { va, rec, part, tA: va.L / V1 + 1.6, tR: rec.L / V2 + 1.2, vP: pres ? 2.9 : V1, tP: part.L / (pres ? 2.9 : V1) + 1.6 }; }); // arrivée ; recul ; départ vers l'aire
export const dureeVa = s => VOL.pose + (s < 4 ? ROUL[s].tA : 0), dureeRoule = s => s < 4 ? ROUL[s].tR + ROUL[s].tP : 0; // du bout du ciel au poste ; du poste au décollage
const allure = (u, T, v) => { const a = v / 1.6, L = T.L; u = ma(0, u); const f = L / v + 1.6; if (u >= f) return L; const e = 1.6; if (u < e) return v * u * u / 2 / e; if (u > f - e) return L - v * (f - u) ** 2 / 2 / e; return v * (u - e / 2); }; // départ et arrêt en douceur
// Pose d'une navette. ph : 1 approche, 2 roulage d'arrivée, 3 au poste, 4 recul et roulage de départ, 5 montée ; u : secondes dans la phase ; b : secondes depuis la fermeture de la porte, ou -1
// Renvoie [lx, y, lz, cap du nez (0 : vers le terminal), tangage, roulis, train, poussée, sustentation, phares]
export function pose(s, ph, u, o = []) {
  const S = PLAN.postes[s], px = s < 4 ? H.x : S.x, pz = s < 4 ? H.z : S.z; o[4] = o[5] = o[8] = o[9] = 0; o[6] = 1; o[7] = 0;
  if (ph === 1) { const k = mi(1, u / VOL.plane), e = 1 - (1 - k) ** 2, g = lisse((u - VOL.plane + 6) / (VOL.pose - VOL.plane + 6)); o[0] = px; o[2] = pz + VOL.D * (1 - e); o[1] = SOL + VOL.palier * (1 - g) + (VOL.haut - VOL.palier) * (1 - e) ** 1.15; o[3] = 0; o[4] = .10 * lisse((k - .55) / .3) * (1 - lisse((u - VOL.plane) / 4)) - .06 * (1 - k); o[5] = .02 * Math.sin(u * .9 + s) * (1 - g); o[6] = lisse((u - VOL.plane + 11) / 5); o[7] = .5 * (1 - lisse((k - .5) / .5)) + .08; o[8] = lisse((k - .6) / .4) * (1 - lisse((u - VOL.pose + .4) / 1.2)); o[9] = u > 12 ? 1 : 0; return o; }
  if (ph === 2) { const R = ROUL[s], q = allure(u, R.va, V1), p = sur(R.va, q); o[0] = p[0]; o[1] = SOL; o[2] = p[1]; o[3] = cap(R.va, q) - PI; o[3] -= Math.round(o[3] / (2 * PI)) * 2 * PI; o[7] = .10; o[9] = 1; return o; }
  if (ph === 3) { o[0] = S.x; o[1] = SOL; o[2] = s < 4 ? ZC : S.z; o[3] = 0; o[7] = .08 * (1 - lisse(u / 6)); o[9] = u < 3 ? 1 : 0; return o; }
  if (ph === 4) { const R = ROUL[s]; o[1] = SOL; o[9] = 1; if (u < R.tR) { const q = allure(u, R.rec, V2), p = sur(R.rec, q); o[0] = p[0]; o[2] = p[1]; o[3] = cap(R.rec, q); o[7] = .03; } else { const q = allure(u - R.tR, R.part, R.vP), p = sur(R.part, q); o[0] = p[0]; o[2] = p[1]; o[3] = cap(R.part, q) - PI; o[7] = .10; } o[3] -= Math.round(o[3] / (2 * PI)) * 2 * PI; return o; }
  const g = lisse(u / (VOL.leve + 3)), w = ma(0, u - 7), k = mi(1, w / (VOL.monte - 7)), d = VOL.D * k ** 1.9; o[0] = px; o[2] = pz + d; o[1] = SOL + VOL.palier * g + (VOL.haut - VOL.palier) * k ** 1.5; o[3] = s < 4 ? PI : tourne(0, PI, lisse((u - 2.5) / 8)); o[4] = .13 * lisse((u - 8) / 5) * (1 - .6 * k); o[5] = 0; o[6] = 1 - lisse((u - 5) / 5); o[7] = .12 + .88 * lisse((u - 8) / 6); o[8] = 1 - lisse((u - 9) / 8); o[9] = u < 25 ? 1 : 0; return o;
}
// Porte et passerelle au poste. u : secondes depuis l'arrivée ; f : secondes depuis la fin de l'embarquement, ou -1. Renvoie { a : passerelle ou escalier en place, o : porte ouverte }
export const TPS = { pont: 6, pontL: 18, porte: 25, esc: 5, escL: 9, porteB: 16, ferme: 2.5, retrait: 14 }; // au contact ; au large ; fermeture ; retrait
export const acces = (s, u, f) => { const A = s < 4, t0 = A ? TPS.pont : TPS.esc, l = A ? TPS.pontL : TPS.escL, p = A ? TPS.porte : TPS.porteB, r = f < 0 ? 1 : 1 - ma(0, mi(1, (f - TPS.ferme) / (TPS.retrait - TPS.ferme))); return { a: ma(0, mi(1, (u - t0) / l)) * r, bouge: u > t0 && u < t0 + l || f >= TPS.ferme && f < TPS.retrait, o: lisse((u - p) / 2.2) * (f < 0 ? 1 : 1 - lisse(f / TPS.ferme)) }; };
// Géométrie de la passerelle, de la rotonde à la porte : renvoie bouts, plancher et cap de la cabine
export function pont(s, a) {
  const S = PLAN.postes[s], R = PLAN.rot, rx = S.x + R.dx, rz = R.z, px = S.x + PORTE.x, pz = ZC + PORTE.z, D = [px - .5 - 2.6, pz], A = [D[0] - 2, D[1]], t1 = Math.atan2(D[0] - rx, D[1] - rz), t0 = t1 + .5, B = [rx + Math.sin(t0) * (R.r + 6.6), rz + Math.cos(t0) * (R.r + 6.6)], k1 = lisse(a / .55), k2 = lisse((a - .5) / .18), k3 = lisse((a - .66) / .26), k4 = lisse((a - .9) / .1);
  const e = [B[0] + (A[0] - B[0]) * k1 + (D[0] - A[0]) * k3, B[1] + (A[1] - B[1]) * k1 + (D[1] - A[1]) * k3], y0 = PLAN.mezz.y, y1 = y0 + (PORTE.y - y0) * k1, th = Math.atan2(e[0] - rx, e[1] - rz), d = hyp(e[0] - rx, e[1] - rz); return { rx, rz, r: R.r, e, y0, y1, th, L: d - R.r, cab: th + (PI / 2 - th) * k2, souf: .07 + .43 * k4 };
}
// --- Chemins des voyageurs, du hall au siège : [lx, lz, hauteur]
export const LARGE = 23; // l'allée des piétons du tarmac, le long de la clôture
export function versNavette(s, e) { // depuis l'allée du hall jusqu'à la porte de la navette
  const S = PLAN.postes[s], X = PLAN, y = X.mezz.y; if (s < 4) { const Q = pont(s, 1), gx = Q.rx; return [[X.monte + e * .4, BAS], [X.monte + e * .4, X.pied, 0], [X.monte + e * .4, X.tete, y], [X.monte + e * .4, 39 + e, y], [gx + e * .3, 39 + e, y], [gx + e * .3, X.term.z1 + .5, y], [gx, Q.rz, y], [Q.e[0] + e * .15, Q.e[1] - .1, PORTE.y], [S.x + PORTE.x - .35, ZC + PORTE.z, PORTE.y], [S.x + PORTE.x + .75, ZC + PORTE.z, PORTE.y]]; }
  const dx = S.x + PORTE.x, dz = S.z + PORTE.z, m = s === 5 ? [[LARGE + e, 121.4 + e], [dx - 11, 121.4 + e]] : [[LARGE + e, dz + e * .4]]; return [[72 + e, BAS], [72 + e, 38.2 + e * .5], [26 + e * .5, 38.2 + e * .5], [26 + e * .5, X.term.z1 + 2], [LARGE + e, 52], ...m, [dx - 9.4, dz, 0], [dx - 7.7, dz, .05], [dx - 1.75, dz, PORTE.y], [dx - .35, dz, PORTE.y], [dx + .75, dz, PORTE.y]];
}
export function depuisNavette(s, e) { // de la porte de la navette à l'allée du hall
  const L = versNavette(s, e).reverse(); if (s > 3) return L; const X = PLAN, y = X.mezz.y, i = L.findIndex(q => q[1] === 39 + e), gx = L[i][0]; return [...L.slice(0, i), [gx, 41 + e * .5, y], [X.descend + e * .4, 41 + e * .5, y], [X.descend + e * .4, X.tete, y], [X.descend + e * .4, X.pied, 0], [X.descend + e * .4, BAS + .6, 0]];
}
export const longueur = L => { let d = 0; for (let i = 1; i < L.length; i++) d += hyp(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return d; };
