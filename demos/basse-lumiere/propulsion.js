// Basse-Lumière — propulsion des navettes près du sol : bouches ventrales, force du souffle, fumée, poussières et embruns. Fonctions pures de l'instant, sans rendu ni mémoire :
// chaque bouffée se calcule à partir de son numéro ; une scène reprise en plein décollage est donc tout de suite complète.
import { VOL, SOL, pose, hasard, lisse } from './spaceport.js';
const { min, max, sin, cos, exp, hypot, PI } = Math;
export const VENTRE = [[-1.5, -1.98, -2.6], [1.5, -1.98, -2.6], [-1.66, -1.98, 2.35], [1.66, -1.98, 2.35]], RV = .40; // quatre bouches sous le ventre, dans le repère de la navette, et leur rayon
export const BAS = 1.25; // hauteur des bouches au-dessus du sol quand la navette est posée
// Temps continu d'un passage au sol : la pose se poursuit pendant que la navette est tractée. Renvoie [0 pose ou 1 départ, secondes] ou null
export const passage = (s, ph, u) => ph === 1 && u > VOL.pose - 9 ? [0, u] : (ph === 2 || ph === 3 && s > 3) && u < 9 ? [0, VOL.pose + u] : ph === 5 && u < 32 ? [1, u] : null;
const O = []; export const etat = (s, dep, T) => dep ? pose(s, 5, max(0, T), O) : T < VOL.pose ? pose(s, 1, T, O) : pose(s, s < 4 ? 2 : 3, T - VOL.pose, O); // pose de la navette à un instant du passage
const memo = new Map(); export function souffle(s, dep, T) { // force du souffle qui frappe le sol, de 0 à 1 ; tenue en mémoire tous les vingtièmes de seconde
  const i = Math.round(T * 20), k = (s < 4 ? s < 3 ? 0 : 1 : s - 2) * 2 + dep; let M = memo.get(k); if (!M) memo.set(k, M = new Map()); let v = M.get(i); if (v === undefined) { const o = etat(s, dep, i / 20), h = max(0, o[1] - SOL); M.set(i, v = o[8] * max(0, 1 - h / 17) ** 1.4); } return v;
}
export const LONG = { fumee: 6.4, debris: 1.5, embrun: .95 }; const TAUX = { fumee: 32, debris: 38, embrun: 34 }, DEBUT = dep => dep ? .9 : VOL.pose - 8.2, FIN = dep => dep ? 13.5 : VOL.pose + 1.6;
// Les bouffées vivantes : dit(sorte, x, y, z, rayon, opacité, âge de 0 à 1, graine, force) ; x, z dans le repère du port. mouille : 0 sec, 1 trempé ; pas : 1 toutes, 2 une sur deux de loin
export function bouffees(s, dep, T, id, vent, mouille, dit, pas = 1) {
  const r = (j, k) => hasard(j, k, id % 991), sorte = (n, k, f) => { const L = LONG[n], q = TAUX[n], a = Math.ceil((max(DEBUT(dep), T - L) - DEBUT(dep)) * q), b = Math.floor((min(FIN(dep), T) - DEBUT(dep)) * q); for (let j = a; j <= b; j += pas) { if (j % pas) j++; const t0 = DEBUT(dep) + (j + r(j, k) * .8) / q, age = T - t0; if (age < 0 || age > L) continue; const p = souffle(s, dep, t0); if (p > .02) f(j, t0, age, age / L, p); } };
  const base = t0 => { const o = etat(s, dep, t0); return [o[0], o[2], o[3]]; }, bouche = (j, B) => { const v = VENTRE[j % 4], c = cos(B[2]), n = sin(B[2]); return [B[0] + v[0] * c + v[2] * n, B[1] - v[0] * n + v[2] * c, v[0] * c + v[2] * n, -v[0] * n + v[2] * c]; };
  sorte('fumee', 1, (j, t0, a, k, p) => { // une couronne qui court au ras du sol, freine, s'enroule et s'élève
    const B = base(t0), m = bouche(j, B), an = Math.atan2(m[2], m[3]) + (r(j, 2) - .5) * 2.6, R = (8 + 12 * p) * (.62 + .6 * r(j, 3)), d = .4 + R * (1 - exp(-a * 1.25)), g = .85 + 1.0 * a ** .72 * (.7 + .65 * r(j, 4)), y = g * .30 + .07 * a + .045 * a * a * (.3 + 1.5 * r(j, 5)), w = a * a * .10;
    dit(0, m[0] + sin(an) * d + vent[0] * w, y, m[1] + cos(an) * d + vent[1] * w, g, (.34 + .40 * p) * min(1, a * 5) * (1 - k) ** 1.4, k, r(j, 6), p); });
  sorte('debris', 7, (j, t0, a, k, p) => { const B = base(t0), m = bouche(j, B), an = r(j, 8) * 2 * PI, v = (7 + 11 * r(j, 9)) * (.4 + .6 * p), h = (2.4 + 4.6 * r(j, 10)) * (.5 + .5 * p), d = v * (1 - exp(-a * 1.6)) / 1.6 + .4, y = .06 + h * a - 4.9 * a * a; if (y > .02) dit(1, m[0] + sin(an) * d, y, m[1] + cos(an) * d, .035 + .055 * r(j, 11), min(1, a * 12) * (1 - k * k), k, r(j, 12), p); });
  if (mouille > .25) sorte('embrun', 13, (j, t0, a, k, p) => { const B = base(t0), m = bouche(j, B), an = Math.atan2(m[2], m[3]) + (r(j, 14) - .5) * 3, v = (12 + 9 * r(j, 15)) * (.4 + .6 * p), d = .6 + v * (1 - exp(-a * 1.9)) / 1.9, h = 1.6 + 2.6 * r(j, 16); dit(2, m[0] + sin(an) * d, .12 + h * a - 2.6 * a * a, m[1] + cos(an) * d, .45 + 1.5 * a, .42 * mouille * p * min(1, a * 9) * (1 - k) ** 1.2, k, r(j, 17), p); });
}
// Lueur portée au sol et sur la coque : force de 0 à 1, éteinte dès que l'appareil a pris de la hauteur
export const lueur = o => { const h = max(0, o[1] - SOL); return (o[8] + .35 * o[7]) * (1 - lisse((h - 3) / 17)); };
export const grondement = o => min(1, .75 * o[8] + .9 * o[7]); // ce qu'on entend
