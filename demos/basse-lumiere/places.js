// Basse-Lumière — places à bord des trams et des bus, dans le repère de la caisse : x vers la gauche, z vers l'avant. La simulation y range les voyageurs, la page les y assoit. Aucun rendu.
// [x, z, assis, cap] ; cap : vers où l'on regarde (0 : l'avant)
const Q = Math.PI / 2;
export const PORTES_BUS = [4.85, 0, -4.45], PORTES_RAME = [3.3, -.8], PAR_CAISSE = 28, SOL_RAME = .44, SOL_BUS = .42; // abscisse des portes ; places par caisse de tram ; hauteur du plancher
export const RAME = [...Array.from({ length: 16 }, (_, i) => { const s = i % 2 ? 1 : -1; return [s * .94, [-2.6, 1][(i >> 1) % 2] + ((i >> 2) - 1.5) * .56, 1, -s * Q]; }), ...[-4.1, -3.3, -2.6, -1.9, -1.35, -.35, .4, 1.1, 1.8, 2.6, 3.9, 4.25].map((z, i) => [(i % 2 ? 1 : -1) * (i % 3 ? .22 : .34), z, 0, (i * 1.9) % 6.28])];
export const BUS = [...[2, 1.18, .36, -.46, -1.28, -4.56, -5.38].flatMap(z => [[.95, z, 1, 0], [.49, z, 1, 0]]), [-.95, 2, 1, 0], [-.49, 2, 1, 0], [-.95, 1.18, 1, 0], [-.49, 1.18, 1, 0], ...[[-.72, -1.1, -Q], [-.30, -1.7, 1.2], [-.78, -2.3, -Q], [-.25, -2.8, .2], [-.72, -3.3, -Q], [.05, -3.6, -1.1], [-.05, 3.1, .3], [-.30, .55, 2.6], [.05, 3.9, 3.4], [-.30, -.75, -1.4]].map(([x, z, h]) => [x, z, 0, h])];
// Caisse de tête : une cloison à z = 2,62 isole le poste de conduite, dont la porte avant est réservée au conducteur ; personne ne se tient ni ne monte là
export const CLOISON = 2.62, HORS = (tram, s) => !!tram && s > 24 && s < 28;
export const VOISINE = (tram, s) => !tram && s < 18 ? s ^ 1 : -1; // bus : l'autre siège de la paire, fenêtre et allée
export const DEVANT = (tram, x, z, h) => { const d = tram ? .46 : .30; return [x + Math.sin(h) * d, z + Math.cos(h) * d]; }; // debout devant son siège : c'est de là qu'on s'assoit, et là qu'on se relève
export const SEUIL = 1000; // au-delà : debout devant la porte n° s - SEUIL, prêt à descendre
// Porte la plus proche d'une place : pour un tram, deux portes par caisse
export const porteDe = (tram, s) => { if (s >= SEUIL) return s - SEUIL; if (!tram) { const z = BUS[s]?.[1] ?? 0; return PORTES_BUS.reduce((b, q, i) => Math.abs(q - z) < Math.abs(PORTES_BUS[b] - z) ? i : b, 0); } const n = Math.min(2, s / PAR_CAISSE | 0), z = RAME[s % PAR_CAISSE]?.[1] ?? 0; return n * 2 + (n && Math.abs(z - PORTES_RAME[0]) < Math.abs(z - PORTES_RAME[1]) ? 0 : 1); };
export const placesDe = tram => tram ? PAR_CAISSE * 3 : BUS.length;
// Place libre la plus proche d'une porte, les sièges d'abord ; undefined si tout est pris
export function placeLibre(tram, pris, porte, c) { let b, bd = 1e9; for (let s = 0, n = placesDe(tram); s < n; s++) { if (pris.has(s) || HORS(tram, s)) continue; const q = tram ? RAME[s % PAR_CAISSE] : BUS[s], z = q[1], d = porte === undefined ? (s * 7 + c) % 97 : tram ? Math.abs((porte >> 1) - (s / PAR_CAISSE | 0)) * 9 + Math.abs(z - PORTES_RAME[porte & 1]) : Math.abs(z - PORTES_BUS[porte]), k = d + (q[2] ? 0 : 3) + (s * 13 + c * 7) % 11 * .12; if (k < bd) { bd = k; b = s; } } return b; }
