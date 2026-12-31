// Basse-Lumière — le pays autour de la ville : relief, eaux, sols, bois, champs, routes et maisons. Calcul pur, sans rendu ni DOM, déterministe d'après la planète.
// Les grands reliefs et la mer sont ceux de la planète de STT au point où se trouve la ville (planete.js) ; ce fichier y ajoute ce que STT ne détaille pas : collines, cimes, rivières, lacs, bois, champs.
// Les calculs viennent du territoire d'Infinity Network City (STT, SPEC-022 : relief nul en ville puis progressif, classes de sol, lacs, rivières, côte), ramenés à l'échelle d'une ville que l'on quitte à pied.
// Deux cartes : fine (un nœud tous les 4 m, jusqu'à 2,2 km de la grille) et lointaine (32 m, jusqu'à 8 km). Le dessin et les collisions lisent les mêmes nœuds et les mêmes triangles (sol).
import { N, P, rng } from './sim.js';
import { port } from './spaceport.js';
import { ZONE } from './fret-plan.js';
import * as VOIES from './voies.js';
import { ROUTE, SOLS } from './carrefours.js';
import { SITE, ROCADE } from './ville.js';
import { fiche } from './planete.js';
import { etapesFermes, etapesFaune, peint, pousse, proche, haie } from './fermes.js';
import { etapesCampagne, peintCampagne, degage } from './campagne.js';

const { floor, abs, hypot: hyp, PI, sqrt, cos, sin, sign, round, ceil } = Math, mi = Math.min, ma = Math.max;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mel = (a, b, t) => a + (b - a) * t;
export const PAS = 4, GRAND = 32, VEG = 8, ROC = SITE.bande + 3, PLAT = 12, SEC = -1e3; // pas des deux cartes, maille des arbres, bord de la rocade, largeur du sol plat au pied de la ville, « pas d'eau ici »
export const LIMITE = 1960, DOUCE = 1700; // distance au bord de la ville où l'on ne va plus, et où l'on est prévenu

// Les six sortes de pays, telles qu'on les nomme. Leurs réglages viennent du site (planete.js, Q) : con, part des conifères ; col, hauteur des collines ; hm, dm, mont, montagnes (hauteur, distance où elles commencent, part de l'horizon) ;
// sec, herbe rase ; bois et cult, bois et champs ; lacs, riv, mer (1 : une côte, 2 : une île) ; eol, éoliennes ; neige, altitude des neiges éternelles
export const PAYSAGES = {
  plaines: { n: 'Plaines', d: 'Champs, haies et villages' }, steppe: { n: 'Steppe', d: 'Herbe rase, vent et rochers' }, montagnes: { n: 'Montagnes', d: 'Vallée, sapins et neiges' },
  lacs: { n: 'Lacs', d: 'Forêts et grands lacs' }, mer: { n: 'Bord de mer', d: 'Plages, falaises et phare' }, ile: { n: 'Île', d: 'L\'océan tout autour' },
};
export const SORTES = Object.keys(PAYSAGES);

// --- L'emprise de la ville, un seul endroit : grille et rocade, échangeurs qui débordent, spaceport. Renvoie ses rectangles et la distance au bord (positive dehors)
const connues = new Map(); export function emprise(seed) {
  const cle = seed + ',' + N; if (connues.has(cle)) return connues.get(cle);
  const E = N * P, B = [[-ROC, E + ROC, -ROC, E + ROC]], R = port(seed);
  for (const [a, b, c, d] of SITE.echangeurs) B.push([a - 6, c + 6, b - 6, d + 6]);
  const D = [[-12, E + 12, -12, E + 12]]; if (R) { const [a, b] = R.monde(R.fret.miroir ? 6 : 19, -26), [c, d] = R.monde(R.fret.miroir ? 181 : 194, ZONE.z1 + 1); D.push([mi(a, c), ma(a, c), mi(b, d), ma(b, d)]); } // ce que peint le sol de la ville : jusqu'au trottoir de ceinture, et le port ; sous la rocade, c'est déjà la campagne
  if (R) { const [a, b] = R.monde(2, -30), [c, d] = R.monde(198, ZONE.z1 + 9); B.push([mi(a, c), ma(a, c), mi(b, d), ma(b, d)]); }
  const dist = (x, z) => { let m = 1e9; for (const q of B) { const a = ma(q[0] - x, x - q[1]), b = ma(q[2] - z, z - q[3]), d = a > 0 && b > 0 ? sqrt(a * a + b * b) : ma(a, b); if (d < m) m = d; } return m; };
  // d'où partent les routes de campagne : au bout des bretelles, ou, sans rocade, dans l'axe d'une rue de chaque bord ; le trottoir de ceinture s'ouvre alors pour les laisser passer
  const acces = VOIES.ARMES.map(a => ({ o: a.o, v: a.v })), portes = []; if (!ROCADE) { const H = rng(seed * 7 + 3); for (const [vx, vz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const a = (1 + floor(H() * (N - 1))) * P, q = d => [vx ? vx < 0 ? -d : E + d : a, vz ? vz < 0 ? -d : E + d : a]; if (R && hyp(q(60)[0] - R.monde(100, 90)[0], q(60)[1] - R.monde(100, 90)[1]) < 190) continue; acces.push({ o: q(-4), v: [vx, vz] }); portes.push([...q(9.6), vx ? 2.7 : 3.4, vx ? 3.4 : 2.7]); } }
  const r = { E, C: E / 2, boites: B, dessin: D, portes, acces, port: R, dist }; connues.set(cle, r); return r;
}

// Bruit de gradient, sur 256 cases : assez pour ne jamais se répéter dans ces 16 km
function bruit(seed) {
  const R = rng(seed), p = new Uint8Array(514), gx = new Float64Array(256), gz = new Float64Array(256); for (let i = 0; i < 256; i++) { p[i] = i; const a = (i + .5) / 256 * 2 * PI; gx[i] = cos(a); gz[i] = sin(a); } for (let i = 255; i > 0; i--) { const j = floor(R() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 258; i++) p[256 + i] = p[i & 255];
  const n = (x, z) => { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), X = i & 255, Z = j & 255, A = p[X], B = p[X + 1], g0 = p[A + Z], g1 = p[B + Z], g2 = p[A + Z + 1], g3 = p[B + Z + 1], q = gx[g0] * a + gz[g0] * b, r = gx[g1] * (a - 1) + gz[g1] * b, s = gx[g2] * a + gz[g2] * (b - 1), t = gx[g3] * (a - 1) + gz[g3] * (b - 1); return q + (r - q) * u + (s - q) * v + (q - r - s + t) * u * v; };
  return { n, fbm(x, z, o) { let s = 0, a = 1, k = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); k += a; a *= .5; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; } return s / k * 1.6; }, crete(x, z, o) { let s = 0, a = 1, w = 1, k = 0; for (let i = 0; i < o; i++) { let r = 1 - abs(n(x, z) * 1.4); r *= r; s += a * r * w; k += a; w = mi(1, r * 1.6); a *= .46; x = x * 2.03 + 5.3; z = z * 2.03 + 11.9; } return s / k; } };
}
// Hasard par case, le même en JavaScript et dans la carte graphique (entiers de 32 bits)
export const alea = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// Parcelles : bandes de 84 m, coupées tous les 110 à 230 m. Le même calcul est dans le dessin (paysage-rendu.js). Renvoie [bande, champ, distance à la limite]
export const BANDE = 84;
export function parcelle(u, v) { const j = floor(v / BANDE), l = 110 + 120 * alea(j, 7, 31), a = u + alea(j, 3, 17) * 400, i = floor(a / l), fv = v - j * BANDE, fu = a - i * l; return [j, i, mi(fu, l - fu, fv, BANDE - fv)]; }

const COTES = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // nord, sud, ouest, est (comme le port)

