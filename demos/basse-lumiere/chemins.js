// Basse-Lumière — chemins de campagne : se repérer le long d'une route, arrondir une ligne brisée, faire demi-tour. Aucune dépendance : lu par le terrain (campagne.js), par la simulation (campagne-sim.js) et par le dessin.
const { floor, ceil, hypot: hyp, PI, cos, sin, atan2 } = Math, mi = Math.min, ma = Math.max, cl = (v, a, b) => v < a ? a : v > b ? b : v, mel = (a, b, t) => a + (b - a) * t;
export const VOIE = 1.6, PR = 6, Q0 = 8, BAS = 5.0; // écart d'une voie à l'axe ; pas du tracé ; où il commence (mètres depuis le milieu du carrefour) ; où marchent les gens, sur le bas-côté
export const HANGAR = { l: 12.9, p: 7.5, e: 5.6, baies: [-8.4, 0, 8.4], porte: 3.7, haut: 4.5, places: [[-8.4, -.6], [0, -.6], [6.55, -.6], [10.25, -.25]], etabli: [[-5.1, -5.5, -1.2], [3.3, 3.45, -1.6], [8.4, 8.4, 2.2]] }; // trois travées : demi-largeur, demi-profondeur, hauteur ; milieu, demi-largeur et hauteur d'une porte ; places des machines [écart, fond] : tracteur, moissonneuse, porteur, charrue ; où se tient le mécanicien, par travée : [passage, poste, fond]

// --- Le tracé d'une route : un point tous les PR mètres depuis le carrefour. Position et cap lissés entre deux points
export function surRoute(R, s, lat = 0) { // [x, z, cap vers la campagne] ; lat : écart à droite quand on sort de la ville
  const n = R.x.length - 1, u = cl(s / PR, 0, n - 1e-6), i = floor(u), t = u - i, X = R.x, Z = R.z, a = ma(0, i - 1), c = i + 1, d = mi(n, i + 2), f = (T, q) => .5 * (2 * T[i] + (T[c] - T[a]) * q + (2 * T[a] - 5 * T[i] + 4 * T[c] - T[d]) * q * q + (3 * T[i] - T[a] - 3 * T[c] + T[d]) * q * q * q), g = T => .5 * ((T[c] - T[a]) + 2 * (2 * T[a] - 5 * T[i] + 4 * T[c] - T[d]) * t + 3 * (3 * T[i] - T[a] - 3 * T[c] + T[d]) * t * t);
  const dx = g(X), dz = g(Z), l = hyp(dx, dz) || 1, o = s < 0 ? s : s > n * PR ? s - n * PR : 0; return [f(X, t) + dx / l * o - dz / l * lat, f(Z, t) + dz / l * o + dx / l * lat, atan2(dx, dz)];
}
export function projette(R, x, z) { // { s, lat, d } : le point de la route le plus proche
  let m = 1e18, k = 0; for (let i = 0; i < R.x.length; i++) { const a = R.x[i] - x, b = R.z[i] - z, d = a * a + b * b; if (d < m) { m = d; k = i; } } let s = k * PR; for (let e = 0; e < 4; e++) { const [a, b, h] = surRoute(R, s); s = cl(s + (x - a) * sin(h) + (z - b) * cos(h), 0, (R.x.length - 1) * PR); } const [a, b, h] = surRoute(R, s), lat = -(x - a) * cos(h) + (z - b) * sin(h); return { s, lat, d: hyp(x - a, z - b) };
}
// Une ligne brisée aux coins arrondis, un point tous les demi-mètres : [x, z, …]. V : [x, z, rayon]
export function arrondi(V, pas = .5) {
  const o = [], add = (x, z) => { const n = o.length; if (!n || hyp(o[n - 2] - x, o[n - 1] - z) > 1e-3) o.push(x, z); }, droit = (a, b) => { const l = hyp(b[0] - a[0], b[1] - a[1]), k = ma(1, ceil(l / pas)); for (let i = 0; i <= k; i++) add(mel(a[0], b[0], i / k), mel(a[1], b[1], i / k)); }; let de = V[0];
  for (let i = 1; i < V.length - 1; i++) { const [x, z, r = 0] = V[i], a = V[i - 1], c = V[i + 1], la = hyp(a[0] - x, a[1] - z) || 1e-6, lc = hyp(c[0] - x, c[1] - z) || 1e-6, u = [(a[0] - x) / la, (a[1] - z) / la], v = [(c[0] - x) / lc, (c[1] - z) / lc], co = cl(u[0] * v[0] + u[1] * v[1], -1, 1), th = Math.acos(co); if (r < .05 || th > PI - .02 || th < .05) { droit(de, [x, z]); de = [x, z]; continue; }
    const d = mi(r / Math.tan(th / 2), la * (i > 1 ? .5 : .98), lc * (i < V.length - 2 ? .5 : .98)), R = d * Math.tan(th / 2), A = [x + u[0] * d, z + u[1] * d], m = [u[0] + v[0], u[1] + v[1]], lm = hyp(...m), O = [x + m[0] / lm * R / sin(th / 2), z + m[1] / lm * R / sin(th / 2)], a0 = atan2(A[1] - O[1], A[0] - O[0]), s = u[0] * v[1] - u[1] * v[0] > 0 ? -1 : 1, ph = PI - th, k = ma(2, ceil(R * ph / pas)); droit(de, A); for (let q = 1; q <= k; q++) { const t = a0 + s * ph * q / k; add(O[0] + cos(t) * R, O[1] + sin(t) * R); } de = [o[o.length - 2], o[o.length - 1]]; }
  droit(de, V[V.length - 1]); return o;
}
export const longueurDe = p => { let l = 0; for (let i = 2; i < p.length; i += 2) l += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };

