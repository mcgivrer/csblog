// Basse-Lumière — la visite dans la ville choisie. La page est écrite pour la ville d'origine ; ici, tout ce qui change dans les autres : les points de vue, calculés d'après les vrais immeubles, et les textes, chapitre par chapitre.
// makeVues : des nombres seulement, essayés sous Node (tests/mesures/visite.mjs) ; adapter, enDirect : la page.
import { VILLE, CHOIX, GRAINE0, POP, P, E, OX, OZ, AXE, ROCADE, AMB, STY } from './ville.js';

export const ORIG = VILLE.origine && STY === 2 && CHOIX.graine === GRAINE0 && POP === 12000, AUTRE = !(VILLE.origine && STY === 2 && CHOIX.graine === GRAINE0), BASSE = VILLE.relief < 1, VILLAGE = VILLE.taille === 'village'; // ORIG : la ville du texte d'origine, au nombre d'habitants près ; AUTRE : ses immeubles ne sont pas ceux des captures ; BASSE : village ou bourg
const { abs, min, max, hypot, sin, cos, round } = Math;

// ───────── Points de vue : [x, y, z, visée x, y, z, focale]
const JD = (([a, b, c, d]) => ({ x: (a + c + 1) * P / 2, z: (b + d + 1) * P / 2, r: c > a && d > b ? 70 : 44, h: c > a && d > b ? 31 : 24 }))(VILLE.parcs[0].b);
const QU = VILLE.taille === 'ville' ? { pavillons: [552, 25, 40, 604, 0, 100], ecole: [70, 22, 196, 96, 2, 162], commerces: [380, 13, 196, 420, 4, 222], friche: [566, 20, 570, 608, 0, 610], rue: [570, 8, 8, 577, 0, 40] } : (() => {
  const U = VILLE.usages, c = (L, dx, y, dz, v) => { const x = (L[0] + .5) * P, z = (L[1] + .5) * P, e = x > E / 2 ? -1 : 1; return [x + dx * e, y, z + dz, x, v, z]; }, r = VILLE.rues[0]; return { pavillons: c(U.pavillons[0], 50, 25, 58, 0), ecole: c(U.ecole[0], -26, 22, 34, 2), commerces: c(U.commerces[0], -38, 13, -28, 4), friche: c(U.friche[0], 42, 20, -40, 0), rue: [r.i * P - 6, 8, r.j * P + 8, r.i * P + 1, 0, r.j * P + 40] }; })();
