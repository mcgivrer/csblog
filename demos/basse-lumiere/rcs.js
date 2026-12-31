// Basse-Lumière — propulseurs d'attitude (RCS) des navettes : quelles buses s'ouvrent, et quand ; allumage des projecteurs des aires de pose. Fonctions pures, sans rendu.
import { CIG } from './cigogne.js';
import { TOU, HER, PET } from './fret.js';
import { PLAN, VOL, CARGO, pose, lisse, hasard, dureeRoule } from './spaceport.js';

// --- Les vingt buses de la Cigogne : à l'avant et à l'arrière de chaque flanc, en haut et en bas ; leurs places sont celles du modèle (cigogne.js)
const FRET = [TOU, HER, PET], DU_FRET = FRET.map(G => G.buses.map(q => ({ p: q.p, n: q.n }))); export const BUSES = CIG.buses.map(q => ({ p: q.p, n: q.n })), buses = s => s < CARGO ? BUSES : DU_FRET[s - CARGO];
export const LONGUEUR = 3.6; // jet à pleine ouverture
const centre = g => [0, 1, 2].map(i => (g.box[i] + g.box[i + 3]) / 2), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
for (const [L, C_] of [[BUSES, centre(CIG)], ...DU_FRET.map((L, i) => [L, centre(FRET[i])])]) for (const q of L) { const r = q.p.map((v, i) => v - C_[i]), f = q.n.map(v => -v), c = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], l = Math.hypot(...c); q.c = l > .5 ? c.map(v => v / l) : [0, 0, 0]; } // sens dans lequel la buse fait tourner la navette
const H = .12, tour = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, A = [], B = [], C = [];
export const enVol = (ph, u) => ph === 1 || ph === 5 && u > .3;
// Accélérations de la navette dans son propre repère, lues sur sa trajectoire : [x, z] et [tangage, lacet, roulis]
export function mouvement(s, ph, u) {
  pose(s, ph, Math.max(0, u - H), A); pose(s, ph, Math.max(H, u), B); pose(s, ph, Math.max(2 * H, u + H), C); const d2 = i => (A[i] - 2 * B[i] + C[i]) / H / H, X = d2(0), Z = d2(2), c = Math.cos(B[3]), n = Math.sin(B[3]);
  return { x: X * c - Z * n, z: X * n + Z * c, w: [d2(4), (tour(C[3] - B[3]) - tour(B[3] - A[3])) / H / H, d2(5)], sol: B[1] + CIG.ground };
}
// Ouverture demandée à chaque buse, de 0 à 1. t : secondes ; id : navette. Le freinage est tenu par les buses avant, la poussée par les moteurs ; près du sol, de petites impulsions tiennent l'assiette
export function demandes(s, ph, u, t, id, o = []) {
  const T = buses(s), m = mouvement(s, ph, u), tient = ph === 1 ? lisse((u - VOL.plane + 14) / 8) * (1 - lisse((u - VOL.pose + .5) / .6)) : lisse((u - VOL.allume - .5) / 2) * (1 - lisse((u - VOL.allume - 12) / 6)), fr = ph === 1 ? lisse((u - 24) / 10) : 0;
  o.length = T.length; for (let i = 0; i < T.length; i++) {
    const q = T[i], n = q.n, a = (q.c[0] * m.w[0] + q.c[1] * m.w[1] + q.c[2] * m.w[2]) / .30; let d = Math.abs(a) > .1 ? clamp(a, 0, 1) : 0;
    if (n[2] < 0) d = Math.max(d, clamp((m.z - .25) / 2.6, 0, 1) * fr); if (n[0]) d = Math.max(d, clamp((-n[0] * m.x - .25) / 1.5, 0, 1));
    let on = d > .82 || d > .04 && (t * 3.1 + i * .618) % 1 < .12 + .75 * d; const e = t * 1.7 + i * .37, k = Math.floor(e), f = e - k; if (tient > 0 && hasard(k, i, id % 977 + 3) < (n[2] ? .10 : .34) * tient && f < .13 + .22 * hasard(k, i, 7)) on = true;
    if (ph === 5 && u > .4 && u < .4 + T.length * .1 && Math.floor((u - .4) / .1) === (i * 7) % T.length) on = true; // avant de décoller, l'équipage essaie les buses une à une
    o[i] = on ? 1 : 0;
  }
  return o;
}
// --- Aires de pose. 0 : H1, 1 : B1, 2 : B2. Leurs projecteurs s'allument à l'approche et au départ, puis s'éteignent
export const AIRES = [{ ...PLAN.h1, p: 23.6 }, { ...PLAN.postes[4], p: 18.8 }, { ...PLAN.postes[5], p: 18.8 }].map(q => ({ x: q.x, z: q.z, r: q.r, L: Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * 2 * Math.PI + (q.p > 20 ? i === 3 ? -.30 : i === 4 ? .30 : 0 : i === 2 ? .15 : i === 5 ? -.15 : 0); /* on laisse le passage : aux navettes tractées vers la voie, au camion-escalier vers la porte */ return [q.x + Math.sin(a) * q.p, q.z + Math.cos(a) * q.p, a + Math.PI]; }) }));
export const aireDe = s => s < 4 ? 0 : s < CARGO ? s - 3 : -1; // l'aire où l'on se pose pour ce poste ; -1 : la zone de fret, éclairée par ses mâts
export function aires(navettes, o = [0, 0, 0]) { // navettes : { s, ph, u, ps, f } ; renvoie l'allumage des trois aires, de 0 à 1
  o[0] = o[1] = o[2] = 0; for (const e of navettes) { const k = aireDe(e.s); if (k < 0) continue; let v = 0;
    if (e.ph === 1) v = lisse((e.u - 10) / 3); else if (e.ph === 2) v = 1 - lisse((e.u - 3) / 5); else if (e.ph === 3 && k) v = Math.max(1 - lisse((e.ps - 4) / 5), e.f >= 0 ? lisse((e.f - 5) / 3) : 0); else if (e.ph === 4) v = lisse((e.u - dureeRoule(e.s) + 30) / 3); else if (e.ph === 5) v = 1 - lisse((e.u - 17) / 6); o[k] = Math.max(o[k], v); } return o;
}
