// Basse-Lumière — cultures : ce qui pousse où, quand, et quel travail attend chaque champ. Calcul pur, sans rendu ni DOM : lu par la simulation, par le dessin et par les essais.
// Un champ est un rectangle en bandes de BANDE_T mètres, parcourues une à une, demi-tour au bout. L'avancement s (mètres parcourus) dit tout : la bande en cours, ce qui est fait, où est l'engin.
const { PI, floor, abs, sin, cos, max: ma, min: mi } = Math, cl = (v, a, b) => ma(a, mi(b, v)), lis = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const BANDE_T = 6; // largeur d'une bande : celle de tous les outils
// États du sol : ce que le dessin peint. Les numéros voyagent dans les parties enregistrées : on en ajoute, on ne les change pas
export const SOL = { CHAUME: 0, LABOUR: 1, SEMIS: 2, POUSSE: 3, FAUCHE: 4, DECHAUME: 5 };
// Une culture. n : son nom, tel qu'on le dit dans une phrase ; h : hauteur à maturité ; fenêtres de travail en part d'année, pour l'hémisphère nord et un climat tempéré (0 : 1er janvier) :
// s : semis ; m : récolte ; de : déchaumage, un passage léger après la moisson ; la : labour, à l'automne ; m2 : seconde coupe ; hiver : semée avant l'hiver ; p : reste en place ; racine : on l'arrache, on ne la moissonne pas ;
// r : kilos au mètre carré ; balles : laisse des balles à ramasser ; eau : on l'arrose ; vert, or : couleurs jeune et mûre
export const CULTURES = {
  ble: { n: 'blé', h: .95, s: [.74, .87], m: [.53, .65], de: [.58, .71], la: [.69, .855], hiver: 1, r: .72, balles: 1, vert: [.060, .105, .030], or: [.44, .315, .115] },
  orge: { n: 'orge', h: .80, s: [.26, .36], m: [.60, .71], de: [.65, .77], la: [.75, .90], r: .5, balles: 1, vert: [.075, .115, .040], or: [.47, .36, .16] },
  mais: { n: 'maïs', h: 2.35, s: [.28, .38], m: [.735, .855], la: [.775, .90], r: 1.0, eau: 1, vert: [.032, .078, .018], or: [.30, .205, .085] },
  racines: { n: 'racines violettes', h: .42, s: [.25, .36], m: [.70, .84], la: [.755, .895], racine: 1, r: 3.2, eau: 1, vert: [.050, .082, .030], or: [.120, .055, .110] },
  colza: { n: 'colza', h: 1.35, s: [.62, .72], m: [.47, .56], de: [.53, .66], hiver: 1, r: .35, vert: [.050, .098, .034], or: [.42, .34, .05] },
  foin: { n: 'foin', h: .55, p: 1, m: [.39, .49], m2: [.585, .70], r: .45, balles: 1, vert: [.055, .115, .028], or: [.150, .165, .055] },
  luzerne: { n: 'luzerne', h: .60, p: 1, m: [.36, .45], m2: [.54, .76], r: .5, balles: 1, eau: 1, vert: [.038, .096, .034], or: [.090, .115, .060] },
};
export const LISTE = Object.keys(CULTURES); // l'ordre est celui que lit le dessin
// Ce que l'on sème selon le pays et le climat ; rien si l'été ne dégèle pas la terre. Le maïs n'a pas le temps de mûrir dans les pays froids : l'orge prend sa place
export function assolement(sorte, moy) {
  if (moy < 1) return []; if (moy > 27) return ['luzerne', 'mais']; const L = { plaines: ['ble', 'mais', 'colza', 'racines', 'ble', 'luzerne'], lacs: ['ble', 'racines', 'foin', 'mais'], steppe: ['luzerne', 'orge', 'luzerne'], montagnes: ['foin', 'orge', 'racines', 'foin'], mer: ['racines', 'orge', 'foin', 'ble'], ile: ['racines', 'foin', 'orge'] }[sorte] || ['foin']; return moy < 5 ? L.map(k => k === 'mais' ? 'orge' : k) : L;
}
// L'année vue du champ, de 0 à 1. Au sud, elle est décalée d'une demi-année ; sous les tropiques, chaque champ a la sienne (graine), pour que l'on y travaille toujours quelque part
export const TROPIQUE = 12, annee = (doy, lat, an = 365.25, g = 0) => { const q = doy / an + (abs(lat) < TROPIQUE ? g : lat < 0 ? .5 : 0); return q - floor(q); };
const dans = (q, w) => !!w && (q >= w[0] && q <= w[1] || q + 1 >= w[0] && q + 1 <= w[1]);
const depuis = (q, a) => { const d = q - a; return d - floor(d); }; // part d'année écoulée depuis a
// Le froid de l'année, vu du champ : a, le jour où la moyenne passe sous 3 °C ; p, celui où elle repasse au-dessus. null : il ne gèle pas. m, amp : voir annuel (climate.js)
const ETE = .5508, GA = .905, GP = .197, REPOS = [.935, .215]; // milieu de l'été ; le froid du climat où les fenêtres ci-dessus sont écrites ; repos d'un pays sans gel
export function froid({ m, amp }) { const x = (3 - m) / ma(.01, amp); if (x <= -1) return null; const h = x >= 1 ? 0 : Math.acos(x) / (2 * PI); return { a: ma(.62, ETE + h), p: mi(.42, ETE - h) }; }
export const enHiver = (q, G) => q > (G ? G.a : REPOS[0]) || q < ma(G ? G.p : 0, REPOS[1]); // les champs se reposent, jusqu'à l'équinoxe au moins
// Le calendrier d'une culture sous ce climat : là où l'hiver vient tôt, l'automne se serre et le printemps attend le dégel, sans rien changer à l'ordre des travaux
const MEMO = new Map();
export function calendrier(k, G) {
  const C = CULTURES[k]; if (!C) return null; const ka = G ? mi(1, (G.a - .58) / (GA - .58)) : 1, kp = G ? mi(1, (.45 - G.p) / (.45 - GP)) : 1, cle = k + ka.toFixed(3) + kp.toFixed(3); let r = MEMO.get(cle); if (r) return r;
  const f = q => q > .58 ? .58 + (q - .58) * ka : q < .45 ? .45 - (.45 - q) * kp : q, w = v => v && v.map(f); r = { ...C, s: w(C.s), m: w(C.m), m2: w(C.m2), de: w(C.de), la: w(C.la), la2: C.la && !C.hiver ? w([.205, C.s[0] + .07]) : null, deb: f(.20), rep: f(.17) }; if (MEMO.size > 400) MEMO.clear(); MEMO.set(cle, r); return r; // la2 : le labour que l'hiver a empêché
}
export const COUCHEE = .16; // hauteur d'une culture couchée, en mètres
// [hauteur, part de la hauteur mûre ; maturité : 0 vert, 1 mûr, 2 couché et pourri] à l'instant q, pour un champ semé ou resté en herbe. qf : dernière coupe d'une herbe
export function pousse(k, q, G, qf) {
  const C = calendrier(k, G); if (!C) return [0, 0];
  if (C.p) { const fane = 1 - lis(C.m2[1] + .01, C.m2[1] + .13, q); let t = (q < C.m[0] ? lis(C.deb, C.m[0], q) : 1) * fane; if (qf !== undefined && q >= qf && q - qf < .75) t = qf < C.m2[0] - .005 ? mi(fane, lis(qf + .01, ma(C.m2[0], qf + .08), q)) : .35 * lis(qf + .02, qf + .2, q) * (1 - lis(.85, .97, q)); return [.16 + .84 * t, lis(.75, 1, t) * .7]; }
  const a = (C.s[0] + C.s[1]) / 2, L = depuis(C.m[0], a), E = depuis(C.m[1], a), t = depuis(q, a); if (t >= L) { const v = lis(E + .015, E + .06, t), c = COUCHEE / C.h; return [1 - (1 - c) * v - .7 * c * lis(E + .12, E + .30, t), 1 + v]; } // personne n'est venu : elle se couche, brunit, et retourne à la terre
  if (C.hiver) { const p = depuis(C.rep, a), v = t < p ? .16 * lis(0, .09, t) : .16 + .84 * lis(p, L * .93, t); return [v, lis(L * .86, L, t)]; } return [lis(.012, L * .72, t), lis(L * .72, L, t)];
}
const part = (w, q) => depuis(q, w[0]) / (w[1] - w[0]); // où l'on en est dans une fenêtre de travail, de 0 à 1
export const RECOLTE = o => o === 'moissonneuse' || o === 'arracheuse', TERRE = o => o === 'laboureur' || o === 'charrue' || o === 'semeur';
// Ce qui attend ce champ : { o : outil, vers : état du sol ensuite, u : part de la saison déjà passée }, ou null. f : { cu, et, fait, pe : récolte perdue }, q : l'année vue du champ, G : son froid
export function travail(f, q, G) {
  const C = calendrier(f.cu, G); if (!C) return null; if (C.p) { const n = dans(q, C.m) ? 1 : dans(q, C.m2) ? 2 : 0; return n && f.et !== SOL.FAUCHE && f.fait !== n ? { o: 'moissonneuse', vers: SOL.FAUCHE, u: part(n === 1 ? C.m : C.m2, q) } : null; }
  if (f.et === SOL.POUSSE && !f.pe) return dans(q, C.m) ? { o: C.racine ? 'arracheuse' : 'moissonneuse', vers: SOL.CHAUME, u: part(C.m, q) } : null;
  const nu = f.et === SOL.CHAUME || f.et === SOL.POUSSE, brut = nu || f.et === SOL.DECHAUME, u = (o, vers, w) => ({ o, vers, u: part(w, q) }); if (nu && dans(q, C.de)) return u('laboureur', SOL.DECHAUME, C.de); if (brut && dans(q, C.la)) return u('charrue', SOL.LABOUR, C.la);
  if (dans(q, C.s) && (f.et === SOL.LABOUR || brut && part(C.s, q) > (C.la ? .5 : 0))) return u('semeur', SOL.SEMIS, C.s); return brut && dans(q, C.la2) ? u('charrue', SOL.LABOUR, C.la2) : null; // pas labouré à temps : on sème quand même, en direct
}
// Un travail commencé peut-il encore continuer ? Onze jours de grâce après sa saison ; ensuite, il attend la suivante
export function permis(k, o, q, G) { const C = calendrier(k, G); if (!C) return false; const L = C.p ? [[C.m[0], C.m2[1]]] : RECOLTE(o) ? [C.m] : o === 'laboureur' ? [C.de] : o === 'charrue' ? [C.la, C.la2] : [C.s]; return L.some(w => w && dans(q, [w[0], w[1] + .03])); }
// L'état d'un champ que l'on découvre à cette date, comme s'il avait été travaillé jusque-là ; g : son hasard, qui dit s'il passe tôt ou tard dans chaque fenêtre ; neige : centimètres au sol
// { et, o, vers, part : travail en cours et son avancement ; fait, qf : la dernière coupe d'une herbe ; age : part d'année depuis la récolte ; pe : récolte perdue }
const DUREE = .30, TOT = .6; export { TOT };
export function decouvre(cu, q, g, G, neige = 0) {
  const C = calendrier(cu, G), r = { et: SOL.CHAUME, o: '', vers: 0, part: 0, fait: 0, qf: undefined, age: 9, pe: 0 }; if (!C) return r; const deb = w => w[0] + TOT * g * (w[1] - w[0]), dur = w => DUREE * (w[1] - w[0]);
  if (C.p) { r.et = SOL.POUSSE; for (const [n, w] of [[1, C.m], [2, C.m2]]) { const a = deb(w), b = a + dur(w); if (q < a) break; if (q < b) { r.o = 'moissonneuse'; r.vers = SOL.FAUCHE; r.part = (q - a) / (b - a); break; } r.fait = n; r.qf = b; r.age = q - b; r.et = r.age < REPOUSSE ? SOL.FAUCHE : SOL.POUSSE; } return r; }
  const e = depuis(q, C.m[0]), L = [[C.m, C.racine ? 'arracheuse' : 'moissonneuse', SOL.CHAUME], [C.de, 'laboureur', SOL.DECHAUME], [C.la, 'charrue', SOL.LABOUR], [C.s, 'semeur', SOL.SEMIS]]; r.et = SOL.POUSSE; let fin = -1;
  for (const [w, o, vers] of L) { if (!w) continue; const a = ma(depuis(deb(w), C.m[0]), fin + .004), b = a + dur(w); if (e < a) break; if (e < b) { r.o = o; r.vers = vers; r.part = (e - a) / (b - a); break; } r.et = vers; if (vers === SOL.CHAUME) r.age = e - b; fin = b; }
  const [h, mu] = pousse(cu, q, G); if (r.et === SOL.SEMIS && h > .03) r.et = SOL.POUSSE; if (r.et === SOL.POUSSE && couche(cu, h, neige)) { r.pe = 1; if (!r.part) r.o = ''; } return r;
}
export const REPOUSSE = .022, couche = (cu, h, neige) => !CULTURES[cu].p && neige > 2 && h * CULTURES[cu].h > .35; // huit jours après la coupe, l'herbe repart ; sous la neige, un champ haut se couche
// Peut-on travailler ? o : outil, W : météo, h : heure, L, C : lever et coucher. Rend '' si oui, sinon ce qui l'empêche
export function empeche(o, W, h, L, C) {
  if (W.storm > .35) return 'orage'; if (o === 'portique') return W.T < 2 || W.rain > .05 || W.wet > .55 ? 'eau' : ''; if (W.T < -2 || W.depth > (o === 'porteur' ? 2.5 : 1)) return 'gel'; if (o === 'semeur' || o === 'laboureur' || o === 'charrue') return W.rain > .35 || W.snow > .3 ? 'pluie' : h < 5.5 || h > 22.5 ? 'nuit' : '';
  if (o === 'moissonneuse') return W.rain > .06 || W.snow > .05 ? 'pluie' : W.T < 1 ? 'gel' : W.wet > .72 ? 'humide' : h < 9.5 || h > 23 ? 'nuit' : ''; if (o === 'arracheuse') return W.rain > .30 || W.snow > .05 ? 'pluie' : h < 6.5 || h > 23 ? 'nuit' : ''; if (o === 'porteur') return W.rain > .5 ? 'pluie' : h < 7 || h > 22 ? 'nuit' : '';
  if (o === 'essaim') return W.rain > .04 || W.snow > .02 ? 'pluie' : W.T < 4 ? 'froid' : W.wind > 9 ? 'vent' : !(h > L - .4 && h < L + 3.2 || h > C - 3.2 && h < C + 1.6) ? 'heure' : ''; if (o === 'marcheur') return W.rain > .45 || W.snow > .2 ? 'pluie' : W.T < 4 ? 'froid' : ''; return '';
}

