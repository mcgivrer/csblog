// Basse-Lumière — les trajets de caméra au-dessus de la ville, pour les pages qui la prennent comme décor (moteur.js). Calcul pur, sans rendu ni DOM.
// La caméra suit une boucle dans l'axe des rues : même au ras du sol, elle ne rencontre aucun immeuble. Les plans sont ceux de STT : arrivée, survol, plongée, ras des toits, contre-plongée.
const { hypot, min, max, sin, cos, PI, abs, floor, round, sqrt } = Math, borne = (v, a, b) => max(a, min(b, v)), mel = (a, b, k) => a + (b - a) * k, doux = k => { k = borne(k, 0, 1); return k * k * k * (k * (6 * k - 15) + 10); };
export const NUAGES = 1300, VIT = 17; // base des nuages (m) ; vitesse de croisière (m/s)
export const PLANS = { arrivee: 'Sortie des nuages', survol: 'Survol de la ville', plongee: 'Plongée sur les toits', 'rase-toits': 'Au ras des toits', 'contre-plongee': 'Contre-plongée' };
// Ville : { N, P, place: [i, j], axe (rue de la traversée, 0 sinon), T: [[x0, x1, z0, z1, hauteur], …], voies: lignes aériennes, [[[x, z], …], …] }
export function makeTrajets({ N, P, place, axe, T, voies = [] }) {
  const R = 19, rue = (c, d) => { let k = borne(c + d, 1, N - 1); while (axe && k === axe) k += d < 0 ? -1 : 1; return borne(k, 1, N - 1); }, ci = place[0], cj = place[1];
  // la boucle : un huit autour de la place, coins arrondis
  const i0 = rue(ci, N > 6 ? -1 : 0), i1 = rue(ci, 3), im = rue(ci, 1), j0 = rue(cj, N > 6 ? -2 : -1), j1 = rue(cj, 3), jm = rue(cj, 1), S = [[i0, j0], [im, j0], [im, j1], [i1, j1], [i1, jm], [i0, jm]].filter((q, k, L) => { const p = L[(k + L.length - 1) % L.length]; return q[0] !== p[0] || q[1] !== p[1]; }).map(([i, j]) => [i * P, j * P]);
  const V = S.filter((q, k) => { const a = S[(k + S.length - 1) % S.length], b = S[(k + 1) % S.length]; return !(a[0] === q[0] && b[0] === q[0] || a[1] === q[1] && b[1] === q[1]); }), pts = [];
  V.forEach((q, k) => { const a = V[(k + V.length - 1) % V.length], b = V[(k + 1) % V.length], la = hypot(a[0] - q[0], a[1] - q[1]), lb = hypot(b[0] - q[0], b[1] - q[1]), r = min(R, la / 2, lb / 2), A = [q[0] + (a[0] - q[0]) / la * r, q[1] + (a[1] - q[1]) / la * r], B = [q[0] + (b[0] - q[0]) / lb * r, q[1] + (b[1] - q[1]) / lb * r]; for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * q[0] + t * t * B[0], u * u * A[1] + 2 * u * t * q[1] + t * t * B[1]]); } });
  const s = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; s.push(s[i - 1] + hypot(b[0] - a[0], b[1] - a[1])); } const L = s[pts.length];
  const point = d => { d = (d % L + L) % L; let a = 0, b = pts.length; while (b - a > 1) { const m = a + b >> 1; s[m] <= d ? a = m : b = m; } const p = pts[a], q = pts[(a + 1) % pts.length], t = (d - s[a]) / (s[a + 1] - s[a] || 1); return [mel(p[0], q[0], t), mel(p[1], q[1], t)]; };
  const cap = d => { const a = point(d - 1.5), b = point(d + 1.5); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  // les toits autour d'un point du trajet : médiane et maximum, pour choisir une hauteur qui montre la ville
  const toits = memo(d => { const [x, z] = point(d), H = T.filter(q => hypot(max(q[0] - x, 0, x - q[1]), max(q[2] - z, 0, z - q[3])) < 62).map(q => q[4]).sort((a, b) => a - b); return H.length ? [H[H.length >> 1], H[H.length - 1]] : [8, 12]; }), brut = memo(d => { const v = [0, 0]; for (let i = -4; i <= 4; i++) { const q = toits(d + i * 32); v[0] += q[0] / 9; v[1] += q[1] / 9; } return v; }), lisse = (d, k) => { const u = d / 8, i = floor(u), f = u - i, g = f * f * (3 - 2 * f); return mel(brut(i * 8)[k], brut(i * 8 + 8)[k], g); };
  function memo(f) { const M = new Map(); return d => { const k = round((d % L + L) % L / 8); let v = M.get(k); if (!v) M.set(k, v = f(k * 8)); return v; }; }
  const altitude = d => 32 + 62 * (1 - Math.exp(-lisse(d, 1) / 70)) + 6 * sin(d * 2 * PI / L * 3), ras = d => 11 + 34 * (1 - Math.exp(-lisse(d, 0) / 34)); // jamais plus de cent mètres : entre les tours, on voit la ville
  const libre = (x, y, z, m = 1.5) => !T.some(q => y < q[4] + m && x > q[0] - m && x < q[1] + m && z > q[2] - m && z < q[3] + m);
  // vu du sol, le tablier d'une voie aérienne boucherait le ciel : la contre-plongée part du premier endroit de la boucle où il est à plus de quatorze mètres
  const tablier = memo(d => { const [x, z] = point(d); let m = 1e9; for (const L of voies) for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [e, f] = L[i], l = (e - a) ** 2 + (f - b) ** 2, t = l ? borne(((x - a) * (e - a) + (z - b) * (f - b)) / l, 0, 1) : 0; m = min(m, hypot(a + (e - a) * t - x, b + (f - b) * t - z)); } return m; });
  const degage = d => { for (let k = 0; k < L; k += 16) { let ok = true; for (let i = 0; i <= 96 && ok; i += 8) ok = tablier(d + k + i) > 14; if (ok) return d + k; } return d; };
  const roulis = d => { let t = 0; for (let k = -40; k <= 40; k += 20) { const a = cap(d + k + 20) - cap(d + k); t += Math.atan2(sin(a), cos(a)); } return borne(t * .16, -.16, .16); /* elle penche vers l'intérieur du virage, comme un avion */ };
  // une pose : { c: caméra, v: visée, f: focale, r: roulis }
  const vol = (d, y, avant, vy) => { const [x, z] = point(d), [X, Z] = point(d + avant); return { c: [x, y, z], v: [X, vy, Z], r: roulis(d + 12) }; };
  const plan = (type, d0, h = .5) => { // h : hasard entre 0 et 1, fourni par l'hôte
    if (type === 'arrivee') { const T0 = 9.5; return { type, duree: T0, fin: d0 + VIT * T0, pose(t) { const k = doux(t / T0), d = d0 + VIT * t * .9, b = vol(d, altitude(d), 70, altitude(d + 70) - 20), y = mel(NUAGES - 70, b.c[1], 1 - max(0, 1 - k) ** 1.6), p = mel(10, 70, k); const [X, Z] = point(d + p); return { c: [b.c[0], y, b.c[2]], v: [X, mel(0, b.v[1], k), Z], f: mel(60, 58, k), r: b.r * k }; } }; }
    if (type === 'plongee') { const T0 = 9.5; return { type, duree: T0, fin: d0 + VIT * T0, pose(t) { const k = doux(t / T0), d = d0 + VIT * t, a = altitude(d) + 95, y = mel(a, ras(d) + 4, k); return { ...vol(d, y, mel(46, 62, k), mel(0, y - 6, k)), f: 58 }; } }; }
    if (type === 'rase-toits') { const T0 = 10; return { type, duree: T0, fin: d0 + VIT * T0, pose(t) { const d = d0 + VIT * t, y = ras(d); return { ...vol(d, y, 52, y - 3.5), f: 62 }; } }; }
    if (type === 'contre-plongee') { const T0 = 9; d0 = degage(d0); return { type, duree: T0, fin: d0 + VIT * .35 * T0, pose(t) { const d = d0 + VIT * .35 * t, q = vol(d, 5.2 + .4 * sin(t * .7), 40, 30 + 26 * h + 10 * sin(t * .22)); return { ...q, r: q.r * .4, f: 66 }; } }; }
    const T0 = 14; return { type: 'survol', duree: T0, fin: d0 + VIT * T0, pose(t) { const d = d0 + VIT * t, y = altitude(d); return { ...vol(d, y, 64, y - 21), f: 60 }; } };
  };
  return { L, point, cap, altitude, ras, libre, tablier, plan, roulis, coins: V };
}
