// Basse-Lumière — les fils et les lanternes tendus en travers des rues : chaque bout tient à quelque chose. Calcul pur, sans rendu ni tirage.
// Un mur bien placé, et le fil s'y accroche, plus bas si l'immeuble est bas. Pas de mur : un mât au fond du trottoir, hors des portes, des garages et du mobilier. Sinon, pas de fil.
// Un fil ne coupe jamais le tram ni une voie rapide.
import { P } from './ville.js';
import { PARC } from './quartiers.js';
import { mur } from './architecture.js';
import { autour } from './voies.js';
import { derriere } from './panneaux-plan.js';

const { abs, min, max, hypot } = Math;
export const MAT = { o: 10.35, h: 7.3, r: .3 }, BAS = 6, LIBRE = 5.1, PENTE = 3; // mât : distance à l'axe de la rue, hauteur de l'attache, rayon du pied ; attache la plus basse sur un mur ; hauteur libre sous le fil, lanternes comprises ; écart de hauteur entre les deux bouts, au plus
const DECALE = [0, 1.5, -1.5, 3, -3]; // le long de la rue, pour trouver un mur ou de la place
// ax 0 : la rue suit z, le fil va de ouest en est ; ax 1 : l'inverse. i : rang de la rue, u : place le long de la rue, y : hauteur voulue, sag : flèche
export function tendeur(city, EN, obstacles = []) {
  const murs = [new Map(), new Map()], range = (ax, k, v) => { const M = murs[ax]; M.has(k) || M.set(k, []); M.get(k).push(v); }; // façades au bord de chaque rue : [côté, distance à l'axe, début, fin, hauteur]
  for (const b of city.B) { if (b.type === PARC || b.maison || b.sub === 'port' || b.type === 9) continue; for (const ax of [0, 1]) for (const s of [-1, 1]) { const c = ax ? b.z : b.x, l = (ax ? b.d : b.w) / 2, u = ax ? b.x : b.z, m = (ax ? b.w : b.d) / 2, f = c - s * l, i = Math.round(f / P), o = (f - i * P) * s; if (o > 10.4 && o < 12.5) range(ax, i, [s, o, u - m, u + m, mur(b), b.door.side === (ax ? 0 : 2) + (s > 0 ? 0 : 1) ? city.muraux?.get(b.id) : null, u]); } } // façades tournées vers la rue i, de son côté s ; puis l'écran de la façade, s'il y en a un, et son milieu
  const trams = city.lines.filter(l => !l.bus), segs = trams.flatMap(l => l.pts.slice(1).map((p, k) => [...l.pts[k], ...p, l.y]));
  const loin = (x, z, [x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = max(0, min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return hypot(x0 + t * dx - x, z0 + t * dz - z); };
  const coupe = pts => pts.some(([x, y, z]) => { let k = segs.some(s => loin(x, z, s) < 3 && y > s[4] - 2.9 && y < s[4] + 4.6); k || autour(x, z, (Q, s, lat, h) => { if (abs(lat) < Q.d + .8 && y > h - 2.2 && y < h + 5.2) k = true; }); return k; });
  const place = (x, z) => EN.libre(x, z, MAT.r + .25, P) && obstacles.every(([a, b, w, d]) => abs(x - a) > w / 2 + .55 || abs(z - b) > d / 2 + .55) && city.stations.every(s => abs(s.door.x - x) + abs(s.door.z - z) > 6) && !segs.some(s => loin(x, z, s) < 1.2) && !dalle(x, z);
  const dalle = (x, z) => { let k = false; autour(x, z, (Q, s, lat, h) => { if (abs(lat) < Q.d + .6 && h < MAT.h + 2) k = true; }); return k; };
  return (ax, i, u, y, sag, lan) => {
    let mieux = null; for (const d of DECALE) { const v = u + d, a = v - Math.floor(v / P) * P; if (a < 11.6 || a > P - 11.6) continue;
      const bouts = [-1, 1].map(s => { const m = (murs[ax].get(i) || []).find(q => q[0] === s && v > q[2] + .4 && v < q[3] - .4 && q[4] - .5 >= BAS && !derriere(q[5], v - q[6], min(y, q[4] - .5), .4, .4)); /* un fil ne sort pas d'un écran */ if (m) return { o: s * m[1], y: min(y, m[4] - .5), mat: false }; const o = s * MAT.o, x = ax ? v : i * P + o, z = ax ? i * P + o : v; return place(x, z) ? { o, y: min(y, MAT.h), mat: true, x, z } : null; });
      if (!bouts[0] || !bouts[1]) continue; const n = bouts[0].mat + bouts[1].mat; if (n === 2 && !lan || mieux && n >= mieux.n) continue;
      const [A, B] = bouts; A.y = min(A.y, B.y + PENTE); B.y = min(B.y, A.y + PENTE); const creux = min(sag, (A.y + B.y) / 2 - LIBRE - (lan ? .55 : 0)); if (creux < .25) continue;
      const pts = Array.from({ length: 13 }, (_, q) => { const f = q / 12, o = A.o + (B.o - A.o) * f, h = A.y + (B.y - A.y) * f - creux * (1 - (2 * f - 1) ** 2); return ax ? [v, h, i * P + o] : [i * P + o, h, v]; }); if (coupe(pts)) continue;
      mieux = { n, pts, bouts }; if (!n) break; }
    return mieux;
  };
}
// Le mât : pied, fût, chapeau, et la potence qui tient le fil ; en boîtes [x, y, z, l, h, p, couleur, lueur]
export function mat(b, ax, c) { const g = Math.sign(b.o) * -1, D = [.055, .058, .064, 0], t = .22 * g; return [[b.x, 0, b.z, .46, .12, .46, ...D], [b.x, .12, b.z, .26, .85, .26, ...D], [b.x, .97, b.z, .14, b.y - .62, .14, ...D], [b.x, b.y + .35, b.z, .24, .07, .24, ...D], [b.x + (ax ? 0 : t / 2), b.y - .04, b.z + (ax ? t / 2 : 0), ax ? .07 : abs(t) + .1, .08, ax ? abs(t) + .1 : .07, ...D], ...c ? [[b.x, b.y - .5, b.z, .17, .34, .17, ...c, .7]] : []]; }
