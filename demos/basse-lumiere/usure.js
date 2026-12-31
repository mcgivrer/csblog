// Basse-Lumière — l'usure des rues : combien de véhicules et de passants chaque file et chaque trottoir ont vu passer. Calcul pur, pour la simulation et pour les traces au sol (traces.js).
import { N, P } from './ville.js';
const NSEG = (N + 1) ** 2 * 4;
export const VIE = 400, PASSAGE = 6; // secondes pendant lesquelles un passage compte ; une voiture met six secondes à traverser un tronçon
export const CASES = NSEG * 4; // d'abord les files (tronçon × 2 + voie), puis les trottoirs (un tronçon sur deux cases)
// La file sous un véhicule : tronçon × 2 + voie, ou -1
export function fileDe(x, z, h) { const s = Math.sin(h), c = Math.cos(h), d = Math.abs(s) > Math.abs(c) ? s > 0 ? 0 : 2 : c > 0 ? 1 : 3, l = d & 1 ? z : x, t = d & 1 ? x : z, k = Math.round(t / P), lat = [1, -1, -1, 1][d] * (t - k * P); if (lat < .2 || lat > 6) return -1; const a = d < 2 ? Math.floor(l / P) : Math.ceil(l / P), i = d & 1 ? k : a, j = d & 1 ? a : k; return i < 0 || j < 0 || i > N || j > N ? -1 : ((j * (N + 1) + i) * 4 + d) * 2 + (lat > 2.93 ? 1 : 0); }
// Le trottoir sous un passant, ou -1
export function trottoirDe(x, z) { const kx = Math.round(x / P), kz = Math.round(z / P), a = x - kx * P, b = z - kz * P, v = Math.abs(a) < Math.abs(b), t = v ? a : b; if (Math.abs(t) < 7.2 || Math.abs(t) > 11.4) return -1; const l = v ? z : x, d = v ? t < 0 ? 1 : 3 : t > 0 ? 0 : 2, q = d < 2 ? Math.floor(l / P) : Math.ceil(l / P), i = v ? kx : q, j = v ? q : kz; return i < 0 || j < 0 || i > N || j > N ? -1 : NSEG * 2 + ((j * (N + 1) + i) * 4 + d) * 2; }
export const usure = s => 1 - Math.exp(-s / PASSAGE / 6); // s : secondes de présence cumulées
// compte les présents pendant dt secondes : gens et véhicules, itérables de [x, z, cap]
export function compte(S, dt, autos, gens) { for (const [x, z, h] of autos) { const k = fileDe(x, z, h); if (k >= 0) S[k] += dt; } for (const [x, z] of gens) { const k = trottoirDe(x, z); if (k >= 0) S[k] += dt / 5; } } // un passant met cinq fois plus de temps
export function oublie(S, dt, k0 = 0, k1 = S.length) { const q = Math.exp(-dt / VIE); for (let i = k0; i < k1; i++) S[i] *= q; }
