// Basse-Lumière — cœur de simulation. Aucun rendu, aucun DOM : tourne dans un Web Worker ou sous Node.
// Unités : mètres, secondes simulées. 1 minute de jeu = 2 s simulées (journée = 48 min à vitesse x1).
import { N, P, VILLE, PLACE, OX, OZ, REF, AXE, ZA, CHOIX } from './ville.js';
import { DRONES, DR0 } from './drones.js';
import { AEROS, AE0, aire, loin, toit, CREUX, DESSUS } from './aeros.js';
import { CIEL, LO0 } from './ciel.js';
import { HUMEURS } from './etats.js';
import { VOIES, RONDE, armeDe } from './voies-sim.js';
import { CROISEMENTS, LARGE, biais } from './croisements.js';
import { ARMES, LATC, portiques } from './voies.js';
import { Climate } from './climate.js';
import { Factions, MIL, milOf, milId } from './factions.js';
import { PASSAGES, portillon, attente } from './passages.js';
import { PORTIERES } from './portieres.js';
import { SIM_NOEL, NOEL, CHALETS, placeNoel, placeForain } from './noel-sim.js';
import { pack, unpack, gz, ungz } from './archive.js';
import { DEGATS, RUINE } from './degats.js';
import { batiment } from './spaceport.js';
import { SIM_PORT, LOIN } from './spaceport-sim.js';
import { SIM_FRET, FZ0 } from './fret-sim.js';
import { VEND } from './objets.js';
import { foyer } from './architecture.js';
import { entrees, ABRI, CAGE } from './entrees.js';
import { services, FIL } from './services.js';
import { VIE, BUT } from './vie.js';
import { CASES, compte, oublie } from './usure.js';
import { INDUSTRIE } from './industrie.js';
import { ELEVAGE } from './elevage.js';
import { CAMPAGNE, deCampagne } from './campagne-sim.js';
import { ENGINS } from './campagne-engins.js';
import { SECOURS, MIS, sosDe, SD0 } from './secours-sim.js';
import { PARC, PARCS, RUES, ECOLES, usage, segFerme, faceFermee, bancs, placeDe, placeRue, placeCour, cour } from './quartiers.js';
export { N, P }; export const H = 9, LANES = [1.6, 4.25], SPM = 2, NSEG = (N + 1) ** 2 * 4; // deux voies par sens : 0 intérieure, 1 extérieure, puis les places de stationnement (PLAT)
export const LEN = [5, 8.6, 5.7, 3.7, 12.1], VMAX = [13, 10, 12, 15, 10.5], CAP = VILLE.cap.map((v, i) => v + RONDE[i]); // voiture, camion, van, moto, bus
// Essieux réels des modèles, dans l'ordre de MODELS (fleet.js) : [poids du tirage, avant, pivot arrière]
const AXLES = [[[2, 1.42, 1.36], [4, 1.5, 1.44], [4, .97, .97], [3, 1.28, 1.24], [3, 1.32, 1.32], [2, 1.66, 1.62], [1, 1.5, 1.44]], [[4, 2.46, 2.07], [4, 3.36, 2.53], [2, 3.5, 2.75]], [[4, 1.7, 1.62], [2, 1.76, 1.68], [2, 1.72, 1.58]], [[3, .73, .72], [2, .73, .72]], [[1, 3.4, 3]]];
export function axles(kind, id) { if (id >= 12e6) { if (id >= 135e5) return id < 136e5 ? [1, 3.36, 2.53] : [1, 3.25, 2.88]; if (id < 125e5) return [1, 1.75, 1.75]; if (id >= 13e6) return id < 1301e4 ? [1, 1.62, .42] : id < 1302e4 ? [1, 1.35, 2.62] : id < 1305e4 ? [1, 2.05, 1.6] : [1, 1.45, 1.25]; } const M = milOf(id); if (M) return MIL[M.m].ax; const S = sosDe(id); if (S) return [0, [1, 1.86, 1.72], [1, 3.1, 2.09], [1, 2.34, 1.78]][S]; const L = AXLES[kind]; if (!L) return null; let w = 0; for (const a of L) w += a[0]; let r = (id * 7919) % w; for (const a of L) if ((r -= a[0]) < 0) return a; return L[0]; }
export const T = { HOME: 0, OFFICE: 1, SHOP: 2, BAR: 3, FACTORY: 4 };
export const ZONES = ['Couronne', 'Les Enseignes', 'La Ruche', 'Les Forges', 'Bas-Port'];
export const SHOPS = ['Ramen Hibou', 'Soupe 24', 'Bao Express', 'Nouilles Zéro', 'Le Bol Bleu', 'Protéine+', 'Chez Odile', 'Krill Grill', 'Udon Garage', 'Pain Synthé', 'Tofu Turbo', 'La Cantine', 'Curry Volt', 'Algues & Co', 'Bento Lune', 'Frites 3000'];
export const BARS = ['Club Méduse', 'Bar Vecteur', 'Le Faux Jour', 'Karaoké Ohm', 'Arcade Iris', 'Pachinko Sol', 'Le Terminal', 'Néon Noir', 'La Sirène', 'Le Relais', 'Jazz Diode', 'Holo-Ciné', 'Rex Orbital', 'Lux 9', 'Théâtre de l\'Arbre', 'Scène Zéro']; // 11 bars, 3 cinémas, 2 théâtres
// Spectacles : horaires fixes, la salle se remplit avant et se vide après
export const SHOW = { cine: { at: [13.5, 16, 18.5, 21, 23.5], len: 1.9, cost: 14, cap: 170 }, theatre: { at: [15, 20.5], len: 2.2, cost: 24, cap: 150 } };
const FILMS = ['La Pluie d\'acier', 'Quai 9, minuit', 'Les Lucioles de Mars', 'Mémoire tampon', 'Un hiver sans réacteur', 'La Dernière Rame', 'Fantômes du huitième', 'Orbite basse'], PLAYS = ['Antigone, version Forges', 'Le Songe d\'une nuit de panne', 'Les Bonnes de la tour', 'Cyrano 2.0', 'L\'Usine et la Mer'];
export function showOf(b, h, day) { const S = SHOW[b.sub]; if (!S) return null; const L = b.sub === 'cine' ? FILMS : PLAYS; let i = S.at.findIndex(a => { const q = (h - a + 24) % 24; return q < S.len; }), on = i >= 0; if (!on) { i = S.at.findIndex(a => a > h); if (i < 0) i = 0; } const a = S.at[i], w = on ? 0 : (a - h + 24) % 24; return { on, at: a, wait: w, left: on ? S.len - (h - a + 24) % 24 : 0, title: L[(b.id * 3 + i + (day | 0)) % L.length], cost: S.cost, len: S.len }; }
export const PLAZA = PLACE;
export const GOODS = { epicerie: ['Épicerie Lune', 'Frais & Co', 'Superette 9', 'Le Garde-Manger'], pharmacie: ['Pharmacie Orme', 'Pharmacie du Quai'], mode: ['Fil Rouge', 'Maison Kimura', 'Néo Drap'], bagages: ['Portage & Fils', 'Le Dromadaire'], librairie: ['Papier Vivant', 'L\'Encre Noire'], jeux: ['Pixel Mort', 'Le Grand Dé', 'Toupie'] }; // boutiques de biens
const GILDE = ['epicerie', 'mode', 'librairie', 'epicerie', 'jeux', 'bagages', 'epicerie', 'pharmacie', 'mode'];
export const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
const CORPS = ['Hélion', 'Sato-Brandt', 'Orme Biotech', 'Vantis', 'Cobalt Assurances', 'Nadir Data', 'Lumen & Fils', 'Axone'];
const FIRST = 'Aïcha,Kenji,Mara,Ilan,Noor,Teodor,Yuki,Sacha,Inès,Dae,Lucia,Omar,Freya,Tariq,Mei,Joris,Zoé,Anselme,Priya,Viktor,Salomé,Hiro,Nadia,Pavel,Linh,Bastien,Oksana,Malik,Rosa,Emre,Chiara,Kofi'.split(',');
const LAST = 'Delmas,Tanaka,Okafor,Vasquez,Lindqvist,Haddad,Moreau,Nguyen,Petrov,Sato,Benali,Kowalski,Rossi,Mbaye,Fontaine,Park,Ivanov,Costa,Marchal,Yildiz,Singh,Leroux,Osei,Novak,Arnaud,Kimura,Reyes,Weber,Traoré,Lemaire,Chen,Duval'.split(',');
const JOBS = [[], ['analyste', 'comptable', 'spécialiste réseau', 'juriste', 'vigile'], ['aux fourneaux', 'en salle', 'à la plonge'], ['derrière le bar', 'DJ', 'à la sécurité', 'en salle'], ['à la soudure', 'à la presse', 'mécano', 'chimiste']];

export function rng(a) { const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.etat = () => a | 0; return f; }
export const nodeX = u => (u >> 1) * P + (u & 1 ? H : -H);

// Feux : cycle de 40 s. axis 0 = circulation selon X, 1 = selon Z. Renvoie [vert, secondes écoulées dans la phase]
export function light(i, j, t, axis) {
  let c = (t + (i * 7 + j * 11) % 40) % 40; if (axis) c = (c + 20) % 40;
  return [c < 17, c];
}

// Porte : point au milieu du trottoir, sur un côté d'îlot (0 nord, 1 sud, 2 ouest, 3 est)
export function makeDoor(bx, bz, side, o) {
  const x = side < 2 ? o : side === 2 ? bx * P + H : (bx + 1) * P - H;
  const z = side > 1 ? o : side === 0 ? bz * P + H : (bz + 1) * P - H;
  const u0 = 2 * bx + 1, v0 = 2 * bz + 1;
  const nodes = side === 0 ? [[u0, v0], [u0 + 1, v0]] : side === 1 ? [[u0, v0 + 1], [u0 + 1, v0 + 1]] : side === 2 ? [[u0, v0], [u0, v0 + 1]] : [[u0 + 1, v0], [u0 + 1, v0 + 1]];
  // Voie longeant le trottoir (conduite à droite)
  const [i, j, d] = [[bx, bz, 0], [bx + 1, bz + 1, 2], [bx, bz + 1, 3], [bx + 1, bz, 1]][side];
  const along = (x - i * P) * DX[d] + (z - j * P) * DZ[d];
  return { x, z, side, bx, bz, nodes, seg: segId(i, j, d), p: Math.min(Math.max(along - 8, 1), P - 22) };
}
// Garage : un accès par immeuble, sur une autre rue que la porte d'entrée. pg = abscisse sur la voie qui le longe.
export const FACE = 11.25, RAD = [5.5, 7, 5.5, 5, 9];
function garage(b, sides) {
  const bx = b.door.bx, bz = b.door.bz; let best = null, bc = 1e9; for (const sd of sides) { const hz = sd < 2, c = hz ? b.x : b.z, w = (hz ? b.w : b.d) / 2 - 2.6, df = [b.z - b.d / 2, b.z + b.d / 2, b.x - b.w / 2, b.x + b.w / 2][b.door.side];
    for (let o = c - w; o <= c + w; o += .5) { const D = makeDoor(bx, bz, sd, o), d = D.seg & 3, i = (D.seg >> 2) % (N + 1), j = (D.seg >> 2) / (N + 1) | 0, al = (D.x - i * P) * DX[d] + (D.z - j * P) * DZ[d], p = al - 8; let k = Math.abs(p - 21) * .08 + (sd === b.door.side ? 60 + (Math.abs(o - (hz ? b.door.x : b.door.z)) < 7 ? 200 : 0) : 0); if (p < 12 || p > 30) k += 150 + Math.abs(p - 21); for (const l of [16, 48]) if (Math.abs(al - l) < 2.6) k += 9; if ((b.type === 2 || b.type === 3) && Math.abs(o - df) < (b.sub ? 18.5 : 11.5)) k += 6; if (k < bc) { bc = k; best = { ...D, pg: p, o }; } } } return best;
}
// Stationnement : cinq cases possibles par tronçon, à cheval sur le trottoir. Une case est supprimée devant un garage ou un arrêt de bus.
export const PLAT = 6.58, PITCH = 6.5, CASE0 = 7.6, WALKTO = 1e6; // écart à l'axe ; pas et première case, en abscisse de voie ; gate ≥ WALKTO : rejoint sa voiture
const PKR = 4.5; // rayon du créneau
function makeSlots(B, st) {
  const net = B.filter(b => b.sub === 'caserne' || b.sub === 'hopital'), out = [], gar = new Map(), bus = new Map(), put = (m, k, v) => { m.has(k) || m.set(k, []); m.get(k).push(v); }; for (const b of B) put(gar, b.gar.seg, [b.gar.pg, b.type === 4 ? 10 : 8.2]); for (const q of st) if (q.bus) put(bus, q.door.seg, q.door.p);
  for (let bz = 0; bz < N; bz++) for (let bx = 0; bx < N; bx++) for (let side = 0; side < 4; side++) for (let k = 0; k < 5; k++) {
    const p = CASE0 + k * PITCH, D0 = makeDoor(bx, bz, side, 0), d = D0.seg & 3, i = (D0.seg >> 2) % (N + 1), j = (D0.seg >> 2) / (N + 1) | 0, x = i * P + DX[d] * (8 + p) - DZ[d] * PLAT, z = j * P + DZ[d] * (8 + p) + DX[d] * PLAT;
    if (faceFermee(bx, bz, side) || (gar.get(D0.seg) || []).some(([g, e]) => Math.abs(g - p) < e) || (bus.get(D0.seg) || []).some(g => Math.abs(g - p) < 11.5) || Math.abs(x - OX + 25.5) < 3 && Math.abs(z - OZ) < 7 || net.some(b => b.door.seg === D0.seg && Math.abs(side < 2 ? x - (b.sub === 'caserne' ? b.x : b.door.x) : z - (b.sub === 'caserne' ? b.z : b.door.z)) < (b.sub === 'caserne' ? (side < 2 ? b.w : b.d) / 2 + 3.2 : 9))) continue; // rien devant une caserne ni devant les urgences
    out.push({ id: out.length, seg: D0.seg, k, p, x, z, h: Math.atan2(DX[d], DZ[d]), door: makeDoor(bx, bz, side, side < 2 ? x : z) });
  } return out;
}
export const segId = (i, j, d) => (j * (N + 1) + i) * 4 + d;
export const SEGL = P - 20;

