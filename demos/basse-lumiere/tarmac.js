// Basse-Lumière — la vie du tarmac autour des navettes : tracteurs, camion d'incendie, voiture de piste, camions-escaliers, agents ; où est chacun, et quand. Fonctions pures, sans rendu.
// Avant qu'une navette se pose ou s'élève, tout le monde est derrière la ligne sûre ; l'équipe revient ensuite.
import { PLAN, CARGO, SOL, ZC, PORTE, VOL, REM, SURE, TPS, pose, tracteur, dureeVa, dureeRoule, etapes, acces, pont, soute } from './spaceport.js';
import { CIG, RAMPE_PIED } from './cigogne.js';
import { TRACTEUR, chemin, surChemin, duree, allure } from './remorquage.js';
import { ENGINS, engins, escalier } from './spaceport-engins.js';
import { AIRES } from './rcs.js';
const { abs, hypot, max, min, sin, cos, atan2, PI } = Math, H = PLAN.h1;
export const CORPS = [[-12.8, 2.6, 5.6], [-10.05, 2.9, 6.4], [-1.5, 14.2, 6.8], [9.3, 7.6, 10.3]]; // la navette au sol : nez, corps, hanches motrices ; [milieu, longueur, largeur]

// --- Où en est une rotation à l'instant t, phases suivantes comprises. r : { s, ph, t0, tS, tB, tF }. Renvoie { ph, u, ps, b, f }
export function avance(r, t) {
  let ph = r.ph, t0 = r.t0, tS = r.tS; const va = dureeVa(r.s); if (ph === 1 && t - t0 >= VOL.pose) { t0 += VOL.pose; ph = r.s < 4 ? 2 : 3; if (ph === 3) tS = t0; } if (ph === 2 && t - t0 >= va - VOL.pose) { t0 += va - VOL.pose; ph = 3; tS = t0; } if (ph === 4 && t - t0 >= dureeRoule(r.s)) { t0 += dureeRoule(r.s); ph = 5; } if (ph === 5 && t - t0 >= VOL.monte) ph = 6;
  return { s: r.s, ph, u: t - t0, ps: ph === 3 ? t - tS : -1, b: r.tB ? t - r.tB : -1, f: r.tF ? t - r.tF : -1 };
}

// --- Camion d'incendie : garé à l'est, il avance le long de la clôture et veille, moteur tournant, pendant chaque pose et chaque départ. Il roule seul, comme les camions de la ville
const PO = { x: 177, z0: 96, z1: 113, v: 3.6, e: 2 }; export const POMPE = { l: 8.6, w: 2.5, d: duree(PO.z1 - PO.z0, PO.v, PO.e) };
export const veille = e => e.ph === 1 && e.u > 8 || e.ph === 2 && e.u < 9 || e.ph === 3 && e.s > 3 && (e.ps < 9 || e.f >= 0) || e.ph === 4 || e.ph === 5 && e.u < 30; // une navette va bouger, ou vient de le faire
export const pompiers = (a, u) => { const L = PO.z1 - PO.z0, d = allure(u, L, PO.v, PO.e); return { x: PO.x, z: a ? PO.z0 + d : PO.z1 - d, h: 0, m: u < POMPE.d ? 1 : 0, sens: a ? 1 : -1 }; }; // a : 1 il va veiller, 0 il rentre en marche arrière ; u : depuis qu'il s'est mis en route

// --- Voiture de piste : après un départ, elle fait le tour de l'aire H1 pour voir s'il reste des débris
const VP = chemin([[165.4, 94.4], [160.6, 94.4], [160.6, 103.4], [170.6, 107.6], [171.4, 119], [171.4, 141.5], [156, 141.5], [150, 151], [139, 148], [137.5, 134], [147, 129], [157, 137], [171.8, 137], [171.8, 94.4], [165.4, 94.4]], 3); export const VOITURE = { l: 3.4, w: 1.55, d: duree(VP.L, 7.2, 2.2), part: 12 };
export const voiture = u => { const q = surChemin(VP, u < 0 ? 0 : allure(u, VP.L, 7.2, 2.2)); return { x: q[0], z: q[1], h: q[2], m: u > 0 && u < VOITURE.d ? 1 : 0 }; };

