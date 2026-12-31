// Basse-Lumière — remorquage des navettes : le tracteur, sa barre d'attelage et la navette, du tarmac au poste et retour. Fonctions pures, sans rendu.
// On trace le chemin du train arrière, qui roule sans glisser ; la roue de nez, la barre et le tracteur s'en déduisent exactement, en marche avant comme en marche arrière.
// Un cap a : l'avant est vers (sin a, cos a). Le nez d'une navette de cap c est vers (-sin c, -cos c), donc a = c + π.
import { CIG } from './cigogne.js';
const { sin, cos, atan, atan2, hypot, abs, min, max, PI } = Math;
export const TRAIN = { nez: CIG.nez.z, ar: CIG.ar.z }, EMP = TRAIN.ar - TRAIN.nez; // roue de nez et train principal, dans le repère de la navette ; empattement 15,4 m
export const BARRE = 1.9, TRACTEUR = { l: 3.6, w: 2.2 }, TOT = BARRE + TRACTEUR.l / 2; // de la roue de nez au milieu du tracteur, quand tout est droit
const PAS = .125, MONTE = .5; // un point tous les 12,5 cm ; part d'un virage où la courbure monte, puis descend
const lis = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

// --- Chemins : droites [longueur] et virages [angle, rayon le plus serré, part où la courbure monte], courbure continue
const longVirage = (an, r, m = MONTE) => abs(an) * r / (1 - m), courbure = ([an, r, m = MONTE], L, s) => Math.sign(an) / r * min(lis(s / L / m), lis((L - s) / L / m));
function trace(x, z, a, S) { // points du train arrière : [x, z, cap du mouvement, courbure]
  const L = S.map(q => q.length > 1 ? longVirage(...q) : q[0]), T = L.reduce((p, q) => p + q, 0), n = max(1, Math.round(T / PAS)), ds = T / n, o = [[x, z, a, 0]];
  const k = s => { let i = 0; while (i < S.length - 1 && s > L[i]) s -= L[i++]; return S[i].length > 1 ? courbure(S[i], L[i], min(s, L[i])) : 0; };
  for (let i = 1; i <= n; i++) { const c = k((i - .5) * ds), b = a + c * ds / 2; x += sin(b) * ds; z += cos(b) * ds; a += c * ds; o.push([x, z, a, k(i * ds)]); }
  return { o, ds, L: T };
}
const etendue = (a, an, r, m) => { const q = trace(0, 0, a, [[an, r, m]]).o.at(-1); return [q[0], q[1]]; }; // de combien un virage déplace
// Tout l'attelage le long d'un chemin ; ar : la navette recule. Colonnes : centre de la navette x, z, cap ; barre : roue de nez x, z, cap ; tracteur x, z, cap (vers la navette)
export const COL = 9;
function attelage(x, z, a, S, ar) {
  const { o, ds, L } = trace(x, z, a, S), n = o.length, t = new Float64Array(n * COL), nez = i => o[i][2] + (ar ? PI : 0), K = i => ar ? -o[i][3] : o[i][3], sg = ar ? -1 : 1, phi = o.map((_, i) => nez(i) + atan(EMP * K(i))), psi = phi.map((p, i) => p + atan(BARRE * (i && i < n - 1 ? (phi[i + 1] - phi[i - 1]) / 2 / ds * sg : 0) / hypot(1, EMP * K(i)))), l = TRACTEUR.l / 2;
  for (let i = 0; i < n; i++) { // le tracteur s'engage un peu avant la barre : on lit son cap 1,8 m plus loin vers l'avant de la navette
    const A = nez(i), p = phi[i], d = (ar ? n - 1 - i : i) * ds, j = max(0, min(n - 1, i + sg * 1.8 * lis(d / 5) / ds)), j0 = min(n - 2, Math.floor(j)), ps = psi[j0] + (psi[j0 + 1] - psi[j0]) * (j - j0), nx = o[i][0] + sin(A) * EMP, nz = o[i][1] + cos(A) * EMP;
    t.set([o[i][0] + sin(A) * TRAIN.ar, o[i][1] + cos(A) * TRAIN.ar, A - PI, nx, nz, p, nx + sin(p) * BARRE + sin(ps) * l, nz + cos(p) * BARRE + cos(ps) * l, ps + PI], i * COL);
  }
  return { t, n, ds, L };
}
export function lit(T, s, o = []) { const f = max(0, min(T.n - 1, s / T.ds)), i = min(T.n - 2, Math.floor(f)), k = f - i; for (let j = 0; j < COL; j++) { const a = T.t[i * COL + j]; o[j] = a + (T.t[(i + 1) * COL + j] - a) * k; } return o; }