export function buildCity(seed) {
  const R = rng(seed), B = [], zone = [], Z = VILLE.zone, mi = (N - 1) / 2;
  for (let bz = 0; bz < N; bz++) for (let bx = 0; bx < N; bx++) {
    const dx = bx - mi, dz = bz - mi, d = Math.hypot(dx, dz);
    let z = 2;
    if (d < Z.r[0]) z = 0; else if (d < Z.r[1]) z = 1; else if (dx > Z.f[0] && dz > Z.f[1]) z = 3; else if (dx < Z.b[0] && dz > Z.b[1]) z = 4; else if (R() < 0.12) z = 1;
    const us = usage(bx, bz); if (us === 'pavillons') z = 2; if (us === 'commerces') z = 1; if (us === 'friche') z = bx ? 3 : 4; zone.push(z); if (us === 'parc' || us === 'friche') continue;
    if (us === 'pavillons') { // dix maisons autour d'un jardin commun
      const x0 = bx * P + 11, z0 = bz * P + 11, rang = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1]].map(([a, s]) => [x0 + 5.25 + a * 10.5, s ? z0 + 36 : z0 + 6, 10.1, 12, s]); rang.push([x0 + 6, z0 + 21, 12, 13, 2], [x0 + 36, z0 + 21, 12, 13, 3]);
      rang.forEach(([x, zc, w, d, s], q) => { const S = q < 8 ? [s, ...(q % 4 === 0 ? [2] : q % 4 === 3 ? [3] : [])] : [s], O = S.filter(s => !faceFermee(bx, bz, s)); if (!O.length) return; const sd = O[0], h = 5.4 + R() * 2.6; B.push({ id: B.length, sides: O, x, z: zc, w, d, h, type: 0, maison: 1, zone: z, block: bz * N + bx, name: `Maison ${q + 1}, ${String.fromCharCode(65 + bx)}${bz + 1}`, seed: R(), door: makeDoor(bx, bz, sd, (sd < 2 ? x : zc) + 3.1), vol: w * d * h }); }); continue;
    }
    if (bx === PLAZA[0] && bz === PLAZA[1]) continue;
    const x0 = bx * P + 11, z0 = bz * P + 11, W = P - 22, r = R();
    let lots;
    if (r < VILLE.lots[z][0]) lots = [[0, 0, 1, 1, [0, 1, 2, 3]]];
    else if (r < VILLE.lots[z][1]) lots = R() < 0.5 ? [[0, 0, .5, 1, [2, 0, 1]], [.5, 0, .5, 1, [3, 0, 1]]] : [[0, 0, 1, .5, [0, 2, 3]], [0, .5, 1, .5, [1, 2, 3]]];
    else lots = [[0, 0, .5, .5, [0, 2]], [.5, 0, .5, .5, [0, 3]], [0, .5, .5, .5, [1, 2]], [.5, .5, .5, .5, [1, 3]]];
    if (us === 'ecole') lots = [[0, 0, 1, .46, [0, 2, 3]]]; if (us === 'commerces') lots = [[0, 0, .5, .5, [0, 2]], [.5, 0, .5, .5, [0, 3]], [0, .5, .5, .5, [1, 2]], [.5, .5, .5, .5, [1, 3]]];
    for (const [a, b, w, dd, sides0] of lots) {
      const sides = sides0.filter(s => !faceFermee(bx, bz, s));
      const q = R();
      const type = us === 'ecole' ? 1 : us === 'commerces' ? q < VILLE.galerie ? 2 : 3 : VILLE.types[z].find(t => q < t[0])[1];
      const [h0, h1] = VILLE.H[z];
      let h = h0 + (h1 - h0) * R() ** VILLE.exposant; if (type > 1 && type < 4 && z !== 1) h *= VILLE.bas[0]; if (us === 'ecole') h = 11.4; if (us === 'commerces') h = VILLE.bas[1] + R() * VILLE.bas[2]; const dep = type === 4 && R() < .4; if (dep) h = 8 + R() * 3;
      const x = x0 + (a + w / 2) * W, zc = z0 + (b + dd / 2) * W, m = a || w < 1 ? .5 : 0;
      const side = sides[R() * sides.length | 0], ww = w * W - m, wd = dd * W - m;
      const name = us === 'ecole' ? ECOLES[B.filter(b => b.sub === 'ecole').length] : dep ? `Entrepôt ${CORPS[R() * 8 | 0]}` : type === 2 ? SHOPS[R() * 16 | 0] : type === 3 ? BARS[R() * 16 | 0] : type === 1 ? 'Tour ' + CORPS[R() * 8 | 0] : type === 4 ? 'Usine ' + CORPS[R() * 8 | 0] : 'Bloc ' + String.fromCharCode(65 + bx) + (bz + 1) + '-' + (B.length % 9 + 1);
      B.push({ id: B.length, sides, x, z: zc, w: ww, d: wd, h, type, zone: z, block: bz * N + bx, name, seed: R(), door: makeDoor(bx, bz, side, side < 2 ? x : zc), vol: ww * wd * h, ...(us === 'ecole' ? { sub: 'ecole' } : us === 'commerces' && type === 2 ? { gal: 1 } : {}) });
    }
  }
  if (!VILLE.origine) complete(B, zone);
  // Boutiques de biens : l'essentiel des galeries, et un commerce sur cinq ailleurs
  { let q = 0, k = 0; const nb = {}; for (const b of B) if (b.type === 2) { const ici = b.gal ? k++ % 6 < 5 : q++ % 7 === 3; delete b.gal; if (!ici) continue; const s = GILDE[Object.keys(nb).reduce((a, n) => a + nb[n], 0) % GILDE.length]; nb[s] = (nb[s] || 0) + 1; b.sub = s; b.name = GOODS[s][(nb[s] - 1) % GOODS[s].length]; } }
  // Sorties : bars, cinémas et théâtres ; services : cliniques, postes de la Garde, taxis, dépôts
  { let q = 0; for (const b of B) if (b.type === 2 && !b.sub && (b.zone === 2 || b.zone === 4) && q++ % 8 === 2) b.type = 3; for (const b of B) if (b.type === 3) b.name = BARS[b.seed * 997 % 11 | 0];
    const C = { x: VILLE.scene[0], z: VILLE.scene[1] }, D = (b, c) => Math.hypot(b.x - c.x, b.z - c.z), got = [], L = B.filter(b => b.type === 3 && b.h > 11).sort((a, b) => D(a, C) - D(b, C)); for (const [sub, n0, n] of VILLE.spectacles) for (let k = 0; k < n; k++) { const b = L.find(b => !b.sub && got.every(g => D(g, b) > 130)) || L.find(b => !b.sub); if (!b) break; b.sub = sub; b.name = BARS[n0 + k]; got.push(b); }
    const T = B.filter(b => b.type === 1), pick = (x, z, sub, name) => { const b = T.filter(b => !b.sub).sort((a, b) => D(a, { x, z }) - D(b, { x, z }))[0]; b.sub = sub; b.name = name; }; for (const s of VILLE.services) pick(...s); }
  services(B); if (!VILLE.origine) fiefs(B);
  // Lieux de plein air : une entrée sur le trottoir, un parking souterrain, et des gens dedans
  PARCS.forEach((p, i) => { const [bx, bz, s, o] = p.porte; B.push({ id: B.length, sides: [s], x: p.x, z: p.z, w: p.w, d: p.d, h: .2, type: PARC, sub: 'parc', plein: i, zone: zone[bz * N + bx], block: bz * N + bx, name: p.n, seed: .5, door: makeDoor(bx, bz, s, o * P), vol: 0 }); });
  RUES.forEach((r, i) => { const bx = r.v ? r.i - 1 : r.i, bz = r.v ? r.j : r.j - 1, s = r.v ? 0 : 2, D = makeDoor(bx, bz, s, r.v ? r.x - 12 : r.z - 12); B.push({ id: B.length, sides: [s], x: r.x, z: r.z, w: r.w, d: r.d, h: .2, type: PARC, sub: 'rue', plein: i, zone: 2, block: bz * N + bx, name: r.n, seed: .5, door: D, vol: 0 }); });
  B.push({ id: B.length, sides: [1], x: NOEL.x, z: NOEL.z, w: 46, d: 46, h: .2, type: PARC, sub: 'noel', plein: 0, zone: zone[PLAZA[1] * N + PLAZA[0]], block: PLAZA[1] * N + PLAZA[0], name: 'Marché de Noël', seed: .5, door: makeDoor(PLAZA[0], PLAZA[1], 1, NOEL.x), vol: 0 });
  { const b = batiment(seed, zone); if (b) B.push({ id: B.length, ...b }); } // le spaceport, au bord de la ville : toujours en dernier
  for (const b of B) { if (b.sub === 'port') continue; if (b.type === PARC) { const [bx, bz, s, o] = b.sub === 'parc' ? PARCS[b.plein].porte : [b.door.bx, b.door.bz, b.door.side, 0], hz = s < 2, c = b.sub === 'parc' ? (hz ? bx : bz) * P + 21 : 0; if (c) b.gar = { ...makeDoor(bx, bz, s, Math.abs(c - o * P) < 9 ? c + 22 : c) }; else b.gar = { ...b.door }; { const D = b.gar, d = D.seg & 3, i = (D.seg >> 2) % (N + 1), j = (D.seg >> 2) / (N + 1) | 0; b.gar.pg = Math.max(9, Math.min(P - 22, (D.x - i * P) * DX[d] + (D.z - j * P) * DZ[d] - 8)); b.gar.o = hz ? D.x : D.z; } b.fd = [b.door.x, b.door.z]; continue; } b.gar = garage(b, b.sub === 'caserne' ? [b.door.side] : b.sides); if (b.maison && b.gar.side === b.door.side) { // garage et entrée sur la même façade : le garage garde sa place, puis viennent l'entrée et la fenêtre
      const hz = b.door.side < 2, c = hz ? b.x : b.z, u = (hz ? b.gar.x : b.gar.z) - c, q = Math.sign(u) || 1, e = Math.abs(u) - 3.7; b.door = makeDoor(b.door.bx, b.door.bz, b.door.side, c + q * e); b.fen = q * (e - 2.25); }
    const n = [[0, 1], [0, -1], [1, 0], [-1, 0]][b.door.side]; b.fd = [b.door.x + n[0] * 2.4, b.door.z + n[1] * 2.4]; }
  // Tram : trois lignes fermées à sens unique
  // Un arrêt se pose au milieu de l'îlot, ou un peu plus loin : jamais devant une entrée ni un garage (entrees.js). Une station de tram regarde les deux trottoirs : elle a un ascenseur de chaque côté
  const EN = entrees(B), st = [], add = (name, bx, bz, side, genre) => {
    const bus = genre === 'bus', [a, b] = bus ? ABRI : CAGE, hz = side < 2, place = (bx, bz) => { // la meilleure place de ce côté d'îlot, et ce qui y gêne encore
      const u = (hz ? bx : bz) * P + P / 2, vis = [[bx, bz - 1, 1], [bx, bz + 1, 0], [bx - 1, bz, 3], [bx + 1, bz, 2]][side], faces = bus ? [[bx, bz, side]] : [[bx, bz, side], vis], d = EN.ecart(faces.map(f => [...f, u + a, u + b]), bus ? 13 : 17, d => bus || quaiDroit(genre, u + d));
      return { bx, bz, u: u + d, faces, g: Math.max(...faces.map(f => EN.gene(...f, u + d + a, u + d + b))) }; };
    let o = place(bx, bz); if (bus && o.g > .5) for (const k of [1, -1]) { const x = bx + (hz ? k : 0), z = bz + (hz ? 0 : k); if (x < 0 || z < 0 || x >= N || z >= N || faceFermee(x, z, side)) continue; const v = place(x, z); if (v.g < o.g) o = v; } // toute la façade est prise (une caserne) : l'îlot voisin, dans la même rue
    for (const [x, z, s] of o.faces) EN.met({ bx: x, bz: z, side: s }, o.u + (a + b) / 2, (b - a) / 2); st.push({ id: st.length, name, door: makeDoor(o.bx, o.bz, side, o.u) }); return st.length - 1; };
  const TR = VILLE.tram, [r0, r1] = TR?.boucle || [], quaiDroit = (g, u) => g === 'boucle' ? u > r0 * P + 30 && u < r1 * P - 30 : u > .2 * P + 16 && u < (N - .2) * P - 16; // un quai de 26 m tient sur une ligne droite
  const A = (TR?.arrets || []).map(s => add(...s, 'boucle')), Bq = (TR?.travers || []).map(s => add(...s, 'travers'));
  const rect = (a, b, o) => { const p = [], lo = a * P - o, hi = b * P + o, r = 16; for (const [cx, cz, s] of [[hi - r, lo + r, -1], [hi - r, hi - r, 0], [lo + r, hi - r, 1], [lo + r, lo + r, 2]]) for (let k = 0; k <= 8; k++) { const an = (s + k / 8) * Math.PI / 2; p.push([cx + r * Math.cos(an), cz + r * Math.sin(an)]); } return p; };
  const stad = () => { const p = [], z = TR.rue * P, r = 1.8; for (const [cx, s] of [[(N - .2) * P, -1], [.2 * P, 1]]) for (let k = 0; k <= 8; k++) { const an = (s + k / 4) * Math.PI / 2; p.push([cx + r * Math.cos(an), z + r * Math.sin(an)]); } return p; };
  const line = (name, pts, y, ids, both) => {
    const L = { name, y, pts: [...pts, pts[0]], cum: [0], stops: [] };
    for (let k = 1; k < L.pts.length; k++) L.cum.push(L.cum[k - 1] + Math.hypot(L.pts[k][0] - L.pts[k - 1][0], L.pts[k][1] - L.pts[k - 1][1]));
    L.len = L.cum[L.cum.length - 1];
    for (const s of ids) {
      const D = st[s].door, X = D.side < 2 ? D.x : Math.round(D.x / P) * P, Z = D.side < 2 ? Math.round(D.z / P) * P : D.z, near = [];
      for (let k = 1; k < L.pts.length; k++) { const [ax, az] = L.pts[k - 1], [bx, bz] = L.pts[k], l = L.cum[k] - L.cum[k - 1]; if (l < 1) continue; const t = ((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / l; if (t >= 0 && t <= l) { const q = Math.hypot(ax + (bx - ax) * t / l - X, az + (bz - az) * t / l - Z); if (q < 3) near.push(L.cum[k - 1] + t); } }
      for (const q of both ? near : near.slice(0, 1)) L.stops.push({ st: s, s: q });
    }
    L.stops.sort((a, b) => a.s - b.s); return L;
  };
  const lines = TR ? [line('Boucle horaire', rect(r0, r1, -1.8), 9, A), line('Boucle inverse', rect(r0, r1, 1.8).reverse(), 9, A), line('Transversale', stad(), 15, Bq, true)] : [];
  // Bus : des lignes en boucle sur la voirie, mêmes files d'attente que le tram
  const stop = (name, bx, bz, side) => { const k = add(name, bx, bz, side, 'bus'); st[k].bus = true; return k; };
  const bus = (name, ids) => { const L = { name, y: 0, bus: true, pts: ids.map(i => [st[i].door.x, st[i].door.z]), cum: [0], stops: [], len: 0 }; ids.forEach((id, i) => { L.stops.push({ st: id, s: L.len }); const a = st[id].door, b = st[ids[(i + 1) % ids.length]].door; L.len += Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + 40; }); return L; };
  VILLE.bus.forEach((L, i) => lines.push(bus('Bus ' + (i + 1), L.map(s => stop(...s)))));
  for (const L of lines) { const n = L.stops.length; L.stops.forEach((o, j) => { // quai desservi, terminus ou direction annoncée, durée estimée depuis l'arrêt précédent
    const D = st[o.st].door, hz = D.side < 2, prev = L.stops[(j + n - 1) % n], d = (o.s - prev.s + L.len) % L.len; if (!L.bus) { const [x, z] = linePos(L, o.s), cx = hz ? D.x : Math.round(D.x / P) * P, cz = hz ? Math.round(D.z / P) * P : D.z, q = Math.sign(hz ? z - cz : x - cx) || 1; o.pf = { x: hz ? cx : cx + q * 5.2, z: hz ? cz + q * 5.2 : cz, hz, q, y: L.y + .05 }; }
    let to = (j + (n >> 1)) % n; for (let k = 1; k < n; k++) { const e = L.stops[(j + k) % n].st; if (st[e].name.startsWith('Terminus') && e !== o.st) { to = (j + k) % n; break; } } o.to = L.stops[to].st; o.leg = L.bus ? d / 3.6 + 16 : d / 13 + 9; }); }
  const slots = makeSlots(B, st);
  const home = B.filter(b => b.type === 0 && !b.maison).sort((a, b) => Math.hypot(a.x - OX, a.z - OZ) - Math.hypot(b.x - OX, b.z - OZ))[0].id; foyer.id = home;
  return { seed, B, zone, stations: st, lines, home, slots };
}
// Une petite ville, ou une ambiance qui change les usages : chaque quartier garde de quoi loger sa faction, et la ville ses bureaux, ses usines, ses commerces et ses bars
function complete(B, zone) {
  const S = VILLE, tours = S.services.length + S.hopitaux.length + 2, change = (b, t) => { const v = b.type; b.type = t; b.name = t === 1 ? 'Tour ' + CORPS[b.seed * 8 | 0] : t === 2 ? SHOPS[b.seed * 16 | 0] : t === 3 ? BARS[b.seed * 11 | 0] : t === 4 ? 'Usine ' + CORPS[b.seed * 8 | 0] : b.name; return v; }, libre = b => !b.maison && !b.sub && !b.gal;
  const assure = (t, n, Z, de) => { let k = B.filter(b => b.type === t && libre(b)).length; const L = B.filter(b => libre(b) && de.includes(b.type)).sort((a, b) => Z.indexOf(b.zone) - Z.indexOf(a.zone) || b.vol - a.vol); for (const b of L) { if (k >= n) break; change(b, t); k++; } };
  assure(1, tours, [2, 1, 0], [0]); assure(4, S.mini[0], [4, 3], [0, 2]); assure(2, S.mini[1], [4, 2, 0, 1], [0]); assure(3, S.mini[2], [4, 2, 0, 1], [0]);
  { const F = B.filter(b => b.type === 4).sort((a, b) => a.h - b.h), n = F.filter(b => /^Entrep/.test(b.name)).length; if (!n && F[0]) F[0].name = F[0].name.replace('Usine', 'Entrepôt'); F.filter(b => /^Entrep/.test(b.name)).slice(1).slice(0, Math.max(0, 4 - F.length + n)).forEach(b => { b.name = b.name.replace('Entrepôt', 'Usine'); }); } // un entrepôt, et de quoi manger et boire
  for (let z = 0; z < 5; z++) { const L = B.filter(b => b.zone === z && libre(b)), k = L.filter(b => b.type).length; if (k < 2) L.filter(b => !b.type).sort((a, b) => b.vol - a.vol).slice(0, 2 - k).forEach(b => change(b, z === 0 ? 1 : z === 3 ? 4 : 2)); }
}
function fiefs(B) { // chaque faction a besoin d'un immeuble à elle dans son quartier
  for (let z = 0; z < 5; z++) { const L = B.filter(b => b.zone === z && b.vol && !b.maison); if (L.some(b => b.type && !b.sub)) continue; const b = L.filter(b => !b.type).sort((a, b) => b.vol - a.vol)[0] || L.find(b => VEND[b.sub]) || B.filter(b => !b.type && !b.maison).sort((a, b) => b.vol - a.vol)[0]; if (!b) continue; delete b.sub; b.zone = z; if (!b.type) b.type = 2; b.name = b.type === 1 ? 'Tour ' + CORPS[b.seed * 8 | 0] : SHOPS[b.seed * 16 | 0]; }
}
export function linePos(L, s) {
  s = ((s % L.len) + L.len) % L.len; let a = 0, b = L.cum.length - 1;
  while (b - a > 1) { const m = a + b >> 1; if (L.cum[m] <= s) a = m; else b = m; }
  const l = L.cum[b] - L.cum[a] || 1, f = (s - L.cum[a]) / l, A = L.pts[a], B = L.pts[b];
  return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, Math.atan2(B[0] - A[0], B[1] - A[1])];
}

export const ACT = ['Dort', 'Chez soi', 'Travaille', 'Mange', 'Sort'];
const IN = 0, WALK = 1, WAIT = 2, RIDE = 3, CAR = 4, FLY = 5, DOWN = 6; // DOWN : renversé, au sol
export const ME = -2;

