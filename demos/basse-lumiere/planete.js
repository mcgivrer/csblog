// Basse-Lumière — la planète où se trouve la ville : une vraie planète de l'univers de STT (Space Travel & Transport), retrouvée par sa graine.
// L'étoile, la planète, la place de la ville et le relief viennent du moteur commun avec STT (moteur/noyau/). Ici : choisir le système, lire le site, en déduire le pays et le climat.
// Calcul pur, sans rendu ni DOM. La page lit ?seed= (l'univers, comme dans STT), ?systeme=x,y,z (la cellule de l'étoile) et ?cote=1 (la ville au bord de la mer la plus proche).
import { hashStr } from './moteur/noyau/hasard.js';
import { univers } from './moteur/noyau/univers.js';
import * as RELIEF from './moteur/noyau/relief.js';
import { ATMO, FLORE, astro } from './moteur/noyau/climat.js';

const { abs, hypot: hyp, PI, sqrt, cos, sin, round, min: mi, max: ma } = Math, cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mel = (a, b, t) => a + (b - a) * t;
export const UNIVERS = 'BASSE-LUMIERE-5629', VILLE = 2077, KM = 1000, reglage = { rive: 760 }; // reglage.rive : du centre de la ville au rivage, en bord de mer ; ville.js le règle d'après la taille choisie
// // l'univers par défaut, sa ville d'origine
export const SORTES = ['plaines', 'steppe', 'montagnes', 'lacs', 'mer', 'ile'];
const HK = RELIEF.HK.ocean; // mètres par unité de relief, dans un monde habitable

const tous = new Map(), U = seed => { if (!tous.has(seed)) { if (tous.size > 6) tous.delete(tous.keys().next().value); tous.set(seed, { u: univers(seed), p: null, f: new Map() }); } return tous.get(seed); };
// Les systèmes d'un univers, du plus proche de l'origine au plus lointain : un cube de sept cellules de côté, puis une couche après l'autre. Les trous noirs n'éclairent pas de ville
export function* systemes(seed) {
  const { u } = U(seed); for (let r = 3, r0 = -1; r < 40; r0 = r, r++) { const L = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { if (ma(abs(x), abs(y), abs(z)) <= r0) continue; const s = u.starData(x, y, z); if (s && !s.star.compact) L.push([s.position.length(), s.cell]); } L.sort((a, b) => a[0] - b[0]); for (const q of L) yield q[1]; }
}
export const premier = seed => U(seed).p ||= systemes(seed).next().value;

// La part humide d'un point (forêts, prairies ou steppe), telle que STT colore les terres vues de l'espace (planets.js, SURF_FRAG, « moist »)
const humide = (n, us, e) => { const s = [us * .137 * .7 + 11, us * .071 * .7 + 11, us * .113 * .7 + 11], la = abs(n[1]); return .58 + .6 * RELIEF.fbmA(n[0] * 3.1 + s[0], n[1] * 3.1 + s[1], n[2] * 3.1 + s[2], 5) + .25 * (1 - ss(0, .1, e)) - .3 * Math.exp(-(la - .36) * (la - .36) * 45); };
const cap = (a, b) => (Math.atan2(a, -b) + 2 * PI) % (2 * PI);

