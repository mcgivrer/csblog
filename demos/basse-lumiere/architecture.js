// Basse-Lumière — l'architecture de chaque immeuble, selon le style de la ville : silhouettes, toits, étages décalés, passerelles. Rien que des nombres, sans tirage, et pour le rendu seulement :
// la simulation n'en sait rien. Le plan, l'emprise, la hauteur, la porte, le garage et les toits où l'on se pose restent ceux de la ville d'origine : toute forme tient dans la boîte de son immeuble,
// et couvre à plat, tout en haut, l'aire des aérotaxis et la trappe des drones. Style cyberpunk (la ville d'origine) : rien n'est changé.
import { STY, AMB } from './ville.js';
import { toit, enPente } from './aeros.js';

export const foyer = { id: -1 }; // l'immeuble du joueur garde une façade droite, percée de sa fenêtre (posé par buildCity)
const PUBLICS = new Set(['hopital', 'caserne', 'ecole', 'port', 'rue', 'noel', 'parc']), { min, max, floor, abs, PI } = Math;
export const hasard = (b, k) => { const v = Math.sin((b.seed * 91.7 + k * 12.9898) * 43.233 + b.id * 7.13) * 43758.5453; return v - floor(v); };
export const ordinaire = b => !!b && b.vol > 0 && !b.maison && b.type < 4 && !b.fil && !PUBLICS.has(b.sub) && b.id !== foyer.id;
export const plat = b => toit(b) || b.type === 2 && !enPente(b); // un toit qui sert : hangar des aérotaxis, trappe des drones
export const commerce = b => b.type === 2 || b.type === 3 || !!b.sub;
// Part de la largeur et de la profondeur que le sommet doit garder pour porter le hangar (5,4 m, au sud-est), sa passerelle, et la trappe (au nord-ouest)
const besoin = b => { const f = (l, m) => max(.15 * l + 2.9, abs(.15 * l - m), b.type === 2 || b.sub === 'post' ? .2 * l + 1.8 : 0) / (l / 2); return toit(b) ? max(f(b.w, 5.6), f(b.d, 5.5)) : .8; };

// ───────── Futuriste : un socle droit au ras de la rue, puis un volume courbe. k : 0 lisse, 1 vagues, 2 tulipe, 4 voile, 5 arche, 6 coque, 7 couronne ajourée ; e : section (0 ronde, 1 douce, 2 carrée aux angles ronds)
function futur(b) {
  const c = commerce(b), H = b.h, [r1, r2, r3, r4] = [2, 3, 4, 5].map(k => hasard(b, k)), SOCLE = b.sub === 'clinic' ? 9.6 : 8.4, q = b.w / b.d, carre = q > .78 && q < 1.28, grand = max(b.w, b.d), petit = min(b.w, b.d), s = r2 < .5 ? -1 : 1; if (!ordinaire(b) || H < 7.4) return null;
  if (!plat(b)) { const y0 = max(4.7, min(c ? 6.4 : 4.7, H - 3.4)); return { y0, L: [{ x: b.x, z: b.z, hw: b.w / 2 - .15, hd: b.d / 2 - .15, H: H - y0, k: 6, e0: 2, e1: r1 < .5 ? 0 : 1, a: 1.9 + r2 * 1.3, b: 0, c: 0 }] }; }
  const y0 = H < 20 ? max(4.7, min(c ? SOCLE : 4.7, H - 3.4)) : c ? SOCLE : 4.7 + 3.5 * floor(r4 * 2.6), T = min(.46, 1 - besoin(b) / .88), F = (o = {}) => ({ x: b.x, z: b.z, hw: b.w / 2 - .5, hd: b.d / 2 - .5, H: H - y0, k: 0, e0: 2, e1: 2, a: 0, b: 0, c: 0, ...o });
  if (H < 13.01) return { y0, L: [r1 < .5 ? F({ k: 2, a: .13, e0: 1 }) : F({ e0: 1, e1: 2 })] };
  if (grand > 21 && H > 38 && b.type !== 2 && r1 < .13) return { y0, creux: true, L: [-1, 1].map(i => F({ k: 5, a: i, b: b.w > b.d ? 0 : 1, c: .50 + r3 * .12 })) }; // deux jambes, une arche entre elles, un toit commun
  if (carre && H > 26 && r1 < .36) return { y0, vrille: true, L: [F({ hw: petit / 2 - .5, hd: petit / 2 - .5, a: .20, b: T > .12 && r3 < .6 ? T : 0, c: s * PI / 2 })] }; // un quart de tour : le toit se retrouve d'équerre
  if (H > 34 && b.type !== 2 && grand > 23 && r1 < .52) { const l = grand, f = max(.44, (.35 * l + 5.8) / l + .03); if (f < .74) return { y0, creux: true, L: [F({ k: 4, a: 1 - f, b: b.w > b.d ? 0 : 1, c: 1.5 + r4 * 1.2 })] }; }
  if (H > 22 && r1 < .66) return { y0, L: [F({ k: 2, a: H > 40 ? .30 + r3 * .14 : .20 + r3 * .08, e0: 1, e1: r2 < .5 ? 0 : 1, hw: b.w / 2 - .3, hd: b.d / 2 - .3 })] };
  if (H > 17 && r1 < .80) return { y0, L: [F({ k: 1, e0: r3 < .5 ? 2 : 1, a: H > 40 ? .15 : .10, b: min(2, max(1, floor((H - y0) / (r4 < .5 ? 14 : 24)))) + .5 })] };
  if (H > 28 && T > .1 && r1 < .92) return { y0, L: [F({ b: T, e0: r3 < .4 ? 1 : 2 })] };
  return H > 28 ? { y0, L: [F({ k: 7, H: H - y0 + 2.6, a: r3 < .5 ? .14 : .02, b: (H - y0) / (H - y0 + 2.6), e0: r3 < .4 ? 1 : 2 })] } : { y0, L: [F({ e0: r3 < .5 ? 1 : 2, a: H > 20 ? .10 : 0 })] };
}