const CAGES = new WeakMap(), COL = new WeakMap();
export class Sim {
  constructor(seed = CHOIX.graine, pop = REF) {
    this.city = buildCity(seed); this.pop = pop; this.R = rng(seed + pop); this.t = 12 * 60 * SPM;
    const n = pop, F = () => new Float32Array(n), U = () => new Uint8Array(n), I = () => new Int32Array(n);
    Object.assign(this, { home: I(), work: I(), loc: I(), dest: I(), cls: U(), age: U(), shift: F(), act: U(), next: U(), st: U(), hunger: F(), energy: F(), fun: F(), money: F(), until: F(), last: F(), x: F(), z: F(), tx: F(), tz: F(), u: I(), v: I(), gu: I(), gv: I(), leg: U(), gate: I(), cross: I(), friend: I(), ox: F(), oz: F(), trip: I(), halt: F(), vt: U(), vb: I(), md: U(), sp: F(), meals: U() });
    this.cars = []; this.fly = []; this.seg = Array.from({ length: NSEG * 2 }, () => []); this.xc = new Uint16Array(NSEG); this.nk = [0, 0, 0, 0, 0]; this.sky = new Climate(48.86, 285, 8, rng(seed + 41));
    this.events = []; this.walkers = []; this.nid = 1; this.me = { x: -1e4, z: -1e4 }; this.obs = []; this.obh = []; this.follow = -1; this.downs = []; this.xl = new Map(); this.hurt = 0; this.acc = 0; this.mv = null;
    this.pow = new Uint8Array(N * N).fill(1); this.powOut = 0; this.rain = 0; this.stats = null; this.done = { walk: 0, metro: 0, car: 0, fly: 0, freight: 0 };
    const { B, lines } = this.city, R = this.R; lines.forEach(L => L.wait = L.stops.map(() => []));
    for (const b of B) { if (b.sub === 'noel') { Object.assign(b, { stock: 0, raw: 0, trash: 0, price: 9, occ: 0, awake: 0, jobs: 0, res: 0, due: false, caisse: 0 }); this.noelB = b; continue; } if (b.sub === 'port') { Object.assign(b, { stock: 0, raw: 0, trash: 0, price: 9, occ: 0, awake: 0, jobs: 0, res: 0, due: false }); this.portB = b; continue; } b.stock = b.type === 4 ? 1200 : 200 + R() * 300; b.raw = 900; b.trash = R() * 60; if (b.type === 0) b.stock = 40 + R() * 90; b.price = 9; b.occ = 0; b.awake = 0; b.jobs = 0; b.res = 0; b.due = false; }
    // Logements et emplois
    const homes = B.filter(b => b.type === 0), hv = homes.reduce((s, b) => s + b.vol, 0); let k = 0, acc = 0;
    const order = new Int32Array(n); homes.forEach((b, q) => { acc += b.vol; const end = q === homes.length - 1 ? n : Math.round(n * acc / hv); for (; k < end; k++) { order[k] = b.id; b.res++; } });
    const ws = [0, 1, 5, 6, 4], wp = B.filter(b => b.type && b.type !== PARC && b.sub !== 'ecole'), ecoles = B.filter(b => b.sub === 'ecole'), wv = wp.reduce((s, b) => s + Math.sqrt(b.vol) * ws[b.type], 0);
    for (const b of wp) b.cap = Math.max(2, Math.round(n * VILLE.postes * Math.sqrt(b.vol) * ws[b.type] / wv * (FIL[b.fil]?.w || 1))); for (const b of wp) if (b.sub === 'hopital' || b.sub === 'caserne') b.cap = Math.round(n / REF * VILLE.equipes[b.sub === 'caserne' ? 1 : 0]);
    for (let c = 0; c < n; c++) {
      const h = this.home[c] = order[c], hb = B[h], r = R(); this.age[c] = R() < .16 ? 5 + R() * 13 : 18 + 62 * R() ** 1.3;
      this.cls[c] = [r < .6 ? 2 : 1, r < .15 ? 2 : r < .75 ? 1 : 0, r < .06 ? 2 : r < .7 ? 1 : 0, r < .5 ? 1 : 0, r < .15 ? 1 : 0][hb.zone];
      this.work[c] = -1; const enf = this.age[c] < 18; if (enf) this.work[c] = ecoles.reduce((a, b) => Math.hypot(a.x - hb.x, a.z - hb.z) < Math.hypot(b.x - hb.x, b.z - hb.z) ? a : b).id;
      else if (this.age[c] < 68) { if (c % 97 === 5) this.work[c] = ecoles[c % ecoles.length].id; else { let best = 1e9; for (let q = 0; q < 14; q++) { const b = wp[R() * wp.length | 0]; if (b.jobs >= b.cap) continue; const d = Math.abs(b.door.x - hb.door.x) + Math.abs(b.door.z - hb.door.z); if (d < best) { best = d; this.work[c] = b.id; } if (q > 4 && best < 260) break; } if (this.work[c] >= 0) B[this.work[c]].jobs++; } }
      const wt = this.work[c] < 0 ? 0 : B[this.work[c]].type, q = R();
      this.shift[c] = (wt === 1 ? 7.5 + R() * 2.5 : wt === 3 ? (q < .8 ? 15.5 + R() * 3 : 8 + R() * 2) : q < .5 ? 5.5 + R() * 3 : q < .82 ? 13 + R() * 2.5 : 21 + R() * 2);
      if (wt === 1 && (B[this.work[c]].sub === 'hopital' || B[this.work[c]].sub === 'caserne')) this.shift[c] = this.horaire(B[this.work[c]]);
      if (enf || this.work[c] >= 0 && B[this.work[c]].sub === 'ecole') this.shift[c] = enf ? 7.5 + R() * .45 : 7.4; this.hunger[c] = R() * .6; this.energy[c] = .4 + R() * .6; this.fun[c] = .2 + R() * .8; this.money[c] = [60, 260, 1500][this.cls[c]] * (.4 + R() * 1.6);
      this.friend[c] = Math.min(n - 1, Math.max(0, c + (R() < .7 ? Math.round((R() - .5) * 120) : (R() * n | 0) - c)));
      this.ox[c] = (R() - .5) * 2.4; this.oz[c] = (R() - .5) * 2.4; this.sp[c] = 1.6 + R() * .7;
      const on = this.onShift(c); this.loc[c] = on ? this.work[c] : h; this.act[c] = on ? 2 : 1; B[this.loc[c]].occ++;
      this.until[c] = this.t + R() * 60; this.last[c] = this.t; this.dest[c] = -1; this.cross[c] = -1; this.gate[c] = -1;
    }
    for (let c = 0; c < n; c++) { const k = this.cls[c], q = R() / Math.min(1, REF / n); this.vt[c] = k === 2 && q < .30 ? VILLE.aero ? 3 : 1 : q < [.05, .24, .85][k] ? 1 : this.age[c] < 45 && k < 2 && q > .30 && q < .395 ? 2 : 0; if (this.age[c] < 18) this.vt[c] = 0; this.vb[c] = this.loc[c]; } this.prom = new Float32Array(n).fill(-1e6); // dernière sortie du chien // véhicule personnel : 1 voiture, 2 moto, 3 navette ; vb = immeuble où il est garé
    this.ps = new Int32Array(this.city.slots.length).fill(-1); this.pr = new Uint8Array(this.ps.length); this.vs = new Int32Array(n).fill(-1); this.pq = []; this.sw = new Map(); this.pstat = { in: 0, out: 0, no: 0 }; // ps : propriétaire de la voiture garée sur chaque case ; pr : case promise ; vs : case de chaque habitant
    for (let c = 0; c < n; c++) if (this.vt[c] === 1) { const b = B[this.loc[c]], q = this.findSlot(b); if (q >= 0) { this.ps[q] = c; this.vs[c] = q; } }
    this.gq = []; this.comm = [0, 0, 0, 0, 0, 0]; this.commY = null; const by = s => B.filter(b => b.sub === s); this.clinics = by('clinic'); this.posts = by('post'); this.cabs = by('cab');
    // Table de routage des véhicules : prochaine direction par (voie cible, voie courante)
    const S = NSEG; this.route = new Int8Array(S * S).fill(-1); const okSeg = s => { const i = (s >> 2) % (N + 1), j = (s >> 2) / (N + 1) | 0, d = s & 3; if (segFerme(i, j, d)) return false; const a = i + DX[d], b = j + DZ[d]; return a >= 0 && a <= N && b >= 0 && b <= N; };
    for (let t = 0; t < S; t++) if (okSeg(t)) {
      const seen = new Uint8Array(S), ds = new Int16Array(S).fill(999); seen[t] = 1; ds[t] = 0; let fr = [t], dd = 0;
      while (fr.length) { dd++; const nx = []; for (const s of fr) { const i = (s >> 2) % (N + 1), j = (s >> 2) / (N + 1) | 0, d = s & 3; for (let q = 0; q < 4; q++) { const e = (q + t) % 4; if ((e + 2) % 4 === d) continue; const a = i - DX[e], b = j - DZ[e]; if (a < 0 || a > N || b < 0 || b > N) continue; const p = segId(a, b, e); if (!seen[p] && !segFerme(a, b, e)) { seen[p] = 1; ds[p] = dd; this.route[t * S + p] = d; nx.push(p); } } } fr = nx; }
      { const i = (t >> 2) % (N + 1) + DX[t & 3], j = ((t >> 2) / (N + 1) | 0) + DZ[t & 3]; let bd = 999; for (let e = 0; e < 4; e++) { if ((e + 2) % 4 === (t & 3)) continue; const q = segId(i, j, e); if (i + DX[e] >= 0 && i + DX[e] <= N && j + DZ[e] >= 0 && j + DZ[e] <= N && ds[q] < bd) { bd = ds[q]; this.route[t * S + t] = e; } } } // destination déjà dépassée : faire le tour
    }
    this.reseau();
    this.gates = VILLE.gates.map(([x, z]) => B.filter(b => b.type !== 0 && b.type !== PARC && !b.sub).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]); this.depot = B.filter(b => b.type === 4).sort((a, b) => Math.hypot(a.x - VILLE.depot[0], a.z - VILLE.depot[1]) - Math.hypot(b.x - VILLE.depot[0], b.z - VILLE.depot[1]))[0]; // terminaux de fret et dépôt de bus
    this.buses = []; this.trains = []; lines.forEach((L, l) => { L.id = l; L.wait = L.stops.map(() => []); if (L.bus) { for (let q = 0; q < VILLE.busN; q++) this.buses.push({ l, at: Math.floor(q * L.stops.length / VILLE.busN), car: null, pax: [], dwell: 3 }); return; } const m = VILLE.tram.rames[l]; for (let q = 0; q < m; q++) { const s = L.len * q / m; let nx = L.stops.findIndex(o => o.s > s); if (nx < 0) nx = 0; this.trains.push({ id: this.trains.length, l, s, v: 0, dwell: 0, nx, pax: [] }); } });
    this.fac = new Factions(this.city, rng(seed + 77)); this.capacity = 0; this.initVie(); this.initIndustrie(); this.initSecours(); this.ronde(true); this.initDrones(); this.initAeros(); this.initCiel(); this.initPort(); this.second();
  }
  hour() { return this.t / SPM / 60 % 24; }
  onShift(c, m = 0) { if (this.work[c] < 0) return false; const h = (this.hour() + m - this.shift[c] + 24) % 24; return h < 8.5; }
  emit(k, d) { this.events.push({ k, ...d }); }
  name(c) { return FIRST[(c * 7 + (c >> 5)) % 32] + ' ' + LAST[(c * 13 + (c >> 3)) % 32]; }
  tick(c) { // évolution des besoins depuis le dernier passage
    const h = (this.t - this.last[c]) / SPM / 60; this.last[c] = this.t; if (h <= 0) return;
    const a = this.st[c] ? 9 : this.act[c];
    this.hunger[c] = Math.min(1, this.hunger[c] + h * (a === 0 ? .04 : .1));
    this.energy[c] = a === 0 ? Math.min(1, this.energy[c] + h * .14) : Math.max(0, this.energy[c] - h * .055);
    this.fun[c] = a === 4 ? Math.min(1, this.fun[c] + h * .45) : Math.max(0, this.fun[c] - h * .035);
    if (a === 2 && this.age[c] >= 18 || a === 9 && this.st[c] === MIS) this.money[c] += h * [9, 17, 60][this.cls[c]];
    this.soif[c] = Math.min(1, this.soif[c] + h * (a === 0 ? .045 : .13) * (1 + .05 * Math.max(0, this.sky.T - 23)));
  }
  near(type, x, z, ok) { let b = null, bd = 1e9; for (const q of this.city.B) if (q.type === type && !q.al && this.pow[q.block] && (!ok || ok(q))) { const d = (Math.abs(q.door.x - x) + Math.abs(q.door.z - z)) * (.7 + this.R() * .8) * (type < 4 && this.annonce(q.id, x, z) ? .7 : 1); if (d < bd) { bd = d; b = q; } } return b; }
  think(c) {
    this.tick(c); const B = this.city.B, R = this.R, t = this.t, loc = this.loc[c], here = B[loc], min = m => this.until[c] = t + m * SPM * (.7 + R() * .6), but = this.but[c]; if (but === BUT.MALADE || but === BUT.CAMPAGNE && this.cp?.G.has(c)) { this.until[c] = t + 60; return; } if (but === BUT.VOYAGE) return this.penseVoyage(c); if (but) { this.but[c] = 0; if (but === BUT.ENTRETIEN) this.repond(c, here); if (but === BUT.SOIGNE) { this.energy[c] = Math.max(this.energy[c], .8); return this.go(c, this.home[c], 1); } }
    if (this.act[c] === 0 && this.energy[c] < .95 && !(this.onShift(c) && this.energy[c] > .45)) return min(30);
    if ((this.age[c] < 18 || loc === this.noelB?.id || loc === this.portB?.id) && loc === this.work[c] && this.hunger[c] > .4) this.hunger[c] = .05; // cantine ; au marché et au spaceport, on mange sur place
    const he = this.hour(), bu = this.boit(c, here); if (this.panier[c] && loc !== this.home[c]) return this.go(c, this.home[c], 1); // les courses d'abord à la maison
    if (!bu && this.soif[c] > .72 && this.vaBoire(c, here)) return;
    if (this.onShift(c) && this.energy[c] > .12 && this.hunger[c] < .72) { if (loc === this.work[c]) { this.act[c] = 2; return min(25); } if (this.pow[B[this.work[c]].block]) return this.go(c, this.work[c], 2); }
    if (this.hunger[c] > .55) {
      const f = this.foy[c]; if (loc === this.home[c] && (this.meals[c] % 3 !== 1 || this.money[c] < 14) && this.prov[f] >= 1) { this.prov[f]--; this.hunger[c] = .05; this.meals[c]++; this.act[c] = 1; return min(30); }
      if (this.prov[f] < 1 && this.courses(c, here, he)) return; const s = this.near(2, here.door.x, here.door.z, q => !q.sub && q.stock > 2 && q.price <= this.money[c]);
      if (s) return this.go(c, s.id, 3);
    }
    if (this.courses(c, here, he)) return; if (this.cherche(c, here, he)) return;
    const h = he, enf = this.age[c] < 18, beau = this.sky.rain < .12 && this.sky.snow < .3 && this.sky.storm < .2 && this.sky.T > -4;
    if (this.chien(c) && !this.onShift(c) && beau && (h > 6.5 && h < 9 || h > 17 && h < 22) && t - this.prom[c] > 7 * 60 * SPM && loc === this.home[c]) { const p = this.near(PARC, here.door.x, here.door.z, q => q.sub === 'parc'); if (p) { this.prom[c] = t; return this.go(c, p.id, 4); } } // le chien n'attend pas
    if (enf && (h > 20.6 || h < 6.6)) { if (loc !== this.home[c]) return this.go(c, this.home[c], 0); this.act[c] = 0; return min(40); }
    if (enf) { if (h > 15.5 && h < 19.6 && this.fun[c] < .8 && !this.onShift(c, .6)) { if (here.type === PARC) { this.act[c] = 4; return min(30); } const p = beau && R() < .75 ? this.near(PARC, here.door.x, here.door.z, q => q.sub === 'rue' ? Math.abs(q.door.x - here.door.x) + Math.abs(q.door.z - here.door.z) < 170 : q.sub === 'noel' ? this.noelOuvert() : q.sub !== 'port') : R() < .3 ? this.near(2, here.door.x, here.door.z, q => q.sub === 'jeux' || q.sub === 'librairie') : null; if (p) return this.go(c, p.id, 4); } if (loc !== this.home[c]) return this.go(c, this.home[c], 1); this.act[c] = 1; return min(25); }
    const tired = this.energy[c] < .3 || (this.energy[c] < .62 && (h > 23 || h < 6) && !this.onShift(c, 3));
    if (tired) { if (loc === this.home[c]) { this.act[c] = 0; return min(40); } return this.go(c, this.home[c], 0); }
    if (this.fun[c] < .8 && this.money[c] > 15 && !this.onShift(c, 1.2) && loc !== this.noelB?.id && this.noelOuvert() && R() < (h > 15.5 ? .34 : .16) * (Math.abs(here.door.x - OX) + Math.abs(here.door.z - OZ - 23) < 380 ? 1 : .2)) return this.go(c, this.noelB.id, 4); // le marché de Noël attire toute la ville
    if (this.fun[c] < .55 && this.money[c] > 25 && !this.onShift(c, 1.5) && R() < .6 - .35 * this.sky.storm - .25 * this.sky.snow) {
      if (beau && h > 7 && h < 21.5 && R() < .34) { const p = this.near(PARC, here.door.x, here.door.z, q => q.sub === 'parc'); if (p) return this.go(c, p.id, 4); } if (h > 8 && h < 21 && this.money[c] > 60 && R() < .30) { const p = this.near(2, here.door.x, here.door.z, q => VEND[q.sub] && q.stock > 5); if (p) return this.go(c, p.id, 4); }
      const f = this.friend[c], q = R(), sp = q < .30 ? 'cine' : q < .46 ? 'theatre' : null, b = (sp && this.near(3, here.door.x, here.door.z, b => { if (b.sub !== sp || b.occ > SHOW[sp].cap * .85) return false; const S = showOf(b, h, 0), go = (Math.abs(b.door.x - here.door.x) + Math.abs(b.door.z - here.door.z)) / 3.2 / SPM / 60; return !S.on && S.wait > go && S.wait < go + 1.1 && this.money[c] > S.cost * 1.5; })) || (!this.st[f] && this.act[f] === 4 && !B[this.loc[f]].sub && B[this.loc[f]].type === 3 ? B[this.loc[f]] : this.near(3, here.door.x, here.door.z, b => !b.sub));
      if (b) { if (b.id === loc && !b.sub) { this.act[c] = 4; return min(60); } return this.go(c, b.id, 4); }
    }
    if (this.soif[c] > .45 && !this.onShift(c, 1) && this.money[c] > 14 && h > 10 && R() < .10 && this.vaBoire(c, here)) return; // un verre, pour le plaisir
    if (loc !== this.home[c]) return this.go(c, this.home[c], 1);
    this.act[c] = 1; min(25);
  }
  chien(c) { return this.age[c] >= 18 && c % 11 === 3; } // un adulte sur onze a un animal
  findSlot(b) { // case libre la plus proche de la porte ; les tours ont surtout des parkings intérieurs
    if (this.R() > [.35, .78, .72, .68, .78][b.zone]) return -1; const D = b.door, S = this.city.slots; let best = -1, bd = 110; for (let q = 0; q < S.length; q++) { if (this.ps[q] >= 0 || this.pr[q] || this.obs.length && this.obs.some(e => Math.abs(e[0] - S[q].x) + Math.abs(e[1] - S[q].z) < 5)) continue; const o = S[q].door, d = Math.abs(o.x - D.x) + Math.abs(o.z - D.z) + (o.bx === D.bx && o.bz === D.bz ? 0 : 25); if (d < bd) { bd = d; best = q; } } return best;
  }
  spot(b, kind) { if (b.sub === 'port') return this.dock(b, kind); // où finir : une case dans la rue si possible, sinon le garage de l'immeuble
    const q = kind === 0 ? this.findSlot(b) : -1; if (q < 0) { if (kind === 0) this.pstat.no++; return this.dock(b, kind); } const o = this.city.slots[q], D = PLAT - LANES[1]; this.pr[q] = 1; return { ...o.door, p: o.p + 2 * PKR * Math.sin(Math.acos(1 - D / 2 / PKR)) + .8, s: q, fb: b };
  }
  unspot(k) { const q = k.to?.s; if (q !== undefined) this.pr[q] = 0; }
  walkOn(c, from) { this.cpDetour(c); this.gate[c] = -1; this.md[c] = 0; this.x[c] = from.x; this.z[c] = from.z; this.walkTo(c, from, this.city.B[this.dest[c]].door); }
  go(c, to, act, but = 0) {
    if (to === this.home[c] && but !== BUT.CAMPAGNE && this.cp?.G.has(c)) return this.cpRentre(c, act); // sa maison est dehors
    if (!this.ouvert(this.city.B[to])) { to = this.refuge(c, to); act = 1; but = 0; } this.but[c] = but; const B = this.city.B, a = B[this.loc[c]], b = B[to]; if (a === b) { a.occ--; this.dest[c] = to; this.next[c] = act; this.arrive(c); return; } // déjà sur place
    a.occ--; this.dest[c] = to; this.next[c] = act; this.trip[c] = this.t; this.gate[c] = -1; this.md[c] = 0; if (b === this.noelB && act === 4) b.route = (b.route || 0) + 1;
    const d = Math.abs(a.door.x - b.door.x) + Math.abs(a.door.z - b.door.z), R = this.R, W = this.sky, bad = W.rain + W.snow * 1.5 + W.storm, v = this.vt[c], here = v && this.vb[c] === a.id, back = to === this.home[c];
    if (d > 140 && here && b !== this.noelB) { // au marché de Noël, on vient à pied ou en transports
      if (v === 3 && W.storm < .5 && this.fly.length < VILLE.prives && toit(a) && toit(b) && !this.visee(b.id, null, 1) && loin(a, b) > 60) { this.st[c] = FLY; this.md[c] = 5; this.addFly(c, a, b); return; }
      if (v === 1 && this.vs[c] >= 0) { if (back || R() < .9) { this.md[c] = 3; this.gate[c] = WALKTO + this.vs[c]; this.sort(c, a); return; } }
      else if (v === 2 && (back || bad < .7 && W.depth < 4) || v === 1 && (back || R() < .9)) { this.md[c] = v === 1 ? 3 : 4; if (a.type === PARC || a.sub === 'ecole' && this.dansLaCour(c)) return this.auGarage(c, a, v === 1 ? 0 : 3); this.st[c] = CAR; this.x[c] = a.gar.x; this.z[c] = a.gar.z; this.gq.push({ c, b: a, to: b, kind: v === 1 ? 0 : 3, t: this.t }); return; }
    }
    if (d > 200 && this.age[c] >= 14 && this.money[c] > 2.2 * this.tarif(a, b) && R() < [.05, .32, .85][this.cls[c]] * (1 + .5 * bad) && this.hele(c, a, b)) { this.st[c] = FLY; this.md[c] = 5; return; }
    this.onFoot(c, a, b, d, bad);
  }
  onFoot(c, a, b, d, bad) { const o = this.cpDetour(c); if (o) { b = o; d = Math.abs(a.door.x - b.door.x) + Math.abs(a.door.z - b.door.z); } const m = d > 170 ? this.bestMetro(a.door, b.door) : null, w = d / 1.95 * (1.25 + .5 * bad + (d > 420 ? .35 : 0)); if (m && m.time * (.85 + this.R() * .3) < w) { this.gate[c] = m.code; this.md[c] = this.city.lines[m.code / 10000 | 0].bus ? 2 : 1; } this.sort(c, a); } // on passe la porte, puis le trottoir
  bestMetro(a, b) {
    const D = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z), S = this.city.stations; let best = null;
    this.city.lines.forEach((L, l) => L.stops.forEach((s, i) => { const w1 = D(a, S[s.st].door); if (w1 > 330) return; L.stops.forEach((e, j) => { if (e.st === s.st) return; const w2 = D(b, S[e.st].door); if (w2 > 330) return; const ride = (e.s - s.s + L.len) % L.len, time = (w1 + w2) / 1.95 + (L.bus ? ride / 5 + 45 : ride / 13 + 24) + L.wait[i].length * (L.bus ? .9 : .35) * Math.min(1, REF / this.pop); if (!best || time < best.time) best = { time, code: l * 10000 + i * 100 + j, from: s.st, to: e.st }; }); }));
    return best;
  }
  walkTo(c, from, to) {
    this.st[c] = WALK; this.walkers.push(c); this.path(c, from, to);
  }
  path(c, from, to) {
    const D = n => Math.abs(nodeX(n[0]) - to.x) + Math.abs(nodeX(n[1]) - to.z), E = n => Math.abs(nodeX(n[0]) - this.x[c]) + Math.abs(nodeX(n[1]) - this.z[c]);
    if (from.side === to.side && from.bx === to.bx && from.bz === to.bz) { this.leg[c] = 2; this.tx[c] = to.x; this.tz[c] = to.z; return; }
    const s = from.nodes.reduce((a, b) => D(a) + E(a) <= D(b) + E(b) ? a : b), F = n => Math.abs(nodeX(n[0]) - nodeX(s[0])) + Math.abs(nodeX(n[1]) - nodeX(s[1])) + Math.abs(nodeX(n[0]) - to.x) + Math.abs(nodeX(n[1]) - to.z);
    const g = to.nodes.reduce((a, b) => F(a) <= F(b) ? a : b);
    this.u[c] = s[0]; this.v[c] = s[1]; this.gu[c] = g[0]; this.gv[c] = g[1]; this.leg[c] = 0; this.tx[c] = nodeX(s[0]); this.tz[c] = nodeX(s[1]);
  }
  comes(arm) { if (this.urgs) for (const u of this.urgs) if (u.p >= 0 && u.end < 40 && u.nj === arm >> 2 && ((arm & 3) === u.ex || (arm & 3) === ((u.seg + 2) & 3))) return true; /* une sirène approche : les piétons restent sur le trottoir */ for (const q of [0, 1]) { const l = this.seg[arm * 2 + q], k = l[l.length - 1]; if (k && k.p < 6 && k.v > .5) return true; } const d = arm & 3, i = (arm >> 2) % (N + 1) + DX[d], j = ((arm >> 2) / (N + 1) | 0) + DZ[d]; if (i < 0 || j < 0 || i > N || j > N) return false; for (const q of [0, 1]) { const k = this.seg[segId(i, j, (d + 2) % 4) * 2 + q][0]; if (k && k.p > SEGL - 14 && k.v > 3) return true; } return false; } // un véhicule engagé arrive sur ce passage
  uncross(c) { const a = this.cross[c]; if (a < 0) return; this.xc[a]--; this.cross[c] = -1; const l = this.xl.get(a), i = l.indexOf(c); if (i >= 0) l.splice(i, 1); }
  target(c) { return this.gate[c] >= WALKTO ? this.city.slots[this.gate[c] - WALKTO].door : this.gate[c] >= 0 ? portillon(this.city, this.city.lines[this.gate[c] / 10000 | 0].stops[(this.gate[c] / 100 | 0) % 100]) : this.city.B[this.dest[c]].door; }
  walkStep(c, dt) { // renvoie false quand la marche est terminée
    if (c === this.hold && this.cross[c] < 0) return true; // en pleine conversation
    if (this.leg[c] === 5) return this.trajet(c, dt); if (this.halt[c] > this.t) return true; // laisse passer le véhicule qui lui barre la route
    const dx = this.tx[c] - this.x[c], dz = this.tz[c] - this.z[c], d = Math.hypot(dx, dz), m = this.sp[c] * (this.cross[c] >= 0 ? 1.3 : this.rain ? 1.12 : 1) * (1 - .3 * Math.min(1, this.sky.depth / 15)) * dt;
    if (d > m) { this.x[c] += dx / d * m; this.z[c] += dz / d * m; return true; }
    if (this.cross[c] >= 0) this.uncross(c);
    this.x[c] = this.tx[c]; this.z[c] = this.tz[c];
    if (this.leg[c] === 4) { this.path(c, this.city.B[this.loc[c]].door, this.target(c)); return true; } if (this.leg[c] === 3) return false;
    if (this.leg[c] === 2) return this.gate[c] >= WALKTO ? this.monte(c) : this.gate[c] >= 0 ? this.versArret(c) : this.entre(c); // la suite dans passages.js
    const u = this.u[c], v = this.v[c], du = Math.sign(this.gu[c] - u), dv = Math.sign(this.gv[c] - v);
    if (!du && !dv) { const t = this.target(c); this.leg[c] = 2; this.tx[c] = t.x; this.tz[c] = t.z; return true; }
    this.leg[c] = 1; const first = (c + u + v) & 1;
    for (let k = 0; k < 2; k++) {
      const ax = (first + k) & 1; if (ax ? !dv : !du) continue;
      const s = ax ? v : u, ds = ax ? dv : du, crossing = ds > 0 ? !(s & 1) : !!(s & 1);
      if (crossing) {
        const i = u >> 1, j = v >> 1, [g, e] = this.feu(i, j, ax); if (!g || e > 4) continue;
        const arm = segId(i, j, ax ? (u & 1 ? 0 : 2) : (v & 1 ? 1 : 3)); if (this.comes(arm)) continue; this.cross[c] = arm; this.xc[arm]++; let l = this.xl.get(arm); if (!l) this.xl.set(arm, l = []); l.push(c);
      }
      if (ax) this.v[c] += ds; else this.u[c] += ds;
      this.tx[c] = nodeX(this.u[c]); this.tz[c] = nodeX(this.v[c]); return true;
    }
    return true; // attend au feu
  }
  arrive(c, to) {
    if (c === ME) { this.emit('arrive', { x: to.x, z: to.z }); return; }
    if (c < 0) return;
    const b = this.city.B[this.dest[c]]; this.tick(c); if (b.type === PARC) { if (this.st[c] === CAR) (this.vu ||= new Map()).set(c, [...this.parking(b), this.t]); this.presT = -9; } if (b.id === this.room) this.emit('entre', { c, a: this.next[c] }); this.st[c] = IN; this.loc[c] = b.id; this.dest[c] = -1; this.gate[c] = -1; b.occ++; let a = this.next[c], m = 30; if (b.sub === 'noel') this.trip[c] = this.t; if (a === 2) this.comm[this.md[c]]++; if (this.panier[c] && b.id === this.home[c]) { const f = this.foy[c]; this.prov[f] += this.panier[c]; this.panier[c] = 0; this.fqui[f] = -1; } if (this.but[c] && this.arriveBut(c, b, this.but[c])) { if (!this.ouvert(b)) this.until[c] = this.t + 2; return; }
    if (a === 3) { if (b.stock >= 1 && this.pow[b.block] && this.money[c] >= b.price) { b.stock--; this.money[c] -= b.price; this.hunger[c] = 0; this.meals[c]++; } else { this.missed = (this.missed || 0) + 1; this.hunger[c] = Math.max(this.hunger[c], .56); m = 8; } }
    if (a === 4 && b.sub === 'noel') { this.trip[c] = this.t; const p = Math.min(this.money[c], 3 + this.R() * 14); this.money[c] -= p; b.caisse += p; b.vus = (b.vus || 0) + 1; this.hunger[c] = Math.max(0, this.hunger[c] - .25 * this.R()); this.fun[c] = Math.min(1, this.fun[c] + .3); const f = (22.75 - this.hour()) * 60; this.act[c] = a; this.until[c] = this.t + (b.occ > NOEL.max + 12 ? 2 : Math.max(60, Math.min(f * SPM, 85 * SPM * (.6 + this.R() * .8)))); return; } else if (a === 4 && b.type === PARC) { this.trip[c] = this.t; m = b.sub === 'rue' ? 45 : 35; } else if (a === 4 && b.type === 2) { if (b.stock >= 1) { this.money[c] -= Math.min(this.money[c], 6 + this.R() * 22); b.stock--; if (b.fe) this.achatFerme(c, b, this.foy[c]); } this.fun[c] = Math.min(1, this.fun[c] + .15); m = 14; }
    else if (a === 4 && SHOW[b.sub]) { const S = showOf(b, this.hour(), 0), late = S.on ? S.len - S.left : 0; if (b.occ <= SHOW[b.sub].cap && (late < .4) && (S.on || S.wait < 2)) { this.money[c] -= S.cost; this.act[c] = a; this.until[c] = this.t + (S.on ? S.left : S.wait + S.len) * 60 * SPM + this.R() * 5 * SPM; b.seen = (b.seen || 0) + 1; return; } m = 4; } else if (a === 4) { if (b.stock >= 1) { this.money[c] -= 12; b.stock -= .4; m = 90; } else m = 25; }
    this.act[c] = a; this.until[c] = this.t + m * SPM * (.7 + this.R() * .6); if (!this.ouvert(b)) this.until[c] = this.t + 2; // porte close : il repart
  }
  // --- véhicules routiers : kind 0 voiture, 1 camion, 2 van, 3 moto, 4 bus ; p = position du centre sur la voie
  lane(k) { return k.vq ? k.vc >= 0 ? this.vc[k.vc] : this.vl[k.vr] : this.seg[k.seg * 2 + k.lane]; }
  // Un véhicule arrêté de travers dans la file de droite : on se décale un peu vers l'axe pour le dépasser
  ecarteVoie(k, len) { let e = 0; for (const q of this.seg[k.seg * 2 + 1]) if (q.lat < 4 && q.kind !== 3 && Math.abs(q.p - k.p) < (LEN[q.kind] + len) / 2 + 9 && q.v < 3) e = Math.min(e, q.lat - LARGE[q.kind] - LARGE[k.kind] - .2 - biais(q) - LANES[0]); return Math.max(-.85, e); }
  // Quelqu'un change de file à cette hauteur : on ne sort pas encore
  allee(q) { return q.ph === 'out' && q.wait > .5; } // arrêté dans l'allée de son garage : il n'est pas encore sur la chaussée, et il attend justement que l'on passe
  mord(seg, p, len) { return this.seg[seg * 2].some(q => q.lat > (len > 7 ? 0 : 2.3) && Math.abs(q.p - p) < (LEN[q.kind] + len) / 2 + 1); }
  slot(l, p, len, back = 3, front = 2) { let i = 0; while (i < l.length && l[i].p > p) i++; if (i > 0 && l[i - 1].p - p < (LEN[l[i - 1].kind] + len) / 2 + front + (l[i - 1].tail || 0) || i < l.length && p - l[i].p < (LEN[l[i].kind] + len) / 2 + back) return -1; return i; }
  addCar(c, a, b, kind, load) {
    const len = LEN[kind], p = Math.max(len / 2, Math.min(a.p, SEGL - len / 2 - 1)), l = this.seg[a.seg * 2 + 1], i = this.slot(l, p, len, 5, 3); if (i < 0 || this.mord(a.seg, p, len)) return false;
    const car = { id: this.nid++, c, kind, seg: a.seg, lane: 1, lat: LANES[1], p, v: 0, from: -1, tl: 0, wait: 0, to: b, load, odo: 0, go: false }; l.splice(i, 0, car); this.cars.push(car); this.nk[kind]++; return car;
  }
  // Un véhicule naît derrière la porte d'un garage, attend une place dans le trafic, sort, et finit derrière une autre porte
  dock(b, kind) { return { ...b.gar, p: Math.max(LEN[kind] / 2 + .6, b.gar.pg - RAD[kind]), g: b }; }
  out(b, c, to, kind, id) {
    const g = b.gar, len = LEN[kind], p = g.pg + RAD[kind], l = this.seg[g.seg * 2 + 1], i = this.slot(l, p, len, 4, 2.5); if (i < 0 || this.mord(g.seg, p, len)) return false; const q = l[i]; if (q && p - q.p < len + q.v * 1.7 + 2) return false; for (const k of this.cars) if (k.ph && k.gb === b) return false;
    const car = { id: id ?? this.nid++, c, kind, seg: g.seg, lane: 1, lat: LANES[1], p, v: 0, from: -1, tl: 0, wait: 0, to, odo: 0, go: false, ph: 'out', s: 0, gb: b }; l.splice(i, 0, car); this.cars.push(car); this.nk[kind]++; this.pose(car); return car;
  }
  garLen(k) { const r = RAD[k.kind]; return r * Math.PI / 2 + FACE + .4 + LEN[k.kind] / 2 - LANES[1] - r; }
  garPos(k) {
    const r = RAD[k.kind], q = r * Math.PI / 2, L = this.garLen(k), s = k.ph === 'in' ? k.s : L - k.s, a = Math.min(1, s / q) * Math.PI / 2, lat = LANES[1] + r * (1 - Math.cos(a)) + Math.max(0, s - q), d = k.seg & 3, ix = (k.seg >> 2) % (N + 1) * P, iz = ((k.seg >> 2) / (N + 1) | 0) * P, al = 8 + (k.ph === 'in' ? k.p + r * Math.sin(a) : k.p - r * Math.sin(a)); return [ix + DX[d] * al - DZ[d] * lat, iz + DZ[d] * al + DX[d] * lat, Math.atan2(DX[d], DZ[d]) + (k.ph === 'in' ? -a : a)];
  }
  garStep(k, dt) {
    const L = this.garLen(k), len = LEN[k.kind], near = Math.abs(k.x - this.me.x) + Math.abs(k.z - this.me.z) < 190; let stop = false; const sn = Math.sin(k.h), cs = Math.cos(k.h), see = (x, z, c) => { const rx = x - k.x, rz = z - k.z; if (rx * rx + rz * rz > 120) return; const f = rx * sn + rz * cs, l = Math.abs(rx * cs - rz * sn); if (f > len / 2 - .3 && f < len / 2 + 2.4 && l < 1.7) { if (k.wait < 7) stop = true; else if (c >= 0) this.halt[c] = this.t + .5; else stop = true; } else if (c >= 0 && Math.abs(f) < len / 2 + 1 && l < 2.1) this.halt[c] = this.t + .4; };
    if (near) { for (const c of this.walkers) if (!(this.leg[c] === 5 && this.rt?.get(c)?.y > 2)) see(this.x[c], this.z[c], c); if (this.me.on) see(this.me.x, this.me.z, -1); for (const o of this.obs) see(o[0], o[1], -1); } if (k.ph === 'out' && k.s > L - 5) { const l = this.lane(k), q = l[l.indexOf(k) - 1]; if (q && q.p - k.p < (LEN[q.kind] + len) / 2 + 1 || this.mord(k.seg, k.p, 5)) stop = true; }
    if (stop) { k.v = Math.max(0, k.v - 8 * dt); k.wait += dt; } else k.v = Math.min(3.4, k.v + 2.2 * dt); k.s += k.v * dt; k.odo += k.v * dt; this.pose(k);
    if (k.ph === 'in' && !k.off && k.s > RAD[k.kind] * 1.57 + len * .35) { const l = this.lane(k), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); k.off = true; }
    if (k.s >= L) { k.wait = 0; if (k.ph === 'out') { k.ph = null; return; } if (!k.off) { const l = this.lane(k), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); } k.dead = true; this.nk[k.kind]--; if (k.eq) this.rentre(k); if (this.cp) { this.cpAuGarage(k); this.cpDepot(k); } if (k.job?.lot && k.job.g?.type === 4) k.job.g.raw = Math.min(24000, k.job.g.raw + k.job.lot.q); if (k.c >= 0) { this.vb[k.c] = k.to.g.id; this.done.car++; if (k.kind === 3) this.done.moto = (this.done.moto || 0) + 1; this.arrive(k.c, k.to); } }
  }
  garOut(q) { q.sp ??= this.cpCible(q.c) || this.spot(q.to, q.kind); return !!this.out(q.b, q.c, q.sp, q.kind, 1e6 + q.c); }
  // Créneau : l'essieu arrière suit une ligne droite puis deux arcs opposés, en marche arrière à l'entrée, en marche avant à la sortie
  parkPose(k) {
    const o = this.city.slots[k.sl], d = o.seg & 3, D = PLAT - k.lat, a = Math.acos(1 - D / 2 / PKR), arc = PKR * a, lr = axles(0, k.id)[2], u = Math.max(0, k.L - k.s); let al, la, h, st; // u : distance restante jusqu'à la case, le long du tracé
    if (u < arc) { const t = u / PKR; al = PKR * Math.sin(t); la = PLAT - PKR * (1 - Math.cos(t)); h = t; st = -1; } else if (u < 2 * arc) { const t = (2 * arc - u) / PKR; al = 2 * PKR * Math.sin(a) - PKR * Math.sin(t); la = k.lat + PKR * (1 - Math.cos(t)); h = t; st = 1; } else { al = 2 * PKR * Math.sin(a) + u - 2 * arc; la = k.lat; h = 0; st = 0; }
    al += o.p - lr + 8; const i = (o.seg >> 2) % (N + 1) * P, j = ((o.seg >> 2) / (N + 1) | 0) * P; k.rx = i + DX[d] * al - DZ[d] * la; k.rz = j + DZ[d] * al + DX[d] * la; k.h = o.h + h; k.x = k.rx + Math.sin(k.h) * lr; k.z = k.rz + Math.cos(k.h) * lr; k.sa += (st * .42 - k.sa) * .25;
  }
  parkLen(k) { const D = PLAT - k.lat, a = Math.acos(1 - D / 2 / PKR); return [2 * PKR * Math.sin(a), 2 * PKR * a]; }
  side0(o) { for (const q of this.seg[o.seg * 2]) if (q.lat > 2.4 && q.p > o.p - 14 && q.p < o.p + 9 || q.p - LEN[q.kind] / 2 < o.p + 6 && q.p + LEN[q.kind] / 2 + q.v * 1.6 > o.p + .5) return false; return !(this.sw.get(o.seg) && this.swing(o.seg)); } // le nez déborde un instant sur l'autre voie : elle doit être libre
  swing(g) { const w = this.sw.get(g); if (w && (w.dead || w.seg !== g || w.ph !== 'pin' && w.ph !== 'pout')) { this.sw.delete(g); return null; } return w; }
  parkStep(k, dt) {
    const o = this.city.slots[k.sl], l = this.lane(k), i = l.indexOf(k), me = this.me; k.tail = 6.8;
    if (k.ph === 'wait') { const q = l[i + 1], rear = o.p - LEN[0] / 2 - .6; k.v = 0; if (!this.obs.some(e => Math.abs(e[0] - o.x) + Math.abs(e[1] - o.z) < 5) && (!q || q.p + LEN[q.kind] / 2 < rear) && this.side0(o)) { k.ph = 'pin'; k.wait = 0; } else if ((k.wait += dt) > 12 || this.obs.some(e => Math.abs(e[0] - o.x) + Math.abs(e[1] - o.z) < 5)) { this.unspot(k); this.pstat.no++; k.to = this.dock(k.to.fb, 0); k.ph = null; k.tail = 0; k.wait = 0; } return; }
    this.sw.set(k.seg, k); const back = k.ph === 'pin', dir = back ? -1 : 1, sn = Math.sin(k.h) * dir, cs = Math.cos(k.h) * dir; let stop = false; const see = (x, z, m) => { const rx = x - k.x, rz = z - k.z; if (rx * rx + rz * rz > 60) return; const f = rx * sn + rz * cs, q = Math.abs(rx * cs - rz * sn); if (f > 1 && f < LEN[0] / 2 + 1.4 + m && q < 1.3 + m) stop = true; };
    if (Math.abs(k.x - me.x) + Math.abs(k.z - me.z) < 190) { if (me.on) see(me.x, me.z, 0); for (const q of this.obs) see(q[0], q[1], .8); } if (!back && i > 0) { const q = l[i - 1]; if (q.p - (LEN[q.kind] + LEN[0]) / 2 - (q.tail || 0) < k.p + .5) stop = true; }
    if (!stop) k.stk = 0; else if ((k.stk = (k.stk || 0) + dt) > 20) stop = false;
    k.v = stop ? Math.max(0, k.v - 6 * dt) : Math.min(back ? 1.5 : 2.6, k.v + 1.6 * dt); k.s = Math.max(0, Math.min(k.L, k.s - dir * k.v * dt)); k.odo += dir * k.v * dt; this.parkPose(k);
    if (back && k.s >= k.L) { l.splice(i, 1); k.dead = true; this.nk[0]--; const c = k.c; this.ps[k.sl] = c; this.pr[k.sl] = 0; this.vs[c] = k.sl; this.vb[c] = k.to.fb.id; this.done.car++; this.pstat.in++; this.emit('pk', { s: k.sl, c }); const m = this.md[c]; this.descend(c, o); this.md[c] = m; }
    if (!back && k.s <= 0) { k.ph = null; k.tail = 0; k.lat = LANES[1]; k.sa = 0; }
  }
  stepPark() { // conducteurs assis dans leur voiture garée : ils attendent un créneau dans le trafic
    if (this.t < (this.pt || 0)) return; this.pt = this.t + .5; this.pq = this.pq.filter(q => { const o = this.city.slots[q.s], c = q.c; if (this.st[c] !== CAR) return false; if (this.vs[c] !== q.s) { this.walkOn(c, o.door); return false; } if (this.t - q.t < 2.2 && this.enVue(o.x, o.z, 70)) return true; // il s'assoit et referme la portière
      if (this.nk[0] < CAP[0]) { const k = { id: 1e6 + c, c, kind: 0, seg: o.seg, lane: 1, lat: LANES[1], p: 0, v: 0, from: -1, tl: 0, wait: 0, odo: 0, go: false, ph: 'pout', sl: q.s, sa: 0 }, [dx, L] = this.parkLen(k), l = this.seg[o.seg * 2 + 1]; k.p = o.p + dx; k.L = k.s = L; const i = this.mord(o.seg, k.p, LEN[0]) ? -1 : this.slot(l, k.p, LEN[0], 4, 2.5), b = i < 0 ? null : l[i];
        if (i >= 0 && this.side0(o) && !(b && o.p - LEN[0] / 2 - .8 - b.p - LEN[b.kind] / 2 < b.v * 1.9)) { k.to = this.cpCible(c) || this.spot(this.city.B[this.dest[c]], 0); l.splice(i, 0, k); this.cars.push(k); this.nk[0]++; this.ps[q.s] = -1; this.vs[c] = -1; this.pstat.out++; this.parkPose(k); this.emit('pk', { s: q.s, c: -1 }); return false; } }
      if (this.t - q.t > 200) { this.walkOn(c, o.door); return false; } return true; });
  }
  grab(s, porte) { const c = this.ps[s]; if (!(c >= 0)) return null; this.ps[s] = -1; this.vs[c] = -1; this.vt[c] = 0; this.emit('pk', { s, c: -1 }); const o = this.city.slots[s], v = { kind: 0, id: 1e6 + c, h: o.h, p: 0, presse: 1 }, la = porte && this.st[c] === CAR && this.pq.some(q => q.c === c) && this.parLaPorte(c, v, o.x, o.z, o.door); if (la) this.pq = this.pq.filter(q => q.c !== c); return { id: 1e6 + c, kind: 0, x: o.x, z: o.z, h: o.h, own: this.name(c), ...(la ? { sor: [[c, 0]] } : {}) }; } // la voiture n'est plus à lui
  stepGar() { // file d'attente devant les portes de garage
    if (this.t < (this.gt || 0)) return; this.gt = this.t + .5; const used = new Set(); this.gq = this.gq.filter(q => { if (used.has(q.b.id)) return true; used.add(q.b.id); if (q.jobs) { const k = this.out(q.b, -1, q.jobs[0].door, q.kind); if (!k) return q.jobs[0].k !== 'rond' || this.t - q.t < 400; k.base = q.b; k.tour = q.jobs.slice(1); k.job = q.jobs[0]; return false; } if (this.nk[q.kind] < CAP[q.kind] && this.garOut(q)) return false; if (this.t - q.t > 200) { const D = Math.abs(q.b.door.x - q.to.door.x) + Math.abs(q.b.door.z - q.to.door.z); this.unspot({ to: q.sp }); this.md[q.c] = 0; this.onFoot(q.c, q.b, q.to, D, 0); return false; } return true; });
  }
  carPos(k) { return k.h === undefined ? this.pathPos(k) : [k.x, k.z, k.h]; }
  // Un corps couché sur la chaussée : on s'arrête, puis au bout de quatre secondes on le contourne au pas, s'il y a la place
  contourne(k, len, dt) {
    const [x, z, h] = this.voiePos(k), sn = Math.sin(h), cs = Math.cos(h), C = [.95, 1.2, 1.05, .4, 1.25][k.kind] + .55, L = [], dec = k.dec || 0; let arret = 200;
    for (const o of this.downs) { const rx = o.x - x, rz = o.z - z; if (rx * rx + rz * rz > 1200) continue; const f = rx * sn + rz * cs, q = rz * sn - rx * cs; if (f > -len / 2 - 1 && f < 26 && Math.abs(q) < 4) L.push([f, q]); }
    const gene = L.some(([f, q]) => f > 0 && Math.abs(q) < 2), pres = L.filter(([f]) => f < len / 2 + 11);
    if ((k.dv === undefined || k.v < .2) && gene && k.bl > 4) { // de quel côté passer : le plus petit écart qui laisse tout le monde de côté
      let m = null; for (const w of pres.flatMap(([, q]) => [q - C - .02, q + C + .02])) { const lat = k.lat + w; if (Math.abs(w) > 2.6 || k.p >= 0 && (lat < .3 || lat > 5.1) || pres.some(([, q]) => Math.abs(q - w) < C) || m !== null && Math.abs(w) >= Math.abs(m)) continue; if (k.p > -3 && (k.lane ? w < -.4 : w > .4) && this.seg[k.seg * 2 + 1 - k.lane].some(q => q.p < k.p + (LEN[q.kind] + len) / 2 + 4 && q.p > k.p - (LEN[q.kind] + len) / 2 - (q.v > 1 ? 9 : 1))) continue; m = w; }
      if (m !== null) k.dv = m;
    }
    if (k.dv !== undefined && !pres.length) { k.dv = dec ? 0 : undefined; }
    const but = k.dv || 0; if (dec !== but) { const reste = but - dec, av = Math.min(99, ...pres.filter(([f, q]) => f > 0 && Math.abs(q - dec) < C).map(([f]) => f - len / 2 - .3)), t = but ? Math.max(.45, Math.min(1.1, Math.abs(reste) / Math.max(.3, av))) : .3, pas = k.v * t * dt; k.dec = Math.abs(reste) <= pas + .01 ? but : dec + Math.sign(reste) * pas; if (k.dec) this.ecarts = 1; else { k.dec = undefined; k.dv = undefined; } }
    for (const [f, q] of L) if (f > 0 && (k.dv === undefined ? Math.abs(q) < 2 : Math.abs(q - (k.dec || 0)) < C - .25)) arret = Math.min(arret, k.dv === undefined ? f - len / 2 - 2.4 : f - len / 2 + .5); return arret;
  }
  // Le centre suit la voie ; l'essieu arrière est tiré derrière lui sans déraper : le véhicule tourne donc autour de ses roues arrière, et l'avant s'ouvre dans le virage
  pose(k) {
    const [x, z, t] = this.pathPos(k), a = k.ax ??= axles(k.kind, k.id), l = a[2]; if (k.h === undefined) { k.h = t; k.rx = x - Math.sin(t) * l; k.rz = z - Math.cos(t) * l; k.sa = 0; k.x = x; k.z = z; return; }
    const ds = Math.hypot(x - k.x, z - k.z); if (ds < 1e-4) return; const n = Math.ceil(ds / .4), x0 = k.x, z0 = k.z, h0 = k.h; for (let q = 1; q <= n; q++) { const X = x0 + (x - x0) * q / n, Z = z0 + (z - z0) * q / n, dx = X - k.rx, dz = Z - k.rz, d = Math.hypot(dx, dz) || 1; k.rx = X - dx / d * l; k.rz = Z - dz / d * l; } k.h = Math.atan2(x - k.rx, z - k.rz); k.x = x; k.z = z;
    let dh = k.h - h0; dh -= Math.round(dh / (Math.PI * 2)) * Math.PI * 2; const st = Math.max(-.7, Math.min(.7, -Math.atan((a[1] + l) * dh / ds))); k.sa += (st - k.sa) * Math.min(1, ds * .9);
  }
  pathPos(k) { const q = this.voiePos(k); if (k.dec) { q[0] -= Math.cos(q[2]) * k.dec; q[1] += Math.sin(q[2]) * k.dec; } return q; } // k.dec : écart pris pour contourner un blessé
  voiePos(k) {
    if (k.ph) return this.garPos(k); if (k.vq && k.p >= 0) return this.vrPos(k); if (k.vq) { k.y = 0; k.pi = 0; }
    const g = s => deCampagne(k, s) ? [...k.fo, s & 3] : s >= NSEG ? [(ARMES[(s - NSEG) >> 2].i - DX[s & 3]) * P, (ARMES[(s - NSEG) >> 2].j - DZ[s & 3]) * P, s & 3] : [(s >> 2) % (N + 1) * P, ((s >> 2) / (N + 1) | 0) * P, s & 3], [ix, iz, d] = g(k.seg), sx = ix + DX[d] * 8 - DZ[d] * k.lat, sz = iz + DZ[d] * 8 + DX[d] * k.lat;
    if (k.p >= 0 || k.from < 0) return [sx + DX[d] * k.p, sz + DZ[d] * k.p, Math.atan2(DX[d], DZ[d])];
    const [jx, jz, e] = g(k.from), ax = jx + DX[e] * (P - 12) - DZ[e] * k.lat0, az = jz + DZ[e] * (P - 12) + DX[e] * k.lat0, q = e === d ? .5 : 1, L = (sx - ax) * DX[e] + (sz - az) * DZ[e], w = d === (e + 1) % 4 ? [1.2, 3.6, 1.8, 0, 4.2][k.kind] : 0, cx = ax + DX[e] * L * q + (DX[e] - DX[d]) * w, cz = az + DZ[e] * L * q + (DZ[e] - DZ[d]) * w, // les longs prennent large à droite
       t = 1 + k.p / k.tl, i = 1 - t;
    return [i * i * ax + 2 * i * t * cx + t * t * sx, i * i * az + 2 * i * t * cz + t * t * sz, Math.atan2(2 * i * (cx - ax) + 2 * t * (sx - cx), 2 * i * (cz - az) + 2 * t * (sz - cz))];
  }
  stepCars(dt) {
    const S = NSEG, me = this.me, grip = this.sky.grip; let gone = false; if (this.ecarts) this.ecarts = this.cars.some(k => k.dec) ? 1 : 0; this.urgs = this.iv.length ? this.cars.filter(k => k.urg && !k.ph && !k.vq) : null; if (this.urgs) { if (!this.urgs.length) this.urgs = null; else for (const u of this.urgs) u.im = u.v < .5 ? (u.im || 0) + dt : 0; }
    this.carrefours(); for (const k of this.cars) {
      if (k.susp) { k.v = 0; continue; } // encore au bout des câbles
      if (k.vq) { this.vrStep(k, dt); continue; } if (k.fz) { this.fretStep(k, dt); continue; }
      if (k.ph) { if (k.sl !== undefined && k.ph !== 'in' && k.ph !== 'out') this.parkStep(k, dt); else this.garStep(k, dt); if (k.dead) gone = true; continue; } if (k.to.camp && k.seg === k.to.camp.seg) { this.cpSurRue(k, dt); continue; }
      const len = LEN[k.kind], d = k.seg & 3, vm = k.job?.k === 'rond', last = k.seg === k.to.seg && k.p <= k.to.p + .5 && !k.skip, i = (k.seg >> 2) % (N + 1) + DX[d], j = ((k.seg >> 2) / (N + 1) | 0) + DZ[d], e = k.alt ?? (k.to.camp && i === k.to.camp.i && j === k.to.camp.j ? k.to.camp.d : vm && i === ARMES[k.job.a].i && j === ARMES[k.job.a].j ? ARMES[k.job.a].d : this.itin(k)[k.to.seg * S + k.seg]), arme = i === 0 || j === 0 || i === N || j === N ? armeDe(i, j, e) : -1, turn = !last && e !== d, left = !last && e === (d + 3) % 4;
      if (k.dwell > 0) { if (k.bus && k.dwell < .6 && (k.dm = (k.dm || 0) + dt) < 18 && this.enCours(k.bus, 'bus')) { k.v = 0; continue; } k.dwell -= dt; k.v = 0; continue; } k.dm = 0;
      let l = this.lane(k), idx = l.indexOf(k), lead = l[idx - 1];
      // changement de voie : la file de droite pour tourner à droite ou s'arrêter, celle de gauche pour tourner à gauche, sinon la plus fluide
      if (k.p > 3 && !k.go && k.p < SEGL - len / 2 - 4 && Math.abs(k.lat - LANES[k.lane]) < (k.kind === 3 || k.urg ? .8 : .3)) {
        const cede = !k.urg && !!this.urgs && this.cedeVoie(k), slow = cede || k.bl > 2.5 || lead && lead.p - k.p < 16 && lead.v < k.v + .5 && k.v < 8, want = cede ? 1 : k.urg && SEGL - k.p > (turn && !left ? 24 : last ? 60 : 0) && !(last && k.to.p - k.p < 26) ? 0 : last || turn && !left || k.to.fz && !left && segId(i, j, e) === k.to.seg ? 1 : left ? 0 : slow && k.kind !== 4 ? 1 - k.lane : k.lane;
        if (want !== k.lane && !(want === 0 && lead?.tail && lead.p - k.p < (LEN[lead.kind] + len) / 2 + 6.5)) { const o = this.seg[k.seg * 2 + want], q = this.slot(o, k.p, len, last || turn || cede || k.urg ? 2 : 6, cede || k.urg ? 1.2 : 2.5); if (q >= 0 && (last || turn || cede || k.urg || k.bl > 2.5 || !o[q - 1] || o[q - 1].p - k.p > (lead ? lead.p - k.p + 4 : 0))) { l.splice(idx, 1); o.splice(q, 0, k); k.lane = want; l = o; idx = q; lead = l[idx - 1]; } }
      }
      const tl = LANES[k.lane] + (k.kind === 3 ? ((k.id * 37 % 11) / 11 - .5) * 1.1 : k.urg && !k.lane && k.p > 2 ? -.5 : !k.lane && k.p > 0 ? this.ecarteVoie(k, len) : 0), dl = tl - k.lat, m = Math.sign(dl) * Math.min(Math.abs(dl), Math.min(1.5, k.v * Math.min(len > 7 ? .2 : .36, Math.abs(dl) / len * 1.5 + .012)) * dt); k.lat += m; const pass = Math.abs(dl) > .7 ? this.seg[k.seg * 2 + 1 - k.lane].reduce((a, q) => q.p > k.p && (!a || q.p < a.p) ? q : a, null) : null;
      let gap = lead ? lead.p - k.p - (LEN[lead.kind] + len) / 2 - (lead.tail || 0) : 200; k.tail = last && k.to.s !== undefined && k.lane === 1 && k.to.p - k.p < 22 ? 6.8 : 0;
      if (k.urg) for (const q of this.seg[k.seg * 2 + 1 - k.lane]) if (q.p > k.p - 1 && q.p - k.p < 26 && !this.allee(q) && Math.abs(q.lat - k.lat) < (q.kind === 3 ? 1.7 : 2.3)) gap = Math.min(gap, Math.max(Math.abs(q.lat - k.lat) < LARGE[q.kind] + LARGE[k.kind] && k.im < 6 ? 0 : 4, q.p - k.p - (LEN[q.kind] + len) / 2)); // celui qui se range n'a pas encore libéré la voie
      if (!k.urg) for (const q of this.seg[k.seg * 2 + 1 - k.lane]) if (q.p > k.p && q.p - k.p < 26 && !this.allee(q) && Math.abs(q.lat - k.lat) < 4 && Math.abs(q.lat - k.lat) < LARGE[q.kind] + LARGE[k.kind] + .1 + biais(q)) gap = Math.min(gap, q.p - k.p - (LEN[q.kind] + len) / 2); // celui qui change de file devant lui n'est pas encore passé
      const sw = k.lane === 0 && this.sw.size ? this.swing(k.seg) : null; if (sw) { const e = this.city.slots[sw.sl].p + .6 - k.p - len / 2; if (e > -.5) gap = Math.min(gap, e + 1.2); }
      if (this.ecarts) for (const q of this.seg[k.seg * 2 + 1 - k.lane]) if (q.dec && q.p > k.p && q.p - k.p < 22 && (k.lane ? q.dec > .4 : q.dec < -.4)) gap = Math.min(gap, q.p - k.p - (LEN[q.kind] + len) / 2); // une voiture déborde sur notre voie
      const stop = last && k.lane === 1;
      if (stop) gap = Math.min(gap, k.to.p - k.p + (k.to.g ? 5 : 2.2));
      else if (last && k.to.p - k.p < 14) { gap = Math.min(gap, Math.max(0, k.to.p - k.p) + 3); if (k.v < 1 && (k.wait += dt) > 5) { if (k.to.s !== undefined && ++k.miss > 2) { this.unspot(k); k.to = this.dock(k.to.fb, 0); } if (k.to.g || k.cab || k.to.s !== undefined) { k.miss ||= 1; k.skip = true; k.wait = 0; } else k.drop = true; } }
      else if (!k.go) {
        const end = SEGL - len / 2 + .5 - k.p; // jusqu'à la ligne d'arrêt
        if (k.urg) this.ouvreRoute(k, i, j, e, end); if (end < 28) {
          const nl0 = arme >= 0 ? this.bretelle(k, arme)[0] % 4 === 0 ? 1 : 0 : k.to.camp?.seg === segId(i, j, e) ? 0 : k.to.fz && k.to.seg === segId(i, j, e) ? 1 : left ? 0 : turn ? 1 : k.lane, ns = segId(i, j, e), [g, ph] = this.feu(i, j, d & 1), nl = this.seg[ns * 2 + nl0], tail = nl[nl.length - 1];
          let ok = g && ph < 16 && (arme >= 0 ? this.vrPlace(this.bretelle(k, arme)[0], len) : !tail || tail.p - LEN[tail.kind] / 2 > len * .5 + 1 || tail.p > 2 && tail.v > 5) && (this.xc[ns] === 0 && this.xc[segId(i, j, (d + 2) % 4)] === 0 || k.wait > 6); k.rouge = false; if (!k.urg) { if (ok && this.urgs && this.cedeCarrefour(k, i, j)) ok = false; } else if (!g) { k.rouge = true; ok = arme < 0 && end < 20 && this.carrefourLibre(k, i, j, ns, nl0, len); k.lent = ok ? 12 : Math.max(3.5, end * .8); }
          if (ok && left && k.wait < 8) { const oi = i + DX[d], oj = j + DZ[d]; if (oi >= 0 && oi <= N && oj >= 0 && oj <= N) for (const q of [0, 1]) { const o = this.seg[segId(oi, oj, (d + 2) % 4) * 2 + q][0]; if (o && o.p > SEGL - 17 && o.v > 2) ok = false; } }
          if (!ok) { gap = Math.min(gap, end + 2.2); if (k.urg && k.rouge) { /* il s'avance au pas, prêt à passer */ } else if (end < .8 && (k.wait += dt) > 14 && g && ph < 16) { // carrefour bouché : prendre une autre rue
            for (let q = 0; q < 4; q++) { const w = (q + k.id) % 4, a = i + DX[w], b = j + DZ[w]; if (w === e || (w + 2) % 4 === d || a < 0 || a > N || b < 0 || b > N || segFerme(i, j, w)) continue; const z = this.seg[segId(i, j, w) * 2 + (w === (d + 3) % 4 ? 0 : w === d ? k.lane : 1)], y = z[z.length - 1]; if (!y || y.p - LEN[y.kind] / 2 > len + 2) { k.alt = w; k.wait = 9; break; } } } } else if (end <= .6) { k.go = true; k.nl = nl0; k.gd = e; if (arme >= 0) (this.vre ??= ARMES.map(() => 0))[arme] = this.t + 3; }
        }
      }
      if (k.go && k.p >= SEGL - .4) { const ns = segId(i, j, e); l.splice(l.indexOf(k), 1); k.from = k.seg; k.lat0 = k.lat; k.seg = ns; k.lane = k.nl; k.tl = turn ? (left ? 23 : 12.5) : 20; k.p = -k.tl; k.lat = LANES[k.lane]; k.wait = 0; k.go = false; k.skip = false; k.alt = undefined; k.force = !!k.rouge; if (k.force) { this.auRouge = (this.auRouge || 0) + 1; k.rouge = false; } if (arme >= 0) { this.vrEntre(k, arme); this.pose(k); continue; } this.seg[ns * 2 + k.lane].push(k); }
      let blk = false, soft = 200, creep = false; { const g = k.p < 0 ? this.croise(k, k.seg >> 2, d, k.lane) : k.from !== undefined && !last && !(arme >= 0) && SEGL - k.p < 27 ? this.croise(k, j * (N + 1) + i, e, left ? 0 : turn ? 1 : k.lane) : 200; if (g < 40) { soft = Math.max(.6, g + 1); k.jw = k.v < .4 && k.p < 0 ? (k.jw || 0) + dt : 0; } } if (me.on || this.obs.length || this.downs.length) { const [x, z, h] = this.carPos(k), sn = Math.sin(h), cs = Math.cos(h); if (me.on) { const rx = me.x - x, rz = me.z - z, f = rx * sn + rz * cs, s = Math.abs(rx * cs - rz * sn); if (f > 0 && f < 18 + len / 2 && s < 1.7) soft = Math.min(soft, f - len / 2 - 1); }
        if (this.downs.length || k.dec) { const w = this.contourne(k, len, dt); soft = Math.min(soft, w); if (w < 200) blk = true; }
        if (!(k.ign > this.t)) for (const o of this.obs) { const rx = o[0] - x, rz = o[1] - z; if (rx * rx + rz * rz > 1200) continue; const f = rx * sn + rz * cs, s = Math.abs(rx * cs - rz * sn), c = Math.abs(Math.cos(o[2] - h)), q = Math.abs(Math.sin(o[2] - h)), fe = c * o[3] + q * o[4], se = c * o[4] + q * o[3]; if (f > 0 && f < 30 && s < se + (k.kind === 3 ? .45 : k.kind === 1 || k.kind === 4 ? 1.3 : 1.05)) { gap = Math.min(gap, f - len / 2 - fe - .8); blk = true; } } }
      { const ar = k.p < 9 ? k.seg : k.p > SEGL - 11 ? segId(i, j, (d + 2) % 4) : -1, xl = ar >= 0 && this.xc[ar] ? this.xl.get(ar) : null; if (xl && xl.length) { if (k.p < 4 || k.go) creep = true; const [x, z, h] = this.carPos(k), sn = Math.sin(h), cs = Math.cos(h), hw = [.95, 1.2, 1.05, .4, 1.25][k.kind]; for (const c of [...xl]) { const rx = this.x[c] + this.ox[c] - x, rz = this.z[c] + this.oz[c] - z, f = rx * sn + rz * cs, l = rx * cs - rz * sn, s = Math.abs(l), H = len / 2; if (f < -H - .6 || f > 17 + H) continue; const vl = ((this.tx[c] - this.x[c]) * cs - (this.tz[c] - this.z[c]) * sn) * l < 0; // se dirige-t-il vers la trajectoire ?
          if (f > H - .3) { if (f < H + .3 && s < hw - .1 && k.v > 2.2) { this.hit(c, x + sn * (f + k.v * .5) + cs * l * 1.5, z + cs * (f + k.v * .5) - sn * l * 1.5, k.v); k.v *= .7; } else if (s < hw + .5 || vl && s < hw + 2.6) { soft = Math.min(soft, f - H - .8); if (s > hw - .1 && k.v > .5 && f - H < k.v * .9) { if (vl) this.halt[c] = this.t + .4; if (s < hw + .5) { const e = Math.sign(l) * 1.8 * dt; this.x[c] += cs * e; this.z[c] -= sn * e; } } } }
          else if (s < hw + 1 && s > hw - .6) { if (vl && k.v > .3) this.halt[c] = this.t + .4; else if (vl) { const e = (f < 0 ? -1.4 : 1.4) * dt; this.x[c] += sn * e; this.z[c] += cs * e; } /* véhicule arrêté en travers : on le longe pour passer devant ou derrière */ if (s < hw + .3) { const e = Math.sign(l) * 1.8 * dt; this.x[c] += cs * e; this.z[c] -= sn * e; } } } } }
      k.bl = blk && k.v < .4 ? (k.bl || 0) + dt : Math.max(0, (k.bl || 0) - dt * (blk ? 0 : 1)); if (k.bl > 16) { k.ign = this.t + 7; k.bl = 0; } // obstacle abandonné : on finit par passer
      const curve = Math.min(k.p < 0 && k.from >= 0 && (k.from & 3) !== d ? k.urg ? 7.5 : 6.5 : 99, k.lent ?? 99, !k.urg && this.urgs && this.seRange(k) ? 3.4 : 99); k.lent = undefined;
      const v0 = k.v; k.sf = soft < 40; k.v = Math.max(0, Math.min(k.v + [3.6, 2, 3, 5.5, 2][k.kind] * (.4 + .6 * grip) * dt, VMAX[k.kind] * (k.urg ? 1.45 : 1) * (.45 + .55 * grip), curve, pass && pass.p - k.p < (LEN[pass.kind] + len) / 2 + 3 + (pass.tail || 0) ? 2.4 : 99, (gap - 2) * .9, k.dv !== undefined ? 1.9 : 99)); if (k.hail > this.t) k.v = Math.max(0, Math.min(k.v, v0 - 7 * dt)); if (creep && k.v > 2) k.v = Math.min(k.v, Math.max(2, v0 - 7 * grip * dt)); if (k.sf) k.v = Math.max(Math.min(k.v, Math.max(0, (soft - 1) * .9)), v0 - 9.5 * grip * dt, 0); k.p += k.v * dt; k.odo += k.v * dt; this.pose(k);
      if (k.urg && k.job?.k === 'sos' && !k.job.fini && this.presque(k, dt)) { k.dwell = this.surPlace(k, k.job); k.drop = false; k.wait = 0; k.att = 0; continue; }
      if (stop && k.p > k.to.p - .7 || k.drop) {
        if (k.bus) { this.busStop(k); continue; }
        if (k.to.s !== undefined && Math.abs(k.lat - LANES[1]) > .4) { k.drop = false; k.wait = 0; k.miss = (k.miss || 0) + 1; if (k.miss > 2) { this.unspot(k); k.to = this.dock(k.to.fb, 0); } k.skip = true; continue; } // mal placé : il refait un tour
        if (k.to.s !== undefined) { k.sl = k.to.s; k.ph = 'wait'; k.wait = 0; k.v = 0; const [dx, L] = this.parkLen(k); k.s = 0; k.L = L + Math.max(0, k.p - this.city.slots[k.sl].p - dx); continue; }
        if (k.to.fz) { this.fretEntre(k); continue; }
        if (k.to.g) { k.ph = 'in'; k.s = 0; k.gb = k.to.g; k.wait = 0; continue; }
        if (k.cab) { k.drop = false; k.wait = 0; if (k.c === ME) { this.arrive(ME, k.to); k.c = -1; } else if (!k.told) { k.told = true; k.dwell = 50; k.cab.here = true; this.emit('cab', { id: k.id, x: k.x, z: k.z }); continue; } else if (k.cab.here) { k.cab.here = false; this.emit('cabgone', {}); } k.cab = null; k.taxi = true; k.dwell = 2; k.to = this.dock(k.base, 0); continue; }
        if (k.tour) { if (k.job) { if (k.fac !== undefined) k.job.f = k.fac; if (k.job.k === 'sos' && !k.job.fini) { k.dwell = this.surPlace(k, k.job); k.drop = false; k.wait = 0; continue; } if (k.job.k !== 'sos') this.deliver(k.job); k.dwell = k.job.k === 'sos' ? 0 : k.kind === 1 ? 9 : 6; k.job = null; k.drop = false; k.wait = 0; } if (k.tour.length) { k.job = k.tour.shift(); k.to = k.job.door; continue; } }
        gone = k.dead = true; const q = this.lane(k); q.splice(q.indexOf(k), 1); this.nk[k.kind]--;
        if (!k.tour) { this.arrive(k.c, k.to); this.done.car++; if (k.kind === 3) this.done.moto = (this.done.moto || 0) + 1; }
      }
    }
    if (gone) this.cars = this.cars.filter(k => !k.dead);
  }
  // Tournées : une liste d'étapes { door, b, n, k } ; k : 'raw' matières, 'stock' livraison, 'trash' collecte, 'home' retour
  deliver(j) { const b = j.b; if (j.k === 'home' || j.k === 'rond') return; if (j.fret) { this.livreFret(j); if (j.k === 'h2') return; } if (j.k === 'pat') { this.fac.add(j.bl, j.f, .05); return; } if (j.k === 'police') return; if (j.k === 'annule') return; this.done.freight++; if (j.k === 'foyers') { const n = this.livreFoyers(b); j.f.stock = Math.max(0, j.f.stock - n); b.due = false; } else if (j.k === 'raw') { b.raw += j.n; b.dueRaw = false; } else if (j.k === 'trash') { if (j.lot) j.lot.q += b.trash; b.trash = 0; b.dueT = false; } else { b.stock += j.n; b.due = false; if (j.fe) this.recoitFerme(b, j.fe); } }
  tour(kind, from, jobs) { jobs = jobs.map(j => j.g ? { ...j, door: this.dock(j.g, kind) } : j); if (this.nk[kind] + this.gq.reduce((a, q) => a + (q.jobs && q.kind === kind), 0) >= CAP[kind]) return false; this.gq.push({ b: from, kind, jobs, c: -1, t: this.t }); for (const j of jobs) if (j.b) { if (j.k === 'raw') j.b.dueRaw = true; else if (j.k === 'trash') j.b.dueT = true; else j.b.due = true; } return true; }
  busStop(k) { // descente, montée, puis cap sur l'arrêt suivant
    const u = k.bus, L = this.city.lines[u.l], S = this.city.stations, j = u.at, att = this.regule(u, L, j); this.timed(L, j, u, att); const D = S[L.stops[j].st].door, keep = [], bas = [], haut = []; k.drop = false; k.wait = 0;
    for (const q of u.pax) if (q.j === j) { if (q.c === ME) { this.mv = null; this.emit('alight', { st: L.stops[j].st, l: L.id, j }); } else bas.push(q); this.done.bus = (this.done.bus || 0) + 1; } else keep.push(q); if (bas.length && !this.auBus(u, k, L, j, bas, true)) for (const { c } of bas) { this.gate[c] = -1; this.x[c] = D.x; this.z[c] = D.z; this.walkTo(c, D, this.city.B[this.dest[c]].door); }
    u.pax = keep; const w = L.wait[j]; if (u.off) { u.off = false; } while (w.length && u.pax.length < 70 * Math.max(1, this.pop / REF)) { const q = w.shift(); if (q.c === ME) { this.mv = { q, v: u }; this.emit('board', { bus: k.id, l: u.l }); } else haut.push(q); u.pax.push(q); } if (haut.length && !this.auBus(u, k, L, j, haut)) for (const { c } of haut) this.st[c] = RIDE;
    k.dwell = (Math.hypot(D.x - this.me.x, D.z - this.me.z) < 9 && this.me.on ? 9 : 5) + att; u.at = (j + 1) % L.stops.length; const T = S[L.stops[u.at].st].door; k.to = { ...T, p: Math.max(LEN[4] / 2 + 1, Math.min(T.p, SEGL - LEN[4] / 2 - 1)) };
  }
  // Régulation : un bus en avance sur son temps de parcours habituel, ou trop près du précédent, attend un peu à l'arrêt (15 s, soit 7 min de jeu, au plus)
  regule(u, L, j) { const o = L.stops[j], t = this.t, tour = L.stops.reduce((a, q) => a + q.leg, 0) / Math.max(1, this.buses.filter(b => b.l === u.l && b.car).length), av = u.ta && o.n ? o.leg - (t - u.ta) : 0, pr = o.dep ? tour * .45 - (t - o.dep) : 0, h = Math.max(0, Math.min(15, Math.max(av, pr))); o.dep = t + h; return h; }
  timed(L, j, v, att = 0) { const o = L.stops[j]; if (v.ta) { o.leg += (Math.min(o.leg * 2, this.t - v.ta) - o.leg) * (o.n ? .3 : .8); o.n = 1; } v.ta = this.t + att; }
  // Tableau des passages : pour chaque arrêt, les prochains véhicules réels [ligne, direction, secondes, à quai, rang de l'arrêt sur la ligne]
  boards() {
    const S = this.city.stations, out = S.map(() => []), t = this.t, push = (l, L, j, e, q) => out[L.stops[j].st].push([l, L.stops[j].to, Math.max(0, e - t), q, j]);
    const run = (l, L, j0, first, ta) => { const n = L.stops.length; let e = first; for (let k = 0; k < n; k++) { const j = (j0 + k) % n; if (k) e += L.stops[j].leg; push(l, L, j, e, 0); } };
    for (const r of this.trains) { const L = this.city.lines[r.l], n = L.stops.length; if (r.dwell > 0) { push(r.l, L, r.nx, t, 1); const j = (r.nx + 1) % n; run(r.l, L, j, Math.max(t + r.dwell + 3, r.ta + L.stops[j].leg)); } else { const d = (L.stops[r.nx].s - r.s + L.len) % L.len; run(r.l, L, r.nx, Math.max(t + d / 16, (r.ta || t) + L.stops[r.nx].leg)); } }
    for (const u of this.buses) if (u.car) { const L = this.city.lines[u.l], n = L.stops.length, D = S[L.stops[u.at].st].door, p = this.carPos(u.car); if (u.car.dwell > 0) push(u.l, L, (u.at + n - 1) % n, t, 1); run(u.l, L, u.at, Math.max(t + (Math.abs(D.x - p[0]) + Math.abs(D.z - p[1])) / 8, (u.ta || t) + L.stops[u.at].leg)); }
    return out.map(o => o.sort((a, b) => a[2] - b[2]).slice(0, 6));
  }
  hop(st, l, to, q) { // montée directe dans un tram ou un bus à quai ; q : le quai où l'on attend, quand la ligne en a deux dans la même station
    if (this.mv) { const m = this.mv; m.v.pax = m.v.pax.filter(p => p !== m.q); this.mv = null; }
    const S = this.city.lines, dj = L => to === undefined ? -1 : L.stops.findIndex(o => o.st === to); if (q !== undefined && !this.trains.some(r => r.l === l && r.dwell > 0 && r.nx === q)) { const L = S[l], n = L.stops.length, r = this.trains.find(r => r.l === l && r.man === undefined && r.nx === (q + 1) % n && (r.s - L.stops[q].s + L.len * 1.5) % L.len - L.len / 2 < .6); if (r) { r.nx = q; r.v = 0; r.dwell = 4; } } /* la rame s'ébranle à peine : les portes se rouvrent */
    for (const r of this.trains) { const L = S[r.l]; if (r.l === l && r.dwell > 0 && (q === undefined ? L.stops[r.nx].st === st : r.nx === q)) { const n = L.stops.length; let j = -1; for (let k = 1; k < n && to !== undefined; k++) if (L.stops[(r.nx + k) % n].st === to) { j = (r.nx + k) % n; break; } const q = { c: ME, j }; r.pax.push(q); this.mv = { q, v: r }; r.dwell = Math.max(r.dwell, 4); /* le temps d'entrer */ this.emit('board', { train: r.id, l }); return true; } }
    for (const u of [...this.buses].sort((a, b) => (b.l === l) - (a.l === l))) { const L = S[u.l], n = L.stops.length; if (u.car && u.car.dwell > 0 && L.stops[(u.at + n - 1) % n].st === st) { const q = { c: ME, j: dj(L) }; u.pax.push(q); this.mv = { q, v: u }; u.car.dwell = Math.max(u.car.dwell, 4); this.emit('board', { bus: u.car.id, l: u.l }); return true; } } return false;
  }
  off() { // demande d'arrêt, ou descente immédiate si les portes sont ouvertes
    const m = this.mv; if (!m) return; const v = m.v, L = this.city.lines[v.l], n = L.stops.length, bus = !!L.bus, open = bus ? v.car && v.car.dwell > 0 : v.dwell > 0; if (open) { const j = bus ? (v.at + n - 1) % n : v.nx; v.pax = v.pax.filter(q => q !== m.q); v.man = undefined; v.jq = 1; this.mv = null; const k = bus ? v.car : v; k.dwell = Math.max(k.dwell, 5); this.emit('alight', { st: L.stops[j].st, l: v.l, j }); } else m.q.j = bus ? v.at : v.nx;
  }
  myRide() { const m = this.mv; if (!m) return null; const v = m.v, L = this.city.lines[v.l], n = L.stops.length, bus = !!L.bus, open = bus ? !!(v.car && v.car.dwell > 0) : v.dwell > 0, j = open ? bus ? (v.at + n - 1) % n : v.nx : bus ? v.at : v.nx, nx = open ? (j + 1) % n : j, d = bus ? 0 : (L.stops[v.nx].s - v.s + L.len) % L.len; return { l: v.l, open, at: L.stops[j].st, next: L.stops[nx].st, to: m.q.j >= 0 ? L.stops[m.q.j].st : -1, n: v.pax.length, v: bus ? v.car ? v.car.v : 0 : v.v, d, man: v.man !== undefined, dir: L.stops[nx].to }; }
  // Accident : une personne heurtée tombe ; légère, elle se relève ; grave, une ambulance vient la chercher
  hit(c, x, z, v, by) {
    if (c < 0 || c >= this.pop) return; const s = this.st[c]; if (s === LOIN && this.cpRenverse(c, x, z, v)) return this.emit('hurt', { c, n: this.name(c), g: false, auto: by === 'auto' }); if (s !== WALK && s !== WAIT) return; this.tick(c); if (s === WALK) { this.lache(c); this.uncross(c); const i = this.walkers.indexOf(c); if (i >= 0) this.walkers.splice(i, 1); } else for (const L of this.city.lines) L.wait = L.wait.map(w => w.filter(q => q.c !== c));
    this.st[c] = DOWN; this.x[c] = x; this.z[c] = z; this.ox[c] = this.oz[c] = 0; this.gate[c] = -1; const g = v > 6.5; this.downs.push({ c, x, z, g, t: this.t + (g ? 80 : 7 + this.R() * 8), by }); this.energy[c] *= g ? .2 : .6; this.hurt++; if (by === undefined) { this.acc++; if (g) this.emit('news', { m: `Accident : ${this.name(c)} renversé, secours en route` }); }
    if (by) this.emit('hurt', { c, n: this.name(c), g, auto: by === 'auto' }); if (g) this.samu(x, z);
  }
  scrap(k) { k.scr = true; if (k.nav !== undefined) this.cpPerte(k); if (k.job?.k === 'cp' && this.cp) this.perdCamion(k); if (k.eq) this.debarque(k); this.unspot(k); if (k.c >= 0) this.vt[k.c] = 0; const l = this.lane(k), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); k.dead = true; this.cars = this.cars.filter(q => q !== k); this.nk[k.kind]--; if (k.bus) { if (this.mv && this.mv.v === k.bus) this.mv = null; for (const q of k.bus.pax) if (q.c !== ME) this.eject(q.c, k.x, k.z); k.bus.pax = []; k.bus.ta = 0; k.bus.car = null; } else if (k.tour) { for (const j of [k.job, ...k.tour]) if (j?.b) { if (j.k === 'raw') j.b.dueRaw = false; else if (j.k === 'trash') j.b.dueT = false; else j.b.due = false; } } else if (k.c >= 0) this.eject(k.c, k.x, k.z); }
  boom(x, z, rad, crush, by = true, y = 0, feu = false) { // explosion ou écrasement : véhicules détruits, passants soufflés
    const w = [], f = []; let v = 0; for (const k of [...this.cars]) { if (k.c === ME || k.x === undefined || Math.abs((k.y || 0) - y) > 5 || Math.hypot(k.x - x, k.z - z) > rad + (crush ? 0 : LEN[k.kind] * .3)) continue; if (crush && k.mil >= 2) continue; w.push({ id: k.id, kind: k.kind, x: k.x, z: k.z, h: k.h, y: k.y || 0, pi: k.pi || 0 }); if (k.fac !== undefined) f.push(k.fac); const c = k.c; this.scrap(k); if (c >= 0 && this.st[c] === WALK) { this.hit(c, k.x + Math.cos(k.h) * 2.2, k.z - Math.sin(k.h) * 2.2, crush ? 4 : 8, by); v++; } }
    if (y < 3) this.city.slots.forEach((o, q) => { if (this.ps[q] >= 0 && Math.hypot(o.x - x, o.z - z) < rad + (crush ? 0 : 1.5)) { const g = this.grab(q); w.push(g); } });
    if (!crush && y < 3) for (const c of [...this.walkers]) { const [px, pz] = this.vuEn(c), dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); if (d > rad || this.leg[c] === 5 && this.rt?.get(c)?.y > 2) continue; const q = (rad - d) * .9 / (d || 1); this.hit(c, px + dx * q, pz + dz * q, d < rad * .6 ? 9 : 4, by); v++; } if (!crush && y < 3 && (feu || w.length)) this.epave(x, z, 'un véhicule en feu', true); return { w, f, v, x, z, crush: !!crush };
  }
  police(x, z, n) { // on détourne d'abord les patrouilles déjà en route, puis on fait sortir celles des postes
    const D = this.city.B.map(b => b.door).reduce((a, b) => Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b), d = q => Math.hypot(q.x - x, q.z - z); let i = 0; for (const k of this.cars.filter(k => k.fac === 0 && !k.ph && d(k) < 340).sort((a, b) => d(a) - d(b))) { if (i >= n) break; k.pol = true; k.tpol = this.t; k.to = D; k.job = { door: D, k: 'police' }; if (!k.tour?.length) k.tour = [{ door: this.dock(k.base || this.posts[0], k.kind), k: 'home' }]; i++; }
    for (const b of [...this.posts, this.city.B[this.fac.hq[0]]].sort((a, b) => d(a) - d(b))) { if (i >= n) break; const m = n > 3 && i === 0 ? 2 : 0, k = this.out(b, -1, D, MIL[m].kind, milId(m, 0, this.fac.q)); if (!k) continue; this.fac.q++; k.mil = m; k.fac = 0; k.pol = true; k.tpol = this.t; k.base = b; k.job = { door: D, k: 'police' }; k.tour = [{ door: this.dock(b, k.kind), k: 'home' }]; i++; }
  }
  stepBuses() { for (const u of this.buses) if (!u.car) { const L = this.city.lines[u.l], D = this.city.stations[L.stops[u.at].st].door, k = this.out(this.depot, -1, D, 4); if (k) { u.car = k; k.bus = u; k.base = this.depot; } } }
  stepTrains(dt) {
    const S = this.city.stations;
    for (const r of this.trains) {
      const L = this.city.lines[r.l];
      if (r.man !== undefined && r.dwell > 0 && r.dwell < 1 && r.man <= 0) continue; // au poste de conduite : on attend l'ordre de départ
      if (r.dwell > 0) { if (!r.jq && this.me.plat === L.stops[r.nx].st) { r.jq = 1; r.dwell = Math.max(r.dwell, 7); } /* le joueur arrive sur le quai, portes ouvertes : on lui laisse le temps d'entrer */ if (r.dwell < .6 && (r.dm = (r.dm || 0) + dt) < 18 && this.enCours(r, 'rame')) continue; r.dwell -= dt; if (r.dwell <= 0) r.dm = 0; if (r.dwell <= 0) r.nx = (r.nx + 1) % L.stops.length; continue; }
      let d = (L.stops[r.nx].s - r.s + L.len) % L.len; if (d > L.len - 2) d = 0;
      let lim = d; for (const o of this.trains) if (o !== r && o.l === r.l) lim = Math.min(lim, Math.max(0, (o.s - r.s + L.len) % L.len - 46));
      if (r.man !== undefined) { // conduite manuelle : traction, freinage, arrêt à quai seulement si l'on s'arrête devant
        r.v = Math.max(0, Math.min(24, Math.sqrt(6 * Math.max(0, lim === d ? 999 : lim)) + .2, r.v + (r.man > 0 ? 2.6 : r.man < 0 ? -4.2 : -.12) * dt)); r.s = (r.s + r.v * dt) % L.len; let e = (L.stops[r.nx].s - r.s + L.len) % L.len; if (e > L.len - 60) e -= L.len; if (e < -7) { r.nx = (r.nx + 1) % L.stops.length; continue; } if (r.v > .15 || Math.abs(e) > 3.5) continue; d = 0;
      } else
      r.v = Math.min(19, r.v + 3 * dt, Math.sqrt(6 * lim) + (lim > .1 ? .25 : 0)); r.s = (r.s + Math.min(r.v * dt, d)) % L.len;
      if (d < .4) {
        { const F = L.stops[r.nx].pf, q = linePos(L, r.s); r.cq = (F.x - q[0]) * -Math.cos(q[2]) + (F.z - q[1]) * Math.sin(q[2]) > 0 ? 1 : -1; } r.v = 0; r.jq = this.me.plat === L.stops[r.nx].st ? 1 : 0; r.dwell = r.jq ? 9 : 5; const j = r.nx; this.timed(L, j, r); const D = portillon(this.city, L.stops[j]), keep = [], bas = [], haut = [];
        for (const q of r.pax) if (q.j === j) { if (q.c === ME) { this.mv = null; r.jq = 1; this.emit('alight', { st: L.stops[j].st, l: L.id, j }); } else bas.push(q); this.done.metro++; } else keep.push(q); if (bas.length && !this.auTram(r, L, j, bas, true)) for (const { c } of bas) { this.gate[c] = -1; this.x[c] = D.x; this.z[c] = D.z; this.walkTo(c, D, this.city.B[this.dest[c]].door); }
        r.pax = keep; const w = L.wait[j]; while (w.length && r.pax.length < 140 * Math.max(1, this.pop / REF)) { const q = w.shift(); if (q.c === ME) { this.mv = { q, v: r }; this.emit('board', { train: r.id, l: r.l }); } else haut.push(q); r.pax.push(q); } if (haut.length && !this.auTram(r, L, j, haut)) for (const { c } of haut) this.st[c] = RIDE;
      }
    }
  }
  step(dt) {
    this.t += dt; const t = this.t;
    for (let c = 0; c < this.pop; c++) if (this.st[c] === IN && this.until[c] < t) this.think(c);
    const vx = this.vx ?? this.me.x, vz = this.vz ?? this.me.z, near = c => Math.abs(this.x[c] - this.me.x) + Math.abs(this.z[c] - this.me.z) < 260 || Math.abs(this.x[c] - vx) < 160 && Math.abs(this.z[c] - vz) < 160, W = this.walkers; this.fr = (this.fr | 0) + 1; let o = 0;
    for (let i = 0; i < W.length; i++) { // niveau de détail : loin du joueur, on avance un pas sur quatre, quatre fois plus grand
      const c = W[i]; let on = true;
      if (near(c)) on = this.walkStep(c, dt); else if ((this.fr + c) % 4 === 0) on = this.walkStep(c, dt * 4);
      if (on === 2) continue; if (on) { W[o++] = c; continue; } // 2 : il est passé à autre chose (quai, rame, garage)
      if (this.gate[c] >= WALKTO) { const q = this.gate[c] - WALKTO; if (this.vs[c] !== q) { if (c >= 0) this.walkOn(c, this.city.slots[q].door); continue; } this.gate[c] = -1; this.st[c] = CAR; this.pq.push({ c, s: q, t: this.t }); continue; } // il monte dans sa voiture, ou constate qu'elle a disparu
      if (this.gate[c] >= 0) { const g = this.gate[c]; this.st[c] = WAIT; this.city.lines[g / 10000 | 0].wait[(g / 100 | 0) % 100].push({ c, j: g % 100 }); }
      else { this.done.walk++; this.arrive(c); }
    }
    // des marcheurs ont pu être ajoutés pendant la boucle : ils sont déjà en fin de liste
    W.length = o;
    if (this.downs.length) this.stepDowns(); this.stepBuses(); this.stepGar(); this.stepPark(); this.stepCars(dt); this.stepCiel(dt); this.stepPort(dt); this.stepFret(dt); this.stepFly(dt); this.stepDrones(dt); this.stepEssaim(dt); if (this.el) this.stepCollecte(dt); if (this.cp) this.stepCampagne(dt); this.stepTrains(dt); this.stepAsc(dt);
    if (t - (this.ls || 0) >= 2) { this.ls = t; this.second(); }
  }
  second() { // énergie, fret, météo, statistiques
    const { B } = this.city, R = this.R, h = this.hour(), n = this.pop, cnt = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; let hungry = 0, broke = 0, jobless = 0;
    for (const b of B) b.awake = 0; const zh = [0, 0, 0, 0, 0], zn = [0, 0, 0, 0, 0];
    for (let c = 0; c < n; c++) { const s = this.st[c]; if (s) cnt[4 + s]++; else { cnt[this.act[c]]++; if (this.act[c]) B[this.loc[c]].awake++; } const z = B[this.home[c]].zone; zn[z]++; if (this.hunger[c] > .75) { hungry++; zh[z]++; } if (this.money[c] < 9) broke++; if (this.work[c] < 0 && this.age[c] < 68) jobless++; } if (this.cp) jobless -= this.compteCampagne(cnt); if (this.el) jobless -= this.compteBergers(cnt); // les bergers ont un métier
    const dem = new Float32Array(N * N); let tot = 0; const night = (h < 7 || h > 18 ? 1.25 : 1) * (1 + .011 * Math.max(0, 14 - this.sky.T) + .016 * Math.max(0, this.sky.T - 25)) / 1.05;
    for (const b of B) { const e = (b.vol * 4e-5 + b.awake * .012 * REF / n) * (b.type === 4 ? 1.6 : 1) * night; dem[b.block] += e; tot += e; }
    if (!this.capacity) this.capacity = tot * 1.32; const base = this.capacity;
    if (this.powOut && this.t > this.powOut) { this.powOut = 0; this.surt = this.t + 120 * SPM; this.emit('news', { m: 'Réacteur 2 reconnecté : retour à pleine puissance', good: 1 }); }
    if (!this.powOut && R() < .0012) { this.powOut = this.t + (50 + R() * 100) * SPM; this.powLoss = .25 + R() * .2; this.emit('news', { m: 'Avarie sur le réacteur 2 : délestage en cours' }); }
    const cap = base * (this.powOut ? 1 - this.powLoss : 1) + this.secoursH2(base); let used = tot; const pow = new Uint8Array(N * N).fill(1);
    if (used > cap) for (const z of [4, 2, 3, 1]) for (let q = 0; q < N * N && used > cap; q++) if (this.city.zone[q] === z && dem[q]) { pow[q] = 0; used -= dem[q]; }
    this.pow = pow; const cut = pow.reduce((s, v) => s + !v, 0);
    let goods = 0, shops = 0, dry = 0; for (const b of B) {
      b.trash += b.occ * .0018 * REF / n;
      if (b.type === 2) {
        shops++; goods += b.stock; b.price = Math.round(7 + 9 * Math.max(0, 1 - b.stock / 160)); if (b.stock < 3) { dry++; if (!b.dry) { b.dry = true; this.emit('news', { m: `Rupture de stock : ${b.name}, ${ZONES[b.zone]}` }); } } else if (b.stock > 40) b.dry = false;
      }
    }
    this.produire(); for (let y = 0; y < VILLE.tournees; y++) this.logistics(); this.stepVie(); this.minutePort(); this.stepSecours(); this.ronde(); this.fac.step(this); this.incendies(); if (this.el) this.minuteElevage(); if (this.cp) { this.minuteCampagne(); this.stepCamions(); this.rachatEngins(); }
    this.saison(); const day = Math.floor((this.t / SPM - 360) / 1440); if (this.day !== undefined && day !== this.day) { for (let c = 0; c < n; c++) this.money[c] = this.age[c] < 18 ? Math.min(60, this.money[c] + 14) : Math.max(0, this.money[c] - [38, 78, 260][this.cls[c]]) + (this.work[c] < 0 ? 62 : 0); this.emit('rent', {}); this.effectifs(); this.jourUsines(); if (this.el) this.jourElevage(); if (this.cp) this.jourCampagne(); this.sosH = this.sos; this.sos = this.sosVide(); } if (this.day !== undefined && day !== this.day) { this.commY = this.comm; this.comm = [0, 0, 0, 0, 0, 0]; } this.day = day;
    this.sky.hour = h; this.sky.step(1); const W = this.sky; this.rain = W.rain > .06 ? 1 : 0; const lab = W.label(); if (lab !== this.lab) { if ((lab === 'orage' || lab === 'tempête de neige') && this.lab) this.emit('news', { m: lab === 'orage' ? 'Orage sur la ville : navettes au sol' : 'Tempête de neige : circulation ralentie' }); this.lab = lab; }
        const slow = this.cars.filter(k => k.v < 1).length, jam = this.cars.length > 90 && slow / this.cars.length > .75; if (jam && !(this.jam > this.t)) { this.jam = this.t + 400; this.emit('news', { m: 'Circulation saturée : ' + slow + ' véhicules à l\'arrêt' }); }
    const ten = zh.map((v, z) => Math.min(1, v / (zn[z] || 1) * 2.2 + this.city.zone.reduce((s, q, i) => s + (q === z && !pow[i]), 0) / Math.max(1, this.city.zone.filter(q => q === z).length) * .6 + [.04, .1, .12, .16, .24][z]));
    const dehors = [0, 0]; for (let c = 0; c < n; c++) if (this.st[c] === IN && B[this.loc[c]].type === PARC) dehors[this.age[c] < 18 ? 0 : 1]++;
    this.stats = { cnt, dehors, hungry, broke, jobless, power: used, demand: tot, cap, cut, goods: goods / shops, dry, cars: this.cars.length, kinds: [...this.nk, 0].slice(0, 5).concat(this.drn.reduce((a, d) => a + (d.s === 'vol'), 0)), slow, ten, done: this.done, waiting: cnt[4 + WAIT], sky: this.sky.state(), hurt: this.hurt, acc: this.acc, comm: this.comm, commY: this.commY, park: [this.ps.reduce((a, v) => a + (v >= 0), 0), this.ps.length], owners: this.vt.reduce((a, v) => a + (v > 0), 0), vie: this.bilanVie(), ind: this.bilanUsines(), sos: this.bilanSecours() };
  }
  who(id) { // qui est à bord, et pourquoi
    const B = this.city.B, W = ['rentre dormir', 'rentre chez lui', 'va au travail', 'va manger', 'sort se détendre'], T = o => ({ id, ...o }), cq = this.cp && this.quiCampagne(id); if (cq) return cq; if (id >= SD0 && id < SD0 + 1e5) return this.quiEssaim(id); if (id >= DR0 && !sosDe(id)) return this.qui(id); if (id >= LO0 && id < DR0) return this.quiCiel(id); if (id >= AE0 && !sosDe(id)) return this.quiVol(id); const f = this.fly.find(f => f.id === id); if (f) return T({ t: 'Navette privée', w: this.name(f.c), d: `${W[this.next[f.c]]} : ${B[f.b].name}`, from: B[this.loc[f.c]].name, c: f.c });
    const k = this.cars.find(k => k.id === id); if (k && id >= FZ0) return this.quiFret(k); if (!k) { const c = id - 1e6; if (c < 0 || c >= this.pop || this.vs[c] < 0) return null; const s = this.st[c]; return T({ t: 'Voiture garée', w: `À ${this.name(c)}, ${this.age[c]} ans`, d: s === CAR ? 'Au volant, attend de pouvoir sortir' : s ? 'En chemin' : `${ACT[this.act[c]]} : ${B[this.loc[c]].name}`, c }); } if (k.bus) { const n = [0, 0, 0, 0, 0]; for (const q of k.bus.pax) if (q.c >= 0) n[this.next[q.c]]++; const L = this.city.lines[k.bus.l], S = this.city.stations; return T({ t: L.name, w: `${k.bus.pax.length} voyageurs`, d: `Prochain arrêt : ${S[L.stops[k.bus.at].st].name.replace(', bus', '')}`, n, from: this.depot.name }); }
    if (k.c >= 0) return T({ t: k.kind === 3 ? 'Moto' : 'Voiture', w: `${this.name(k.c)}, ${this.age[k.c]} ans`, d: `${W[this.next[k.c]]} : ${B[this.dest[k.c]].name}`, from: B[this.loc[k.c]].name, c: k.c }); const base = k.base ? k.base.name : ''; if (k.cab || k.taxi) return T({ t: 'Taxi', w: k.cab ? 'Course en cours' : 'Libre, rentre au garage', d: '', from: base }); if (k.eq) return T(this.quiSecours(k)); if (k.fac !== undefined) return T({ t: MIL[k.mil].n, w: 'Patrouille', d: k.pol ? 'Recherche un suspect' : k.job && k.job.bl !== undefined ? `Vers ${B.find(b => b.block === k.job.bl)?.name || 'son secteur'}` : 'Rentre au quartier général', from: base, f: k.fac });
    if (k.job?.k === 'rond') return T({ t: ['Taxi autonome', 'Camion autonome', 'Van autonome', 'Coursier autonome'][k.kind], w: k.rond ? 'En ronde sur les voies rapides' : 'Rejoint la rocade', d: k.rond ? `Rentre dans ${Math.max(1, Math.round((k.rond - this.t) / SPM / 60))} h` : '', from: base }); const j = k.job, V = { stock: 'livre', raw: 'apporte des matières à', trash: 'collecte les déchets de' }; return T({ t: k.kind === 1 ? 'Camion' : 'Van de livraison', w: j && j.b ? `${V[j.k][0].toUpperCase() + V[j.k].slice(1)} ${j.b.name}` : 'Rentre au dépôt', d: k.tour && k.tour.length > 1 ? `Encore ${k.tour.length - 1} étape${k.tour.length > 2 ? 's' : ''} ensuite` : '', from: base });
  }
  info(c) {
    if (c < 0 || c >= this.pop) return null; this.tick(c); const B = this.city.B, w = this.work[c], s = this.st[c], b = s ? B[this.dest[c]] : B[this.loc[c]], f = this.friend[c], wt = w < 0 ? 0 : B[w].type;
    const why = ['pour dormir', 'pour rentrer', 'pour travailler', 'pour manger', 'pour se détendre'][this.next[c]], how = ['', 'Marche', 'Attend le tram ou le bus', 'Dans le tram ou le bus', 'En voiture', this.vt[c] === 3 && this.fly.some(f => f.c === c) ? 'En navette volante' : this.aer.some(f => f.cli === c) ? 'Attend un aérotaxi sur le toit, puis' : 'En aérotaxi', 'Blessé, au sol, en route'][s], cr = this.cross[c] < 0 && s === WALK && this.gate[c] >= WALKTO ? ' (rejoint sa voiture)' : s === WALK && this.gate[c] >= 0 ? ' (par le tram ou le bus)' : '';
    const say = this.age[c] < 18 && this.hunger[c] < .7 ? s && this.next[c] === 2 ? 'Je vais être en retard en classe !' : b.sub === 'noel' ? ['Il est plus haut que la gare !', 'J\'ai demandé une peluche de lumia.', 'On peut avoir une crêpe ? Allez…', 'J\'ai compté cent boules, après j\'ai perdu.'][c % 4] : b.type === PARC ? ['On joue, tu veux être le loup ?', 'T\'as vu mon ballon ?', 'C\'est moi qui compte !', 'Il est à qui, ce lumia ?'][c % 4] : this.act[c] === 2 && !s ? 'Vivement la récré.' : s && this.next[c] === 4 ? 'Je vais jouer dehors !' : 'J\'ai encore des devoirs.' : !s && b.sub === 'noel' ? (this.act[c] === 2 ? ['Trois semaines de travail. C\'est déjà ça.', 'Goûtez, c\'est encore chaud.', 'Ça fait du bien de voir du monde sourire.'] : ['Un vrai sapin. Enfin, presque.', 'Ça sent la cannelle jusqu\'à la station.', 'Je viens tous les ans pour les marrons.', 'On oublierait presque la pluie.', 'Je cherche un cadeau, je n\'ai aucune idée.'])[c % (this.act[c] === 2 ? 3 : 5)]: this.hunger[c] > .75 ? (this.money[c] < 9 ? 'J\'ai faim et plus un crédit. Classique.' : 'Je tuerais pour un bol de nouilles.') : !this.pow[B[this.home[c]].block] ? 'Plus de courant chez moi. La Couronne, elle, brille toujours.' : this.money[c] < 30 ? 'Le loyer tombe à six heures. Je ne l\'ai pas.' : this.energy[c] < .3 ? 'Je dors debout.' : s && this.next[c] === 4 && B[this.loc[f]] === b ? `Je rejoins ${this.name(f)}.` : w < 0 && this.age[c] < 68 ? 'Toujours pas d\'embauche aux Forges.' : s && this.next[c] === 2 ? 'Pas le temps, je prends mon service.' : this.sky.storm > .35 ? 'Ça tonne. Je ne traîne pas.' : this.sky.snow > .1 ? 'Même la neige est grise, ici.' : this.rain ? 'Cette pluie a un goût de métal.' : this.sky.T < -4 ? 'Il gèle à fendre le béton.' : this.sky.T > 29 ? 'On étouffe. Le bitume colle.' : this.sky.fog > .35 ? 'On n\'y voit pas à dix mètres.' : this.fun[c] < .35 ? 'Il faut que je sorte un peu.' : 'Tranquille. Autant que possible, ici.';
    const J = JOBS[wt], V = this.dire(c), met = w >= 0 && this.metier(c, B[w]);
    return this.ficheCampagne(c, this.ficheBerger(c, { c, name: this.name(c), age: this.age[c], job: w >= 0 && B[w].sub === 'noel' ? `tient le chalet « ${CHALETS[Math.max(0, this.chaletDe(c)) % CHALETS.length].n} » jusqu'au 31 décembre` : this.age[c] < 18 && w >= 0 ? `élève, ${B[w].name}` : w >= 0 && B[w].sub === 'ecole' ? `enseigne, ${B[w].name}` : w < 0 ? (this.age[c] >= 68 ? 'à la retraite' : 'sans emploi') : `${met || J[c % J.length]}, ${B[w].name}`, home: `${B[this.home[c]].name}, ${ZONES[B[this.home[c]].zone]}`, now: V.now ? V.now : s ? `${how} vers ${b.name}${cr}, ${why}` : `${b.sub === 'noel' ? this.act[c] === 2 ? 'Sert les clients' : 'Flâne entre les chalets' : this.act[c] === 4 && b.type === PARC ? this.age[c] < 18 ? 'Joue dehors' : 'Se promène' : this.act[c] === 4 && b.type === 2 ? 'Fait des achats' : this.act[c] === 2 && this.age[c] < 18 ? 'En classe' : this.act[c] === 4 && SHOW[b.sub] ? `${b.sub === 'cine' ? 'Au cinéma' : 'Au théâtre'}, « ${showOf(b, this.hour(), 0).title} »` : ACT[this.act[c]]} (${b.name})`, hunger: this.hunger[c], energy: this.energy[c], fun: this.fun[c], money: Math.round(this.money[c]), friend: this.name(f), cls: this.cls[c], st: s, act: this.act[c], shift: this.shift[c], hasJob: w >= 0, say: V.say || say, soif: this.soif[c], foyer: this.foyerDe(c), cand: w < 0 && this.age[c] >= 18 && this.age[c] < 66 ? this.cand[c] : -1 }));
  }
  inRoom() { // occupants réels du lieu où se trouve le joueur : [citoyen, activité]
    if (!(this.room >= 0)) return null; const o = []; for (let c = 0; c < this.pop && o.length < (this.city.B[this.room].sub ? 140 : 90); c++) if (this.st[c] === IN && this.loc[c] === this.room && this.act[c]) o.push([c, this.act[c]]); return { b: this.room, o };
  }
  // Prise d'un véhicule par le joueur : le conducteur et les passagers descendent et finissent à pied
  eject(c, x, z, v) { if (c < 0) return; const D = this.city.B.map(b => b.door).reduce((a, b) => Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b), r = this.rt?.get(c); this.gate[c] = -1; this.cross[c] = -1; if (r && this.st[c] === WALK) return this.sur(c, this.x[c], this.z[c], [[D.x + this.ox[c], D.z + this.oz[c], 0]], 'rue', { d: D }); const d = q => Math.hypot(q.x - x, q.z - z), vu = this.enVue(x, z), Q = d(D) < 26 || !v && !vu ? D : this.city.slots.reduce((a, b) => d(a.door) < d(b.door) ? a : b).door; if (v && d(Q) < 45 && this.parLaPorte(c, v, x, z, Q)) return true; /* le trottoir le plus proche */ this.st[c] = WALK; this.walkers.push(c); if (vu && d(Q) < 45) this.sur(c, x + this.ox[c] * .5, z + this.oz[c] * .5, [[Q.x + this.ox[c], Q.z + this.oz[c]]], 'rue', { d: Q }); else { this.x[c] = D.x; this.z[c] = D.z; this.path(c, D, this.city.B[this.dest[c]].door); } }
  take(id, fly) {
    if (fly) { const f = this.fly.find(f => f.id === id); if (!f || f.y > 3.5) return null; this.fly = this.fly.filter(q => q !== f); const la = this.eject(f.c, f.x, f.z, { kind: 5, id, h: f.h, p: 0, presse: 1 }); return { id, kind: 5, x: f.x, z: f.z, h: f.h, ...(la ? { sor: [[f.c, 0]] } : {}), who: f.c >= 0 ? this.name(f.c) : null }; }
    const k = this.cars.find(k => k.id === id); if (!k && this.cp) return this.cpTake(id); if (!k || k.c === ME || k.v > 5 || k.ph || k.fz || k.susp) return null; if (k.bx) this.fz.pris = [...(this.fz.pris || []).slice(-21), id, k.bx.a, k.bx.r]; const eq = k.eq && [...k.eq], sor = []; if (k.eq) this.debarque(k); this.unspot(k); if (k.c >= 0) this.vt[k.c] = 0; const [x, z, h] = this.carPos(k), l = this.lane(k); l.splice(l.indexOf(k), 1); k.dead = true; this.cars = this.cars.filter(q => q !== k); this.nk[k.kind]--; let n = 0; if (k.nav !== undefined) this.cpPerte(k); if (k.job?.k === 'cp' && this.cp) this.perdCamion(k);
    if (k.bus) { for (const q of k.bus.pax) { if (q.c !== ME) this.eject(q.c, x, z); n++; } if (this.mv && this.mv.v === k.bus) this.mv = null; k.bus.pax = []; k.bus.ta = 0; k.bus.car = null; } else if (k.tour) { for (const j of [k.job, ...k.tour]) if (j?.b) { if (j.k === 'raw') j.b.dueRaw = false; else if (j.k === 'trash') j.b.dueT = false; else j.b.due = false; } } else if (this.eject(k.c, x, z, { kind: k.kind, id, h, p: 0, presse: 1 })) sor.push([k.c, 0]); eq?.forEach((c, i) => { if (this.parLaPorte(c, { kind: k.kind, id, h, p: i, presse: 1 }, x, z, this.portes(x, z))) sor.push([c, i]); });
    return { id, kind: k.kind, x, z, h, y: k.y || 0, pi: k.pi || 0, n, sor, who: k.c >= 0 && !k.tour && !k.bus ? this.name(k.c) : null };
  }
  ask(q, c) { // une demande du joueur à un habitant, avec un effet réel
    const B = this.city.B, D = d => Math.abs(d.x - this.me.x) + Math.abs(d.z - this.me.z);
    if (q === 'manger') { const s = B.filter(b => b.type === 2 && !b.sub && this.pow[b.block] && b.stock > 5).sort((a, b) => a.price * 40 + D(a.door) - b.price * 40 - D(b.door))[0]; return s ? { b: s.id, x: `${s.name}, ${ZONES[s.zone]}, ${s.price} crédits le bol` } : null; }
    if (q === 'course') { if (this.berger(c) || this.cp?.G.has(c)) return null; const h = B[this.home[c]], S = B.filter(b => b.type === 2 && this.pow[b.block] && Math.abs(b.x - h.x) + Math.abs(b.z - h.z) > 90).sort((a, b) => D(a.door) - D(b.door))[0]; if (!S) return null; const d = Math.abs(h.door.x - S.door.x) + Math.abs(h.door.z - S.door.z), pay = Math.round((22 + d * .13) * [.8, 1.1, 1.9][this.cls[c]]); return { m: { from: S.id, to: h.id, who: this.name(c), pay, min: Math.round((d + D(S.door)) / 2.2 / SPM + 45), c }, x: `un colis à prendre chez ${S.name}, à livrer chez moi, ${h.name}, ${ZONES[h.zone]}, ${pay} crédits` }; }
    if (q === 'donner') { this.money[c] += 10; this.fun[c] = Math.min(1, this.fun[c] + .15); return {}; }
    return null;
  }
  posOf(c) { // position rendue d'un citoyen, où qu'il soit
    const s = this.st[c]; if (s === CAR) { const k = this.cars.find(k => k.c === c); if (k) { const p = this.carPos(k); return [p[0], 1 + (k.y || 0), p[1], s]; } } if (s === FLY) { const f = this.volDe(c); if (f) { if (f.c === c) return [f.x, f.y, f.z, s]; const b = this.city.B[this.loc[c]], q = aire(b); return [q[0], b.h, q[1], s]; } }
    if (s === RIDE) for (const u of this.buses) if (u.car && u.pax.some(q => q.c === c)) { const p = this.carPos(u.car); return [p[0], 1, p[1], CAR]; }
    if (s === RIDE) for (const r of this.trains) if (r.pax.some(q => q.c === c)) { const L = this.city.lines[r.l], p = linePos(L, r.s); return [p[0], L.y, p[1], s]; }
    if (s === LOIN) { const cq = this.posCampagne(c); if (cq) return cq; const f = this.berger(c); return f ? [f.x, f.y, f.z, 0] : this.ouVoyage(c); } if (s === MIS) { const k = this.cars.find(k => k.eq?.includes(c)); if (k) return [k.x, 0, k.z, s]; } if (s === IN) { const d = this.city.B[this.loc[c]].door; return [d.x, 0, d.z, s]; } const r = s === WALK && this.leg[c] === 5 ? this.rt?.get(c) : null; return [this.x[c], r ? r.cab || r.e ? this.asc[r.a].cy : r.y : 0, this.z[c], s];
  }
  mission() { const q = this.missionPort(); if (q) return q; const B = this.city.B, R = this.R, S = B.filter(b => b.type === 2 && this.pow[b.block]), from = S.sort((a, b) => Math.hypot(a.x - this.me.x, a.z - this.me.z) - Math.hypot(b.x - this.me.x, b.z - this.me.z))[R() * Math.min(5, S.length) | 0]; let c = 0; for (let k = 0; k < 60; k++) { c = R() * this.pop | 0; if (this.cp?.G.has(c)) continue; const d = B[this.home[c]].door; const l = Math.abs(d.x - from.door.x) + Math.abs(d.z - from.door.z); if (l > 120 && l < 420) break; } const to = B[this.home[c]], d = Math.abs(to.door.x - from.door.x) + Math.abs(to.door.z - from.door.z); return { from: from.id, to: to.id, who: this.name(c), pay: Math.round(18 + d * .11 + (this.rain ? 8 : 0)), min: Math.round(d / 2.2 / SPM + 45) }; }
  contour(x, z) { // on contourne la cage des ascenseurs et les piles des portiques
    let C = CAGES.get(this.city); if (!C) { CAGES.set(this.city, C = []); for (const L of this.city.lines) if (!L.bus) for (const o of L.stops) { const F = o.pf; C.push({ x: F.x, z: F.z, hz: F.hz, q: F.q }); } COL.set(this.city, portiques(this.city)); }
    for (const g of C) { const u0 = g.hz ? x - g.x : z - g.z, u = u0 < 0 ? Math.max(0, -2.6 - u0) : u0, v = ((g.hz ? z - g.z : x - g.x)) * g.q; if (u < 5 && v > 1.6 && v < 4.95) { const t = Math.min(1, (5 - u) / 3.6), w = v + (5.05 - v) * t * t * (3 - 2 * t); g.hz ? z = g.z + w * g.q : x = g.x + w * g.q; } }
    const v = z - ZA, a = Math.abs(v); if (AXE && a > LATC - 1.1 && a < LATC + .5) for (const cx of COL.get(this.city)) { const u = Math.abs(x - cx); if (u < 1.7) { const t = Math.min(1, (1.7 - u) / .9); z = ZA + Math.sign(v) * (a + (LATC - .95 - a) * t * t * (3 - 2 * t)); break; } } return [x, z];
  }
  snapshot(fx, fz, R = 150) { // peds : [habitant, x, z, activité ou hauteur du quai, hauteur]
    this.vx = fx; this.vz = fz; const p = [], far = (x, z) => Math.abs(x - fx) > R || Math.abs(z - fz) > R;
    for (const c of this.walkers) if (!far(this.x[c], this.z[c]) ) { if (this.leg[c] !== 5) { const [x, z] = this.contour(this.x[c] + this.ox[c], this.z[c] + this.oz[c]); p.push(c, x, z, 1, 0); continue; } const r = this.rt.get(c); if (!r || r.cache && r.w > this.t) continue; const y = r.cab || r.e ? this.asc[r.a].cy + .06 : r.y; p.push(c, this.x[c], this.z[c], r.as === 1 && r.i > 0 || r.as === 2 && r.w > this.t ? 1.25 : y > 2 ? y : 1, y); }
    for (const L of this.city.lines) L.wait.forEach((w, i) => { const o = L.stops[i], D = this.city.stations[o.st].door; if (!far(D.x, D.z)) w.forEach((q, k) => { if (q.c < 0) return; const [x, z, y] = attente(o, D, q.c); p.push(q.c, x, z, y, y); }); });
    for (const o of this.downs) if (!far(o.x, o.z)) p.push(o.c, o.x, o.z, -1, 0);
    this.dehors(p, fx, fz, R); const po = this.etatPort(p, fx, fz);
    const k = [], f = [], r = [];
    for (const q of this.cars) { if (q.pol && !(this.t - q.tpol < 110)) q.pol = false; /* l'alerte s'éteint quand plus personne ne l'appelle */ const [x, z, h] = this.carPos(q); k.push(q.id, x, z, h, q.kind, (q.v < .3 || q.v < q.pv - .02 ? 1 : 0) + (q.urg && (q.rouge || q.p < 0 && q.force) ? 2 : 0), q.c === ME ? 1 : q.susp ? 12 : q.amb ? q.sur !== undefined ? 10 : q.urg ? 7 : 3 : q.pomp ? q.sur !== undefined ? 11 : q.urg ? 9 : 8 : q.pol ? 5 : q.cab || q.taxi ? 6 : 0, q.odo, q.sa || 0, q.y || 0, q.pi || 0); q.pv = q.v; }
    if (this.cp) this.vuCampagne(p, k, fx, fz); const trap = q => { const w = q.w; if (!w) return 0; return q.s < 14 && w.w[1] < this.city.B[q.a].h + 2 || q.s > w.L - 26 && w.w[w.n * 5 + 1] < this.city.B[q.b].h + 2 ? 8 : 0; }, ciel = this.hautDuCiel(k); // + 8 : il sort de son hangar, ou y rentre
    for (const q of this.fly) f.push(q.id, q.x, q.y, q.z, q.h, 1 + trap(q)); for (const q of this.aer) if (q.e !== 'base') f.push(q.id, q.x, q.y, q.z, q.h, (q.c === ME ? 3 : q.c >= 0 ? 2 : 0) + trap(q));
    const dr = []; for (const d of this.drs) if (d.s !== 'base' || !far(d.x, d.z)) dr.push(d.id, d.x, d.y, d.z, d.h, 3 + (d.ch & 1) * 4 + (d.ch & 2) * 8 + (d.s === 'base' ? 8 : 0)); for (const d of this.drn) if (d.s !== 'base') dr.push(d.id, d.x, d.y, d.z, d.h, d.k + (d.ch ? 4 : 0) + (d.s === 'vol' ? 0 : 8)); if (this.el) for (const d of this.el.drn) dr.push(d.id, d.x, d.y, d.z, d.h, this.codeFerme(d)); // toujours envoyés : posés à la ferme, on les voit de loin
    for (const q of this.trains) { const L = this.city.lines[q.l]; for (let n = 0; n < 3; n++) { const [x, z, h] = linePos(L, q.s + 9.5 - n * 9.6); r.push(x, L.y, z, h, q.pax.length, q.dwell > 0 ? q.cq || 1 : 0); } }
    let emo; if ((this.nEmo = (this.nEmo || 0) + 1) % 4 === 1) { emo = []; for (let i = 0; i < p.length; i += 5) if (p[i] < this.pop && Math.abs(p[i + 1] - fx) < 24 && Math.abs(p[i + 2] - fz) < 24) { const e = this.etat(p[i]); if (e) emo.push(p[i], e); } if (this.room >= 0) for (let c = 0; c < this.pop; c++) if (this.st[c] === IN && this.loc[c] === this.room && this.act[c]) { const e = this.etat(c); if (e) emo.push(c, e); } } // les états réels de ceux qui sont tout près
    return { t: this.t, po, emo, sky: this.sky.state(), peds: new Float32Array(p), cars: new Float32Array(k), fly: new Float32Array(f), ciel, toits: this.toitsLog(), drn: new Float64Array(dr), trains: new Float32Array(r), follow: this.follow >= 0 ? this.posOf(this.follow) : null, ride: this.myRide(), nc: this.capN || [], sc: this.scenes(fx, fz, R), pr: [...this.prio.values()].map(q => [q.i, q.j, this.t - q.t0 < 2.6 ? -1 : q.a]), sa: this.sacs(fx, fz, R), as: this.ascVus(), oc: this.aBord(), cp: this.cp ? this.instantCampagne() : null, bp: this.buses.filter(u => u.car?.dwell > 0).map(u => u.car.id) };
  }
  dehors(p, fx, fz, R) { this.capN = []; // promeneurs des parcs, enfants des rues fermées et des cours d'école
    const B = this.city.B, t = this.t, h = this.hour(), rec = h > 10 && h < 10.6 || h > 12.2 && h < 13.6 || h > 15.1 && h < 15.6; if (this.rec !== rec) { this.recT = this.rec === undefined ? -99 : t; this.rec = rec; this.parts = undefined; } const dr = t - (this.recT ?? -99), cours = rec || dr < 34; // la récréation finie, les élèves rentrent à pied
    const L = this.lieux ||= B.filter(b => b.type === PARC && b.sub !== 'port' || b.sub === 'ecole').map(b => b.id), on = new Set(L.filter(i => { const b = B[i]; return Math.abs(b.x - fx) < R + b.w / 2 && Math.abs(b.z - fz) < R + b.d / 2 && (b.type === PARC || b.sub === 'ecole' && cours); })); if (!on.size) return;
    if (!this.pres || Math.abs(t - this.presT) > .9) { this.presT = t; this.pres = []; for (let c = 0; c < this.pop; c++) if (this.st[c] === IN && this.act[c] && on.has(this.loc[c])) this.pres.push(c); this.ranger(on); const N_ = this.cour_ = new Map(); for (const c of this.pres) if (B[this.loc[c]].sub === 'ecole') N_.set(this.loc[c], (N_.get(this.loc[c]) || 0) + 1); } // une cour ne tient que 240 élèves à la fois
    const BK = this.bk ||= PARCS.map(bancs); for (const c of this.pres) { if (this.st[c] !== IN || !on.has(this.loc[c])) continue; const b = B[this.loc[c]], e = this.age[c] < 18, q = b.sub === 'noel' ? null : b.sub === 'ecole' ? placeCour(c, b, t) : b.sub === 'rue' ? placeRue(c, RUES[b.plein], t) : placeDe(c, e, PARCS[b.plein], t, BK[b.plein]);
      if (b.sub === 'noel') { const i = this.act[c] === 2 ? this.chaletDe(c) : -1; if (i < 0 && !this.rangs.has(c)) { const o = this.vu?.get(c); if (o) this.montre(p, c, o[0], o[1], 1); continue; } /* complet : il attend devant l'entrée, puis repart */ const r = i < 0 ? placeNoel(this.rangs.get(c), t, t - this.trip[c], this.until[c] - t) : placeForain(i, t, t - this.trip[c], (this.shift[c] + 8.5 - this.hour()) * 60 * SPM); this.montre(p, c, r[0], r[1], r[2], r[4] ? r[3] : undefined); continue; }
      if (b.sub === 'ecole') { if (!e && c % 3 || c * .377 % 1 > this.partCour(b.id)) continue; const k = c * .618 % 1, D = this.porteCour(b, c), o = this.vu?.get(c); if (rec) { if (dr < k * 16) continue; if (dr < k * 16 + 4 && (!o || t - o[2] > 4)) (this.vu ||= new Map()).set(c, [...D, t, 1]); this.montre(p, c, q[0], q[1], q[2]); } else if (o && t - o[2] < 4) { if (dr < k * 9) this.montre(p, c, q[0], q[1], q[2]); else if (Math.hypot(o[0] - D[0], o[1] - D[1]) > .25) { o[3] = 1; this.montre(p, c, D[0], D[1], 1); } } continue; }
      const T = Math.max(3, Math.hypot(q[0] - b.door.x, q[1] - b.door.z) / 1.5), k = Math.max(0, Math.min(1, (t - this.trip[c]) / T, (this.until[c] - t) / T)); /* au pas, de l'entrée à sa place */ this.montre(p, c, b.door.x + (q[0] - b.door.x) * k, b.door.z + (q[1] - b.door.z) * k, k < 1 ? 1 : q[2]); }
    if (this.vu?.size > 900) for (const [c, o] of this.vu) if (t - o[2] > 30) this.vu.delete(c);
  }
  ascVus() { const o = []; for (const a of this.asc || []) if (this.enVue(a.x, a.z, 185)) o.push(a.k, a.cy, a.bas, a.haut, a.vers); return o; }
  ranger(on) { // chaque visiteur du marché garde le même rang tant qu'il reste : c'est ce qui fixe ses places
    const R_ = this.rangs ||= new Map(), id = this.noelB?.id; if (!on.has(id)) return; const la = new Set(this.pres.filter(c => this.loc[c] === id && this.act[c] !== 2)); for (const c of R_.keys()) if (!la.has(c)) R_.delete(c); const pris = new Set(R_.values()); let k = 0; for (const c of la) if (!R_.has(c)) { while (pris.has(k)) k++; if (k >= NOEL.max) break; pris.add(k); R_.set(c, k); }
  }
  slow() { // état lent, une fois par seconde
    return { stats: this.stats, pow: this.pow, usines: this.city.B.map(b => b.type === 4 ? [Math.round(b.stock), Math.round(b.raw), b.awake, b.jobs, Math.round(b.pj || 0), b.pv === undefined ? null : Math.round(b.pv)] : b.sub === 'hopital' || b.sub === 'clinic' ? [b.lits, b.awake, b.jobs] : b.sub === 'caserne' ? [this.dehorsDe(b), b.awake, b.jobs] : 0), an: [...this.walkers, ...(this.pres || [])].filter(c => this.chien(c) && this.t - this.prom[c] < 170 * SPM), lit: this.city.B.map(b => { if (b.type === RUINE || b.type === PARC || b.al) return 0; const q = b.type === 0 ? b.awake / (b.res || 1) * 1.1 : b.type === 1 || b.type === 4 ? b.awake / (b.jobs || 1) * .95 : .35 + Math.min(.5, b.awake / 60); return Math.min(.9, .05 + q * .85); }), shops: this.city.B.map(b => b.type === 2 ? b.fe ? [Math.floor(b.stock), b.price, { ...b.fe }] : [Math.floor(b.stock), b.price] : 0), info: this.follow >= 0 ? this.info(this.follow) : null, room: this.inRoom(), boards: this.boards(), vols: this.portB ? this.tableau() : null, pubs: this.dirig.map(d => d.pub), fac: this.fac.state(), bat: this.bilan(), ...(this.el ? { el: this.etatFermes() } : {}), ...(this.cp ? { cp: this.etatCampagne() } : {}) };
  }
}