export function makeVues(city) {
  const T = city.B.filter(b => b.vol).map(b => [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, b.h + 5]), haut = max(...city.B.map(b => b.h)); // 5 m de plus : toits en pente, hangars, tourelles
  const autour = r => T.reduce((h, q) => hypot(max(q[0] - OX, 0, OX - q[1]), max(q[2] - OZ, 0, OZ - q[3])) < r ? max(h, q[4]) : h, 0);
  const dedans = (x, y, z, m = 2) => T.some(q => y < q[4] + m && x > q[0] - m && x < q[1] + m && z > q[2] - m && z < q[3] + m);
  // part du trajet libre d'immeuble, de V vers W ; un immeuble qui contient V, ou dont le bord est à moins de r de V, ne compte pas : c'est le sujet
  const libre = (V, W, r = 0) => { let k = 1; const d = [0, 1, 2].map(i => W[i] - V[i]); for (const q of T) { if (V[0] > q[0] - r && V[0] < q[1] + r && V[2] > q[2] - r && V[2] < q[3] + r && (r || V[1] < q[4])) continue; const e = V[0] > q[0] - .6 && V[0] < q[1] + .6 && V[2] > q[2] - .6 && V[2] < q[3] + .6 ? 0 : .6; let a = 0, b = k; for (const [p, v, l, h] of [[V[0], d[0], q[0] - e, q[1] + e], [V[2], d[2], q[2] - e, q[3] + e], [V[1], d[1], -1, q[4]]]) { if (abs(v) < 1e-6) { if (p < l || p > h) { a = 2; break; } continue; } const u = (l - p) / v, w = (h - p) / v; a = max(a, min(u, w)); b = min(b, max(u, w)); } if (a < b) k = min(k, a); } return k; };
  // Le point de vue le plus proche de celui qu'on souhaite, d'où l'on voit le sujet sans être dans un immeuble, sur tout le balancement de la caméra
  const cherche = (V, D, amp, r) => { const L = []; for (const a of [0, .35, .7, 1.05, 1.4, 1.75, 2.1, 2.6, 3.14]) for (const s of a ? [1, -1] : [1]) for (const f of [1, .85, 1.2, .7, .55]) for (const y of [0, 6, 12, 20, 32, 48, 70]) { const c = cos(a * s), n = sin(a * s), dx = (D[0] * c - D[2] * n) * f, dz = (D[0] * n + D[2] * c) * f; L.push([a + abs(f - 1) * 1.5 + y * .045 + (BASSE && hypot(V[0] + dx - E / 2, V[2] + dz - E / 2) < hypot(V[0] - E / 2, V[2] - E / 2) ? 4 : 0), dx, D[1] + y, dz]); } // dans une petite ville, mieux vaut regarder vers le centre que vers les champs
    L.sort((a, b) => a[0] - b[0]); const W = (q, a) => { const c = cos(a), n = sin(a); return [V[0] + q[1] * c - q[3] * n, q[2], V[2] + q[1] * n + q[3] * c]; }, S = [-1, -.5, 0, .5, 1].map(a => a * amp), ok = q => S.every(a => { const w = W(q, a); return !dedans(...w) && libre(V, w, r) === 1; }); const q = L.find(ok) || L.find(q => S.every(a => !dedans(...W(q, a)))) || L[0]; return t => [...W(q, sin(t * .09) * amp), ...V]; };
  const memo = {}, une = (k, f) => memo[k] ??= f(), Q = (k, V, D, amp, r) => une(k, () => cherche(V, D, amp, r)), hm = autour(66);
  return { T, dedans, libre, haut,
    parc: t => [...Q('parc', [JD.x, 0, JD.z], [0, JD.h, -JD.r], .5, 0)(t), 54],
    quartier: (k, t) => { const q = QU[k]; return [...Q(k, [q[3], q[4], q[5]], [q[0] - q[3], q[1], q[2] - q[5]], .22, k === 'rue' ? 0 : 24)(t), 54]; },
    ciel: (t, noel) => { const a = .5 + t * .018, y = min(82, max(36, haut * 1.5 + 14)); return noel ? [OX + sin(a * 2) * 34, 15, OZ + cos(a * 2) * 34, OX, 9.5, OZ, 58] : [OX, y, OZ, OX + sin(a) * 100, y - 4 - (BASSE ? 10 : 0), OZ + cos(a) * 100, 64]; },
    moteur: t => { const a = t * .03, y = max(VILLAGE ? 84 : BASSE ? 104 : 165, hm + 22), r = y > 240 ? 38 : BASSE ? 46 : 60; return [OX + sin(a) * r, y > 240 ? 190 : y, OZ + cos(a) * r, OX, 0, OZ, 50]; }, // trop de tours autour de la place : on descend entre elles, à l'aplomb des rues
    toits: t => { const a = .7 + t * .035, y = autour(84) + 12; return [OX + sin(a) * 78, y, OZ + cos(a) * 78, OX - sin(a) * 30, y * .28, OZ - cos(a) * 30, 58]; },
    station: t => { const b = une('taxi', () => [...city.B].filter(b => b.sub === 'cab' && b.h > 13).sort((a, b) => hypot(a.x - OX, a.z - OZ) - hypot(b.x - OX, b.z - OZ))[0]); if (!b) return null; const V = [b.x + b.w * .15, b.h + 1.5, b.z + b.d * .15]; return [...Q('station', V, [17, b.h + 11, 21], .45, 16)(t), 54]; }, // le hangar des aérotaxis, sur le toit d'une compagnie
    trafic: t => [OX + 32 + sin(t * .1) * 4, 23 + sin(t * .07) * 3, OZ - 76 + cos(t * .08) * 5, OX + 32, 0, OZ - 30, 52],
    garde: { k: 1 }, // derrière un passant, un bus ou un drone : la caméra se rapproche plutôt que d'entrer dans un mur, et reprend sa place doucement
    suit(q, dt) { const V = [q[3], q[4], q[5]], W = [q[0], q[1], q[2]], l = hypot(W[0] - V[0], W[1] - V[1], W[2] - V[2]), f = libre(V, W), v = f < 1 ? max(.1, f - .8 / l) : 1, g = this.garde; g.k = v < g.k ? v : min(v, g.k + dt * .7); return g.k === 1 ? q : [...V.map((c, i) => c + (W[i] - c) * g.k), ...q.slice(3)]; },
  };
}