// ───────── Contemporain : des boîtes empilées et décalées, des terrasses entre elles. Rend [x, y, z, largeur, hauteur, profondeur]
function moderne(b) {
  if (!ordinaire(b) || b.h < 8.6) return null; const c = commerce(b), H = b.h, r = k => hasard(b, k), y0 = min(H - 3.3, c ? b.sub === 'clinic' ? 9.6 : 8.4 : 4.6 + 3.3 * floor(r(2) * (H > 30 ? 3 : 1.6))), V = [[b.x, 0, b.z, b.w, y0, b.d]];
  if (H - y0 < 7 || H <= 13) { const x = r(3) < .5, w = x ? b.w : b.d, l = toit(b) ? max(.78, .66 + 3.4 / w) : .68 + r(4) * .14; V.push([x ? b.x - b.w * (1 - l) / 2 : b.x, y0, x ? b.z : b.z - b.d * (1 - l) / 2, x ? b.w * l : b.w - .5, H - y0, x ? b.d - .5 : b.d * l]); return V; } // un étage en retrait, une grande terrasse
  let y = y0, k = 0; while (y < H - .01) { const reste = H - y, n = 2 + floor(r(10 + k) * (H > 60 ? 5 : 3)), last = reste < (n + 2.2) * 3.3, h = last ? reste : n * 3.3, e = last ? .97 : k & 1 ? .97 : .78 + r(20 + k) * .10, f = last ? .97 : k & 1 ? .97 : .80 + r(30 + k) * .10, dx = last ? 0 : (r(40 + k) - .5) * (1 - e) * b.w * .96, dz = last ? 0 : (r(50 + k) - .5) * (1 - f) * b.d * .96; V.push([b.x + dx, y, b.z + dz, b.w * e, h, b.d * f]); y += h; k++; }
  return V;
}