for (const M of [VIE, INDUSTRIE, SECOURS, DEGATS, VOIES, DRONES, PASSAGES, PORTIERES, SIM_NOEL, AEROS, CIEL, HUMEURS, CROISEMENTS, SIM_PORT, SIM_FRET, ELEVAGE, CAMPAGNE, ENGINS]) for (const k of Object.keys(M)) { if (Object.hasOwn(Sim.prototype, k)) throw new Error('fonction en double dans la simulation : ' + k); Sim.prototype[k] = M[k]; } // un nom, une seule fonction : un doublon remplacerait l'autre en silence
// Partie enregistrée : tout l'état de la ville, références comprises. La reprise est exacte : mêmes habitants, mêmes trajets, mêmes tirages.
export const VERSION = 2; const CLASSES = () => ({ Sim, Climate, Factions });
export const figer = sim => gz(pack(sim, CLASSES())), reveiller = async b => { const s = unpack(await ungz(b), CLASSES(), rng); if (!(s instanceof Sim) || !(s.t > 0) || !s.city?.B) throw new Error('partie illisible'); if (!s.noelB) { const b = buildCity(s.city.seed).B.find(b => b.sub === 'noel'); Object.assign(b, { stock: 0, raw: 0, trash: 0, price: 9, occ: 0, awake: 0, jobs: 0, res: 0, due: false, caisse: 0 }); s.city.B.push(b); s.noelB = b; s.lieux = null; } if (!s.vl) { s.reseau(); s.ronde(true); } if (!s.drn) s.initDrones(); if (!s.soif) s.adopte(buildCity(s.city.seed)); if (!s.aer) { for (const f of s.fly) { s.vb[f.c] = f.bt; s.arrive(f.c, f.to); } s.fly = []; s.initAeros(); } if (!s.gros) s.initCiel(); if (s.sosV !== 2) s.remetSecours(); if (!s.rots) { if (!s.portB) { const b = buildCity(s.city.seed).B.find(b => b.sub === 'port'); if (b) { Object.assign(b, { id: s.city.B.length, stock: 0, raw: 0, trash: 0, price: 9, occ: 0, awake: 0, jobs: 0, res: 0, due: false }); s.city.B.push(b); s.portB = b; } } s.initPort(); } if (s.portB) { const n = buildCity(s.city.seed).B.find(b => b.sub === 'port'); if (n) s.portDemenage(n); } s.replan(buildCity(s.city.seed)); return s; };