// La fiche d'un système : ce que le joueur lit, ce que le pays, le climat et la lumière utilisent
export function fiche(seed = UNIVERS, cell, cote = false) {
  seed = String(seed); const q = U(seed); cell ||= premier(seed); const BORD = reglage.rive, cle = cell + (cote ? '~' + BORD : ''); if (q.f.has(cle)) return q.f.get(cle);
  const leg = q.u.legFor(cell); if (!leg || leg.star.compact) return null; const p = leg.hab, R = p.radius, us = (p.seedNoise % 97) + 3, kid = RELIEF.KIND_ID[p.kind.key], rel = RELIEF.siteRelief(p, p.portLocal, { cote }), F = RELIEF.frame(rel.site.n), f = {}, at = [0, 0, 0];
  const oct = mi(ma(Math.log2(.4 * R / 2100), 1), 11), lis = (x, z) => { RELIEF.fields(...RELIEF.dirAt(F, R, x, z, at), kid, us, p.oceanFrac, oct, f); return f; }, haut = (x, z) => HK * lis(x, z).e; // au-dessus de la mer, à la finesse de STT
  // La côte la plus proche : quarante-huit caps, de proche en proche. En bord de mer, le site glisse jusqu'à elle ; STT s'arrête à neuf kilomètres
  const cherche = (x0, z0, d0, dm, k) => { const t = haut(x0, z0) > 0; for (let d = d0, pr = 0; d < dm; pr = d, d *= k) { const nb = d < 900 ? 24 : 48; for (let i = 0; i < nb; i++) { const a = i / nb * 2 * PI, g = m => haut(x0 + sin(a) * m, z0 - cos(a) * m) > 0; if (g(d) === t) continue; let lo = pr, hi = d; for (let e = 0; e < 14; e++) { const m = (lo + hi) / 2; if (g(m) === t) lo = m; else hi = m; } return { a, d: hi }; } } return null; };
  let ox = 0, oz = 0, bord = abs(rel.site.h0) < 900 ? cherche(0, 0, 250, 30 * KM, 1.22) : null; if (cote && bord) { const t = haut(0, 0) > 0, v = bord.d + (t ? -BORD : BORD); ox = sin(bord.a) * v; oz = -cos(bord.a) * v; bord = cherche(ox, oz, 60, 9 * KM, 1.12) || bord; }
  const h0 = haut(ox, oz), n = RELIEF.dirAt(F, R, ox, oz, [0, 0, 0]).slice(), { e, mtn, temp } = lis(ox, oz), hum = humide(n, us, e), lat = Math.asin(cl(n[1], -1, 1)) / PI * 180;
  let a8 = 1e9, b8 = -1e9, a60 = 1e9, b60 = -1e9, sec8 = 0; for (let i = 0; i < 40; i++) { const a = i * 2.39996, d = 8 * KM * sqrt((i + .5) / 40), h = haut(ox + cos(a) * d, oz + sin(a) * d); a8 = mi(a8, h); b8 = ma(b8, h); if (h > 0) sec8++; const d2 = 60 * KM * sqrt((i + .5) / 40), k = haut(ox + cos(a) * d2, oz + sin(a) * d2); a60 = mi(a60, k); b60 = ma(b60, k); }
  const enMer = h0 <= 0 && !(bord && bord.d < 1500), alt = ma(h0, 4), mer = enMer || cote && !!bord ? -4 : -alt; // la ville est à quatre mètres au moins au-dessus de l'eau (GROUND_MIN de STT) ; un port tombé en mer est sur une île
  const auBord = !enMer && !!bord && bord.d < 2600 && alt < 90, massif = cl(ss(.22, .48, mtn * ss(.02, .2, e)) * .62 + ss(.28, .5, e) * .18 + ss(700, 2600, b60 - a60) * .42, 0, 1), neige = ma(0, (temp - .085) / 1.3 * HK); // roche des massifs, comme vue de l'espace ; altitude des neiges éternelles au-dessus de la ville
  const { Ts } = astro(leg, p), base = 27 - .0068 * lat * lat, moy = cl(base + .5 * (Ts - 288) - 3.5 * mi(3.2, alt / KM), -4, 28), frais = ss(.85, .28, temp), doux = ss(.13, .26, temp);
  // Le pays : hauteurs d'après le vrai relief ; bois, champs et herbe rase d'après l'humidité et la température ; lacs des terres fraîches, humides et plates
  const cult = enMer ? .35 : ss(.40, .56, hum) * ss(.24, .42, temp) * (1 - .72 * massif) * (1 - .6 * ss(.85, 1.05, hum)), lac = ss(.56, .74, hum) * ss(.74, .40, temp) * (1 - .75 * ss(.45, .9, massif));
  const Q = { con: enMer ? mel(.7, .05, ss(.3, .85, temp)) : mel(.06, .92, frais), col: cl((b8 - a8) / 15, 8, 34), hm: enMer ? 0 : 200 + 900 * massif, dm: mel(2700, 640, ss(.38, .85, massif)), mont: enMer ? 0 : .22 + .78 * massif, sec: enMer ? .1 * ss(.7, .4, hum) : ss(.62, .40, hum), bois: (enMer ? .46 : .06 + .60 * ss(.44, .84, hum)) * doux, cult, lacs: enMer ? 0 : round(1 + 7.4 * lac), riv: enMer ? 0 : 1, mer: enMer ? 2 : bord && bord.d < 9 * KM ? 1 : 0, eol: round(4 + 9 * ss(.7, .2, massif)), neige };
  const sorte = enMer ? 'ile' : auBord ? 'mer' : massif > .55 ? 'montagnes' : Q.lacs >= 5 ? 'lacs' : Q.sec > .55 ? 'steppe' : 'plaines';
  const M = ATMO[p.kind.key], r = { seed, systeme: cell, cote, univers: seed === UNIVERS, planete: p.properName, monde: p.kind.key, etoile: leg.name, classe: leg.designation, astre: astre(leg.star), teinte: [leg.star.color.r, leg.star.color.g, leg.star.color.b], chaleur: leg.star.temp, disque: cl(leg.Rs / p.orbitA / .00465, .3, 6), ray: M.ray, soir: M.sunset, flore: FLORE(leg.star.temp, p.hueShift), ville: p.cityName, port: p.portName, rayon: R, jour: abs(p.dayLen) / 3600, oceans: p.oceanFrac,
    n, globe: { us, kid, ocean: p.oceanFrac }, graine: seed === UNIVERS ? VILLE : hashStr(`${seed}:${p.properName}:${p.cityName}`) || 1, pays: hashStr(`${seed}:${cell}`) % 1e6 + 1, lat, temp, hum, massif, alt, moy, dT: moy - base, sorte, Q, mer: Q.mer ? mer : null, niveau: mer, bord: bord ? { d: bord.d, cap: bord.a / PI * 180 } : null, enMer, e8: [a8 - alt, b8 - alt], e60: [a60 - alt, b60 - alt],
    // le vrai relief autour de la ville, en mètres au-dessus de son sol : x vers l'est, z vers le sud, depuis le centre
    ox, oz, macro: (x, z) => rel.macro(x + ox, z + oz) - rel.sea - alt, noeud: (i, j) => rel.macro(i * KM, j * KM) - rel.sea - alt };
  q.f.set(cle, r); return r;
}
// Ce que le joueur voit dans le ciel
const ASTRES = { V: { M: 'naine rouge', K: 'étoile orange', G: 'étoile jaune', F: 'étoile blanche', A: 'étoile blanche', B: 'étoile bleue', O: 'étoile bleue' }, III: { M: 'géante rouge', K: 'géante orange', G: 'géante jaune', F: 'géante blanche', A: 'géante blanche', B: 'géante bleue', O: 'géante bleue' }, I: { M: 'supergéante rouge', K: 'supergéante orange', G: 'supergéante jaune', F: 'supergéante blanche', A: 'supergéante blanche', B: 'supergéante bleue', O: 'supergéante bleue' } };
const astre = s => s.lumClass === 'D' ? 'naine blanche' : (ASTRES[s.lumClass] || ASTRES.V)[s.spectralClass];

