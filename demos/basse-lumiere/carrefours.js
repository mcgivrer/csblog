// Basse-Lumière — le carrefour au pied de chaque échangeur, sous la rocade : la rue, les quatre bretelles et la route de campagne s'y rejoignent. Calcul pur, sans rendu ni DOM.
// Une seule chaussée, bordée d'un seul trait : son contour est la réunion des voies, raccordées par des arrondis. Avant, chaque voie était posée par-dessus les autres, avec ses propres lignes.
import { ARMES, B, CROIX, DEMIB } from './voies.js';
const abs = Math.abs, hyp = Math.hypot, mi = Math.min, ma = Math.max;
export const LARGE = 14; // le carrefour s'arrête là sur les bretelles (écart à l'axe de la rue, en mètres)
export const DEBUT = 12, ROUTE = 52, FIN = 58, DR = 3.25; // le long de l'axe : bord du trottoir de ceinture, début de la route de campagne, fin du carrefour ; demi-largeur de la route
const K = 6; // arrondi entre les bretelles et la route
const REP = ARMES.map(a => { const { o, u, v } = a; return { o, u, v, loc: (x, z) => [(x - o[0]) * u[0] + (z - o[1]) * u[1], (x - o[0]) * v[0] + (z - o[1]) * v[1]], monde: (p, q) => [o[0] + u[0] * p + v[0] * q, o[1] + u[1] * p + v[1] * q] }; });
// les bretelles vues de la rue, en lignes brisées [p, q, …] ; on ne garde que ce qui passe dans le carrefour
const LIGNES = ARMES.map((a, i) => [0, 1, 2, 3].map(k => { const T = B[i * 4 + k].T, L = []; for (let j = 0; j < T.s.length; j++) { const [p, q] = REP[i].loc(T.x[j], T.z[j]); if (abs(p) < LARGE + 8) L.push(p, q); } return L; }));
const trait = (L, p, q) => { let m = 1e9; for (let i = 0; i + 3 < L.length; i += 2) { const ax = L[i], ay = L[i + 1], dx = L[i + 2] - ax, dy = L[i + 3] - ay, l = dx * dx + dy * dy || 1e-9, t = ma(0, mi(1, ((p - ax) * dx + (q - ay) * dy) / l)); m = mi(m, hyp(p - ax - dx * t, q - ay - dy * t)); } return m; };
// distance au bord de la chaussée, négative dedans
const union = (V, p, q) => { let m = 1e9; for (const L of V) m = mi(m, trait(L, p, q)); const a = m - DEMIB, b = hyp(p, ma(0, 40 - q)) - DR, h = ma(0, K - abs(a - b)) / K; return mi(a, b) - h * h * K / 4; };
export const bordCarrefour = (i, p, q) => union(LIGNES[i], p, q);
// La même chose pour le sol du pays, bretelles comprises tant qu'elles roulent presque à terre : ni herbe ni arbre dans la chaussée, un bas-côté autour
const AU_SOL = ARMES.map((a, i) => [0, 1, 2, 3].map(k => { const T = B[i * 4 + k].T, L = []; for (let j = 0; j < T.s.length; j++) { const [p, q] = REP[i].loc(T.x[j], T.z[j]); if (T.y[j] < 1.3 && abs(p) < 44) L.push(p, q); } return L; }));
export const SOLS = ARMES.map((_, i) => ({ monde: REP[i].monde, loc: REP[i].loc, p: 48, q0: 8, q1: ROUTE + 2, bord: (p, q) => union(AU_SOL[i], p, q) }));
export const dansCarrefour = (x, z) => REP.some(r => { const [p, q] = r.loc(x, z); return abs(p) < LARGE && q > DEBUT && q < FIN; });
// où l'on cède le passage à ceux qui sortent de la rocade : là même où les conducteurs s'arrêtent (voies-sim.js)
export const cedez = i => { const T = B[i * 4 + 2].T, s = CROIX[i].e[0]; let j = 1; while (j < T.s.length - 1 && T.s[j] < s) j++; return REP[i].loc(T.x[j], T.z[j])[1]; };
// Le tapis : des carreaux de deux mètres, plus fins le long du contour et dans les pointes, coupés net sur le bord. Renvoie { p: positions, l: [p, q, bord, 3], i: triangles }
export function tapis(i, y = .052) {
  const R = REP[i], pos = [], l = [], idx = [], vus = new Map(), d = new Map(), cle = (p, q) => Math.round(p * 64) * 65536 + Math.round(q * 64), D = (p, q) => { const k = cle(p, q); let v = d.get(k); if (v === undefined) d.set(k, v = bordCarrefour(i, p, q)); return v; };
  const pt = (p, q, v) => { const k = Math.round(p * 1024) * 2 ** 20 + Math.round(q * 1024); let n = vus.get(k); if (n === undefined) { n = pos.length / 3; const [x, z] = R.monde(p, q); pos.push(x, y, z); l.push(p, q, v, 3); vus.set(k, n); } return n; };
  const carreau = (p, q, s) => { const C = [[p, q], [p + s, q], [p + s, q + s], [p, q + s]], v = C.map(c => D(...c)), lo = mi(...v), hi = ma(...v); if (lo > s * 1.5) return;
    if (s > .5 && hi > -.6 - s * .2 || s > .1 && hi > -.6 && lo < .3 && abs(D(p + s / 2, q + s / 2) - (v[0] + v[1] + v[2] + v[3]) / 4) > (s > .2 ? .045 : .03)) { const h = s / 2; for (const [a, b] of [[0, 0], [h, 0], [h, h], [0, h]]) carreau(p + a, q + b, h); return; }
    if (lo >= 0) return; const F = []; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, a = v[k], b = v[n], t = a / (a - b); if (a < 0) F.push(pt(...C[k], a)); if (a < 0 !== b < 0) F.push(pt(C[k][0] + (C[n][0] - C[k][0]) * t, C[k][1] + (C[n][1] - C[k][1]) * t, 0)); } for (let k = 2; k < F.length; k++) if (F[0] !== F[k - 1] && F[k - 1] !== F[k] && F[0] !== F[k]) idx.push(F[0], F[k - 1], F[k]); };
  for (let q = DEBUT; q < FIN; q += 2) for (let p = -LARGE; p < LARGE; p += 2) carreau(p, q, 2); return { p: pos, l, i: idx };
}