// ───────── Textes
const fmt = v => round(v).toLocaleString('fr-FR'), $ = i => document.getElementById(i), un = s => document.querySelector(s), met = (e, t) => { e = typeof e === 'string' ? un(e) : e; if (e) e.textContent = t; return e; }, neuf = (tag, t, id) => { const e = document.createElement(tag); if (id) e.id = id; e.textContent = t; return e; };
const attend = []; // nombres connus une fois la ville bâtie
const chiffre = (boite, f, l, v = '…') => { const d = document.createElement('div'), b = neuf('b', v); d.append(b, neuf('span', l)); boite.append(d); if (f) attend.push([d, b, f]); return d; };
// L'ambiance dit les usages et la lumière, le style dit la matière : les deux phrases se combinent sans se contredire
const TON = [null, 'Ici, les bureaux prennent la plus grande place. La lumière des rues est froide, et les enseignes se font rares.', BASSE ? 'Ici, les immeubles restent bas, les commerces sont nombreux et les lampes donnent une lumière chaude.' : 'Ici, pas de gratte-ciel. Les commerces sont nombreux, et les lampes donnent une lumière chaude.', 'Ici, on sort le soir : il y a plus de bars que de bureaux.', 'Ici, on habite, surtout. Peu de bureaux, beaucoup de jardins, et des soirées calmes.'][AMB];
const MATIERE = [AMB === 1 ? 'Les murs sont en brique, en pierre ou en enduit. Levez les yeux : des corniches, des toits d\'ardoise, des fenêtres à petits carreaux.' : 'Les murs sont en brique, en pierre ou en enduit. Levez les yeux : des corniches, des toits de tuile, des fenêtres à petits carreaux.', 'Les murs sont en béton, en bois ou en métal, les étages se décalent, et des arbres poussent sur les terrasses.',
  [null, 'Presque toutes les façades sont en verre.', 'Les murs sont en brique, en pierre ou en enduit ocre, et les rues sont pavées.', 'Les façades sont noires, bordées de tubes de couleur qui se reflètent sur le trottoir mouillé.', 'Les enduits sont clairs, les fenêtres encadrées de blanc, et une bande d\'herbe longe les trottoirs.'][AMB],
  BASSE ? 'Les façades ont des reflets de nacre, et les toits se bombent comme des coquillages.' : 'Les façades ont des reflets de nacre, les tours se tordent ou s\'évasent, et l\'herbe pousse sur les toits.'][STY];
const KM = { bourg: 'Plus de deux kilomètres de voie rapide font le tour des immeubles.', megapole: 'Près de quatre kilomètres de voie rapide font le tour des immeubles.' }[VILLE.taille];

