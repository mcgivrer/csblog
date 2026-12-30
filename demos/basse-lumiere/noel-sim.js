// Basse-Lumière — marché de Noël de la place de l'Arbre : ouvert en décembre seulement. Plan des chalets, trajets des visiteurs, saisonniers. Aucun rendu.
import { enNoel } from './climate.js';
import { OX, OZ } from './ville.js';
export const NOEL = { x: OX, z: OZ, R: 15.7, allee: 11.7, porte: 22.4, max: 80 }; // centre, rayon des chalets, allée au bord du bassin, entrée sud, visiteurs au plus
// faim, nrj, vie : effet sur le joueur ; obj : objet emporté ; w : ce que dit le chaland
export const CHALETS = [
  { n: 'Vin chaud', d: 'un vin chaud à la cannelle', cr: 5, nrj: .08, vie: .02, ch: 1 }, { n: 'Marrons', d: 'un cornet de marrons grillés', cr: 4, faim: .22, ch: 1 }, { n: 'Boules de verre', d: 'une boule de verre soufflé', cr: 12, obj: 'boule' },
  { n: 'Pain d\'épices', d: 'un pain d\'épices', cr: 5, faim: .18 }, { n: 'Jouets en bois', d: 'un petit train en bois', cr: 15, obj: 'train' }, { n: 'Crêpes', d: 'une crêpe au sucre', cr: 6, faim: .30, ch: 1 },
  { n: 'Chocolat chaud', d: 'un chocolat chaud', cr: 4, nrj: .10, faim: .08, ch: 1 }, { n: 'Bougies', d: 'une bougie en cire', cr: 9, obj: 'bougie' }, { n: 'Bonnets', d: 'un bonnet de laine', cr: 18, obj: 'bonnetlaine' },
  { n: 'Tartiflette', d: 'une part de tartiflette', cr: 9, faim: .55, ch: 1 }, { n: 'Santons', d: 'un santon peint à la main', cr: 11, obj: 'santon' }, { n: 'Bretzels', d: 'un bretzel tiède', cr: 4, faim: .20 },
];
const Q = Math.PI / 2, D = Math.PI / 180;
export const ANGLES = CHALETS.map((_, i) => (i / 3 | 0) * Q + [20, 45, 70][i % 3] * D); // quatre groupes de trois, une entrée à chaque point cardinal
export const auPied = (a, r) => [NOEL.x + Math.sin(a) * r, NOEL.z + Math.cos(a) * r];
// Cent soixante places debout : dix devant chaque chalet, dix dans chacune des quatre entrées pour regarder le sapin. Les places paires et impaires alternent, personne ne prend celle d'un autre.
function place(s) { const g = s % 16, p = s / 16 | 0, o = (p % 5 - 2) * .74, r = p < 5 ? 13.5 : 12.72; if (g < 12) return { a: ANGLES[g] + o / r, r, h: ANGLES[g] + o / r, ch: g }; const R = p < 5 ? 14 : 15.1; return { a: (g - 12) * Q + (p % 5 - 2) * 1.05 / R, r: R, h: (g - 12) * Q + Math.PI, ch: -1 }; }
const K = [1, 3, 7, 9, 11, 13, 17, 19], T = 46, V = 1.55; // une pause de 46 s, puis on change ; marche en m/s
const siege = (rang, n) => place(80 * (n & 1) + (rang * K[(n >> 1) % 8] + (n >> 1) * 23) % 80);
const tour = d => d - Math.round(d / 6.283185) * 6.283185;
// Trajet en trois temps : vers l'allée, le long de l'allée, puis jusqu'à la place. u : mètres déjà faits, ou part du trajet ; renvoie null une fois arrivé
function trajet(a, b, u, L = NOEL.allee, part = false) { const l1 = Math.abs(a.r - L), da = tour(b.a - a.a), l2 = L * Math.abs(da), l3 = Math.abs(b.r - L); if (part) u *= l1 + l2 + l3; if (u >= l1 + l2 + l3) return null; if (u < l1) return { a: a.a, r: a.r + (L - a.r) * u / l1, h: a.a + (a.r > L ? Math.PI : 0) }; u -= l1; if (u < l2) { const s = Math.sign(da); return { a: a.a + s * u / L, r: L, h: a.a + s * u / L + s * Q }; } u -= l2; return { a: b.a, r: L + (b.r - L) * u / l3, h: b.a + (b.r > L ? 0 : Math.PI) }; }
const PORTE = { a: 0, r: NOEL.porte, h: Math.PI };
// Du point où il se trouve jusqu'à l'entrée sud, par l'allée : on ne traverse pas les chalets
export function sortieNoel(x, z) { const a = Math.atan2(x - NOEL.x, z - NOEL.z), r = Math.hypot(x - NOEL.x, z - NOEL.z), p = []; if (r > 19) { if (Math.abs(a) < .5) return p; const n = Math.ceil(Math.abs(a) / .35); for (let k = 1; k <= n; k++) p.push(auPied(a * (1 - k / n), 22.4)); return p; } const n = Math.ceil(Math.abs(a) / .35); for (let k = 0; k <= n; k++) p.push(auPied(n ? a * (1 - k / n) : 0, NOEL.allee)); p.push(auPied(0, NOEL.porte)); return p; }
function visite(rang, t) { const p = t + (rang * 7.31) % (T * .5), n = Math.floor(p / T) & 1023, f = p - Math.floor(p / T) * T, b = siege(rang, n), a = siege(rang, n + 1023 & 1023); return { ...(trajet(a, b, f * V) || { ...b, pose: 1 }) }; }
// [x, z, activité, cap, à l'arrêt] d'un visiteur ; ta : temps depuis l'arrivée, td : temps avant le départ
export function placeNoel(rang, t, ta, td) { let q; const PORTE = { a: (rang % 7 - 3) * .017, r: NOEL.porte, h: Math.PI }, e = visite(rang, t - ta + 26), s = visite(rang, t + td - 26); q = td < 26 && trajet(s, PORTE, (26 - td) / 26, NOEL.allee, true) || (td < 26 ? PORTE : null) || ta < 26 && trajet(PORTE, e, ta / 26, NOEL.allee, true) || (ta < 26 ? e : visite(rang, t)); const [x, z] = auPied(q.a, q.r); return [x, z, 1, q.h, !!q.pose]; }
// Le saisonnier entre et sort par l'arrière des chalets
export function placeForain(i, t, ta, td) { const k = i % CHALETS.length, b = { a: ANGLES[k] + (i < CHALETS.length ? -.045 : .045), r: 15.35, h: ANGLES[k] + Math.PI, pose: 1 }, L = 18.6, q = ta < 40 ? trajet(PORTE, b, ta * 2, L) || b : td < 40 ? trajet(b, PORTE, (40 - td) * 2, L) || PORTE : b, [x, z] = auPied(q.a, q.r); return [x, z, 1, q.h, !!q.pose]; }
export const SIM_NOEL = {
  noelMois() { return enNoel(this.sky.doy); },
  noelOuvert() { const h = this.hour(); return this.noelB && this.noelMois() && h >= 10 && h < 21.6 && this.sky.rain < .4 && this.sky.storm < .25 && this.pow[this.noelB.block] && this.noelB.occ + (this.noelB.route || 0) < NOEL.max * 1.75; }, // ceux qui sont en route comptent aussi
  // Vingt-quatre personnes sans emploi tiennent les chalets, en deux équipes ; elles perdent leur place le 1er janvier
  saison() {
    const b = this.noelB; if (!b) return; const on = this.noelMois(); if (on && !(this.t < b.vu + 40)) { b.vu = this.t; b.route = 0; for (let c = 0; c < this.pop; c++) if (this.st[c] && this.dest[c] === b.id && this.next[c] === 4) b.route++; } if (on === !!this.forains?.length) return; if (!on) { for (const [c, s] of this.forains) if (this.work[c] === b.id) { this.work[c] = -1; this.shift[c] = s; } for (let c = 0; c < this.pop; c++) if (this.st[c] === 0 && this.loc[c] === b.id) this.until[c] = Math.min(this.until[c], this.t + 30); this.forains = []; return; }
    const L = []; for (let c = 0; c < this.pop; c++) if (this.work[c] < 0 && this.age[c] >= 18 && this.age[c] < 76 && !this.berger(c)) { const h = this.city.B[this.home[c]]; L.push([(this.age[c] >= 68 ? 900 : 0) + Math.abs(h.door.x - b.door.x) + Math.abs(h.door.z - b.door.z), c]); } L.sort((p, q) => p[0] - q[0]); this.forains = L.slice(0, CHALETS.length * 2).map(([, c], i) => { const s = this.shift[c]; this.work[c] = b.id; this.shift[c] = i < CHALETS.length ? 9.4 : 14.2; return [c, s]; });
  },
  chaletDe(c) { const i = (this.forains || []).findIndex(q => q[0] === c); return i; },
};