// ───────── Ce que lisent les modules de rendu
const vus = new Map(), memo = (b, f) => { let q = vus.get(b.id); if (q === undefined) vus.set(b.id, q = f(b)); return q; };
export const forme = b => STY === 3 ? memo(b, futur) : null, volumes = b => STY === 1 ? memo(b, moderne) : null;
export const rabat = b => STY === 0 && ordinaire(b) && !plat(b) && !enPente(b) && b.h > 6.6 ? min(3.6, .2 * min(b.w, b.d), b.h - 4.9) : 0; // immeuble bas de la ville classique : les murs s'arrêtent plus bas, le toit de tuile tient dans la hauteur
export const mur = b => STY === 2 ? b.h : STY === 3 ? forme(b)?.y0 ?? b.h : STY === 1 ? volumes(b)?.[0][4] ?? b.h : b.h - rabat(b); // jusqu'où la façade reste au droit de la rue : au-delà, ni enseigne, ni balcon, ni bannière
// De combien la façade est en retrait de la boîte, du côté q (0 nord, 1 sud, 2 ouest, 3 est) et à la hauteur y : les flammes et les impacts suivent le vrai mur
export const recul = (b, q, y) => {
  const F = forme(b), V = volumes(b), sg = q & 1 ? 1 : -1, x = q > 1, l = x ? b.w : b.d; if (V) { const v = V.find(v => y < v[1] + v[4]) || V.at(-1); return l / 2 - sg * ((x ? v[0] - b.x : v[2] - b.z) + sg * (x ? v[3] : v[5]) / 2); }
  if (!F || y < F.y0) return 0; const f = F.L[0], t = min(1, (y - F.y0) / f.H), h = x ? f.hw : f.hd, axe = (f.b < .5) === x, s = f.k === 0 ? 1 - f.b * t ** 1.5 - f.a * Math.sin(PI * t) : f.k === 1 ? 1 - f.a * (.5 + .5 * Math.cos(2 * PI * f.b * t)) : f.k === 2 ? 1 - f.a * max(0, Math.sin(PI * t ** 1.6)) ** 1.3 : f.k === 4 ? axe ? 1 - (sg > 0 ? 0 : 2 * f.a * t ** f.c) : 1 - .08 * t : f.k === 6 ? max(0, 1 - t ** f.a) ** (1 / f.a) : 1; return l / 2 - h * s;
};
// Passerelles vitrées entre deux immeubles d'un même îlot, jamais au-dessus d'une rue : [x0, z0, x1, z1, y]
export function passerelles(B) {
  if (STY !== 3) return []; const O = [], L = B.filter(b => forme(b) && !forme(b).creux && b.h > 17), I = new Map(); for (const b of L) (I.get(b.block) || I.set(b.block, []).get(b.block)).push(b);
  for (const G of I.values()) for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = G[i], b = G[j], dx = abs(a.x - b.x), dz = abs(a.z - b.z), gx = dx - (a.w + b.w) / 2, gz = dz - (a.d + b.d) / 2, x = gx > gz, g = max(gx, gz); if (g < -1 || g > 18 || min(gx, gz) > -5 || hasard(a, 60 + j) > .5) continue; const m = x ? (max(a.z - a.d / 2, b.z - b.d / 2) + min(a.z + a.d / 2, b.z + b.d / 2)) / 2 : (max(a.x - a.w / 2, b.x - b.w / 2) + min(a.x + a.w / 2, b.x + b.w / 2)) / 2; if (abs(m - (x ? a.z : a.x)) > (x ? a.d : a.w) * .2 || abs(m - (x ? b.z : b.x)) > (x ? b.d : b.w) * .2) continue; const bas = max(mur(a), mur(b)) + 1.5, haut = min(a.h, b.h) * .72; if (haut - bas < 2) continue; const y = bas + 3.5 * floor(hasard(b, 70 + i) * (haut - bas) / 3.5); O.push(x ? [a.x, m, b.x, m, y] : [m, a.z, m, b.z, y]); }
  return O;
}

// ───────── Couleurs du style futuriste, communes aux volumes courbes et aux socles
// Par ambiance : trois nacres [face, rasante], vitrage, lumière des pièces (deux teintes), lignes de lumière (trois teintes), force des lignes
export const NACRE = [
  { n: [[[.48, .50, .53], [.34, .50, .64]], [[.42, .42, .50], [.54, .40, .58]], [[.53, .49, .44], [.36, .54, .54]]], v: [.020, .034, .042], p: [[1, .84, .62], [.72, .90, 1]], l: [[.22, .82, 1], [.58, .46, 1], [1, .74, .42]], f: 1.1 },
  { n: [[[.44, .48, .53], [.42, .54, .68]], [[.30, .35, .40], [.44, .52, .62]], [[.52, .54, .56], [.50, .58, .68]]], v: [.018, .036, .050], p: [[.92, .96, 1], [.78, .90, 1]], l: [[.55, .84, 1], [.80, .92, 1], [.36, .72, 1]], f: 1.1 },
  { n: [[[.52, .45, .35], [.58, .44, .32]], [[.42, .30, .21], [.56, .40, .30]], [[.55, .51, .44], [.52, .48, .44]]], v: [.030, .026, .020], p: [[1, .72, .42], [1, .84, .60]], l: [[1, .66, .28], [1, .76, .42], [1, .54, .22]], f: 1.1 },
  { n: [[[.055, .058, .080], [.20, .10, .30]], [[.040, .055, .070], [.06, .24, .30]], [[.070, .045, .070], [.32, .08, .22]]], v: [.010, .012, .020], p: [[1, .40, .70], [.35, .85, 1]], l: [[1, .10, .46], [.08, .90, 1], [.66, .22, 1]], f: 2.4 },
  { n: [[[.54, .52, .47], [.50, .54, .48]], [[.46, .50, .44], [.52, .52, .44]], [[.55, .49, .44], [.52, .50, .52]]], v: [.024, .034, .030], p: [[1, .80, .55], [1, .90, .74]], l: [[1, .80, .50], [.62, 1, .72], [1, .88, .68]], f: .8 }][AMB];