// Le demi-tour au bout de la route : on s'écarte à droite, on tourne à gauche autour du bout, on revient sur sa voie. En abscisse s et écart lat autour de c
export const RAY = 8, APP = 18; export const BOUCLE = { r: RAY, app: APP, large: RAY + VOIE + 2.2 };
export function boucle(R, c) { const o = [], pt = (s, lat) => { const [x, z] = surRoute(R, s, lat); o.push(x, z); }, D = t => t * t * t * (t * (6 * t - 15) + 10); const [x0, z0, h] = surRoute(R, c); for (let i = 0; i <= 24; i++) pt(c - APP + APP * i / 24, VOIE + (RAY - VOIE) * D(i / 24)); for (let i = 1; i < 32; i++) { const a = PI * i / 32, u = sin(a) * RAY, lat = cos(a) * RAY; o.push(x0 + sin(h) * u - cos(h) * lat, z0 + cos(h) * u + sin(h) * lat); } for (let i = 24; i >= 0; i--) pt(c - APP + APP * i / 24, -VOIE - (RAY - VOIE) * D(i / 24)); return o; }

// Une ligne à parcourir : points à pas constant (un demi-mètre environ) → { p, L, e }. e : pas exact
export function ligne(V, brut) { const a = brut ? Array.from(V) : arrondi(V), L = longueurDe(a), n = ma(2, ceil(L / .5) + 1), e = L / (n - 1), o = new Float32Array(n * 2); let k = 0, d = 0, l = hyp(a[2] - a[0], a[3] - a[1]); for (let i = 0; i < n; i++) { const s = i * e; while (d + l < s && k < a.length / 2 - 2) { d += l; k++; l = hyp(a[k * 2 + 2] - a[k * 2], a[k * 2 + 3] - a[k * 2 + 1]); } const t = l ? cl((s - d) / l, 0, 1) : 0; o[i * 2] = mel(a[k * 2], a[k * 2 + 2], t); o[i * 2 + 1] = mel(a[k * 2 + 1], a[k * 2 + 3], t); } return { p: o, L, e }; }
const pt = (w, s) => { const n = w.p.length / 2 - 1, u = cl(s / w.e, 0, n), i = mi(n - 1, floor(u)), t = u - i; return [mel(w.p[i * 2], w.p[i * 2 + 2], t), mel(w.p[i * 2 + 1], w.p[i * 2 + 3], t)]; };
export function surLigne(w, s) { const [x, z] = pt(w, s), a = pt(w, ma(0, s - .8)), b = pt(w, mi(w.L, s + .8)); return [x, z, atan2(b[0] - a[0], b[1] - a[1])]; }
export const lateral = (R, s, x, z) => { const [a, b, h] = surRoute(R, s); return -(x - a) * cos(h) + (z - b) * sin(h); }; // écart à droite de la route, mesuré à l'abscisse s
