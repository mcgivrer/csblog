// Basse-Lumière — plan de la zone de fret, en mètres, dans le repère du spaceport : x le long de l'aérogare (0 à 200), z vers le large. Aucune dépendance.
// Le plan de base a sa route des camions à l'est. plan(true) donne le plan en miroir (x devient 200 - x), pour les emplacements où seule la voie ouest passe sous la rocade.
export const ZONE = { x0: 20, x1: 191.5, z0: 180, z1: 268, route: { x: 185, demi: 4.5 } };
// Aires : rayon peint, et rayon où personne ne se tient ni ne roule tant que les moteurs tournent
const AIRES = { C1: { x: 58, z: 222, r: 14, sure: 24, navette: 'petrel' }, F1: { x: 87, z: 222, r: 12, sure: 22, navette: 'toucan' }, F2: { x: 116, z: 222, r: 16, sure: 26, navette: 'heron' } };
export const ALLEES = [213, 219.5, 226, 232.5], RANGS = [141.6, 145.8, 150, 154.2, 161.4, 165.6], ECHANGE = { x: 137, z: 222 }, TETE = 200.5; // cases des conteneurs, poste d'échange, bande où le cavalier change de rang
const STOCK = [[1, 2, 2, 2], [2, 1, 2, 1], [0, 1, 0, 2], [1, 2, 1, 2], [0, 0, 1, 2], [0, 0, 1, 2]]; // hauteur des piles qui ne bougent pas, rang par rang
export const PORTIQUE = { x: 166.75, z0: 210, z1: 236.2, demi: 8.75 };
export function plan(miroir = false) {
  const X = x => miroir ? 200 - x : x, B = (n, x0, x1, z0, z1, h, sorte) => ({ n, x0: Math.min(X(x0), X(x1)), x1: Math.max(X(x0), X(x1)), z0, z1, h, sorte }), pts = L => L.map(([x, z, r]) => [X(x), z, r]), dz = miroir ? -2.05 : 2.05, zr = 222 + dz;
  const aires = {}; for (const [k, a] of Object.entries(AIRES)) aires[k] = { ...a, x: X(a.x), cap: k === 'C1' && miroir ? Math.PI : 0 };
  const stock = []; RANGS.forEach((x, i) => ALLEES.forEach((z, j) => { for (let h = 0; h < STOCK[i][j]; h++) stock.push({ x: X(x), z, h, livree: (i * 5 + j * 3 + h * 2 + (i * j) % 3) % 8, cap: (i + j + h) % 3 ? 0 : Math.PI }); }));
  // Voies : lignes brisées [x, z, rayon du virage]. La route se roule à droite, à sens unique dans la zone, sans tourner à gauche en venant de la ville ni en y retournant.
  const LOIN = 660, rue = -28.5, camion = [[183 - LOIN, rue], [183, rue, 10], [183, 184, 14], [171, 204, 14], [171, 258, 8], [187, 258, 8], [187, rue, 10], [187 + LOIN, rue]], citerne = [[183 - LOIN, rue], [183, rue, 10], [183, 185, 9], [25, 185, 9], [25, 264.5, 9], [187, 264.5, 9], [187, rue, 10], [187 + LOIN, rue]], sens = L => miroir ? pts(L).reverse() : pts(L);
  const voies = { camion: sens(camion), citerne: sens(citerne), porteur: pts([[137, 192, 6], [87, 192, 6], [87, 249.5, 6], [137, 249.5, 6]]) };
  const cuves = [[208.4], [215.2], [233], [239.8]].map(([z]) => ({ x: X(37.6), z: z + (miroir ? -4.1 : 0), r: 2.35, h: 9.4 }));
  const trompes = { quai: { x: X(47.7), z: zr, cap: miroir ? Math.PI : 0 }, poste: { x: X(30.85), z: zr, cap: miroir ? 0 : Math.PI } };
  const fixes = [B('regie', 126, 141, 254.6, 260.6, 4.4, 'batiment'), B('atelier', 61, 79, 254.4, 260.8, 5.6, 'atelier'), B('garde', 176, 179.4, 171, 176, 3.2, 'garde'), B('mur-citerne', 45.0, 45.4, 209, 238, 2.8, 'mur'), B('mur-echange', 132.9, 133.3, 206, 240, 3, 'mur'), ...cuves.map((c, i) => ({ n: 'cuve' + (i + 1), x0: c.x - 2.6, x1: c.x + 2.6, z0: c.z - 2.6, z1: c.z + 2.6, h: 11, sorte: 'cuve' })), B('rechauffeurs', 33.2, 35, 244.5, 250.5, 3.4, 'rechauffeur')];
  const mats = [[30.4, 188.7], [66, 188.7], [102, 188.7], [131.5, 188.7], [44, 257], [101, 257.4], [150, 257.4], [180, 206], [180, 252]].map(([x, z]) => ({ x: X(x), z, h: 13 }));
  for (const m of mats) fixes.push({ n: 'mat', x0: m.x - .35, x1: m.x + .35, z0: m.z - .35, z1: m.z + .35, h: m.h, sorte: 'mat' });
  const portail = miroir ? [8.5, 21.1] : [178.9, 191.5], cl = [], x0 = X(ZONE.x0), x1 = X(ZONE.x1), g = Math.min(x0, x1), d = Math.max(x0, x1), bord = (n, a, b, c, e) => cl.push({ n, x0: a, x1: b, z0: c, z1: e, h: 2.6, sorte: 'cloture' }); bord('cl-large', g, d, ZONE.z1, ZONE.z1 + .1); bord('cl-ouest', g, g + .1, ZONE.z0, ZONE.z1); bord('cl-est', d - .1, d, ZONE.z0, ZONE.z1); bord('cl-tarmac', X(180) < 100 ? 20 : 20, 180, ZONE.z0, ZONE.z0 + .1);
  return { miroir, X, portillon: X(174.7), aires, stock, voies, cuves, trompes, fixes, cloture: cl, mats, portail, zr, zone: { x0: g, x1: d, z0: ZONE.z0, z1: ZONE.z1 }, quaiCamion: X(171), quaiCiterne: X(25), echange: { x: X(ECHANGE.x), z: ECHANGE.z }, rangs: RANGS.map(X), portique: { ...PORTIQUE, x: X(PORTIQUE.x), cap: miroir ? Math.PI : 0 }, mante: { x: X(116), z: 257.5 }, tracteur: { x: X(107), z: 257.4, cap: 0 } };
}
