// Basse-Lumière — l'équipe de la zone de fret : trois conducteurs, trois opérateurs à la régie et un gardien, de vrais employés du port. Leur chemin depuis l'aérogare, et comment ils montent à leur poste.
// Les porteurs Tatou roulent seuls. Fonctions pures : la simulation y lit les chemins au sol, la page y lit la montée.
import { TETE } from './fret-plan.js';
const hypot = Math.hypot, PI = Math.PI;
export const V0 = 5, ROLES = ['cavalier', 'portique', 'mante', 'regie1', 'regie2', 'regie3', 'garde'], ENGINS_DE = { cavalier: 'faucheux', portique: 'mammouth', mante: 'mante' }, AVANCE = 215; // rang du premier poste, après les engins du tarmac ; secondes d'avance pour venir à pied
const regie = P => { const R = P.fixes.find(q => q.n === 'regie'); return { a: (R.x0 + R.x1) / 2, c: (R.z0 + R.z1) / 2, w: R.x1 - R.x0 }; }, garde = P => { const G = P.fixes.find(q => q.n === 'garde'); return { x: (G.x0 + G.x1) / 2, z: (G.z0 + G.z1) / 2 }; };
// Où les piétons passent : la voie peinte de l'ouest, le portillon à côté du portail, le passage piéton, puis le tour de la zone le long de la clôture
export function aPied(P, v) {
  const X = P.X, r = ROLES[v - V0], xp = P.portillon, D = P.miroir ? [[26, 45.6], [23, 52], [23, 162], [xp, 166.5]] : [[26, 45.6], [23, 52], [23, 176.5], [24, 178.4], [xp, 178.4]]; if (r === 'garde') return [...D, [xp, garde(P).z]]; D.push([xp, 181.7]);
  if (r === 'cavalier') { const x = P.rangs[2] - 2.95; return [...D, [X(170), 189.5], [x, 192.6], [x, TETE + 3.05]]; } const x = r === 'portique' ? X(157.65) : r === 'mante' ? P.mante.x + (P.miroir ? -2.6 : 2.6) : regie(P).a - regie(P).w / 2 - 2.2; return [...D, [X(190.5), 181.7], [X(190.5), 266.9], [x, 266.9], [x, r === 'portique' ? P.portique.z1 : r === 'mante' ? P.mante.z + .3 : regie(P).c + 1.2]];
}
// La montée : points [x, y, z] dans le repère de l'engin (nez vers -z), ou dans celui du port pour un poste fixe ; le dernier est le siège. h : cap assis (0 : vers -z)
const cache = new Map();
export function montee(P, v) {
  const r = ROLES[v - V0], cle = r + P.miroir; let m = cache.get(cle); if (m) return m; let L, engin = ENGINS_DE[r];
  if (r === 'cavalier') L = [[-2.95, 0, 3.05], [-2.78, 2.0, 3.05], [-2.78, 7.80, 3.05], [-2.1, 7.84, 2.7], [-2.1, 7.84, -2.75], [-.8, 7.84, -2.96], [0, 7.55, -3.35], [0, 6.03, -3.66]];
  else if (r === 'portique') L = [[-9.10, 0, 0], [-9.32, 1.5, 0], [-9.32, 10.45, 0], [-8.7, 10.52, .4], [-8.3, 10.53, 2.14], [8.5, 10.53, 2.14], [8.8, 10.45, 0], [8.7, 10.52, -1.7], [7.4, 10.52, -1.8], [7.2, 9.4, -2.5], [7.2, 7.85, -2.53]];
  else if (r === 'mante') { const s = P.miroir ? -1 : 1; L = [[s * 2.6, 0, .3], [s * 1.95, .75, .4], [s * 1.3, 1.4, .6], [0, 1.82, .75]]; }
  else if (r === 'garde') { const { x, z } = garde(P), s = P.portillon > x ? 1 : -1; L = [[P.portillon, 0, z], [x + s * 1.9, .1, z], [x + s * 1.1, 1.02, z], [x, 1.02, z - .1]]; }
  else { const { a, c, w } = regie(P), i = +r[5], x = a - 5.2 + [1, 2, 3][i - 1] * 2.6; L = [[a - w / 2 - 2.2, 0, c + 1.2], [a - w / 2 - 1.7, .1, c + 1.2], [a - w / 2 - .1, 1.66, c + 1.2], [a - 6.2, 1.66, c + 1.0], [a - 6.2, 1.66, c - .25], [x - .1, 1.66, c - .30], [x, 1.66, c - .96]]; }
  const D = [0]; for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], h = hypot(q[0] - p[0], q[2] - p[2]), y = Math.abs(q[1] - p[1]); D.push(D[i - 1] + Math.max(h / 1.25, y / .85, .3)); } cache.set(cle, m = { engin, L, D, T: D.at(-1) }); return m;
}
// Où il est après u secondes de montée : [x, y, z, cap de la marche, assis de 0 à 1, il grimpe]
export function enMontee(m, u) { const { L, D, T } = m, n = L.length; if (u >= T) return [...L[n - 1], 0, 1, 0]; let i = 1; while (i < n - 1 && D[i] < u) i++; const f = Math.max(0, (u - D[i - 1]) / (D[i] - D[i - 1])), a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[2] - a[2], raide = Math.abs(b[1] - a[1]) > hypot(dx, dz) * 1.5; return [a[0] + dx * f, a[1] + (b[1] - a[1]) * f, a[2] + dz * f, Math.atan2(dx, dz), i === n - 1 ? Math.max(0, f * 2 - 1) : 0, raide ? 1 : 0]; }
export const seul = v => v - V0 < ROLES.length && v >= V0;