export function makePaysage({ planete: f = fiche(), ville = f.graine, marge = 2240 } = {}) {
  const Q = { ...f.Q }, nom = f.sorte, graine = f.pays, EM = emprise(ville), { C, dist, port: PO } = EM, E = EM.E, R = rng(graine * 977 + 5), B = bruit(graine * 13 + 1), { n, fbm, crete } = B, tire = (a, b) => a + (b - a) * R(), Lb = cl(Q.neige, 90, 1400); // Lb : où la forêt s'arrête et où la neige reste
  // --- Cartes : la fine est carrée, centrée sur la ville ; ses nœuds tombent sur ceux de la lointaine
  const G = 2 * ceil((C + marge) / 64) * 64 / PAS, O = round(C / GRAND) * GRAND - G * PAS / 2, GF = 512, OF = round(C / GRAND) * GRAND - GF * GRAND / 2, W1 = G + 1, WF = GF + 1;
  const Hf = new Float32Array(WF * WF), Ef = new Float32Array(WF * WF).fill(SEC), Cf = new Float32Array(WF * WF), Bf = new Float32Array(WF * WF), Mf = new Float32Array(WF * WF), Kf = new Float32Array(WF * WF); // lointaine : sol, eau, côte (mètres, positif au large), bois, montagne, champs
  const Hn = new Float32Array(W1 * W1), En = new Float32Array(W1 * W1).fill(SEC), Rn = new Float32Array(W1 * W1).fill(99), Ln = new Float32Array(W1 * W1).fill(99); // fine : sol, eau, distance à la route ; Ln : le même écart, signé (à droite ou à gauche de l'axe), pour peindre des lignes droites
  const An = new Uint8Array(W1 * W1 * 4), Bn = new Uint8Array(W1 * W1 * 4), Af = new Uint8Array(WF * WF * 4), Bv = new Uint8Array(WF * WF * 4); // ce que lit le dessin : [pente x, pente z, profondeur, route] ; [bois ou courant x, champs ou courant z, roche, sécheresse]
  const GV = G * PAS / VEG, Vg = new Uint8Array(GV * GV * 4); // végétation : [espèce, décalage x, décalage z, taille]

  // --- Le vrai relief : les nœuds de STT, un par kilomètre, et la même interpolation. Hors de ce carré (l'horizon), on demande à la planète
  const MI = floor((OF - C + f.ox) / 1000) - 3, MJ = floor((OF - C + f.oz) / 1000) - 3, NM = 25, MM = new Float64Array(NM * NM); for (let j = 0; j < NM; j++) for (let i = 0; i < NM; i++) MM[j * NM + i] = f.noeud(MI + i, MJ + j);
  const cr4 = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const mac = (x, z) => { const u = (x - C + f.ox) / 1000 - MI, v = (z - C + f.oz) / 1000 - MJ, i = floor(u), j = floor(v); if (i < 1 || j < 1 || i > NM - 3 || j > NM - 3) return f.macro(x - C, z - C); const t = u - i, k = (j - 1) * NM + i, l = b => cr4(MM[k + b - 1], MM[k + b], MM[k + b + 1], MM[k + b + 2], t); return cr4(l(0), l(NM), l(2 * NM), l(3 * NM), v - j); };
  // --- La mer : la distance à la vraie côte, sur une grille de 64 m. Positive au large. Pas de côte ici : pas de mer, ou bien la mer partout (la ville est alors sur une île)
  const MER = Q.mer ? f.niveau : -1e4, WC = 257, PC = 64; let RC = null, vm = null, large = false;
  if (Q.mer) {
    const V = new Float32Array(WC * WC), X = new Float32Array(WC * WC).fill(1e7), Z = new Float32Array(WC * WC).fill(1e7); let eau = 0; for (let j = 0, k = 0; j < WC; j++) for (let i = 0; i < WC; i++, k++) if ((V[k] = mac(OF + i * PC, OF + j * PC) - MER) <= 0) eau++;
    if (eau > 0 && eau < WC * WC) {
      const essaie = (k, x, z, i, j) => { const a = x - i * PC, b = z - j * PC, c = X[k] - i * PC, d = Z[k] - j * PC; if (a * a + b * b < c * c + d * d) { X[k] = x; Z[k] = z; } }, croise = (i, j, k, a, b, q) => { if (V[k] > 0 === V[q] > 0) return; const t = V[k] / (V[k] - V[q]), x = (i + a * t) * PC, z = (j + b * t) * PC; essaie(k, x, z, i, j); essaie(q, x, z, i + a, j + b); };
      for (let j = 0; j < WC; j++) for (let i = 0; i < WC; i++) { const k = j * WC + i; if (i < WC - 1) croise(i, j, k, 1, 0, k + 1); if (j < WC - 1) croise(i, j, k, 0, 1, k + WC); }
      const VO = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]; for (let p = 0; p < 4; p++) for (let q = 0; q < WC * WC; q++) { const i = p & 1 ? WC - 1 - q % WC : q % WC, j = p & 2 ? WC - 1 - floor(q / WC) : floor(q / WC), k = j * WC + i; for (const [a, b] of VO) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < WC && v < WC && X[v * WC + u] < 1e6) essaie(k, X[v * WC + u], Z[v * WC + u], i, j); } }
      RC = new Float32Array(WC * WC); for (let j = 0, k = 0; j < WC; j++) for (let i = 0; i < WC; i++, k++) RC[k] = hyp(X[k] - i * PC, Z[k] - j * PC) * (V[k] > 0 ? -1 : 1);
      const k = round((C - OF) / PC) * (WC + 1), a = X[k] + OF - C, b = Z[k] + OF - C, l = hyp(a, b) || 1, g = RC[k] > 0 ? -1 : 1; vm = [a / l * g, b / l * g]; // vers la mer, depuis la ville
    } else if (eau) large = true; else Q.mer = 0;
  }
  const lisC = (x, z) => { const a = cl((x - OF) / PC, 0, WC - 1.001), b = cl((z - OF) / PC, 0, WC - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, k = j * WC + i; return (RC[k] * (1 - u) + RC[k + 1] * u) * (1 - v) + (RC[k + WC] * (1 - u) + RC[k + WC + 1] * u) * v; };
  // --- Le site : de quel côté la mer, la rivière, les montagnes. Rien ne vient noyer le port
  const cp = PO ? PO.cote : -1, choix = L => L[floor(R() * L.length)], autres = [0, 1, 2, 3].filter(c => c !== cp), ile = f.enMer, cm = vm && !ile ? COTES.reduce((m, c, i) => c[0] * vm[0] + c[1] * vm[1] > COTES[m][0] * vm[0] + COTES[m][1] * vm[1] ? i : m, 0) : -1;
  const a0 = PO ? Math.atan2(-COTES[cp][1], -COTES[cp][0]) + tire(-.5, .5) : tire(0, 2 * PI); // la grande pointe de l'île, à l'opposé du port
  const ilots = []; if (ile) for (let i = 0; i < 7; i++) { const a = a0 + PI + (i - 3) * .8 + tire(-.2, .2), l = C + ROC + tire(1050, 2100); ilots.push([C + cos(a) * l, C + sin(a) * l, tire(45, 150)]); } else if (vm) for (let e = 0; e < 60 && ilots.length < 4; e++) { const a = tire(0, 2 * PI), l = C + ROC + tire(500, 1950), x = C + cos(a) * l, z = C + sin(a) * l, r = tire(35, 110), c = lisC(x, z); if (c > 260 + r && c < 1400 && !ilots.some(q => hyp(q[0] - x, q[1] - z) < 420)) ilots.push([x, z, r]); }
  // la côte : c(x, z), en mètres, positif au large. Le tracé vient de la planète ; les caps, les anses et les criques s'y ajoutent
  function cote(x, z, d) {
    if (!Q.mer) return -1e4; let c = RC ? lisC(x, z) : 1e4; if (c < -1500) return c; if (c < 3000) c += 200 * n(x / 700 + 3.3, z / 700) + 105 * n(x / 260 + 1.7, z / 260 + 2) + 40 * n(x / 120, z / 120 + 5) + 9 * n(x / 47, z / 47);
    if (ile) { const X = x - C, Z = z - C, a = Math.atan2(Z, X), k = ma(0, cos(a - a0)); c = mi(c, d - 340 - 300 * n(cos(a) * 1.9 + 8.1, sin(a) * 1.9) - 700 * k * k * k + 46 * n(x / 200, z / 200) + 9 * n(x / 47, z / 47)); }
    c = mi(c, d - 72); for (const [a, b, r] of ilots) c = mi(c, hyp(x - a, z - b) - r + 60 * n(x / 90, z / 90)); return c;
  }
  const pic = ile ? [C + cos(a0) * (C + ROC + 640), C + sin(a0) * (C + ROC + 640), 430, 250] : null, au = (x, z) => { if (!PO) return [1e9, 1e9]; const [a, b] = PO.local(x, z); return [abs(a - 100), b]; };
  // le relief avant les eaux : 0 au pied de la ville, puis le vrai relief, des collines et des cimes d'autant plus hautes que le site est montagneux. Sert aussi à l'horizon, bien au-delà des cartes
  const X_ = { c: -1e4, m: 0 }, m8 = (f.e8[0] + f.e8[1]) / 2, d8 = (f.e8[1] - f.e8[0]) / 2 + 50, socle = (x, z) => ile ? ma(0, mac(x, z)) : mac(x, z);
  function relief(x, z, d) {
    let h = Q.col * (fbm(x / 1050 + 2.2, z / 1050 - 4.1, 4) * 1.05 + .30); if (h < 0) h *= .35; h = (h + Q.col * .16 * n(x / 210 + 7, z / 210) * 1.4) * ss(PLAT, 640, d); const g = socle(x, z); h += g * ss(PLAT, 1500, d); X_.m = 0;
    if (Q.mont) { const dm = ss(Q.dm, Q.dm + 2700, d); if (dm > 0) { let q = .8 * fbm(x / 5200 + 11.3, z / 5200 - 3.9, 2) + (Q.mont - .5) * 1.1 + .45 * cl((g - m8) / d8, -1, 1); if (vm) q -= 1.2 * ss(-.1, .7, ((x - C) * vm[0] + (z - C) * vm[1]) / hyp(x - C, z - C)); const w = dm * ss(-.12, .34, q); if (w > 0) { const k = crete(x / 2300 + 1.7, z / 2300 + 6.1, 5); h += w * Q.hm * (.10 + 1.25 * k ** 1.5); X_.m = w; } } }
    return h;
  }
  function brut(x, z) {
    const d = dist(x, z), c = cote(x, z, d); X_.c = c; X_.m = 0; if (d <= PLAT) return 0; let h = relief(x, z, d);
    if (pic) { const e = hyp(x - pic[0], z - pic[1]) / pic[2]; if (e < 1) { const k = (1 - e) * (1 - e) * (1 + 2 * e); h += k * pic[3] * (.62 + .55 * crete(x / 520, z / 520, 4)); X_.m = ma(X_.m, ss(.25, .8, k)); } }
    const [pa, pb] = au(x, z); if (pb > 150 && pb < 1900) h = mel(h, mi(h, 3 + ma(0, pb - 200) * .10), (1 - ss(110, 330, pa)) * (1 - ss(1450, 1900, pb))); // sous les couloirs d'approche du port, le sol reste bas
    if (Q.mer) { const t = -c; if (c < 0) { const o = ss(.02, .22, n(x / 460 + 5.5, z / 460)) * ss(PLAT + 40, 200, d), g = mel(ss(12, 270, t), ss(3, 24, t) * 1.15, o); h = MER + 4 * mi(1, t / 74) * (1 - g) + ma(h - MER, 0) * g + (MER > -30 ? o * 7 * ss(3, 20, t) * ss(420, 60, t) : 0); } else h = MER - mi(42, .35 * mi(1, c) + c * .05); }
    return h;
  }

  // --- La rivière : elle longe un côté de la ville, avec ses méandres, et finit en mer s'il y en a une
  let riv = null, cr = -1, versMer = false;
  if (Q.riv) {
    // de quel côté et dans quel sens : celui où le vrai relief descend le mieux, et vers la mer s'il y en a une
    const o0 = C + ROC + tire(125, 215), V = []; for (const s of autres) for (const g of [-1, 1]) { const [nx, nz] = COTES[s], u = [-nz * g, nx * g]; let v = 40 * R(), y = 0, Y = 0; if (vm && cm >= 0) v += 400 * ss(.8, -.2, u[0] * vm[0] + u[1] * vm[1]) + 200 * ss(.5, 1, nx * vm[0] + nz * vm[1]); for (let t = 300; t < 2700; t += 200) { const a = socle(C + nx * o0 + u[0] * t, C + nz * o0 + u[1] * t) * ss(0, 1500, t), b = socle(C + nx * o0 - u[0] * t, C + nz * o0 - u[1] * t) * ss(0, 1500, t); if (a > y) v += a - y; else y = a; if (b < Y) v += Y - b; else Y = b; } V.push([v, s, u]); }
    V.sort((a, b) => a[0] - b[0]); cr = V[0][1]; const [nx, nz] = COTES[cr], [ux, uz] = V[0][2], w0 = mel(tire(17, 24), tire(9, 12), Q.sec), pt = [], k0 = R() * 50, pe = f.massif > .6 ? .010 : .0028; // plus étroite dans un pays sec
    for (let t = -marge - C - 200; t < marge + C + 200; t += 8) { const at = ss(350, 1500, abs(t)), o = o0 + 34 * sin(t / 118 + 3 * n(t / 420 + k0, 1.5)) * (1 + .5 * at) + (60 + 230 * at) * n(t / 760 + k0, 9.5) * 1.5 + ma(0, -t - 900) * .22; pt.push([C + nx * o + ux * t, C + nz * o + uz * t, t]); }
    const w = t => w0 * (1 + .25 * n(t / 260, k0)) * (vm ? 1 + 1.3 * ss(C, C + 420, t) : 1);
    for (let k = 0; k < 40; k++) { for (const q of pt) { const e = w(q[2]) / 2 + 52 - dist(q[0], q[1]); if (e > 0) { q[0] += nx * e * .5; q[1] += nz * e * .5; } } for (let i = 1; i < pt.length - 1; i++) { pt[i][0] += (pt[i - 1][0] + pt[i + 1][0] - 2 * pt[i][0]) * .25; pt[i][1] += (pt[i - 1][1] + pt[i + 1][1] - 2 * pt[i][1]) * .25; } }
    let deb = 0, fin = pt.length; if (vm) { const m = pt.findIndex(q => q[2] >= 0), large = q => cote(q[0], q[1], dist(q[0], q[1])) > 40; for (let i = m; i < pt.length; i++) if (large(pt[i])) { fin = i; break; } for (let i = m; i >= 0; i--) if (large(pt[i])) { deb = i + 1; break; } } const aMer = versMer = fin < pt.length, tf = pt[fin - 1][2]; pt.length = fin; pt.splice(0, deb);
    // le fil de l'eau : il suit le terrain, et ne remonte jamais
    const m = ma(0, pt.findIndex(q => q[2] >= 0)), H = pt.map(([x, z]) => socle(x, z) * ss(PLAT, 1500, dist(x, z)) - 3.2), Y = new Float64Array(pt.length); Y[m] = -2.9; for (let i = m + 1; i < pt.length; i++) Y[i] = ma(Q.mer ? MER : -1e4, mi(Y[i - 1] - .0056, ma(Y[i - 1] - .5, H[i]))); for (let i = m - 1; i >= 0; i--) Y[i] = ma(Y[i + 1] + pe * 8, mi(Y[i + 1] + .5, H[i])); if (aMer) for (let i = m; i < pt.length; i++) Y[i] = mel(Y[i], MER, ss(tf - 460, tf - 40, pt[i][2]));
    riv = pt.map(([x, z, t], i) => ({ x, z, t, w: w(t), y: Y[i], dx: 0, dz: 1 })); riv.forEach((q, i) => { const a = riv[ma(0, i - 1)], b = riv[mi(riv.length - 1, i + 1)], l = hyp(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / l; q.dz = (b.z - a.z) / l; }); if (!riv.length) riv = null; // elle serait tout entière en mer
  }
  // --- Les lacs : un premier près de la ville, les autres au hasard, ni sur la ville, ni sur la rivière, ni l'un sur l'autre
  const lacs = [], loinRiv = (x, z) => { let m = 1e18; if (riv) for (let i = 0; i < riv.length; i += 4) { const a = riv[i].x - x, b = riv[i].z - z; m = mi(m, a * a + b * b); } return sqrt(m); };
  for (let k = 0, e = 0; k < Q.lacs && e < 400; e++) { const pres = k === 0 && Q.lacs > 1, r = pres ? tire(190, 260) : tire(120, Q.lacs > 3 ? 380 : 230), a = tire(0, 2 * PI), l = pres ? C * 1.05 + ROC + r + tire(60, 240) : C + ROC + r + tire(260, 1650), x = C + cos(a) * l, z = C + sin(a) * l; if (dist(x, z) < r + 46 || loinRiv(x, z) < r + 95 || lacs.some(q => hyp(q.x - x, q.z - z) < q.r + r + 130) || cote(x, z, dist(x, z)) > -r - 200) continue; const [pa, pb] = au(x, z); if (pb > 0 && pa < r + 60 && pb < 420) continue; let y = 1e9, Y = -1e9; for (let i = 0; i < 20; i++) { const b = i / 20 * 2 * PI, h = brut(x + cos(b) * r, z + sin(b) * r); y = mi(y, h, brut(x + cos(b) * r * .6, z + sin(b) * r * .6)); Y = ma(Y, h); } if (Y - y > (e < 200 ? 26 : 60)) continue; lacs.push({ x, z, r, y: y - 1.1, p: tire(6, 13), s: tire(0, 90), ...(a => ({ c: cos(a), q: sin(a) }))(tire(0, PI)) }); k++; }
  const bordLac = (l, x, z, dl) => { const a = (x - l.x) / dl, b = (z - l.z) / dl, k = a * l.c + b * l.q; return l.r * (.60 + .36 * k * k + .34 * n(a * 1.1 + l.s, b * 1.1 + 3) + .20 * n(a * 2.6 + 9, b * 2.6 + l.s)) + 13 * n(x / 61, z / 61) + 5 * n(x / 27, z / 27); }; // allongé, avec des anses
  const Y_ = { w: SEC, e: 1e9 };
  function creuse(x, z, h) { Y_.w = SEC; Y_.e = 1e9; for (const l of lacs) { const dl = hyp(x - l.x, z - l.z); if (dl > l.r * 1.2 + 200) continue; const h0 = h; const e = dl - bordLac(l, x, z, dl || 1); if (e < Y_.e) Y_.e = e; if (e < 44) Y_.w = l.y; if (e < 0) h = l.y - mi(l.p, -e * .10 + mi(.25, -e * .1)); else { const m = l.y + .05 + mi(2.6, e * .055); h = h > m ? mel(m, h, ss(0, 110 + 1.6 * (h - m), e)) : mel(ma(h, m), h, ss(40, 150, e)); } if (dl > l.r * .5) h = mel(h0, h, ss(PLAT, 58, dist(x, z))); } return h; }

  // --- Routes de campagne : elles prolongent les six accès de la ville, passent la rivière sur un pont et finissent dans un hameau
  const routes = [], ponts = [];
  const pres = (x, z) => { let m = -1, b = 1e18; if (!riv) return [1e9, null]; const va = (i0, i1, p) => { for (let i = ma(0, i0); i < mi(riv.length, i1); i += p) { const a = riv[i].x - x, c = riv[i].z - z, d = a * a + c * c; if (d < b) { b = d; m = i; } } }; va(0, riv.length, 7); va(m - 6, m + 7, 1); return [sqrt(b), riv[m]]; };
  function trace(a, k) {
    let x = a.o[0] + a.v[0] * 11, z = a.o[1] + a.v[1] * 11, h = Math.atan2(a.v[0], a.v[1]), pts = [[x, z]], L = tire(800, 1540), droit = 54, pont = null; const h0 = h, k0 = R() * 60;
    for (let s = 0; s < L; s += 6) {
      const [dr, q] = pres(x, z), hw = q ? q.w / 2 : 0;
      if (q && !pont && dr < hw + 16) { let hx = -q.dz, hz = q.dx; if (hx * sin(h) + hz * cos(h) < 0) { hx = -hx; hz = -hz; } h = Math.atan2(hx, hz); droit = q.w + 40; pont = { i: pts.length - 1, y: q.y + 3.6, w: q.w }; } // il se met en travers du courant et file droit
      else if (pont && pts.length > pont.i + (q.w + 56) / 6 && dr < hw + 24) break; // un seul pont : au deuxième méandre, la route s'arrête
      if (droit > 0) droit -= 6; else { let t = n(s / 240 + k0, k + .5) * .022 * 6; const v = Math.atan2(sin(h0 - h), cos(h0 - h)); t += cl(v, -.9, .9) * .05; if (s > 130) { let m = 1e9, b = 0; for (const g of [0, .12, -.12, .3, -.3]) { const X = x + sin(h + g) * 40, Z = z + cos(h + g) * 40, dh = abs(brut(X, Z) - brut(x, z)) + ma(0, 40 - dist(X, Z)) + abs(g) * 6 + 60 * (lacs.some(l => hyp(l.x - X, l.z - Z) < l.r * 1.12 + 26) ? 1 : 0); if (dh < m) { m = dh; b = g; } } t += b * .3; } h += t; }
      const X = x + sin(h) * 6, Z = z + cos(h) * 6; if (cote(X, Z, dist(X, Z)) > -34 || lacs.some(l => hyp(l.x - X, l.z - Z) < l.r * 1.05 + 12) || routes.some(r => r.p.some((q, i) => i % 3 === 0 && hyp(q[0] - X, q[1] - Z) < 34))) break; const [pa, pb] = au(X, Z); if (pb > 0 && pb < 260 && pa < 118) break; x = X; z = Z; pts.push([x, z]);
    }
    if (pts.length < 14) return; if (pont && pont.i + 10 > pts.length) { pts.length = ma(4, pont.i - 1); pont = null; } // trop court après la rivière : la route s'arrête sur la rive
    const y = pts.map(([x, z]) => { const d = brut(x, z); return creuse(x, z, d); }); if (riv) pts.forEach(([x, z], i) => { const [dr, q] = pres(x, z); y[i] = mel(ma(q.y + 1.6, mi(y[i], q.y + 3)), y[i], ss(q.w / 2 + 10, 150, dr)); }); if (pont) for (let i = 0; i < y.length; i++) { const d = abs(i - pont.i - (pont.w / 2 + 8) / 6) * 6; if (d < pont.w / 2 + 16) y[i] = pont.y; }
    for (let k = 0; k < 30; k++) for (let i = 1; i < y.length - 1; i++) { if (pont && abs(i - pont.i - (pont.w / 2 + 8) / 6) * 6 < pont.w / 2 + 12) { y[i] = pont.y; continue; } y[i] += (y[i - 1] + y[i + 1] - 2 * y[i]) * .5; if (i * 6 < 60) y[i] = 0; } y[0] = 0;
    const r = { k, p: pts.map(([x, z], i) => [x, z, y[i]]), w: 6.4, L: (pts.length - 1) * 6 }; routes.push(r); if (pont) { const i0 = ma(0, pont.i - 1), i1 = mi(pts.length - 1, i0 + ceil((pont.w + 26) / 6)), [ax, az] = pts[i0], [bx, bz] = pts[i1], l = hyp(bx - ax, bz - az); ponts.push({ x: (ax + bx) / 2, z: (az + bz) / 2, h: Math.atan2(bx - ax, bz - az), l: l / 2, w: 4.1, r: pont.w / 2, y: pont.y, ys: pont.y - 3.6 }); }
  }
  EM.acces.forEach(trace);

  // --- Lecture : triangles de la carte fine (la diagonale va du coin [0, 0] au coin [1, 1], comme dans le dessin) ; au-delà, la carte lointaine
  let fin = false; const lisT = (T, W, o, p, x, z) => { const a = (x - o) / p, b = (z - o) / p, i = cl(floor(a), 0, W - 2), j = cl(floor(b), 0, W - 2), u = cl(a - i, 0, 1), v = cl(b - j, 0, 1), k = j * W + i, h0 = T[k], h3 = T[k + W + 1]; return u > v ? h0 + (T[k + 1] - h0) * u + (h3 - T[k + 1]) * v : h0 + (T[k + W] - h0) * v + (h3 - T[k + W]) * u; };
  const Sn = new Float32Array(W1 * W1), Sf = new Float32Array(WF * WF); // la surface que l'on voit : le sol, ou l'eau quand elle le couvre
  const dansFine = (x, z) => x >= O && z >= O && x < O + G * PAS && z < O + G * PAS;
  const surface = (x, z) => fin && dansFine(x, z) ? lisT(Sn, W1, O, PAS, x, z) : lisT(Sf, WF, OF, GRAND, x, z);
  const fond = (T, U, W, k) => mi(12, ma(-12, U[k] - T[k])), prof = (x, z) => { const f = fin && dansFine(x, z), T = f ? Hn : Hf, U = f ? En : Ef, W = f ? W1 : WF, o = f ? O : OF, p = f ? PAS : GRAND, a = (x - o) / p, b = (z - o) / p, i = cl(floor(a), 0, W - 2), j = cl(floor(b), 0, W - 2), u = cl(a - i, 0, 1), v = cl(b - j, 0, 1), k = j * W + i, h0 = fond(T, U, W, k), h3 = fond(T, U, W, k + W + 1), q = u > v ? fond(T, U, W, k + 1) : fond(T, U, W, k + W); return u > v ? h0 + (q - h0) * u + (h3 - q) * v : h0 + (q - h0) * v + (h3 - q) * u; }; // profondeur de l'eau, négative au sec
  const surPont = (x, z, m = 0) => { for (const p of ponts) { const a = x - p.x, b = z - p.z, s = sin(p.h), c = cos(p.h); if (abs(a * s + b * c) < p.l + m && abs(a * c - b * s) < p.w + m) return p; } return null; };

  // --- Le calcul, par petites tranches : d'abord la carte lointaine, qui suffit pour montrer le pays, puis la fine
  const enc = v => round(127.5 + 127.5 * sign(v) * sqrt(mi(1, abs(v)))), encP = v => round(127.5 + 127.5 * sign(v) * sqrt(mi(1, abs(v) / 12)));
  const forme = (x, z, h, d, m, c) => { // bois, champs, sécheresse au point (x, z)
    const sec = Q.sec ? cl(Q.sec + .5 * n(x / 520, z / 520), 0, 1) : 0, k = Q.cult > 0 ? ss(.66 - Q.cult * .56, .80 - Q.cult * .56, .5 + .75 * n(x / 640 + 4, z / 640 - 8) - .55 * ss(700, 2100, d + 900 * n(x / 900, z / 900 + 7))) * (1 - ss(.05, .3, m)) * ss(-6, -60, c) * ss(6, 30, d) : 0, b = ss(.08, -.10, .5 - Q.bois - .62 * (n(x / 430 - 6, z / 430 + 3) + .45 * n(x / 130, z / 130 + 9)) - .10 * ss(500, 1500, d) + .16 * k) * ss(20, 90, d) * ss(-12, -46, c) * (1 - ss(Lb * .77, Lb * 1.07, h)); return [b, k * (1 - b), sec];
  };
  function* loin() {
    for (let j = 0; j < WF; j++) { for (let i = 0; i < WF; i++) { const x = OF + i * GRAND, z = OF + j * GRAND, k = j * WF + i, h = brut(x, z), d = dist(x, z); Cf[k] = X_.c; Mf[k] = X_.m; Hf[k] = d > PLAT ? creuse(x, z, h) : h; if (d > PLAT && Y_.w > SEC) Ef[k] = Y_.w; if (Q.mer && X_.c > -400) Ef[k] = ma(Ef[k], MER); const [b, c, s] = forme(x, z, Hf[k], d, X_.m, X_.c); Bf[k] = b; Kf[k] = c; Bv[k * 4 + 3] = s * 255; } if (j % 4 === 3) yield; }
    if (riv) for (let q = 0; q < riv.length; q++) { const r = riv[q], m = VAL, i0 = ma(0, ceil((r.x - m - OF) / GRAND)), i1 = mi(GF, floor((r.x + m - OF) / GRAND)), j0 = ma(0, ceil((r.z - m - OF) / GRAND)), j1 = mi(GF, floor((r.z + m - OF) / GRAND)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hyp(OF + i * GRAND - r.x, OF + j * GRAND - r.z), k = j * WF + i; if (!VD.has(k) || d < VD.get(k)[0]) VD.set(k, [d, q]); } if (q % 40 === 39) yield; }
    for (const [k, [d, q]] of VD) { const r = riv[q], x = OF + k % WF * GRAND, z = OF + floor(k / WF) * GRAND, e = dist(x, z); if (e <= PLAT || Cf[k] > -8) continue; const b = r.y + 1.7, v = mel(b, Hf[k], ss(r.w / 2 + 8, mi(VAL - 10, 130 + 2.2 * ma(0, Hf[k] - b)), d)); Hf[k] = mel(Hf[k], v, ss(PLAT, 60, e) * ss(-8, -60, Cf[k])); if (d < 60) Bf[k] *= ss(10, 60, d); } VD.clear();
    for (let k = 0; k < WF * WF; k++) Sf[k] = ma(Hf[k], Ef[k]); yield; for (let j = 0; j < WF; j += 60) { tables(Hf, Ef, WF, GRAND, Af, Bv, null, j, mi(WF, j + 60)); yield; } for (let k = 0; k < WF * WF; k++) { Bv[k * 4] = Bf[k] * 255; Bv[k * 4 + 1] = Kf[k] * 255; }
  }
  const VD = new Map(), VAL = f.massif > .6 ? 900 : 420; // jusqu'où la rivière creuse sa vallée
  function tables(H, W, L, p, A, V, Ro, j0, j1) { // pentes, profondeur et roche, pour le dessin
    for (let j = j0; j < j1; j++) for (let i = 0; i < L; i++) { const k = j * L + i, a = i ? k - 1 : k, b = i < L - 1 ? k + 1 : k, c = j ? k - L : k, e = j < L - 1 ? k + L : k, gx = (H[b] - H[a]) / (p * (b - a || 1)), gz = (H[e] - H[c]) / (p * ((e - c) / L || 1)), l = 1 / sqrt(1 + gx * gx + gz * gz), q = k * 4; A[q] = enc(-gx * l); A[q + 1] = enc(-gz * l); A[q + 2] = encP(W[k] - H[k]); A[q + 3] = Ro ? mi(255, Ro[k] * 10) : 255; V[q + 2] = 255 * cl(ss(.44, .76, sqrt(gx * gx + gz * gz)) + ss(Lb, Lb + 280, H[k]) * .7, 0, 1); }
  }
  const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  function* fine() {
    const r0 = (O - OF) / GRAND, K = GRAND / PAS, L = new Float32Array(4 * W1), C4 = new Float32Array(W1), M4 = new Float32Array(W1), B4 = new Float32Array(W1), K4 = new Float32Array(W1); let der = -9;
    for (let j = 0; j < W1; j++) { // interpolation cubique de la carte lointaine, puis le détail
      const J = floor(j / K), v = j / K - J, z = O + j * PAS; if (J !== der) { der = J; for (let q = 0; q < 4; q++) { const R_ = cl(r0 + J + q - 1, 0, GF) * WF; for (let i = 0; i < W1; i++) { const I = floor(i / K), u = i / K - I, a = R_ + r0 + I; L[q * W1 + i] = u === 0 ? Hf[a] : cub(Hf[a - 1], Hf[a], Hf[a + 1], Hf[a + 2], u); } } }
      const Ra = (r0 + J) * WF, Rb = mi(GF, r0 + J + 1) * WF; for (let i = 0; i < W1; i++) { const I = floor(i / K), u = i / K - I, a = Ra + r0 + I, b = Rb + r0 + I, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v; C4[i] = Cf[a] * w0 + Cf[a + 1] * w1 + Cf[b] * w2 + Cf[b + 1] * w3; M4[i] = Mf[a] * w0 + Mf[a + 1] * w1 + Mf[b] * w2 + Mf[b + 1] * w3; }
      for (let i = 0; i < W1; i++) {
        const k = j * W1 + i, x = O + i * PAS, d = dist(x, z); if (d <= PLAT) { Hn[k] = 0; continue; } let h = v === 0 ? L[W1 + i] : cub(L[i], L[W1 + i], L[2 * W1 + i], L[3 * W1 + i], v), c = C4[i];
        if (Q.mer && c > -130) { if (c < 90) { h = brut(x, z); c = X_.c; h = creuse(x, z, h); } En[k] = MER; }
        const de = ss(PLAT, 120, d) * ss(4, 60, -c); if (de > 0) h += de * (n(x / 92, z / 92 + 3) * (1.5 + 9 * M4[i]) + n(x / 37 + 5, z / 37) * (.55 + 3.4 * M4[i]) + n(x / 15, z / 15 + 2) * (.18 + 1.1 * M4[i]));
        if (lacs.length) { h = creuse(x, z, h); if (Y_.w > SEC) En[k] = ma(En[k], Y_.w); } Hn[k] = h;
      }
      if (j % 6 === 5) yield;
    }
    if (riv) { const D = new Map(); for (let q = 0; q < riv.length - 1; q++) { const a = riv[q], b = riv[q + 1], m = a.w / 2 + 40, ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez; for (let j = ma(0, ceil((a.z - m - O) / PAS)); j <= mi(G, (a.z + m - O) / PAS); j++) for (let i = ma(0, ceil((a.x - m - O) / PAS)); i <= mi(G, (a.x + m - O) / PAS); i++) { const x = O + i * PAS - a.x, z = O + j * PAS - a.z, t = cl((x * ex + z * ez) / l2, 0, 1), d = hyp(x - ex * t, z - ez * t), k = j * W1 + i, o = D.get(k); if (!o || d < o[0]) o ? (o[0] = d, o[1] = q, o[2] = t) : D.set(k, [d, q, t]); } if (q % 12 === 11) yield; }
      let c = 0; for (const [k, [d, q, t]] of D) { const a = riv[q], b = riv[q + 1], x = O + k % W1 * PAS, z = O + floor(k / W1) * PAS, e = dist(x, z), hw = mel(a.w, b.w, t) / 2 + 2.2 * n(x / 23, z / 23), y = mel(a.y, b.y, t); if (e <= PLAT) continue; const mer = Q.mer && Hn[k] < MER; let h = Hn[k]; const bout = versMer ? ss(160, 24, (riv.length - 1 - q - t) * 8) : 0, p = ma(1 + hw / 7, 3.2 * bout); if (mer) { if (d < hw) Hn[k] = mi(h, y - p * (1 - (d / hw) ** 4)); if (d < hw + 1) continue; } /* le chenal se prolonge sous la mer jusqu'au large : sans lui, la plage barrait l'embouchure et la houle y brisait */ if (d < hw) h = mi(h, y - p * (1 - (d / hw) ** (2 + 2 * bout))); else { const g = y + .06 + 1.5 * ss(0, 11, d - hw); h = mel(g, h, ss(4, 34, d - hw)); if (d - hw < 12) h = ma(h, y + .04 * (d - hw)); } if (!mer) Hn[k] = mel(Hn[k], h, ss(PLAT, 40, e)); if (d < hw + 16) { En[k] = ma(En[k], y); if (d < hw + 1) { const f = sqrt(ma(0, 1 - (d / hw) ** 2)); FL.set(k, [a.dx * f, a.dz * f]); } } if (++c % 9000 === 0) yield; } }
    // sous la rocade, la route ne se peint qu'après le carrefour (carrefours.js) : avant, on garde seulement sa place, sans arbre ni maison
    for (const r of routes) { for (let q = 0; q < r.p.length - 1; q++) { const [ax, az, ay] = r.p[q], [bx, bz, by] = r.p[q + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez, m = 40; for (let j = ceil((mi(az, bz) - m - O) / PAS); j <= (ma(az, bz) + m - O) / PAS; j++) for (let i = ceil((mi(ax, bx) - m - O) / PAS); i <= (ma(ax, bx) + m - O) / PAS; i++) { const k = j * W1 + i, x = O + i * PAS - ax, z = O + j * PAS - az, t = cl((x * ex + z * ez) / l2, 0, 1), e = hyp(x - ex * t, z - ez * t), d = ROCADE ? (q + t) * 6 < ROUTE - 11 ? ma(e, 5.3) : e : ma(0, e - 3.6 * ss(12, 6, q + t)); if (d < Rn[k]) { Rn[k] = d; Ln[k] = d === e && !(q === r.p.length - 2 && t === 1) ? z * ex - x * ez > 0 ? e : -e : 99; RY.set(k, mel(ay, by, t)); } } } yield; }
    // la chaussée ; le talus s'allonge quand la route est en déblai ou en remblai
    let nr = 0; for (const [k, y] of RY) { if (++nr % 6000 === 0) yield; const x = O + k % W1 * PAS, z = O + floor(k / W1) * PAS; const e = dist(x, z), b = surPont(x, z, 9); if (e <= PLAT || b && abs((x - b.x) * sin(b.h) + (z - b.z) * cos(b.h)) < b.r + 4) continue; const yr = y - .02 * ss(PLAT, 30, e), h = mel(yr, Hn[k], ss(5.4, mi(40, 19 + 2.6 * ma(0, abs(Hn[k] - yr) - 2.5)), Rn[k])); if (En[k] > SEC && Hn[k] < En[k] && !b) continue; Hn[k] = mel(Hn[k], h, ss(PLAT, 20, e)); } RY.clear(); yield;
    for (const c of SOLS) { const A = c.monde(-c.p, c.q0), D = c.monde(c.p, c.q1); for (let j = ceil((mi(A[1], D[1]) - O) / PAS); j <= (ma(A[1], D[1]) - O) / PAS; j++) for (let i = ceil((mi(A[0], D[0]) - O) / PAS); i <= (ma(A[0], D[0]) - O) / PAS; i++) { const k = j * W1 + i; Rn[k] = mi(Rn[k], ma(0, c.bord(...c.loc(O + i * PAS, O + j * PAS)) + 4.15)); } } yield; // les carrefours sous la rocade
    for (let k = 0; k < W1 * W1; k++) Sn[k] = ma(Hn[k], En[k]); yield; for (let j = 0; j < W1; j += 24) { tables(Hn, En, W1, PAS, An, Bn, Rn, j, mi(W1, j + 24)); yield; }
    for (let j = 0; j < W1; j++) { const z = O + j * PAS, J = floor(j / K), v = j / K - J; for (let i = 0; i < W1; i++) { const I = floor(i / K), u = i / K - I, a = (r0 + J) * WF + r0 + I, b = mi(GF, r0 + J + 1) * WF + r0 + I, k = j * W1 + i, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, l = T => T[a] * w0 + T[a + 1] * w1 + T[b] * w2 + T[b + 1] * w3, f = FL.get(k), ro = Rn[k], sr = ss(5, 14, ro); Bn[k * 4] = f ? 127.5 + 127.5 * f[0] : (En[k] > SEC && En[k] > Hn[k]) ? 127 : l(Bf) * 255 * sr; Bn[k * 4 + 1] = f ? 127.5 + 127.5 * f[1] : (En[k] > SEC && En[k] > Hn[k]) ? 127 : l(Kf) * 255; Bn[k * 4 + 3] = mel(mel(Bv[a * 4 + 3], Bv[(a + 1) * 4 + 3], u), mel(Bv[b * 4 + 3], Bv[(b + 1) * 4 + 3], u), v); } if (j % 16 === 15) yield; }
    // la carte lointaine reprend les nœuds de la fine : aucune marche entre les deux
    for (let j = 0; j <= G / K; j++) for (let i = 0; i <= G / K; i++) { const k = j * K * W1 + i * K, f = (r0 + j) * WF + r0 + i; Hf[f] = Hn[k]; Ef[f] = En[k]; Sf[f] = Sn[k]; } yield; for (let j = ma(0, r0 - 1); j < mi(WF, r0 + G / K + 2); j += 60) { tables(Hf, Ef, WF, GRAND, Af, Bv, null, j, mi(WF, j + 60)); yield; } for (let j = 0; j <= G / K; j++) for (let i = 0; i <= G / K; i++) { const f = ((r0 + j) * WF + r0 + i) * 4; Bv[f] = Bf[f / 4] * 255; if (Ef[f / 4] > Hf[f / 4]) Bv[f] = Bv[f + 1] = 127; else Bv[f + 1] = Kf[f / 4] * 255; } fin = true; yield; yield* batit(); yield; api.fermes = yield* etapesFermes(api); for (const q of api.fermes) batis.push(...q.bati); yield* peint(api, api.fermes); api.campagne = yield* etapesCampagne(api); batis.push(...api.campagne.bati); yield* peintCampagne(api, api.campagne); yield* plante(); yield* degage(api, api.campagne); api.faune = yield* etapesFaune(api); api.pret = true;
  }
  const FL = new Map(), RY = new Map();

  // --- L'horizon : une couronne de huit à soixante-six kilomètres, le vrai relief de la planète et ses côtes. Colonnes serrées, rangs de plus en plus espacés
  const NR = 34, NA = 384, hor = { n: NR, w: NA + 1, pos: new Float32Array(NR * (NA + 1) * 3), nor: new Int8Array(NR * (NA + 1) * 4), col: new Uint8Array(NR * (NA + 1) * 4), pret: false };
  function* horizon() {
    const S = GF * GRAND / 2, X0 = OF + S, p = hor.pos, W = NA + 1; for (let j = 0; j < NR; j++) { const s = j ? S * (66e3 / S) ** ((j - 1) / (NR - 2)) : S - 200; for (let i = 0; i < W; i++) { const q = (i % NA) / NA * 4, c = floor(q), t = Math.tan(((q - c) * 2 - 1) * PI / 4) * s, [a, b] = c === 0 ? [t, -s] : c === 1 ? [s, t] : c === 2 ? [-t, s] : [-s, -t], x = X0 + a, z = X0 + b, k = j * W + i; let h, m = 0, eau = 0; if (!j) h = surface(x, z) - 6; else { h = relief(x, z, 1e5); m = X_.m; if (mac(x, z) < f.niveau) { h = f.niveau; eau = 127; } else h = ma(h, f.niveau + 1); } p[k * 3] = x; p[k * 3 + 1] = h; p[k * 3 + 2] = z; const [bo, cu, se] = forme(x, z, h, 1200, m, -1e4); hor.col.set([bo * 255, cu * 255, 0, se * 255], k * 4); hor.nor[k * 4 + 3] = eau; } yield; }
    for (let j = 0; j < NR; j++) { for (let i = 0; i < W; i++) { const k = j * W + i, a = (j * W + (i + NA - 1) % NA) * 3, b = (j * W + (i + 1) % NA) * 3, c = (j ? k - W : k) * 3, e = (j < NR - 1 ? k + W : k) * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[e] - p[c], vy = p[e + 1] - p[c + 1], vz = p[e + 2] - p[c + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = (ny < 0 ? -1 : 1) / (hyp(nx, ny, nz) || 1), g = hyp(nx, nz) / (abs(ny) || 1); hor.nor[k * 4] = nx * l * 127; hor.nor[k * 4 + 1] = ny * l * 127; hor.nor[k * 4 + 2] = nz * l * 127; hor.col[k * 4 + 2] = 255 * cl(ss(.26, .60, g) + ss(Lb, Lb + 280, p[k * 3 + 1]) * .7, 0, 1); } }
    hor.pret = true;
  }

  // --- Maisons, granges, serres, silos, éoliennes, phare : { t, x, z, y, h, l, p, e, g } : genre, position, cap, demi-largeur, demi-profondeur, hauteur, hasard
  const batis = [], libre = (x, z, r) => { if (dist(x, z) < r + 14 || Rnt(x, z) < r + 5.2 || prof(x, z) > -.7 || loinRiv(x, z) < r + 24) return false; const [a, b] = au(x, z); if (b > 0 && b < 700 && a < 96 + r) return false; for (const q of batis) if (hyp(q.x - x, q.z - z) < r + q.r + 5) return false; return true; }, Rnt = (x, z) => dansFine(x, z) ? Rn[round((z - O) / PAS) * W1 + round((x - O) / PAS)] : 99;
  const pose = (t, x, z, h, l, p, e, o = {}) => { const r = hyp(l, p); if (!o.force && !libre(x, z, r * .8)) return null; let y = 1e9, Y = -1e9; for (const a of [-1, 1]) for (const b of [-1, 1]) { const v = surface(x + cos(h) * l * a + sin(h) * p * b, z - sin(h) * l * a + cos(h) * p * b); y = mi(y, v); Y = ma(Y, v); } if (!o.force && Y - y > (o.pente ?? 2.6)) return null; const q = { t, x, z, y: Y - .05, b: y - .4, h, l, p, e, r, g: R(), ...o }; batis.push(q); return q; };
  function* batit() {
    for (const r of routes) { yield; const n0 = r.p.length, ham = floor(n0 * .72); for (let i = 11; i < n0; i++) { const [x, z] = r.p[i], [a, b] = r.p[mi(n0 - 1, i + 1)], [c, d] = r.p[i - 1], h = Math.atan2(a - c, b - d), s = i * 6, vil = ss(22, 4, abs(i - ham)), fau = ss(420, 60, s), k = ma(vil * .62, fau * .34, .035); for (const g of [-1, 1]) { if (R() > k) continue; const e = tire(13, 21), X = x + cos(h) * g * e, Z = z - sin(h) * g * e, q = R(), cap = h + (g > 0 ? -PI / 2 : PI / 2) + tire(-.08, .08); if (q < .70) pose(0, X, Z, cap, tire(4.6, 6.4), tire(3.6, 4.6), tire(3.1, 5.6)); else if (q < .9) pose(1, x + cos(h) * g * (e + 9), z - sin(h) * g * (e + 9), cap, tire(8, 13), tire(5, 7), tire(4.6, 6.4)); else { pose(3, X + 3, Z, cap, 2.3, 2.3, tire(8, 12)); pose(3, X - 3, Z + 2, cap, 2.3, 2.3, tire(8, 12)); } }
        if (i % 9 === 4 && s < 900 && Q.cult > .05 && R() < (s < 480 ? .62 : .28)) for (const g of [-1, 1]) { if (R() < .3) continue; const nb = 2 + floor(R() * 4), e = tire(46, 66); for (let v = 0; v < nb; v++) { const w = (v - (nb - 1) / 2) * 11.6, X = x + cos(h) * g * e + sin(h) * w, Z = z - sin(h) * g * e + cos(h) * w; pose(2, X, Z, h + PI / 2, 4.6, 19, 4.1, { pente: 3.4 }); } } } }
    yield; let ne = 0; const L = []; for (let i = 0; i < 700; i++) { if (i % 150 === 149) yield; const a = tire(0, 2 * PI), l = C + tire(560, 1950), x = C + cos(a) * l, z = C + sin(a) * l, d = dist(x, z), c = cote(x, z, d), [pa, pb] = au(x, z); if (d < 420 || !dansFine(x, z) || pb > 0 && pa < 330 || Rnt(x, z) < 45) continue; const off = Q.mer && c > 260; if (!off && prof(x, z) > -1.5 || surface(x, z) > 260) continue; L.push([surface(x, z) + (off ? 34 : 0) + R() * 12, x, z]); } L.sort((a, b) => b[0] - a[0]); for (const [, x, z] of L) { if (ne >= Q.eol) break; if (batis.some(q => q.t === 4 && hyp(q.x - x, q.z - z) < 260)) continue; if (pose(4, x, z, cp >= 0 ? .7 : 0, 2, 2, tire(62, 84), { force: 1 })) ne++; }
    if (Q.mer) { let m = null; for (let i = 0; i < 900; i++) { const a = tire(0, 2 * PI), l = C + ROC + tire(110, 1300), x = C + cos(a) * l, z = C + sin(a) * l, d = dist(x, z), c = cote(x, z, d), [pa, pb] = au(x, z); if (c > -14 || c < -50 || d < 70 || pb > 0 && pa < 220) continue; const y = surface(x, z), v = y * 3 - abs(d - 380) * .06; if (!m || v > m[0]) m = [v, x, z]; } if (m) pose(5, m[1], m[2], 0, 3.2, 3.2, 26, { force: 1 }); }
  }
  // --- La végétation : au plus une plante par case de 8 m. 1 feuillu, 2 conifère, 3 buisson, 4 rocher, 5 peuplier ou cyprès
  function* plante() {
    const ang = api.angle, ca = cos(ang), sa = sin(ang), bat = new Map(); for (const q of batis) { const m = q.r + 4; for (let j = floor((q.z - m - O) / VEG); j <= (q.z + m - O) / VEG; j++) for (let i = floor((q.x - m - O) / VEG); i <= (q.x + m - O) / VEG; i++) bat.set(j * GV + i, 1); }
    for (let j = 0; j < GV; j++) { for (let i = 0; i < GV; i++) {
      const a1 = alea(i, j, 1); let x = O + (i + .5) * VEG + (alea(i, j, 2) - .5) * 6.6, z = O + (j + .5) * VEG + (alea(i, j, 3) - .5) * 6.6; const fe = proche(api.fermes, x, z), ha = fe && haie(fe, x, z); if (ha && floor((ha[0] - O) / VEG) === i && floor((ha[1] - O) / VEG) === j) [x, z] = ha; const k = round((z - O) / PAS) * W1 + round((x - O) / PAS), d = dist(x, z), h = Hn[k], p = En[k] - h; if (d < 13 || p > -.35 || Rn[k] < 6.6) continue; const pr = fe ? pousse(fe, x, z) : 0; if (pr === 2 || api.campagne.pousse(x, z)) continue; // rien dans un pré, sa cour ou ses chemins ; autour, une haie
      const q = k * 4, bo = Bn[q] / 255, cu = Bn[q + 1] / 255, ro = Bn[q + 2] / 255, se = Bn[q + 3] / 255, nx = (An[q] - 127.5) / 127.5, nz = (An[q + 1] - 127.5) / 127.5, pen = sqrt(nx ** 4 + nz ** 4), [pa, pb] = au(x, z), couloir = pb > 0 && pb < 420 && pa < 105, bord = p > -3.2 && En[k] > SEC && En[k] > MER + .3; let t = 0, s = .75 + .55 * alea(i, j, 4);
      if (!couloir && ro < .55 && pen < .55 && h < Lb * 1.1) { if (a1 < bo * .84) { const c = h / (Lb * .5) + Q.con + .55 * n(x / 260, z / 260 + 4); t = alea(i, j, 5) < ss(.28, .7, c) ? 2 : 1; s *= mel(.72, 1.30, ss(.3, .9, bo)) * (1 - .45 * ss(Lb * .65, Lb * 1.1, h)); if (bo < .45 && alea(i, j, 6) < .4) { t = 3; s *= .8; } } else if (bo > .35 && alea(i, j, 11) < .7) { t = 3; s *= 1.05; } else if (bord && a1 < .42 * (1 - se * .5)) { t = a1 < .26 ? 1 : 3; s *= .8; } else if (cu > .35) { const [, , e] = parcelle(x * ca + z * sa, -x * sa + z * ca); if (e < 3.4) { const g = alea(floor((-x * sa + z * ca) / BANDE), 9, 77); if (g < .55 ? a1 < .55 : a1 < .10) { t = alea(i, j, 7) < .35 ? 1 : 3; s *= .85; } } } else if (cu < .2 && a1 > .992 - .02 * (1 - se)) t = 1; else if (a1 > .955 - .07 * se && alea(i, j, 8) < .5) { t = 3; s *= .62; } }
      if (!t && !couloir && d > 40 && alea(i, j, 9) < .012 + .11 * ro + .035 * se * ss(.1, .4, n(x / 140, z / 140 + 6))) { t = 4; s = .3 + 1.5 * alea(i, j, 10) ** 3 + ro * .5; } if (Rn[k] < 9.5 && !t && Rn[k] > 7.2 && d > 60 && !couloir && alea(floor(x / 300), floor(z / 300), 21) < .4 && a1 < .8) { t = 5; } if (pr) { const m = alea(i, j, 13); t = m < .88 - .45 * se ? m < .12 && h < Lb * .8 && !fe.mats.some(q => hyp(q[0] - x, q[1] - z) < 13) ? 1 : 3 : 0; s = t === 1 ? .55 + .3 * alea(i, j, 4) : .8 + .75 * alea(i, j, 4); } if (!t || bat.has(j * GV + i) && t !== 3) continue;
      const v = (j * GV + i) * 4; Vg[v] = t; Vg[v + 1] = round((x - O - i * VEG) / VEG * 255); Vg[v + 2] = round((z - O - j * VEG) / VEG * 255); Vg[v + 3] = round(cl(s, .1, 2) * 127.5); } if (j % 12 === 11) yield; }
  }
  // plante de la case (i, j) : [espèce, x, z, taille]
  const plant = (i, j) => { if (i < 0 || j < 0 || i >= GV || j >= GV) return null; const v = (j * GV + i) * 4; return Vg[v] ? [Vg[v], O + (i + Vg[v + 1] / 255) * VEG, O + (j + Vg[v + 2] / 255) * VEG, Vg[v + 3] / 127.5] : null; };
  const RAYON = [0, .34, .30, 0, 1.05, .28]; // tronc ou rocher, pour une taille de 1
  const api = {
    planete: f, ville, sorte: nom, nom: PAYSAGES[nom].n, Q, EM, mer: Q.mer ? MER : null, Lb, vm, mac, relief, socle, pret: false, get fini() { return fin; }, angle: tire(-.6, .6), G, O, W1, GF, OF, WF, GV, Hn, En, Sn, Hf, Ef, Sf, An, Bn, Af, Bv, Vg, Rn, Ln, riv, lacs, routes, ponts, batis, ilots, pic, cm, cr, cote: (x, z) => cote(x, z, dist(x, z)), dist, brut, surface, prof, surPont, plant, loinRiv,
    hor, fermes: [], faune: [], *etapes() { yield* loin(); yield* horizon(); api.montre = true; yield; yield* fine(); }, calcule() { for (const _ of api.etapes()); return api; },
    // la hauteur où l'on pose le pied ou la roue : le sol dessiné, le fond de l'eau peu profonde, ou le tablier d'un pont
    sol(x, z) { const p = surPont(x, z); if (p) return p.y; return surface(x, z) - ma(0, prof(x, z)); },
    normale(x, z, e = 2) { const a = api.sol(x + e, z) - api.sol(x - e, z), b = api.sol(x, z + e) - api.sol(x, z - e), l = hyp(a, 2 * e, b); return [-a / l, 2 * e / l, -b / l]; },
    // ce qui arrête un disque de rayon r : troncs, rochers et murs. f(x, z, rayon) pour un rond ; g(bâtiment) pour un mur
    autour(x, z, r, f, g) { const i0 = floor((x - r - 2 - O) / VEG), j0 = floor((z - r - 2 - O) / VEG); for (let j = j0; j <= (z + r + 2 - O) / VEG; j++) for (let i = i0; i <= (x + r + 2 - O) / VEG; i++) { const p = plant(i, j); if (p && RAYON[p[0]]) f(p[1], p[2], RAYON[p[0]] * p[3], p[0], p[3]); } if (g) for (const b of batis) if (abs(b.x - x) < b.r + r + 1 && abs(b.z - z) < b.r + r + 1) g(b); },
  };
  return api;
}
