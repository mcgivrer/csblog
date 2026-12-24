// Basse-Lumière — plan d'usage de la ville : parcs, rues fermées aux voitures, pavillons, écoles, galeries, friches. Données pures.
const N = 10, P = 64, k = (x, z) => z * N + x;
export const PARC = 6; // type d'immeuble réservé aux lieux de plein air : on y va, on y reste, on n'y entre pas
export const PARCS = [ // bx0, bz0, bx1, bz1 : un parc peut couvrir plusieurs îlots, les rues entre eux sont alors fermées
  { n: 'Grand Parc', b: [3, 3, 4, 4], porte: [3, 3, 0, 3.75], eau: 15 }, { n: 'Parc des Remparts', b: [0, 6, 0, 7], porte: [0, 6, 3, 6.75], eau: 7 }, { n: 'Jardin des Forges', b: [8, 7, 8, 7], porte: [8, 7, 0, 8.7], eau: 0, jeu: 0 }, { n: 'Square Kimura', b: [6, 0, 6, 0], porte: [6, 0, 1, 6.7], eau: 0, jeu: 1 },
].map(p => { const [a, b, c, d] = p.b, x0 = a * P + 7, z0 = b * P + 7, x1 = (c + 1) * P - 7, z1 = (d + 1) * P - 7; return { ...p, x0, z0, x1, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }; });
export const RUES = [{ n: 'Rue des Lucioles', v: 1, i: 9, j: 0 }, { n: 'Rue du Ballon', v: 0, i: 0, j: 1 }].map(r => ({ ...r, x: r.v ? r.i * P : (r.i + .5) * P, z: r.v ? (r.j + .5) * P : r.j * P, w: r.v ? 13 : 42, d: r.v ? 42 : 13 })); // rues rendues aux enfants
const L = (u, a) => a.map(([x, z]) => [k(x, z), u]);
export const USAGE = new Map([...L('pavillons', [[0, 0], [0, 1], [0, 2], [1, 1], [8, 0], [9, 0], [8, 1], [9, 1], [9, 2]]), ...L('commerces', [[6, 3], [7, 2], [2, 4], [5, 7]]), ...L('ecole', [[1, 2], [7, 1], [2, 8]]), ...L('friche', [[9, 9], [9, 8], [0, 9]])]);
for (const p of PARCS) for (let z = p.b[1]; z <= p.b[3]; z++) for (let x = p.b[0]; x <= p.b[2]; x++) USAGE.set(k(x, z), 'parc');
export const ECOLES = ['École du Belvédère', 'École des Enseignes', 'École du Port'];
export const usage = (bx, bz) => USAGE.get(k(bx, bz)) || null;
// Tronçons fermés : v = 1 pour une rue verticale (x = i·P), de z = j·P à (j+1)·P ; v = 0 pour une rue horizontale
const FERME = new Set(); for (const p of PARCS) { const [a, b, c, d] = p.b; for (let i = a + 1; i <= c; i++) for (let j = b; j <= d; j++) FERME.add(`1,${i},${j}`); for (let j = b + 1; j <= d; j++) for (let i = a; i <= c; i++) FERME.add(`0,${i},${j}`); } for (const r of RUES) FERME.add(`${r.v},${r.i},${r.j}`);
export const ferme = (v, i, j) => FERME.has(`${v},${i},${j}`);
export const segFerme = (i, j, d) => d === 0 ? ferme(0, i, j) : d === 2 ? ferme(0, i - 1, j) : d === 1 ? ferme(1, i, j) : ferme(1, i, j - 1);
export const faceFermee = (bx, bz, s) => s === 0 ? ferme(0, bx, bz) : s === 1 ? ferme(0, bx, bz + 1) : s === 2 ? ferme(1, bx, bz) : ferme(1, bx + 1, bz);
export const carrefourFerme = (i, j) => [0, 1, 2, 3].every(d => segFerme(i, j, d));
export const dansParc = (x, z, m = 0) => PARCS.find(p => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
// Allée en ellipse et bancs : même calcul pour le dessin et pour les promeneurs
export const allee = (p, a, o = 0) => [p.x + Math.cos(a) * (p.w / 2 - 9 + o), p.z + Math.sin(a) * (p.d / 2 - 9 + o)];
export const bancs = p => { const n = Math.round((p.w + p.d) / 9), o = []; for (let q = 0; q < n; q++) { const a = (q + .35) / n * 6.2832, [x, z] = allee(p, a, 2.5); o.push({ x, z, h: Math.atan2(p.x - x, p.z - z) }); } return o; };
export const pelouses = p => { const o = []; for (const [a, b] of p.eau > 10 ? [[-.27, -.27], [.27, -.27], [-.27, .27], [.27, .27]] : p.d > p.w * 1.4 ? [[0, -.24], [0, .24]] : [[0, 0]]) o.push([p.x + a * p.w, p.z + b * p.d]); return o; }; // centres des jeux
export const genre = (p, g) => (p.jeu ?? g) % 4; // 0 ballon, 1 course-poursuite et toboggan, 2 ronde, 3 marelle
export const cour = b => ({ x: b.x, z: b.z + b.d / 2 + 11, w: b.w - 4, d: 18 }); // cour d'école, derrière le bâtiment
const h = (c, s) => { const v = Math.sin(c * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
// Où se tient une personne dans un lieu de plein air à l'instant t : [x, z, posture] ; 1 debout, 1.5 assis
const jeu = (c, t, x, z, r, g) => { // quatre jeux d'enfants : ballon, course-poursuite, ronde, marelle
  const a = h(c, 1) * 6.283, k = g % 4; if (k === 0) { const e = a + Math.sin(t * .3 + a) * .4; return [x + Math.cos(e) * r * .75 + Math.sin(t * 1.1 + a * 3) * .7, z + Math.sin(e) * r * .75 + Math.cos(t * .9 + a * 5) * .7, 1]; }
  if (k === 1) { const u = t * .42 + a; return [x + Math.sin(u * 1.0) * r + Math.sin(u * 2.3 + a) * 1.6, z + Math.sin(u * 1.4 + 1) * r + Math.cos(u * 1.9 + a) * 1.6, 1]; } if (k === 2) { const d = h(c, 6) < .42, q = d ? 2.1 : Math.min(r, 4), u = (d ? -1 : 1) * t * (d ? .5 : .32) + a; return [x + Math.cos(u) * q, z + Math.sin(u) * q, 1]; } // deux rondes, une dans chaque sens
  const q = Math.floor(h(c, 2) * 5), s = (t * .5 + h(c, 3) * 7) % 7; return q === 0 ? [x, z - 3 + s * .95, 1] : [x + 1.7 * (q % 2 ? 1 : -1), z - 2.4 + q * 1.1, 1]; };
export const groupes = p => pelouses(p).length;
export function placeDe(c, enfant, p, t, B) { // p : parc
  if (enfant) { const G = pelouses(p), g = Math.floor(h(c, 5) * G.length), [x, z] = G[g]; return jeu(c, t, x, z, Math.min(7.5, p.w * .14), genre(p, g)); }
  const u = h(c, 7); if (u < .34) { const L = B, b = L[Math.floor(h(c, 8) * L.length)], s = (h(c, 9) - .5) * 1.1; return [b.x + Math.cos(b.h) * s, b.z - Math.sin(b.h) * s, 1.5, b.h]; }
  if (u < .84) { const v = (.9 + h(c, 10) * .5) / ((p.w + p.d) / 4 - 9), a = h(c, 11) * 6.283 + t * v * (h(c, 12) < .5 ? 1 : -1), [x, z] = allee(p, a, (h(c, 13) - .5) * 2.2); return [x, z, 1]; }
  const G = pelouses(p), [x, z] = G[Math.floor(h(c, 5) * G.length)], a = h(c, 14) * 6.283; return [x + Math.cos(a) * (9 + h(c, 15) * 4), z + Math.sin(a) * (9 + h(c, 15) * 3), 1];
}
export const placeRue = (c, r, t) => { const g = Math.floor(h(c, 5) * 3), o = [-10, 3, 14][g]; return jeu(c, t, r.x + (r.v ? 0 : o), r.z + (r.v ? o : 0), 4.4, [0, 2, 1][g]); };
export const placeCour = (c, b, t) => { const q = cour(b), g = Math.floor(h(c, 5) * 3); return jeu(c, t, q.x + (g - 1) * q.w * .3, q.z, 4.6, g); };
