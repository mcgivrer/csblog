// Basse-Lumière — propulseurs d'attitude (RCS) des navettes : quelles buses s'ouvrent, et quand ; allumage des projecteurs des aires de pose. Fonctions pures, sans rendu.
import { CREW } from './navette-stt.js';
import { PLAN, VOL, pose, lisse, hasard, dureeRoule } from './spaceport.js';

// --- Les buses de la navette de STT (shared/smallcraft.js, « crew ») : six blocs de trois buses, une vers l'extérieur, une vers l'avant, une vers l'arrière.
// Un bloc : [x, y, z du centre, côté x, côté y, taille]. Celui du nez est descendu de 44 cm, comme dans spaceport-rendu.js.
const BLOCS = [[-2.4, .95, -4.8, -1, 0, .42], [2.4, .95, -4.8, 1, 0, .42], [-2.3, .76, 6.6, -1, 0, .42], [2.3, .76, 6.6, 1, 0, .42], [0, 1.61, -5.4, 0, 1, .40], [0, -2.05, 6, 0, -1, .40]];
export const BUSES = BLOCS.flatMap(([x, y, z, a, b, s]) => [[a, b, 0], [0, 0, -1], [0, 0, 1]].map(n => ({ p: [x + n[0] * s * .97, y + n[1] * s * .97, z + n[2] * s * .97], n })));
export const LONGUEUR = 3.15; // jet à pleine ouverture : 18 % de la navette, comme dans STT
const COM = [0, 1, 2].map(i => (CREW.box[i] + CREW.box[i + 3]) / 2), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
for (const q of BUSES) { const r = q.p.map((v, i) => v - COM[i]), f = q.n.map(v => -v), c = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], l = Math.hypot(...c); q.c = l > .5 ? c.map(v => v / l) : [0, 0, 0]; } // sens dans lequel la buse fait tourner la navette
const H = .12, tour = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, A = [], B = [], C = [];
export const enVol = (ph, u) => ph === 1 || ph === 5 && u > .3;
// Accélérations de la navette dans son propre repère, lues sur sa trajectoire : [x, z] et [tangage, lacet, roulis]
export function mouvement(s, ph, u) {
  pose(s, ph, Math.max(0, u - H), A); pose(s, ph, Math.max(H, u), B); pose(s, ph, Math.max(2 * H, u + H), C); const d2 = i => (A[i] - 2 * B[i] + C[i]) / H / H, X = d2(0), Z = d2(2), c = Math.cos(B[3]), n = Math.sin(B[3]);
  return { x: X * c - Z * n, z: X * n + Z * c, w: [d2(4), (tour(C[3] - B[3]) - tour(B[3] - A[3])) / H / H, d2(5)], sol: B[1] + CREW.ground };
}
// Ouverture demandée à chaque buse, de 0 à 1. t : secondes ; id : navette. Le freinage est tenu par les buses avant, la poussée par les moteurs ; près du sol, de petites impulsions tiennent l'assiette
export function demandes(s, ph, u, t, id, o = []) {
  const m = mouvement(s, ph, u), tient = ph === 1 ? lisse((u - VOL.plane + 14) / 8) * (1 - lisse((u - VOL.pose + .5) / .6)) : lisse((u - VOL.allume - .5) / 2) * (1 - lisse((u - VOL.allume - 12) / 6)), fr = ph === 1 ? lisse((u - 24) / 10) : 0;
  for (let i = 0; i < BUSES.length; i++) {
    const q = BUSES[i], n = q.n, a = (q.c[0] * m.w[0] + q.c[1] * m.w[1] + q.c[2] * m.w[2]) / .30; let d = Math.abs(a) > .1 ? clamp(a, 0, 1) : 0;
    if (n[2] < 0) d = Math.max(d, clamp((m.z - .25) / 2.6, 0, 1) * fr); if (n[0]) d = Math.max(d, clamp((-n[0] * m.x - .25) / 1.5, 0, 1));
    let on = d > .82 || d > .04 && (t * 3.1 + i * .618) % 1 < .12 + .75 * d; const e = t * 1.7 + i * .37, k = Math.floor(e), f = e - k; if (tient > 0 && hasard(k, i, id % 977 + 3) < (n[2] ? .10 : .34) * tient && f < .13 + .22 * hasard(k, i, 7)) on = true;
    if (ph === 5 && u > .4 && u < 2.2 && Math.floor((u - .4) / .1) === (i * 7) % 18) on = true; // avant de décoller, l'équipage essaie les buses une à une
    o[i] = on ? 1 : 0;
  }
  return o;
}
// --- Aires de pose. 0 : H1, 1 : B1, 2 : B2. Leurs projecteurs s'allument à l'approche et au départ, puis s'éteignent
export const AIRES = [{ ...PLAN.h1, p: 23.6 }, { ...PLAN.postes[4], p: 18.8 }, { ...PLAN.postes[5], p: 18.8 }].map(q => ({ x: q.x, z: q.z, r: q.r, L: Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * 2 * Math.PI; return [q.x + Math.sin(a) * q.p, q.z + Math.cos(a) * q.p, a + Math.PI]; }) }));
export function aires(navettes, o = [0, 0, 0]) { // navettes : { s, ph, u, ps, f } ; renvoie l'allumage des trois aires, de 0 à 1
  o[0] = o[1] = o[2] = 0; for (const e of navettes) { const k = e.s < 4 ? 0 : e.s - 3; let v = 0;
    if (e.ph === 1) v = lisse((e.u - 10) / 3); else if (e.ph === 2) v = 1 - lisse((e.u - 3) / 5); else if (e.ph === 3 && k) v = Math.max(1 - lisse((e.ps - 4) / 5), e.f >= 0 ? lisse((e.f - 5) / 3) : 0); else if (e.ph === 4) v = lisse((e.u - dureeRoule(e.s) + 30) / 3); else if (e.ph === 5) v = 1 - lisse((e.u - 17) / 6); o[k] = Math.max(o[k], v); } return o;
}
