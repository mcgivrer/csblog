// Basse-Lumière — cultures : ce qui pousse où, quand, et quel travail attend chaque champ. Calcul pur, sans rendu ni DOM : lu par la simulation, par le dessin et par les essais.
// Un champ est un rectangle en bandes de BANDE_T mètres, parcourues une à une, demi-tour au bout. L'avancement s (mètres parcourus) dit tout : la bande en cours, ce qui est fait, où est l'engin.
const { PI, floor, abs, sin, cos, max: ma, min: mi } = Math, cl = (v, a, b) => ma(a, mi(b, v)), lis = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const BANDE_T = 6; // largeur d'une bande : celle de tous les outils
// États du sol : ce que le dessin peint
export const SOL = { CHAUME: 0, LABOUR: 1, SEMIS: 2, POUSSE: 3, FAUCHE: 4 };
// Une culture. n : son nom, tel qu'on le dit dans une phrase ; h : hauteur à maturité ; t : [semis, récolte], fenêtres en part d'année pour l'hémisphère nord (0 : 1er janvier) ; la : labour ; hiver : semée à l'automne ;
// r : kilos au mètre carré ; balles : laisse des balles à ramasser ; eau : on l'arrose ; vert, or : couleurs jeune et mûre
export const CULTURES = {
  ble: { n: 'blé', h: .95, s: [.74, .87], m: [.53, .65], la: [.655, .85], hiver: 1, r: .72, balles: 1, vert: [.060, .105, .030], or: [.44, .315, .115] },
  orge: { n: 'orge', h: .80, s: [.26, .36], m: [.60, .72], la: [.76, .97], r: .5, balles: 1, vert: [.075, .115, .040], or: [.47, .36, .16] },
  mais: { n: 'maïs', h: 2.35, s: [.28, .38], m: [.735, .88], la: [.885, 1.27], r: 1.0, eau: 1, vert: [.032, .078, .018], or: [.30, .205, .085] },
  racines: { n: 'racines violettes', h: .42, s: [.25, .36], m: [.70, .86], la: [.87, 1.24], r: 3.2, eau: 1, vert: [.050, .082, .030], or: [.120, .055, .110] },
  colza: { n: 'colza', h: 1.35, s: [.62, .72], m: [.47, .56], la: [.565, .70], hiver: 1, r: .35, vert: [.050, .098, .034], or: [.42, .34, .05] },
  foin: { n: 'foin', h: .55, p: 1, m: [.39, .49], m2: [.585, .70], r: .45, balles: 1, vert: [.055, .115, .028], or: [.150, .165, .055] },
  luzerne: { n: 'luzerne', h: .60, p: 1, m: [.36, .45], m2: [.54, .76], r: .5, balles: 1, eau: 1, vert: [.038, .096, .034], or: [.090, .115, .060] },
};
export const LISTE = Object.keys(CULTURES); // l'ordre est celui que lit le dessin
// Ce que l'on sème selon le pays et le climat ; rien si l'été ne dégèle pas la terre
export function assolement(sorte, moy) {
  if (moy < 1) return []; if (moy > 27) return ['luzerne', 'mais']; return { plaines: ['ble', 'mais', 'colza', 'racines', 'ble', 'luzerne'], lacs: ['ble', 'racines', 'foin', 'mais'], steppe: ['luzerne', 'orge', 'luzerne'], montagnes: ['foin', 'orge', 'racines', 'foin'], mer: ['racines', 'orge', 'foin', 'ble'], ile: ['racines', 'foin', 'orge'] }[sorte] || ['foin'];
}
// L'année vue du champ, de 0 à 1. Au sud, elle est décalée d'une demi-année ; sous les tropiques, chaque champ a la sienne (graine), pour que l'on y travaille toujours quelque part
export const annee = (doy, lat, an = 365.25, g = 0) => { const q = doy / an + (abs(lat) < 12 ? g : lat < 0 ? .5 : 0); return q - floor(q); };
const dans = (q, w) => !!w && (q >= w[0] && q <= w[1] || q + 1 >= w[0] && q + 1 <= w[1]);
const depuis = (q, a) => { const d = q - a; return d - floor(d); }; // part d'année écoulée depuis a
// Hauteur de la culture (part de la hauteur mûre) et maturité (0 vert, 1 mûr), à l'instant q, pour un champ semé ou resté en herbe
export function pousse(k, q) {
  const C = CULTURES[k]; if (!C) return [0, 0]; if (C.p) { const t = q < C.m[0] ? lis(.20, C.m[0], q) : q < C.m2[0] ? lis(C.m[1] - .02, C.m2[0], q) : lis(C.m2[1] - .02, .95, q) * .35; return [.16 + .84 * t, lis(.75, 1, t) * .7]; }
  const a = (C.s[0] + C.s[1]) / 2, L = depuis(C.m[0], a), t = depuis(q, a); if (t > L + .16) return [1, 1]; if (C.hiver) { const p = depuis(.17, a), v = t < p ? .16 * lis(0, .09, t) : .16 + .84 * lis(p, L * .93, t); return [v, lis(L * .86, L, t)]; } return [lis(.012, L * .72, t), lis(L * .72, L, t)];
}
const part = (w, q) => depuis(q, w[0]) / (w[1] - w[0]); // où l'on en est dans une fenêtre de travail, de 0 à 1
// Ce qui attend ce champ : { o : outil, vers : état du sol ensuite, u : part de la saison déjà passée }, ou null. f : { cu, et }, q : l'année vue du champ
export function travail(f, q) {
  const C = CULTURES[f.cu]; if (!C) return null; if (C.p) return f.et !== SOL.FAUCHE && (dans(q, C.m) || dans(q, C.m2)) && f.fait !== (dans(q, C.m) ? 1 : 2) ? { o: 'moissonneuse', vers: SOL.FAUCHE, u: part(dans(q, C.m) ? C.m : C.m2, q) } : null;
  if (f.et === SOL.POUSSE && dans(q, C.m) && pousse(f.cu, q)[1] > .9) return { o: 'moissonneuse', vers: SOL.CHAUME, u: part(C.m, q) }; if (f.et === SOL.CHAUME && dans(q, C.la)) return { o: 'laboureur', vers: SOL.LABOUR, u: part(C.la, q) }; if (f.et === SOL.LABOUR && dans(q, C.s)) return { o: 'semeur', vers: SOL.SEMIS, u: part(C.s, q) }; return null;
}
// L'état d'un champ que l'on découvre à cette date ; g : son hasard. En pleine saison d'un travail, une partie des champs l'attend encore
export function decouvre(cu, q, g) {
  const C = CULTURES[cu]; if (!C) return SOL.CHAUME; if (C.p) return SOL.POUSSE; const s0 = depuis(q, C.s[0]), ls = depuis(C.m[0], C.s[0]), pas = (w, x) => cl(depuis(x, w[0]) / (w[1] - w[0]), 0, 1);
  if (dans(q, C.m)) return g < .75 ? SOL.POUSSE : SOL.CHAUME; if (dans(q, C.s)) return g < .35 ? SOL.CHAUME : g < .75 ? SOL.LABOUR : SOL.SEMIS; if (s0 < ls) return SOL.POUSSE; if (dans(q, C.la)) return g > pas(C.la, q) * .8 ? SOL.CHAUME : SOL.LABOUR; const e = depuis(q, C.m[1]); return e < depuis(C.la[0], C.m[1]) ? SOL.CHAUME : SOL.LABOUR;
}
// Peut-on travailler ? o : outil, W : météo, h : heure, L, C : lever et coucher. Rend '' si oui, sinon ce qui l'empêche
export function empeche(o, W, h, L, C) {
  if (W.storm > .35) return 'orage'; if (o === 'portique') return W.T < 2 || W.rain > .05 || W.wet > .55 ? 'eau' : ''; if (W.T < -2 || W.depth > 2.5) return 'gel'; if (o === 'semeur' || o === 'laboureur') return W.rain > .35 || W.snow > .3 ? 'pluie' : h < 5.5 || h > 22.5 ? 'nuit' : '';
  if (o === 'moissonneuse') return W.rain > .06 || W.snow > .05 ? 'pluie' : W.wet > .72 ? 'humide' : h < 9.5 || h > 23 ? 'nuit' : ''; if (o === 'porteur') return W.rain > .5 ? 'pluie' : h < 7 || h > 22 ? 'nuit' : ''; if (o === 'essaim') return W.rain > .04 || W.snow > .02 ? 'pluie' : W.wind > 9 ? 'vent' : !(h > L - .4 && h < L + 3.2 || h > C - 3.2 && h < C + 1.6) ? 'heure' : '';
  if (o === 'marcheur') return W.rain > .45 || W.snow > .2 ? 'pluie' : ''; return '';
}