export function adapter({ TXT, TXH }) { // au chargement de la page, avant que la ville soit bâtie
  if (ORIG) return;
  // accueil, passants
  if (VILLAGE) met('#accueil h1', 'Entrez, le village est réveillé'); met('#accueil .pan>p', VILLE.tram ? `Derrière ces lettres, ${fmt(POP)} personnes rentrent du travail, cherchent où dîner ou attendent le tram sous la pluie. Rien n'est filmé : elles vivent pendant que vous lisez.` : `Derrière ces lettres, ${fmt(POP)} personnes rentrent du travail, cherchent où dîner ou attendent le bus sous la pluie. Rien n'est filmé : elles vivent pendant que vous lisez.`);
  if (AUTRE) met('#etat span', 'La ville s\'éveille, quelques secondes… En attendant, voici des images de la ville d\'origine.');
  { const [, l, a] = $('fiche').children; met(l, 'À la plonge dans un restaurant. Habite près de la place.'); met(a, 'Rentre à pied, pour dormir'); } met('#releve', 'Compté dans la ville d\'origine, un jour d\'octobre, à 17 h 20.');
  // parc : le premier de la ville, et son étang
  if (BASSE) met('#parc .pan>p', `Le ${VILLE.parcs[0].n} occupe deux îlots, et les voitures n'y passent pas. On fait le tour de l'étang, on s'assoit sur un banc, on promène le chien.`);
  met('#nenf', fmt(638 * POP / 12000)); met('#nparc', fmt(91 * POP / 12000)); { const d = un('#parc .nb').children[2].children; met(d[0], fmt(round(POP * .016) * 10)); met(d[1], 'enfants en tout, environ'); }
  // quartiers
  const n = VILLE.ecoles.length; TXT.ecole = 'La cour se remplit à 10 h, à midi et à 15 h, puis se vide d\'un coup quand la classe reprend. ' + (n === 1 ? 'Il n\'y a qu\'une école, et tout le monde s\'y connaît.' : n === 2 ? 'La ville a deux écoles.' : n === 3 ? 'La ville a trois écoles.' : 'La ville a cinq écoles.');
  const ton = [TON, MATIERE].filter(Boolean); if (ton.length) { const p = neuf('p', '', 'ton'); for (const t of ton) p.append(neuf('span', t), ' '); un('#quartiers h2').after(p); }
  // circulation
  met('#nveh', fmt(470 * POP / 12000)); met('#trafic .nb span', 'départs vérifiés sur 54 heures de jeu, dans la ville d\'origine');
  // en hauteur : un village n'a ni rocade, ni aérotaxis ; on y regarde les toits
  met('#ndro', fmt(VILLE.drones.reduce((a, b) => a + b, 0))); { const b = un('#hauteur .nb'); if (ROCADE) { if (KM) TXH.rocade = TXH.rocade.replace(/^[^.]*\./, KM); met('#hatxt', TXH.rocade); met('#hauteur .nb b', VILLE.armes.length); if (!AXE) met('#hauteur .nb span', 'accès depuis les rues'); } else { b.children[0].remove(); met('#hauteur h2', 'Au-dessus des toits, il n\'y a presque personne'); const t = neuf('button', 'Les toits'); t.type = 'button'; t.dataset.ha = 'toits'; un('[data-ha=drone]').after(t); TXH.toits = 'Pas de tour, pas de voie rapide : depuis les toits, on voit le village d\'un bout à l\'autre.'; }
    chiffre(b, V => fmt(V.haut), BASSE ? 'mètres pour le toit le plus haut' : 'mètres pour la plus haute tour'); }
  if (BASSE) TXH.aerotaxi = 'Il prend son passager sur un toit et le pose sur un autre. Vous pouvez en commander un depuis le plan : il faudra monter les étages.';
  // le moteur, les captures, le pied de page
  { const d = un('#moteur .nb').children[1]; if (BASSE) met(d.children[1], 'bâtiments, maisons comprises'); met(d.children[0], '…'); attend.push([d, d.children[0], V => fmt(V.T.length)]); }
  if (!VILLE.tram) met('#captures .pan>p', 'Quelques moments pris dans le jeu. Touchez une image pour la voir en grand ; derrière, un bus continue sa tournée.'); if (AUTRE) un('#captures .pan>p').after(neuf('p', 'Ces images viennent de la ville d\'origine : la vôtre ne lui ressemble pas tout à fait.', 'origine'));
  met('footer p', `Les chiffres viennent de la simulation du jeu, pour la ville de ${fmt(POP)} habitants que vous voyez ou pour la ville d'origine. Corps et visages : MakeHuman (CC0). Véhicules : d'après des planches techniques générées avec Gemini. Bus, son et rendu cinéma : projet Space Travel & Transport.`);
}
// Une fois la ville bâtie : les nombres qu'on attendait, les boutiques qui existent vraiment. Sans moteur 3D (city absent), les nombres inconnus s'effacent
let fait = false; // Dans une grande ville, le chemin de l'école au parc est long : au début de la visite (16 h 50), presque tous les enfants marchent encore
let joue = false; export function enRoute(s, v) { joue ||= s.dehors[0] >= POP * .16 * .05; return !joue && (v ?? 1010) > 975 && (v ?? 1010) < 1080 && s.sky.rain < .12 && s.sky.snow < .3; }
export function enDirect(city, V) {
  if (fait || ORIG) return; fait = true;
  for (const [d, b, f] of attend.splice(0)) city ? b.textContent = f(V) : d.remove(); if (!city) return;
  const S = new Set(city.B.map(b => b.sub)); if (!['epicerie', 'pharmacie', 'mode', 'librairie', 'jeux'].every(k => S.has(k))) met('#quartiers h3+p', 'Dans les boutiques, vous entrez, vous choisissez, vous payez. Mais tout pèse, et le colis à livrer occupe déjà de la place. Le reste attendra dans votre frigo.');
}