// --- Tout ce qui tient de la place à l'instant t : [x, z, cap, longueur, largeur, nom, poste, il bouge, hauteur du bas]. rots : rotations en cours ; eq : { a, t0 } du camion d'incendie, tv de la voiture de piste
const rang = o => ({ tracteur: [2.8, 1.4], chariot: [3, 1.4], groupe: [2.4, 1.3], citerne: [8.8, 2.4], traiteur: [7.8, 2.4], escalier: [7.6, 2.1] })[o.t];
export function mobiles(rots, t, eq = {}, vifs = 0) { // vifs : seulement ce qui roule
  const o = [], S = new Array(CARGO).fill(null), add = (x, z, h, l, w, n, k, m = 0, y = 0) => o.push([x, z, h, l, w, n, k, m, y]); for (const r of rots) if (r.ph > 0 && r.ph < 6) { const e = avance(r, t); if (e.ph < 6) S[r.s] = e; }
  for (let s = 0; s < CARGO; s++) { const e = S[s], d = s < 4 ? tracteur(s, e ? e.ph : 0, e ? e.u : 0) : null;
    if (e) { const q = pose(s, e.ph, e.u, []), y = q[1] - SOL; if (y < 6 && !(vifs && e.ph === 3)) for (const [k, l, w] of CORPS) add(q[0] + sin(q[3]) * k, q[2] + cos(q[3]) * k, q[3], l, w, 'navette', s, e.ph !== 3, y); if (e.ph === 3 && !vifs && soute(s, e.ps) > .02) add(q[0] + (CIG.soute.x + RAMPE_PIED) / 2, q[2] + CIG.soute.z, 0, CIG.soute.w, RAMPE_PIED - CIG.soute.x, 'rampe', s, 0); if (e.ph === 3 && !(vifs && e.ps > 185 && !(e.b > 51 && e.b < 100 || e.f >= 0))) for (const v of engins(s, e.ps, e.b, e.f, 0)) { if (vifs && !v.m) continue; const [l, w] = rang(v); add(v.x, v.z, v.h, l, w, v.t, s, v.m); } }
    if (d) { if (!vifs || abs(d.v) > .01) add(d.x, d.z, d.h, TRACTEUR.l, TRACTEUR.w, 'remorqueur', s, abs(d.v) > .01); } else if (!vifs && (!e || e.ph !== 3)) { const v = escalier(s, -1, -1); add(v.x, v.z, v.h, 7.6, 2.1, 'escalier', s); }
    if (s < 4 && !vifs) { const a = e && e.ph === 3 ? acces(s, e.ps, e.f).a : 0, Q = pont(s, a), m = Q.r + .8 * Q.L; add(Q.rx + sin(Q.th) * m, Q.rz + cos(Q.th) * m, Q.th, 1.6, 3.3, 'passerelle', s); } }
  const p = eq.t0 === undefined ? pompiers(0, 99) : pompiers(eq.a, t - eq.t0), v = voiture(eq.tv === undefined ? -1 : t - eq.tv); if (!vifs || p.m) add(p.x, p.z, p.h, POMPE.l, POMPE.w, 'pompiers', 0, p.m); if (!vifs || v.m) add(v.x, v.z, v.h, VOITURE.l, VOITURE.w, 'voiture', 0, v.m); return o;
}
export function dansBoite(b, x, z, m) { const c = cos(b[2]), n = sin(b[2]), dx = x - b[0], dz = z - b[1]; return abs(dx * c - dz * n) < b[4] / 2 + m && abs(dx * n + dz * c) < b[3] / 2 + m; }
export function ecart(a, b) { // espace libre entre deux boîtes, négatif si elles se touchent (axes séparateurs)
  let e = -1e9; const co = q => { const c = cos(q[2]), n = sin(q[2]), l = q[3] / 2, w = q[4] / 2; return [[w, l], [w, -l], [-w, l], [-w, -l]].map(([u, v]) => [q[0] + u * c + v * n, q[1] - u * n + v * c]); }, A = co(a), B = co(b);
  for (const q of [a, b]) for (const k of [0, PI / 2]) { const x = sin(q[2] + k), z = cos(q[2] + k), P = A.map(p => p[0] * x + p[1] * z), Q = B.map(p => p[0] * x + p[1] * z); e = max(e, min(...Q) - max(...P), min(...P) - max(...Q)); } return e;
}
// Une navette et son tracteur vont-ils croiser un engin d'un autre poste pendant les d secondes qui viennent ? On vérifie avant de lancer une approche ou un recul
export function croise(rots, t, s, d) { if (!rots.some(r => r.s !== s && r.s < 4 && r.ph === 3 && (t - r.tS < 190 || t - r.tB < 100 && t + d - r.tB > 51))) return false; for (let u = 0; u <= d; u += .5) { const L = mobiles(rots, t + u, undefined, 1), M = L.filter(q => q[6] === s && (q[5] === 'navette' || q[5] === 'remorqueur')); for (const a of M) for (const b of L) if (b[6] !== s && b[5] !== 'pompiers' && b[5] !== 'voiture' && ecart(a, b) < .7) return true; } return false; }

