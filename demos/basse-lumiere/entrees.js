// Basse-Lumière — entrées dégagées : ce qui doit rester libre sur le trottoir, devant une porte ou un garage.
// Tout ce qui se pose dans la rue passe par ici : arrêts de bus, ascenseurs du tram, garages, arbres, kiosques, bacs. Aucune dépendance ; mêmes réponses pour la simulation et pour le dessin.
// Une face : côté d'îlot (bx, bz, side : 0 nord, 1 sud, 2 ouest, 3 est). u : coordonnée le long de la rue, en mètres du monde (x sur une face nord ou sud, z sinon).
const cle = (bx, bz, side) => (bx + 64) * 1024 + (bz + 64) * 4 + side, au = d => d.side < 2 ? d.x : d.z;
export const ABRI = [-2.6, 3.2], CAGE = [-3.8, 1.2]; // le long de la rue, depuis l'arrêt : abribus et totem ; escalier et ascenseur du tram
export const PORTAIL = 2.7; // demi-largeur libre devant un garage
export const demi = b => b.sub === 'cine' || b.sub === 'theatre' ? 5 : b.sub === 'hopital' ? 4.2 : b.maison ? 1.5 : 2.1; // devant une porte ; une salle de spectacle a une marquise et du monde
export function entrees(B, garages = true) {
  const M = new Map(), met = (d, u, m) => { const k = cle(d.bx, d.bz, d.side); M.has(k) || M.set(k, []); M.get(k).push([u, m]); };
  for (const b of B) { if (b.sub === 'port') continue; if (b.sub === 'caserne') { met(b.door, b.door.side < 2 ? b.x : b.z, (b.door.side < 2 ? b.w : b.d) / 2 + .8); continue; } /* toute la façade : les engins sortent */ if (b.door) met(b.door, au(b.door), demi(b)); if (garages && b.gar) met(b.gar, au(b.gar), PORTAIL); }
  const E = {
    met, zones: (bx, bz, side) => M.get(cle(bx, bz, side)) || [],
    // Manque de place, en mètres, pour poser de a à b sur cette face ; 0 : rien ne gêne
    gene(bx, bz, side, a, b) { let g = 0; for (const [u, m] of E.zones(bx, bz, side)) g = Math.max(g, Math.min(b, u + m) - Math.max(a, u - m)); return Math.max(0, g); },
    // La face et la coordonnée d'un point posé sur un trottoir (P : pas de la grille) ; un angle de rue a deux faces
    faces(x, z, P) { const bx = Math.floor(x / P), bz = Math.floor(z / P), dx = x - bx * P, dz = z - bz * P, o = []; if (dz < 11.6) o.push([bx, bz, 0, x]); if (dz > P - 11.6) o.push([bx, bz, 1, x]); if (dx < 11.6) o.push([bx, bz, 2, z]); if (dx > P - 11.6) o.push([bx, bz, 3, z]); return o; },
    libre(x, z, r, P) { return E.faces(x, z, P).every(([bx, bz, s, u]) => !E.gene(bx, bz, s, u - r, u + r)); },
    // Le plus petit décalage qui dégage toutes ces places : L, liste de [bx, bz, side, a, b] ; ok(d) : décalages permis. S'il n'y en a pas, le moins gênant
    ecart(L, max, ok = () => true, pas = .5) { let best = 0, bg = 1e9; for (let k = 0; k <= max / pas; k++) for (const s of k ? [1, -1] : [1]) { const d = k * pas * s; if (!ok(d)) continue; let g = 0; for (const [bx, bz, side, a, b] of L) g = Math.max(g, E.gene(bx, bz, side, a + d, b + d)); if (!g) return d; if (g < bg - .01) { bg = g; best = d; } } return best; },
    // Décaler un objet de façade, de a à b sur cette face : le plus petit écart qui dégage toutes les entrées, ou null s'il n'y a pas de place
    glisse(bx, bz, side, a, b, max, ok = () => true) { const d = E.ecart([[bx, bz, side, a, b]], max, ok, .25); return ok(d) && !E.gene(bx, bz, side, a + d, b + d) ? d : null; },
    // Décaler un objet posé sur le trottoir (rayon r), le long de sa rue : [x, z], ou null
    poser(x, z, r, P, max, ok = () => true, pas = .25) { const F = E.faces(x, z, P); if (!F.length) return [x, z]; const h = F[0][2] < 2; for (let k = 0; k <= max / pas; k++) for (const s of k ? [1, -1] : [1]) { const X = h ? x + s * k * pas : x, Z = h ? z : z + s * k * pas; if (E.libre(X, Z, r, P) && ok(X, Z)) return [X, Z]; } return null; } };
  return E;
}
// Les mâts d'une face, que rien ne déplace : deux réverbères et un feu (même formule que world.js : lampOne, statics, trafficLights). Coordonnées u, comme entrees()
export const mats = (bx, bz, side, P) => { const o = (side < 2 ? bx : bz) * P; return [o + 16, o + 48, side === 0 || side === 3 ? o + P - 11.6 : o + 11.6]; };
// Façade d'une salle de spectacle : affiches et poteaux de la marquise encadrent la porte ; un garage sur la même façade les repousse. Écart au milieu de la façade, à gauche puis à droite ; null : pas de place
export function salle(b, B) {
  const D = b.door, hz = D.side < 2, c = hz ? b.x : b.z, l = Math.min((hz ? b.w : b.d) - 3, 15), G = B.filter(q => q.gar && q.gar.bx === D.bx && q.gar.bz === D.bz && q.gar.side === D.side).map(q => au(q.gar) - c), libre = (o, r) => G.every(g => Math.abs(g - o) > r);
  const cherche = (s, L, r) => { const o = L.find(o => libre(s * o, r)); return o === undefined ? null : s * o; }, suite = (a, z) => Array.from({ length: Math.round(Math.abs(z - a) / .1) + 1 }, (_, i) => a + i * .1 * Math.sign(z - a)), p = 7 * Math.min(1, l / 15);
  return { l, affiches: [-1, 1].map(s => cherche(s, suite(4.6, 2.3), 3.3)), poteaux: [-1, 1].map(s => cherche(s, [p, ...suite(p, l / 2 - .2)], 2.5)) };
}