const teint = (m, c) => [0, 1, 2].map(i => m[i] * c[0] + m[i + 3] * c[1] + m[i + 6] * c[2]); // la teinte de la flore, appliquée au vert d'origine
// Le portrait de la planète, vue au-dessus de la ville : mers, terres et glaces aux vraies places, dans les couleurs de STT (planets.js, SURF_FRAG). N pixels de côté, en RVBA
export function portrait(f, N) {
  const o = new Uint8ClampedArray(N * N * 4), { us, kid, ocean } = f.globe, F = RELIEF.frame(f.n), g = {}, L = [-.56, .50, .66], T = f.teinte.map(v => .55 + .45 * v), m3 = (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = ((i + .5) / N * 2 - 1) * 1.1, v = -((j + .5) / N * 2 - 1) * 1.1, r = u * u + v * v, k = (j * N + i) * 4; let c, a = 1; if (r > 1) { const d = sqrt(r) - 1; a = ss(.085, 0, d) * .55 * cl(.35 + .9 * (u * L[0] + v * L[1]) / sqrt(r), 0, 1); if (a <= 0) continue; c = f.ray.map(q => q * .9); } else {
      const w = sqrt(1 - r), n = [0, 1, 2].map(q => F.E[q] * u - F.Sd[q] * v + F.U[q] * w); RELIEF.fields(n[0], n[1], n[2], kid, us, ocean, 6.4, g); const { e, temp, mtn } = g;
      if (e < 0) c = m3(m3([.06, .36, .44], [.012, .06, .17], ss(0, .16, -e)), [.86, .9, .95], ss(.12, .02, g.ice)); else { const h = humide(n, us, e), P_ = q => teint(f.flore.m, q), s = m3([.76, .58, .36], m3([.55, .52, .28], P_([.55, .52, .28]), .45), ss(.32, .5, h)); c = m3(s, m3(P_([.26, .40, .15]), m3(P_([.09, .24, .08]), P_([.04, .19, .06]), ss(.62, .9, temp)), ss(.55, .8, h)), ss(.38, .62, h)); c = m3(c, [.44, .43, .35], ss(.38, .16, temp)); c = m3(c, [.33, .29, .26], cl(ss(.22, .48, mtn * ss(.02, .2, e)) + ss(.28, .5, e) * .7, 0, 1)); c = m3(c, [.95, .96, .98], ss(.13, .04, temp)); }
      const nu = ss(.06, .42, RELIEF.fbmA(n[0] * 3.3 + us, n[1] * 5.2, n[2] * 3.3 + 7, 4)) * .8; c = m3(c, [.92, .93, .95], nu); const l = ma(0, u * L[0] + v * L[1] + w * L[2]), b = ss(0, .3, l) * l * 1.35 + .012; c = c.map((q, i) => q * b * T[i] + f.ray[i] * (1 - w) ** 3 * .55 * ss(-.1, .5, l)); }
    for (let q = 0; q < 3; q++) o[k + q] = 255 * mi(1, c[q]) ** .4545; o[k + 3] = 255 * a;
  } return o;
}