// --- Le parcours d'un champ. F : { x, z, ax, az, bx, bz, hu, hv } : centre, axe des bandes (a), axe d'une bande à la suivante (b), demi-longueur et demi-largeur du travail. La première bande longe b = −hv et part de a = −hu
export const bandes = F => ma(1, Math.round(2 * F.hv / BANDE_T)), tourL = PI * BANDE_T / 2, longueur = F => bandes(F) * (2 * F.hu + tourL) - tourL;
export function pose(F, s) { // { a, b, da, db, n, f, tourne } : position et direction dans le repère du champ, bande, part faite de cette bande
  const nb = bandes(F), L = 2 * F.hu + tourL, n = cl(floor(s / L), 0, nb - 1), r = s - n * L, d = n % 2 ? -1 : 1, b = -F.hv + (n + .5) * BANDE_T; if (r <= 2 * F.hu || n === nb - 1) { const e = mi(r, 2 * F.hu); return { a: d * (e - F.hu), b, da: d, db: 0, n, f: e / (2 * F.hu), tourne: 0 }; }
  const R = BANDE_T / 2, t = (r - 2 * F.hu) / R; return { a: d * (F.hu + sin(t) * R), b: b + R - cos(t) * R, da: d * cos(t), db: sin(t), n, f: 1, tourne: 1 };
}
export const monde = (F, a, b) => [F.x + F.ax * a + F.bx * b, F.z + F.az * a + F.bz * b], local = (F, x, z) => { const u = x - F.x, v = z - F.z; return [u * F.ax + v * F.az, u * F.bx + v * F.bz]; };
export const enMonde = (F, q) => { const [x, z] = monde(F, q.a, q.b); return [x, z, Math.atan2(F.ax * q.da + F.bx * q.db, F.az * q.da + F.bz * q.db)]; };
// Ce point du champ est-il déjà travaillé ? Le même calcul est dans le dessin (campagne-rendu.js)
export const faitLa = (F, n, f, a, b) => { const i = floor((b + F.hv) / BANDE_T); if (i < 0 || abs(a) > F.hu || abs(b) > F.hv) return false; if (i !== n) return i < n; const t = (a + F.hu) / (2 * F.hu); return (i % 2 ? 1 - t : t) < f; };