// --- Départ et arrêt en douceur : e secondes pour prendre la vitesse v, autant pour s'arrêter
export const duree = (L, v, e) => max(e * 2, L / v + e), allure = (u, L, v, e) => { v = min(v, L / e); const f = L / v + e; u = max(0, u); return u >= f ? L : u < e ? v * u * u / 2 / e : u > f - e ? L - v * (f - u) ** 2 / 2 / e : v * (u - e / 2); };

// --- Chemins libres du tracteur : ligne brisée aux coins arrondis, courbure continue. rev : il roule dans l'autre sens (deux postes de conduite), son cap reste vers la navette
export function chemin(P, r = 4.6) {
  let [x, z] = P[0], a = atan2(P[1][0] - x, P[1][1] - z), pris = 0; const S = []; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], d = hypot(q[0] - p[0], q[1] - p[1]); if (i === P.length - 1) { S.push([max(.01, d - pris)]); break; } const w = P[i + 1], b = atan2(q[0] - p[0], q[1] - p[1]); let an = atan2(w[0] - q[0], w[1] - q[1]) - b; an -= Math.round(an / 2 / PI) * 2 * PI; const [ex, ez] = etendue(0, abs(an), r, .3), t = ez - ex / Math.tan(abs(an)); S.push([max(.01, d - pris - t)], [an, r, .3]); pris = t; }
  const T = trace(x, z, a, S), n = T.o.length, t = new Float64Array(n * 3); T.o.forEach((q, i) => t.set([q[0], q[1], q[2]], i * 3)); return { t, n, ds: T.ds, L: T.L };
}
export function surChemin(T, s, rev = 0, o = []) { const f = max(0, min(T.n - 1, s / T.ds)), i = min(T.n - 2, Math.floor(f)), k = f - i; for (let j = 0; j < 3; j++) { const a = T.t[i * 3 + j]; o[j] = a + (T.t[i * 3 + 3 + j] - a) * k; } if (rev) o[2] += PI; return o; }

// --- Les trajets des quatre postes au contact. H : aire H1 ; X : abscisses des postes ; zc : centre d'une navette garée ; voie : axe de la voie de circulation
export function trajets(H, X, zc, voie) {
  const zm = zc + TRAIN.ar, R = 9.6, RP = 11, R2 = 14, E = abs(etendue(0, PI / 2, R)[0]), A0 = H.z + TRAIN.ar; return X.map(x => {
    const pres = abs(x - H.x) < 20; if (pres) { // le poste d'en face : un léger S, que la navette refait en marche arrière au départ
      const an = .30, r = 26, [ex] = etendue(0, an, r), d = (H.x - x - 2 * ex) / sin(an), ez = 2 * etendue(0, an, r)[1] + d * cos(an), l0 = 15, l1 = A0 - zm - ez - l0, S = [[l0], [an, r], [d], [-an, r], [l1]], va = attelage(H.x, A0, PI, S); return { pres, va, rec: attelage(x, zm, 0, [[l1], [an, r], [d], [-an, r], [l0]], true), part: null }; }
    const va = attelage(H.x, A0, PI, [[A0 - voie - E], [PI / 2, R], [H.x - x - 2 * E], [-PI / 2, R], [voie - E - zm]]);
    const al = .95, be = PI / 2 - al, [e1x, e1z] = etendue(0, -al, RP), [f1x, f1z] = etendue(PI - al, -be, R2), lp = voie - f1z - zm - e1z, x1 = x + e1x + f1x; // il repousse la navette la queue vers la ville basse, puis la tire
    return { pres, va, rec: attelage(x, zm, 0, [[lp], [-al, RP]], true), part: attelage(x + e1x, voie - f1z, PI - al, [[-be, R2], [H.x - E - x1], [-PI / 2, R], [H.z - TRAIN.ar - voie - E]]) };
  });
}
