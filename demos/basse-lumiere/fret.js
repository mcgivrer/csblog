// Basse-Lumière — le fret : cotes du Toucan R1 et du conteneur commun, livrées des transporteurs et des armateurs. Sans rendu ; la simulation, le tarmac et la page les lisent. Les formes sont dans fret-forme.js.
// Repère d'un vaisseau : nez vers -z, haut vers +y, origine à 3,40 m du sol quand il est posé, comme la Cigogne.
const Y = 3.4, deux = f => [f(-1), f(1)];
export const ISO = { L: 6.058, W: 2.438, H: 2.591 }, HAUSSE = 1.0; // le conteneur commun ; de combien le Toucan se hausse sur ses jambes
export const TOU = {
  ground: -Y, box: [-3.86, 1.2 - Y, -7.95, 3.86, 7.1 - Y, 7.45], charge: [0, .2 - Y, -.15], // centre de la base du conteneur porté
  corps: [[-.25, 15.5, 7.9]], pilote: { x: .45, y: 3.96 - Y, z: -4.72 },
  tuyeres: deux(s => [-.31, .31].map(v => ({ p: [s * 2.88, 4.5 + v - Y, 7.42], r: .40, l: 8 }))).flat(), ventre: [[-2.15, 2.97 - Y, -1.9], [2.15, 2.97 - Y, -1.9], [-.52, 3.09 - Y, 5], [.52, 3.09 - Y, 5]], rv: .28,
  phares: deux(s => ({ p: [s * .60, 4.10 - Y, -7.90], d: [s * .12, -.24, -.96] })), feux: [...deux(s => ({ p: [s * 3.68, 7.0 - Y, 6.7], c: s < 0 ? 'rouge' : 'vert' })), { p: [0, 6.05 - Y, 3.6], c: 'rouge', per: 1.1, ph: 0 }, { p: [0, 4.6 - Y, 7.2], c: 'blanc', per: 1.3, ph: .41 }],
  buses: deux(s => [[1.74, 3.53, -5.01, 1, 0, 0], [1.58, 3.53, -5.17, 0, 0, -1], [1.58, 3.36, -5.01, 0, -1, 0], [.79, 5.89, -4.02, 1, 0, 0], [.65, 6.03, -4.02, 0, 1, 0], [1.18, 4.93, 6.58, 0, 0, 1], [1.18, 5.10, 6.41, 0, 1, 0], [1.19, 3.58, 6.18, 0, -1, 0], [3.86, 4.90, 6.60, 1, 0, 0]].map(([x, y, z, a, b, c]) => ({ p: [s * x, y - Y, z], n: [s * a, b, c] }))).flat(),
};
// Le Pétrel C : une cuve d'hydrogène dans une cage. Ses quatre bouches ventrales sont dehors, sous la membrure
export const PET = {
  ground: -Y, box: [-3.28, 0 - Y, -11.85, 3.28, 6.2 - Y, 9.77], corps: [[-1.04, 21.6, 6.6]], pilote: { x: .55, y: 2.76 - Y, z: -8.65 }, rv: .24,
  tuyeres: deux(s => [4.88, 1.96].map(y => ({ p: [s * 1.98, y - Y, 9.72], r: .74, l: 9 }))).flat(), ventre: [[2.98, .70 - Y, -1.75], [-2.98, .70 - Y, -1.75], [2.98, .70 - Y, 4.1], [-2.98, .70 - Y, 4.1]],
  phares: deux(s => ({ p: [s * .98, 2.05 - Y, -10.05], d: [s * .08, -.12, -.99] })), feux: [...deux(s => ({ p: [s * 2.75, 2.6 - Y, -5.45], c: s < 0 ? 'rouge' : 'vert' })), { p: [0, 6.02 - Y, -.2], c: 'rouge', per: 1.1, ph: 0 }, ...deux(s => ({ p: [s * 2.55, 6.12 - Y, 5.05], c: 'blanc', per: 1.3, ph: .41 }))],
  buses: deux(s => [[3.18, 5.10, -5.45, 1, 0, 0], [2.97, 5.10, -5.66, 0, 0, -1], [2.97, 5.31, -5.45, 0, 1, 0], [3.18, 1.80, -5.45, 1, 0, 0], [2.97, 1.59, -5.45, 0, -1, 0], [3.18, 3.42, 5.05, 1, 0, 0], [2.97, 3.42, 5.26, 0, 0, 1], [2.97, 3.63, 5.05, 0, 1, 0], [2.97, 3.21, 5.05, 0, -1, 0]].map(([x, y, z, a, b, c]) => ({ p: [s * x, y - Y, z], n: [s * a, b, c] }))).flat(), vapeurs: [[.42, 5.98 - Y, -3.8], [-.42, 5.98 - Y, 1.3]],
};
// Le Héron T3 : trois conteneurs sous une poutre. Ses quatre moteurs basculent : vers le bas pour se poser, vers l'arrière pour voler. bascule : place de l'axe, bras jusqu'à la bouche, angle en vol
export const HER = {
  ground: -Y, box: [-7.59, 0 - Y, -12.3, 7.59, 9.45 - Y, 10.53], corps: [[-.9, 22.8, 4.4], [-6.05, 2.2, 15.2], [5.35, 2.2, 15.2]], pilote: { x: .47, y: 2.49 - Y, z: -9.95 }, rv: .42,
  bascule: { P: [-6.05, 5.35].flatMap(z => deux(s => [s * 6.72, 5.55 - Y, z])), l: 1.70, a: 68 * Math.PI / 180, r: .47, f: 7 }, tuyeres: [], ventre: [-6.05, 5.35].flatMap(z => deux(s => [s * 6.72, 3.85 - Y, z])),
  phares: deux(s => ({ p: [s * .72, 2.86 - Y, -11.78], d: [s * .05, -.05, -1] })), feux: [...deux(s => ({ p: [s * 5.68, 6.2 - Y, -6.35], c: s < 0 ? 'rouge' : 'vert' })), { p: [0, 7.55 - Y, 5.6], c: 'rouge', per: 1.1, ph: 0 }, ...deux(s => ({ p: [s * 5.05, 6.78 - Y, 5.35], c: 'blanc', per: 1.3, ph: .41 }))],
  buses: deux(s => [[4.70, 6.60, -6.94, 0, 0, -1], [4.70, 6.83, -6.71, 0, 1, 0], [5.20, 4.34, -6.92, 0, 0, -1], [5.20, 4.13, -6.71, 0, -1, 0], [5.41, 4.34, -6.71, 1, 0, 0], [4.70, 6.60, 6.24, 0, 0, 1], [4.70, 6.83, 6.01, 0, 1, 0], [5.20, 4.34, 6.22, 0, 0, 1], [5.20, 4.13, 6.01, 0, -1, 0], [5.41, 4.34, 6.01, 1, 0, 0]].map(([x, y, z, a, b, c]) => ({ p: [s * x, y - Y, z], n: [s * a, b, c] }))).flat(),
};
// Livrées, à la suite des six compagnies de passagers : RF les transporteurs, RM les armateurs des conteneurs
export const RF = 6, FRETS = [
  { nom: 'FORGES', im: 'SF-07', p: '#d39c17', s: '#2a2d31', a: '#9c3626', l: '#ff9a2a', t: '#1b1c1e', m: 3 }, { nom: 'STT', im: 'STT-14', p: '#d6dadd', s: '#1d3f6f', a: '#d9641c', l: '#58e6ff', t: '#1d3f6f', m: 4 }, { nom: 'GANYMEDE', im: 'GM-04', p: '#c2a274', s: '#8a3826', a: '#e6ddcc', l: '#ff3524', t: '#7a2f20', m: 4 }];