// Hôte : reçoit des messages, publie des instantanés. Identique dans un Worker et dans la page.
export function host(post) {
  let sim, speed = 1, fin = null, last = 0, acc = 0, n = 0, fx = 0, fz = 0, champs = null, pays = null, graine; // champs : les fermes du pays, telles que la page les a envoyées
  const loop = () => {
    if (!sim) return; const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now; if (fin !== null && sim.t >= fin) speed = Math.min(speed, 1); /* l'heure demandée est atteinte : on s'y arrête, sans attendre que la page s'en aperçoive */ acc += dt * speed; const st = speed >= 60 ? .25 : speed > 12 ? .2 : .1, t0 = now; /* .25 : le pas dont la ville naît */
    while (acc >= st) { sim.step(st); acc -= st; if (fin !== null && speed > 1 && sim.t >= fin) { acc = 0; break; } if (performance.now() - t0 > 70) { acc = 0; break; } }
    if (++n % 2 === 0) post({ k: 'snap', s: sim.snapshot(fx, fz), ev: sim.events.splice(0) }); if (n % 20 === 0) post({ k: 'slow', s: sim.slow() });
  };
  setInterval(loop, 50);
  return m => {
    if (m.k === 'init') { sim = null; const s = new Sim(m.seed, m.pop); s.me.x = m.x; s.me.z = m.z; s.sky.doy = m.doy ?? 285; let end = (m.h ?? 19 * 60 + 20) * SPM; if (end < s.t) end += 1440 * SPM; /* la ville naît à midi : une heure du matin, c'est le lendemain */ const t0 = s.t, us = new Float32Array(CASES); for (let q = 1; s.t < end; q++) { s.step(.25); if (q % 8 === 0 && end - s.t < 900) { oublie(us, 2); compte(us, 2, s.cars.filter(k => !k.vq && !k.susp && !(k.y > .5)).map(k => s.carPos(k)), s.walkers.filter(c => s.leg[c] !== 5).map(c => [s.x[c], s.z[c]])); } /* les dernières heures : par où l'on est passé, pour les traces au sol */ if (q % 240 === 0) post({ k: 'avance', p: (s.t - t0) / (end - t0) }); } s.events.length = 0; s.sky.doy = m.doy ?? 285; s.sky.setPlace(m.lat ?? 48.86, m.dT); s.sky.rate = m.rate ?? 8; s.sky.front = 1.3; s.sky.conv = 1; for (let q = 0; q < 90; q++) { s.sky.hour = s.hour(); s.sky.step(1); } if (graine !== undefined && graine !== m.seed) champs = null; graine = m.seed; if (champs) { s.fermes(champs); s.campagne(pays); } sim = s; last = performance.now(); post({ k: 'ready', ages: Uint8Array.from(s.age), pk: Array.from(sim.ps), us }); post({ k: 'slow', s: sim.slow() }); }
    if (m.k === 'fermes') { champs = m.L; pays = m.C; sim?.fermes(m.L); sim?.campagne(m.C); return; }
    if (m.k === 'load') { champs = null; reveiller(m.b).then(s => { s.events.length = 0; s.decor = null; s.hold = -1; s.follow = -1; s.room = -1; graine = s.city.seed; if (champs) { s.fermes(champs); s.campagne(pays); } sim = s; speed = 0; acc = 0; last = performance.now(); post({ k: 'loaded', t: s.t, pop: s.pop, ages: Uint8Array.from(s.age), pk: Array.from(s.ps) }); post({ k: 'slow', s: s.slow() }); }).catch(e => post({ k: 'loaded', err: e.message })); return; }
    if (!sim) return;
    if (m.k === 'save') { const t = sim.t; figer(sim).then(b => post({ k: 'saved', id: m.id, b, t, pop: sim.pop, v: VERSION })).catch(e => post({ k: 'saved', id: m.id, err: e.message })); }
    if (m.k === 'me') { fx = m.fx; fz = m.fz; sim.me = { x: m.x, z: m.z, on: m.on, plat: m.plat, y: m.y, asc: m.asc }; sim.obs = m.obs || []; sim.obh = m.obh || []; speed = m.speed; fin = m.fin ?? null; }
    if (m.k === 'asc') sim.appelle(m.i, m.n);
    if (m.k === 'dit') post({ k: 'dit', s: sim.dit(m.c) });
    if (m.k === 'follow') { sim.follow = m.c; post({ k: 'info', s: sim.info(m.c) }); }
    if (m.k === 'room') { sim.room = m.b; post({ k: 'room', r: sim.inRoom() }); }
    if (m.k === 'sky') { const c = sim.sky; if (m.lat !== undefined) c.setPlace(m.lat, m.dT); if (m.doy !== undefined) { c.doy = m.doy; c.setPlace(c.lat); } if (m.rate !== undefined) c.rate = m.rate; if (m.force) c.force = m.force; for (let q = 0; q < 12; q++) c.step(1); post({ k: 'slow', s: (sim.second(), sim.slow()) }); }
    if (m.k === 'decor') { sim.cpDecor(m.d); post({ k: 'slow', s: sim.slow() }); } // la page montre une autre date que la simulation : les champs suivent ce que l'on voit
    if (m.k === 'take') post({ k: 'took', r: sim.take(m.id, m.fly) });
    if (m.k === 'grab') post({ k: 'took', r: sim.grab(m.s, true) });
    if (m.k === 'hail') { const k = sim.cars.find(k => k.id === m.id); if (k) k.hail = sim.t + 14; }
    if (m.k === 'boom') post({ k: 'boom', r: sim.boom(m.x, m.z, m.r, m.crush, true, m.y || 0, m.feu) });
    if (m.k === 'brule') sim.brule(m.L);
    if (m.k === 'tir') { sim.tirer(m.b, m.x, m.y, m.z, m.n, m.p, true); post({ k: 'bat', b: sim.bilan() }); }
    if (m.k === 'crash') post({ k: 'crash', id: m.id, dx: m.dx, dz: m.dz, w: m.w, zn: m.zn, dg: m.dg, r: sim.crash(m.id, m.v) });
    if (m.k === 'pousse') sim.grab(m.s);
    if (m.k === 'police') sim.police(m.x, m.z, m.n);
    if (m.k === 'sinistre') { if (m.b >= 0) { const b = sim.city.B[m.b]; sim.embrase(b); if (m.f && b.fo) { b.fi = m.f; if (m.y) b.fo[1] = m.y; } } else sim.flanche(m.c); } // essais : un départ de feu ou un malaise
    if (m.k === 'infl') sim.fac.add(m.b, m.f, m.v);
    if (m.k === 'hop') post({ k: 'hop', ok: sim.hop(m.st, m.l, m.to, m.j) });
    if (m.k === 'off') sim.off();
    if (m.k === 'man' && sim.mv) sim.mv.v.man = m.th;
    if (m.k === 'siege') post({ k: 'siege', s: m.s, ok: sim.assieds(m.s) });
    if (m.k === 'hit') sim.hit(m.c, m.x, m.z, m.v, true);
    if (m.k === 'hold') { sim.hold = m.c; if (m.c >= 0 && !sim.st[m.c]) sim.until[m.c] = Math.max(sim.until[m.c], sim.t + 240); }
    if (m.k === 'peek') post({ k: 'peek', c: m.c, s: sim.info(m.c) });
    if (m.k === 'ask') post({ k: 'ask', id: m.id, r: sim.ask(m.q, m.c) });
    if (m.k === 'mission') post({ k: 'mission', m: sim.mission() });
    if (m.k === 'eat') { const b = sim.city.B[m.b], ok = b.stock >= 1 && sim.pow[b.block] && m.money >= b.price; if (ok) b.stock--; post({ k: 'ate', ok, price: b.price, why: !sim.pow[b.block] ? 'Fermé : quartier délesté.' : b.stock < 1 ? 'Rupture de stock, un camion est attendu.' : 'Pas assez de crédits.' }); }
    if (m.k === 'achat') { const b = sim.city.B[m.b]; if (b.stock >= 1) b.stock--; if (b.fe?.[m.o] >= 1) b.fe[m.o]--; }
    if (m.k === 'metro') { const L = sim.city.lines; let best = null; L.forEach((l, li) => l.stops.forEach((s, i) => s.st === m.from && l.stops.forEach((e, j) => { if (e.st !== m.to) return; const d = (e.s - s.s + l.len) % l.len; if (!best || d < best.d) best = { d, li, i, j }; }))); if (best) L[best.li].wait[best.i].unshift({ c: ME, j: best.j }); post({ k: 'metro', ok: !!best }); }
    if (m.k === 'taxi') { // une vraie voiture part d'une station de taxis et vient vous chercher
      const S = sim.city, d = m.b !== undefined ? S.B[m.b].door : S.stations[m.st].door, D = S.B.map(b => b.door).reduce((a, b) => Math.hypot(a.x - m.x, a.z - m.z) < Math.hypot(b.x - m.x, b.z - m.z) ? a : b); let k = false; for (const b of [...sim.cabs].sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))) { k = sim.out(b, -1, D, 0); if (k) { k.base = b; k.cab = { dest: d }; break; } } post({ k: 'taxi', ok: !!k, id: k && k.id }); }
    if (m.k === 'aero') { const a = sim.city.B[m.a], b = sim.city.B[m.b]; post({ k: 'aero', ok: !!a && !!b && sim.hele(ME, a, b), why: sim.sky.storm > .45 ? 'Orage : aucun aérotaxi ne décolle.' : '' }); }
    if (m.k === 'abord') post({ k: 'abord', ok: sim.embarque() });
    if (m.k === 'cabin') { const k = sim.cars.find(k => k.id === m.id && k.cab && k.cab.here); if (k) { k.cab.here = false; k.c = ME; k.to = k.cab.dest; k.dwell = .6; } post({ k: 'cabin', ok: !!k }); }
    if (m.k === 'abat') sim.abat(m.x, m.y, m.z, m.r);
    if (m.k === 'who') post({ k: 'who', id: m.id, r: sim.who(m.id) });
  };
}