// Le système suivant dont le site ressemble à ce que l'on cherche (sorte absente : le suivant, quel qu'il soit). Pour la mer, la ville se pose sur la côte la plus proche du port
const beau = { montagnes: f => f.massif > .62 && f.Q.neige < 1100 && f.Q.bois > .18, lacs: f => f.Q.lacs >= 6 && f.Q.bois > .35, plaines: f => f.Q.cult > .5 && f.Q.bois > .15, steppe: f => f.Q.sec > .7 && f.temp > .2, mer: f => f.sorte === 'mer' && f.temp > .3 && f.hum > .45, ile: f => f.temp > .3 };
export function suivant(seed, cell, sorte, max = 4000) {
  let vu = !cell, k = 0, premierVu = null; for (const c of systemes(seed)) { if (!vu) { vu = c === cell; continue; } if (++k > max) break; if (!sorte) return fiche(seed, c); const f = fiche(seed, c, sorte === 'mer'); if (f?.sorte !== sorte) continue; if (beau[sorte](f)) return f; premierVu ||= f; } return premierVu;
}
// Un choix propre à chaque monde, sans toucher aux tirages de STT : L, liste de [valeur, poids]
export const rues = f => hashStr(`${f.seed}:${f.planete}:${f.ville}`) || 1; // la graine de ses rues
export function tirer(f, quoi, L) { let v = hashStr(`${f.seed}:bl:${f.systeme}:${quoi}`) % 1e4 / 1e4 * L.reduce((s, q) => s + q[1], 0); for (const [k, p] of L) if ((v -= p) < 0) return k; return L[0][0]; }
// L'adresse et la sauvegarde d'une planète
export const cleDe = f => ({ seed: f.seed, systeme: f.systeme === premier(f.seed) ? '' : f.systeme, cote: f.cote ? 1 : 0 }), memeMonde = (a, b) => a.seed === b.seed && a.systeme === b.systeme && !!a.cote === !!b.cote;
export const mondeDe = q => ({ seed: String(q?.seed ?? '').trim().slice(0, 80) || UNIVERS, systeme: /^-?\d{1,4},-?\d{1,4},-?\d{1,4}$/.test(q?.systeme || '') ? q.systeme : '', cote: +(q?.cote || 0) ? 1 : 0 });
export function lire(q) { const m = mondeDe(q); return fiche(m.seed, m.systeme || undefined, !!m.cote) || fiche(m.seed); }