export const RM = RF + FRETS.length, MARQUES = [{ n: 'STARHAUL', s: 'LOGISTICS', c: '#2f7f56', t: '#dfe9e2' }, { n: 'STT CARGO', s: 'LINES', c: '#b9622a', t: '#f2e7d8' }, { n: 'POLARIS', s: 'TEXTILES', c: '#8a3a30', t: '#eedfd8' }, { n: 'ORION', s: 'ELECTRONICS', c: '#2f5486', t: '#dbe6f2' }, { n: 'LUNA', s: 'HYDROPONICS', c: '#23706e', t: '#d7ecea' }, { n: 'GANYMEDE', s: 'MINERAL CO.', c: '#6f7479', t: '#e6e8ea' }, { n: 'VESTA', s: 'AGRO', c: '#5f7a45', t: '#e9efd9' }, { n: 'FORGES', s: 'SYNDICAT', c: '#a8822a', t: '#201c12' }].map(q => ({ ...q, p: q.c, s2: q.s, m: 5 }));
// Les véhicules de la ville qui vont au fret : leurs numéros, leurs modèles, et le plateau du porte-conteneur (dessus, et recul du milieu de la boîte)
export const FZ0 = 135e5, FZC = 136e5, NOMS_FRET = ['PC-BOX 980', 'SCARABÉE N2'], camionFret = id => id >= FZ0 && id < 14e6 ? id < FZC ? 0 : 1 : -1, PLATEAU = { y: 1.17, z: 1.28 };