// --- Le long d'un chemin de points : où l'on est après d mètres, sa longueur, et la part commune de deux chemins
export const long = P => { let d = 0; for (let i = 1; i < P.length; i++) d += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return d; };
export function ici(P, d) { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = hypot(b[0] - a[0], b[1] - a[1]); if (d <= l && l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; d -= l; } return P[P.length - 1]; }
export function commun(P, Q) { let i = 0; while (i < P.length && i < Q.length && P[i][0] === Q[i][0] && P[i][1] === Q[i][1]) i++; return i === P.length && i === Q.length ? -1 : long(P.slice(0, i)); } // -1 : c'est le même chemin

// --- L'équipe à pied. Une tâche : { k : son nom, P : chemin complet depuis la porte de service, h : où il regarde, v : engin qu'il conduit }
const A = [147, 45.4], N = 48, HUB = [A, [158.9, 45.7], [159.25, 55], [159.25, 64.8], [159.4, 74.6], [161.7, 78.5], [161.7, 91.5]], G = [[26, 45.6], [23, 52]]; // porte vers les postes ; trottoir le long du terminal ; passage devant le dépôt jusqu'à l'abri ; porte vers les aires B
export const ABRI = { x0: 155.6, x1: 159.6, z0: 89.4, z1: 91 }; // auvent de l'équipe de l'aire H1
const vers = (P, x = H.x, z = H.z) => atan2(x - P[0], z - P[1]);
const POSTE = [[164, 110.4], [116.8, 121], [169, 113.8]], VIA = [[[162.4, 104.4]], [[161.2, 105.9], [146, 105.9], [128, 108.5]], [[162.6, 99]]], BASE = [[156.6, 92.3], [157.9, 92.6], [159.2, 92.2]]; // placeur ; agent à l'ouest ; agent à l'est ; et devant l'abri
export const bordTracteur = s => [PLAN.parc.x, PLAN.parc.z[s] + 1.62], bordVoiture = [165.4, 95.62]; // où le chauffeur monte
export function taches(rots, t, debut, calme = true) { // debut(r) : quand l'approche d'un vol attendu doit commencer ; par gros temps, personne n'attend dehors
  const o = [], add = (k, P, h, x = {}) => o.push({ k, P, h, ...x }); let pres = false, chaud = false;
  for (const r of rots) { if (r.ph > 5) continue; const e = r.ph ? avance(r, t) : { s: r.s, ph: 0, u: t - debut(r), ps: -1, b: -1, f: -1 }, { s, ph, u, ps, b } = e, f = ph === 3 && !calme ? -1 : e.f, n = r.n, S = PLAN.postes[s], x = S.x; if (ph === 0 && u < -48) continue;
    if (s < 4) { const E = etapes(s), arrive = dureeVa(s) - VOL.pose;
      if (ph < 5 || u < E.range + 1) { const B = bordTracteur(s); add(n + 'c', [...HUB.slice(0, -1), [161.7, B[1]], B], PI, { v: s }); } // chauffeur du tracteur, du départ du parc à son retour
      if (ph === 0 || ph === 1 || ph === 2 && u < E.att + 16 || f >= 0 && ph === 3 || ph === 4 || ph === 5 && u < 24) pres = true; if (ph === 1 && u > -1 || ph === 2 && u < E.att + 9 || ph === 3 && f >= 0 || ph === 4 || ph === 5 && u < 17) chaud = true;
      if (ph === 3 && f >= 0 || ph === 4 || ph === 5 && u < VOITURE.part + VOITURE.d) add(n + 'v', [...HUB, [161.7, 95.7], bordVoiture], PI, { v: 4 }); // il inspecte l'aire après le départ
      if (ph === 2 && u > arrive - 24 || ph === 3 && (ps < 9 || f >= 0) || ph === 4 && u < E.tR + 3) add(n + 'p', [A, [147, N], [x - 3.5, N], [x - 3.5, 53]], 0, { b: 1 }); // placeur du poste, à côté du nez : le tracteur passe devant lui
      const cg = [x - 4.4, 52.5], cd = [x + 7.1, 52.5], g = [A, [147, N], [x - 4.4, N], cg], d = [A, [147, N], [x + 7.1, N], cd];
      if (ph === 2 && u > arrive - 22 || ph === 3 && ps < 104 && f < 0) { const k = ph === 3 && Math.floor(ps / 8) % 2, y = x + 7.95; add(n + 'j', [A, [147, N], [x + 9.25, N], ...(ph === 3 && ps > 50 ? [[x + 9.25, 64.6]] : [])], ph === 3 && ps > 50 ? k ? 0 : vers([x + 9.25, 64.6], x + 6.3, 69.25) : 0); add(n + 'i', [A, [147, N], [y - .06, N], ...(ph === 3 ? [[y - .06, 68], [x + 7.6, 71.9]] : [])], ph === 3 ? k ? vers([x + 7.6, 71.9], x + 5.6, 69.25) : vers([x + 7.6, 71.9], x + 9.25, 70.65) : PI / 2); } // les bagagistes, devant et derrière les chariots : ils surveillent le tapis et les bras, à l'écart du passage des valises ; le second attend que les chariots soient passés
      if (ph === 2 && u > arrive - 26 || ph === 3 && ps < 1.5) { add(n + 'g', g, 0); add(n + 'd', d, 0); } // de part et d'autre, ils attendent que la navette s'arrête
      else if (ph === 3 && ps < 34) { add(n + 'g', [...g, [x - 4, 58.2]], PI / 2); add(n + 'd', [...d, [x + 7.1, 72.8], [x + 4.3, 72.8]], -PI / 2); } // les cales : roue de nez, train principal
      else if (ph === 3 && f >= 0) { add(n + 'g', g, 0); add(n + 'd', d, 0); } else if (ph === 4 && u < E.tR + 3) { add(n + 'g', u < 5 ? g : [...g, [x - 7.2, 62], [x - 7.2, 67]], PI / 4); add(n + 'd', u < 5 ? d : [...d, [x + 7.1, 68]], -PI / 6); } // ils suivent le recul, à distance
    } else if (e.f < 0 || ph !== 3 || calme) { const bx = s === 4, w = bx ? [24.8, 132] : [65.4, 139.6], V = bx ? [[23, 132]] : [[23, 121.4], [61.4, 121.4], [63.6, 134]], I = [...G, ...V, w], M = [x + PORTE.x - 11.2, S.z + PORTE.z + 2.3], m = [x - 1, S.z - SURE.b - .6];
      if (ph === 0 || ph === 1 || ph === 3 && ps < 2.5 || f >= 0 && (ph === 3 || ph === 5 && u < 16)) add(n + 'e', I, vers(w, x, S.z)); else if (ph === 3) add(n + 'e', [...I, M], PI / 2); // l'agent de l'escalier
      if (ph === 0 || ph === 1 || ph === 3 && (ps < 5 || b > 125 || f >= 0) || ph === 5 && u < 16) add(n + 'q', [...G, [23, 107.6], [m[0] - 4, 107.6], m], 0, { b: 1 }); // placeur de l'aire
    } }
  if (pres) for (let i = 0; i < 3; i++) add('h' + i, chaud ? [...HUB, ...VIA[i], POSTE[i]] : [...HUB, BASE[i]], vers(chaud ? POSTE[i] : BASE[i]), { b: i ? 0 : 1 }); // l'équipe de l'aire H1
  const rang = q => q.v !== undefined ? 0 : q.k[0] === 'h' ? 1 : 2; return o.sort((a, b) => rang(a) - rang(b));
}
export const PROJOS = AIRES.flatMap(K => K.L.map(([x, z]) => [x, z, 0, .72, .72, 'projecteur', -1, 0, 0]));
