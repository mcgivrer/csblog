// Basse-Lumière — la Cigogne D2, transport de passagers à deux ponts des Ateliers Brisemer : ses cotes, que lisent la simulation, le tarmac et le rendu. Sa forme est dans cigogne-forme.js.
// Repère de la navette : nez vers -z, haut vers +y, origine à 3,40 m du sol quand elle est posée. Le test tests/cigogne.mjs compare ces cotes au modèle dessiné.
const Y = 3.4, deux = f => [f(-1), f(1)];
export const CIG = {
  ground: -Y, gearTop: 1.30 - Y, box: [-5.06, 1.08 - Y, -14.1, 5.06, 8.42 - Y, 13],
  nez: { z: -11.4, r: .40 }, ar: { x: 2.95, z: 4, r: .46 }, // roue de nez, train principal
  door: { x: -3.25, z: -5.65, y0: 1.85 - Y, y1: 4.0 - Y, w: 1.4 }, // porte des voyageurs : flanc gauche, à l'avant, seuil à 1,85 m
  service: { x: 3.25, z: -5.65 }, soute: { x: 3, z: .15, y: 1.85 - Y, l: 4.1, w: 1.4 }, // à droite : porte du traiteur, et soute à l'arrière, dont la porte s'abat en rampe
  pont: { bas: 1.90 - Y, haut: 4.62 - Y }, pilote: { x: .6, y: 2.62 - Y, z: -11.2 },
  tuyeres: deux(s => [-.52, .52].map(v => ({ p: [s * 4.02, 4.4 + v - Y, 12.95], r: .60, l: 11 }))).flat(),
  ventre: [[-1.1, 1.08 - Y, -5], [1.1, 1.08 - Y, -5], [-1.1, 1.08 - Y, 5], [1.1, 1.08 - Y, 5]], rv: .40, // propulseurs sous le ventre
  phares: deux(s => ({ p: [s * 1.18, 2.72 - Y, -14.06], d: [s * .12, -.22, -.968] })),
  feux: [...deux(s => ({ p: [s * 4.80, 8.40 - Y, 11.7], c: s < 0 ? 'rouge' : 'vert' })), { p: [0, 7.18 - Y, 3.6], c: 'rouge', per: 1.1, ph: 0 }, { p: [0, 5.55 - Y, 12.7], c: 'blanc', per: 1.3, ph: .41 }],
  // vingt buses d'attitude : [x, hauteur, z, direction]
  buses: deux(s => [[2.62, 6.18, -8.64, 1, 0, 0], [2.41, 6.38, -8.64, 0, 1, 0], [2.41, 6.18, -8.85, 0, 0, -1], [2.52, 1.48, -9.81, 1, 0, 0], [2.32, 1.27, -9.81, 0, -1, 0], [1.84, 5.99, 11.43, 0, 1, 0], [1.84, 5.79, 11.64, 0, 0, 1], [5.08, 3.6, 12, 1, 0, 0], [2.07, 2.32, 11.24, 1, 0, 0], [1.87, 2.12, 11.24, 0, -1, 0]].map(([x, y, z, a, b, c]) => ({ p: [s * x, y - Y, z], n: [s * a, b, c] }))).flat(),
};
export const RAMPE_PIED = 6.66; // où la rampe touche le sol, compté depuis l'axe
export const RANGS = Array.from({ length: 10 }, (_, i) => -7.4 + i * 1.3); // les dix rangées du pont haut
export const SIEGES = RANGS.flatMap(z => [[-2.2, z], [2.2, z]]).concat([2, 4, 6, 8].map((i, k) => [k % 2 ? 1.52 : -1.52, RANGS[i]])); // les places près du vitrage d'abord
// De la porte au pont haut : l'entrée, l'escalier tournant à l'avant, puis l'allée. Un point du chemin : [x, y, z, cap], à s mètres de la porte
export const ESC = { x: 0, z: -7.4, r: .60, R: .92 };
const CH = [[-2.25, CIG.pont.bas, CIG.door.z], [-.35, CIG.pont.bas, CIG.door.z], [0, CIG.pont.bas, -6.2]]; for (let i = 0; i <= 26; i++) { const a = i / 26 * 2 * Math.PI, m = Math.max(0, Math.min(1, (i - 1) / 24)); CH.push([ESC.x + Math.sin(a) * ESC.r, CIG.pont.bas + (CIG.pont.haut - CIG.pont.bas) * m, ESC.z + Math.cos(a) * ESC.r]); } CH.push([0, CIG.pont.haut, -6.0], [0, CIG.pont.haut, RANGS[9]]);
const DC = [0]; for (let i = 1; i < CH.length; i++) DC.push(DC[i - 1] + Math.hypot(CH[i][0] - CH[i - 1][0], CH[i][1] - CH[i - 1][1], CH[i][2] - CH[i - 1][2])); const NC = CH.length;
export const pas = s => { s = Math.max(0, Math.min(DC[NC - 1], s)); let i = 1; while (i < NC - 1 && DC[i] < s) i++; const a = CH[i - 1], b = CH[i], f = (s - DC[i - 1]) / (DC[i] - DC[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, Math.atan2(b[0] - a[0], b[2] - a[2])]; };
export const auRang = z => DC[NC - 2] + Math.max(0, z + 6.0); // où quitter l'allée pour s'asseoir au rang z
// Livrées des six compagnies : p principale, s seconde, a accent, l liseré, t lettres, m motif (0 biais, 1 filet, 2 arrière plein), im immatriculation
export const LIVREES = [
  { nom: 'HÉLION AIR', im: 'HA-21', p: '#d5d6d1', s: '#1f3f78', a: '#cf8f1f', l: '#58e6ff', t: '#1f3f78', m: 0 }, { nom: 'AMBRE EXPRESS', im: 'AE-08', p: '#2f2c2b', s: '#1e2330', a: '#c08a35', l: '#ffb02e', t: '#d9a850', m: 1 }, { nom: 'LIGNE ROUGE', im: 'LR-03', p: '#8c2b22', s: '#cbb48f', a: '#ece6da', l: '#ff3524', t: '#efe7d6', m: 2 },
  { nom: 'ORME TRANSIT', im: 'OT-14', p: '#8d99a3', s: '#27313a', a: '#2fa593', l: '#5eead4', t: '#1c242b', m: 0 }, { nom: 'AXONE LIGNES', im: 'AX-12', p: '#d9d5ca', s: '#3b3263', a: '#b89a5a', l: '#9a7cff', t: '#3b3263', m: 2 }, { nom: 'LUMEN VOLS', im: 'LV-30', p: '#2c3a34', s: '#1b2522', a: '#cfd6cf', l: '#3ddc84', t: '#bfe8cf', m: 1 }];