// --- Le parcours d'un champ. F : { x, z, ax, az, bx, bz, hu, hv } : centre, axe des bandes (a), axe d'une bande à la suivante (b), demi-longueur et demi-largeur du travail. La première bande longe b = −hv et part de a = −hu
export const bandes = F => ma(1, Math.round(2 * F.hv / BANDE_T)), tourL = PI * BANDE_T / 2, longueur = F => bandes(F) * (2 * F.hu + tourL) - tourL;
export function pose(F, s) { // { a, b, da, db, n, f, tourne } : position et direction dans le repère du champ, bande, part faite de cette bande
  const nb = bandes(F), L = 2 * F.hu + tourL, n = cl(floor(s / L), 0, nb - 1), r = s - n * L, d = n % 2 ? -1 : 1, b = -F.hv + (n + .5) * BANDE_T; if (r <= 2 * F.hu || n === nb - 1) { const e = mi(r, 2 * F.hu); return { a: d * (e - F.hu), b, da: d, db: 0, n, f: e / (2 * F.hu), tourne: 0 }; }
  const R = BANDE_T / 2, t = (r - 2 * F.hu) / R; return { a: d * (F.hu + sin(t) * R), b: b + R - cos(t) * R, da: d * cos(t), db: sin(t), n, f: 1, tourne: 1, t: t / PI };
}
export const monde = (F, a, b) => [F.x + F.ax * a + F.bx * b, F.z + F.az * a + F.bz * b], local = (F, x, z) => { const u = x - F.x, v = z - F.z; return [u * F.ax + v * F.az, u * F.bx + v * F.bz]; };
export const enMonde = (F, q) => { const [x, z] = monde(F, q.a, q.b); return [x, z, Math.atan2(F.ax * q.da + F.bx * q.db, F.az * q.da + F.bz * q.db)]; };
// Ce point du champ est-il déjà travaillé ? Le même calcul est dans le dessin (campagne-rendu.js)
export const faitLa = (F, n, f, a, b) => { const i = floor((b + F.hv) / BANDE_T); if (i < 0 || abs(a) > F.hu || abs(b) > F.hv) return false; if (i !== n) return i < n; const t = (a + F.hu) / (2 * F.hu); return (i % 2 ? 1 - t : t) < f; };
