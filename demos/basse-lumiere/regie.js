// Basse-Lumière — la régie des écrans : quelles chaînes, quels programmes, à quelle heure, sur quel écran, et ce qu'ils racontent. Aucun dessin ici (regie-dessin.js), aucune page : tout se vérifie sous Node (tests/regie.mjs).
// Trois règles. Chaque écran suit sa propre grille, tirée de la graine de la ville et de l'heure. Deux écrans voisins ne montrent jamais la même chose au même moment. Une nouvelle de la partie est exacte ; les autres sont inventées, et cela se voit.
import { BARS, SHOPS, SPM, ZONES, showOf } from './sim.js';
import { OBJ, VEND } from './objets.js';
import { annuel, lambda, daylight, riseSet } from './climate.js';
import { CIES, VILLES } from './spaceport.js';

export const CRENEAU = 14; // durée d'un programme, en secondes de simulation : sept minutes de la ville, quatorze secondes pour le joueur
export const CHAINES = { vigie: { n: 'Vigie', c: '#ff5b45', d: '#1a0b10' }, arbre: { n: 'Canal Arbre', c: '#46d79a', d: '#06201a' }, toit: { n: 'Toit Neuf', c: '#ffc23d', d: '#231503' }, lanterne: { n: 'La Lanterne', c: '#b48cff', d: '#120a24' } };

// ───────── Les films. Les titres sont ceux de l'affiche des cinémas (sim.js) ; cartons : [début, fin, texte], en secondes ; p : les plans, de quand à quand ; titre : l'instant où le titre arrive ; plans : images de repli dans regie.webp
export const FILMS = [
  { id: 'quai', t: 'Quai 9, minuit', g: 'Romance', d: 10.1, titre: 9.8, c: '#ffb765', cartons: [[3, 4.6, 'Chaque nuit, le même quai.'], [6.8, 8.3, 'Chaque nuit, un train trop tard.']], p: [[0, 1.3], [1.3, 3], [4.6, 5.85], [5.85, 6.8], [8.3, 9.8]], a: 'Il reste un banc pour deux.' },
  { id: 'rame', t: 'La Dernière Rame', g: 'Suspense', d: 10.1, titre: 9.8, c: '#ff8a3c', cartons: [[3, 4.6, 'Tout le monde est monté.'], [6.8, 8.3, 'Personne n\'est descendu.']], p: [[0, 1.7], [1.7, 3], [4.6, 6.8], [8.3, 9.8]], a: 'Prenez la suivante.' },
  { id: 'hiver', t: 'Un hiver sans réacteur', g: 'Drame', d: 10.1, titre: 9.8, c: '#bfe0ff', cartons: [[3, 4.6, 'Quarante nuits sans courant.'], [6.8, 8.3, 'Douze mille voisins.']], p: [[0, 3], [4.6, 5.8], [5.8, 6.8], [8.3, 9.8]], a: 'On se tient chaud comme on peut.' },
  { id: 'fantomes', t: 'Fantômes du huitième', g: 'Comédie', d: 10.1, titre: 9.8, c: '#9df2c8', cartons: [[3, 4.6, 'Ils habitent au-dessus.'], [6.8, 8.3, 'Ils sont en retard de loyer.']], p: [[0, 3], [4.6, 5.3], [5.3, 6.05], [6.05, 6.8], [8.3, 9.8]], a: 'Depuis 1926.' },
  { id: 'orbite', t: 'Orbite basse', g: 'Aventure', d: 10.1, titre: 9.8, c: '#8fd0ff', cartons: [[3, 4.6, 'Monter, tout le monde sait.'], [6.8, 8.3, 'Redescendre, c\'est un métier.']], p: [[0, 1.5], [1.5, 3], [4.6, 5.7], [5.7, 6.8], [8.3, 9.8]], a: 'Gardez un peu de carburant.' },
  { id: 'lucioles', t: 'Les Lucioles de Mars', g: 'Conte', d: 10.1, titre: 9.8, c: '#ffd86a', cartons: [[3, 4.6, 'Il n\'y a pas d\'insectes sur Mars.'], [6.8, 8.3, 'Il n\'y en avait pas.']], p: [[0, 1.5], [1.5, 3], [4.6, 5.7], [5.7, 6.8], [8.3, 9.8]], a: 'À voir en levant la tête.' },
  { id: 'memoire', t: 'Mémoire tampon', g: 'Science-fiction', d: 10.1, titre: 9.8, c: '#ff7fc0', cartons: [[3, 4.6, 'Elle se souvient de tout.'], [6.8, 8.3, 'Elles aussi.']], p: [[0, 1.6], [1.6, 3], [4.6, 5.7], [5.7, 6.8], [8.3, 9.8]], a: 'Revenez la voir : elle aura oublié.' },
];

// ───────── La grille. k : le programme ; ch : sa chaîne ; f : sa famille (jamais deux fois de suite sur un écran) ; n : ses variantes ; v : tient aussi en hauteur ; p(h) : son poids selon l'heure
const soir = h => h >= 18 || h < 2, nuit = h => h >= 23 || h < 6, matin = h => h >= 6 && h < 10;
const FICHES = [
  { k: 'flash', ch: 'vigie', f: 'info', n: 3, v: 1, p: h => matin(h) || h >= 18 && h < 21 ? 2.2 : 1.5 },
  { k: 'meteo', ch: 'vigie', f: 'info', n: 1, v: 1, p: h => matin(h) ? 2.4 : 1.4 },
  { k: 'trafic', ch: 'vigie', f: 'info', n: 1, p: h => h > 7 && h < 10 || h > 16 && h < 20 ? 2 : .7 },
  { k: 'vols', ch: 'vigie', f: 'info', n: 1, p: () => 1, si: 'port' },
  { k: 'energie', ch: 'arbre', f: 'info', n: 1, p: () => .9 },
  { k: 'resto', f: 'pub', n: 4, v: 1, p: h => h > 11 && h < 14 || h > 18 && h < 23 ? 1.5 : .8 },
  { k: 'commerce', f: 'pub', n: 3, v: 1, p: h => h > 8 && h < 20 ? 1.1 : .4 },
  { k: 'voiture', f: 'pub', n: 4, v: 1, p: () => .7 },
  { k: 'cie', f: 'pub', n: 2, v: 1, p: () => .8, si: 'port' },
  { k: 'marque', f: 'pub', n: 5, v: 1, p: () => .6 },
  { k: 'ville', ch: 'arbre', f: 'ville', n: 5, v: 1, p: () => .55 },
  { k: 'cuisine', ch: 'toit', f: 'emission', n: 1, p: h => h > 10 && h < 21 ? 1.3 : .5 },
  { k: 'jeu', ch: 'toit', f: 'emission', n: 1, p: h => h > 11 && h < 23 ? 1.3 : .4 },
  { k: 'debat', ch: 'vigie', f: 'emission', n: 1, p: h => soir(h) ? 1.4 : .6 },
  { k: 'sport', ch: 'toit', f: 'emission', n: 1, p: h => h > 14 ? 1.2 : .6 },
  { k: 'feuilleton', ch: 'lanterne', f: 'emission', n: 1, v: 1, p: h => h > 13 && h < 20 ? 1.5 : .8 },
  { k: 'betes', ch: 'arbre', f: 'emission', n: 1, p: h => nuit(h) ? 1.8 : .8 },
  ...FILMS.map((f, i) => ({ k: 'film', fid: f.id, ch: 'lanterne', f: 'film', n: 1, i, v: 1, p: h => soir(h) ? 1.15 : .75 })),
];
export const PROGRAMMES = FICHES.flatMap(q => Array.from({ length: q.n }, (_, i) => ({ ...q, i: q.i ?? i, id: q.k + '-' + (q.i ?? i) })));
const NP = PROGRAMMES.length, MEMOIRE = 5, FILMS_MAX = 2;
const melange = (a, b, c, d = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35) ^ Math.imul(c + 0x1b873593, 0x27d4eb2f) ^ Math.imul(d + 0x2545f491, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };

// ecrans : [{ x, z, v }] ; v : écran en hauteur. Même graine et même heure, même programme : la journée est coupée en tranches de 64 créneaux (un quart d'heure pour le joueur), et chaque tranche part d'un tirage qui ne dépend que de son rang.
// On ne calcule donc jamais plus d'une tranche, même au centième jour d'une partie. Le dernier créneau d'une tranche connaît le premier de la suivante : la règle des voisins tient aussi à la couture.
const TRANCHE = 64;
export function makeGrille({ graine, ecrans, port = true, rayon = 230, proches = 12 }) {
  const n = ecrans.length, V = ecrans.map((e, i) => ecrans.map((q, j) => [j, Math.hypot(q.x - e.x, q.z - e.z)]).filter(([j, d]) => j !== i && d < rayon).sort((a, b) => a[1] - b[1]).slice(0, proches).map(q => q[0]));
  V.forEach((L, i) => { for (const j of L) if (!V[j].includes(i)) V[j].push(i); }); // le voisinage est réciproque
  const ids = PROGRAMMES.map((_, i) => i), dispo = [0, 1].map(v => ids.filter(i => (port || PROGRAMMES[i].si !== 'port') && (!v || PROGRAMMES[i].v))), tranches = new Map(), departs = new Map(), pris = new Uint8Array(NP), W = new Float32Array(NP);
  const phases = ecrans.map((_, i) => melange(graine, i, 77) * CRENEAU); // les écrans ne changent pas tous de programme à la même seconde
  // un créneau pour tous les écrans. passe : les derniers programmes de chacun ; A : le créneau d'avant ; D : celui d'après, quand on le connaît déjà
  function creneau(c, passe, A, D) {
    const B = new Uint8Array(n).fill(255), h = (c * CRENEAU / SPM / 60) % 24, poids = PROGRAMMES.map(q => q.p(h)); for (let i = 0; i < n; i++) {
      pris.fill(0); const P = passe?.[i] || []; let films = 0; for (const j of V[i]) { const a = B[j]; if (a < 255) { pris[a] = 1; if (PROGRAMMES[a].f === 'film') films++; } if (A) pris[A[j]] = 1; if (D) pris[D[j]] = 1; } for (const q of P) pris[q] = 1; if (D) pris[D[i]] = 1;
      const fam = P.length ? PROGRAMMES[P[P.length - 1]].f : '', fam2 = D ? PROGRAMMES[D[i]].f : '', L = dispo[ecrans[i].v ? 1 : 0]; let T = 0; for (const sec of [1, 0]) { T = 0; for (let q = 0; q < L.length; q++) { const o = PROGRAMMES[L[q]]; T += W[q] = pris[L[q]] || o.f === 'film' && films >= FILMS_MAX || sec && (o.f === fam || o.f === fam2) ? 0 : poids[L[q]]; } if (T) break; }
      let r = melange(graine, i, c, 5) * T, k = L[L.length - 1]; if (!T) k = L.find(q => !V[i].some(j => B[j] === q)) ?? k; else for (let q = 0; q < L.length; q++) if (W[q] && (r -= W[q]) <= 0) { k = L[q]; break; }
      B[i] = k; } return B; }
  const depart = b => { let D = departs.get(b); if (!D) { departs.set(b, D = creneau(b * TRANCHE, null, null, null)); if (departs.size > 6) departs.delete(departs.keys().next().value); } return D; };
  function tranche(b) { let K = tranches.get(b); if (!K) { tranches.set(b, K = { L: [], passe: Array.from({ length: n }, () => []) }); if (tranches.size > 4) tranches.delete(tranches.keys().next().value); } return K; }
  return { voisins: V, phases, creneau: (i, t) => Math.floor((t + phases[i]) / CRENEAU), debut: (i, c) => c * CRENEAU - phases[i],
    de(i, c) { c = Math.max(0, c); const b = Math.floor(c / TRANCHE), r = c - b * TRANCHE, K = tranche(b); while (K.L.length <= r) { const k = K.L.length, B = k ? creneau(b * TRANCHE + k, K.passe, K.L[k - 1], k === TRANCHE - 1 ? depart(b + 1) : null) : depart(b); K.L.push(B); for (let e = 0; e < n; e++) { const P = K.passe[e]; P.push(B[e]); if (P.length > MEMOIRE) P.shift(); } } return PROGRAMMES[K.L[r][i]]; } };
}

// ───────── Ce que racontent les programmes
const PLATS = { 'Ramen Hibou': ['Le ramen du veilleur', 'Bouillon de douze heures, œuf coulant'], 'Soupe 24': ['La soupe de l\'heure', 'Une recette différente à chaque tour d\'horloge'], 'Bao Express': ['Trois baos vapeur', 'Prêts avant que vous ayez choisi'], 'Nouilles Zéro': ['Nouilles sautées', 'Zéro attente, zéro regret'], 'Le Bol Bleu': ['Le grand bol bleu', 'Riz, algues, et un peu de ciel'], 'Protéine+': ['Le bol grillon', 'Ça croustille, et c\'est exprès'], 'Chez Odile': ['Le gratin d\'Odile', 'Elle ne donnera pas la recette'], 'Krill Grill': ['Brochettes de krill', 'Grillées devant vous, fumée comprise'], 'Udon Garage': ['Udon plein pot', 'Servi entre deux vidanges'], 'Pain Synthé': ['Le pain de minuit', 'Encore chaud, presque vrai'], 'Tofu Turbo': ['Tofu laqué', 'Il a l\'air sage. Attendez la sauce'], 'La Cantine': ['Le plat du jour', 'Le même qu\'hier, en mieux'], 'Curry Volt': ['Curry haute tension', 'Trois piments, un verre d\'eau'], 'Algues & Co': ['Salade du récif', 'La mer, sans les embruns'], 'Bento Lune': ['Le bento du soir', 'Cinq cases, cinq surprises'], 'Frites 3000': ['Frites doubles', 'Cuites deux fois, mangées une seule'] };
const RAYONS = { epicerie: 'Du frais, même à minuit', pharmacie: 'On vous soigne, on vous écoute', mode: 'Pour rester au sec avec élégance', librairie: 'Des livres en papier, oui', jeux: 'De quoi finir la nuit', bagages: 'Portez plus, marchez mieux' };
export const VOITURES = [{ m: 'C-SPORT 720', s: 'Arrivez avant votre réputation.', c: '#ff6a3c' }, { m: 'C-CROSS 280', s: 'Le trottoir n\'est pas une option.', c: '#7ee0a0' }, { m: 'C-SEDAN 440', s: 'Le silence, de série.', c: '#9fc4ff' }, { m: 'C-VAN 680', s: 'Toute la famille, et le canapé.', c: '#ffd36a' }];
export const MARQUES = [{ t: 'Sato-Brandt', s: 'Un œil neuf dès 40 cr par mois', d: 'oeil', c: ['#062b36', '#7ff3f2'] }, { t: 'Cobalt Assurances', s: 'La pluie acide n\'est pas une fatalité', d: 'parapluie', c: ['#dfe6e4', '#1f6f86'] }, { t: 'Orme Biotech', s: 'Dormez deux heures. Vivez les autres.', d: 'lune', c: ['#0c1c44', '#cfd8ff'] }, { t: 'Aérotaxi', s: 'Les bouchons, vus d\'en haut', d: 'aero', c: ['#f0b429', '#1d1503'] }, { t: 'Club Méduse', s: 'On ne ferme pas, on ondule', d: 'meduse', c: ['#3a1366', '#ff9ad5'] }];
export const CAMPAGNES = [{ t: 'Levez les yeux', s: 'Tout le monde vit au-dessus de quelqu\'un.', d: 'tours' }, { t: 'Baissez la musique', s: 'Laissez la pluie.', d: 'pluie' }, { t: 'Un parapluie prêté', s: 'C\'est un voisin gagné.', d: 'parapluie' }, { t: 'Triez vos piles', s: 'La ville tourne dessus.', d: 'pile' }, { t: 'Dites bonjour au drone', s: 'Il porte peut-être votre dîner.', d: 'drone' }];
const QUIZ = [{ q: 'À quelle heure tombe le loyer ?', r: ['À midi', 'À six heures', 'Jamais'], b: 1 }, { q: 'Que coûte un trajet en bus ?', r: ['Deux crédits', 'Un sourire', 'Douze crédits'], b: 0 }, { q: 'Que font les navettes par temps d\'orage ?', r: ['Elles chantent', 'Elles accélèrent', 'Elles restent au sol'], b: 2 }, { q: 'Qui habite au huitième ?', r: ['Un notaire', 'Ça dépend des nuits', 'Personne'], b: 1 }];
const DEBATS = [['Faut-il repeindre la nuit ?', 'En bleu, surtout pas', 'En bleu, évidemment'], ['Les drones doivent-ils dire bonjour ?', 'Une fois suffit', 'Et merci, tant qu\'à faire'], ['Doit-on couvrir le marché ?', 'La pluie fait partie du prix', 'Mes oignons s\'enrhument'], ['Peut-on dormir dans le tram ?', 'Jusqu\'au terminus', 'Pas sur mon épaule']];
const EPISODES = ['Elle a pris le tram. Lui, le suivant.', 'Il a gardé le parapluie. Elle a gardé la pluie.', 'La lettre était pour l\'étage du dessous.', 'Elle revient demain. Ou c\'était hier.', 'Il a compris trop tard que c\'était un drone.'];
const RECETTES = [['Le bouillon qui attend', 'Laissez frémir. Ne soulevez pas le couvercle, même pour voir.'], ['L\'œuf de six heures', 'Il cuit pendant que vous cherchez vos clés.'], ['La tarte du voisin', 'Doublez les quantités : il sentira l\'odeur.']];
const BETES = [['Le chat de gouttière', 'Il dort seize heures. Le reste du temps, il surveille.'], ['Le vitrelin', 'Il fait les vitres. Sans échelle, et sans facture.'], ['Le pigeon du parc', 'Il vous reconnaît. Surtout si vous mangez.']];
const EQUIPES = ['Les Grues', 'Les Lanternes', 'Les Abeilles', 'Les Enclumes', 'Les Courants d\'air', 'Les Paratonnerres'];
// Inventées, et jamais contredites par la partie : aucun lieu précis, aucun chiffre vérifiable
export const FAUSSES = ['Un chat bloque une porte du quartier. Il demande un hublot.', 'Le plus vieux parapluie de la ville fête ses cent ans. Il prend l\'eau.', 'Perdu : un drone de livraison, timide. Il répond au nom de Gaston.', 'Une tour aurait bougé de deux centimètres cette nuit. Elle dément.', 'Concours de bouillon : trois quartiers contestent le résultat.', 'Un habitant du dernier étage prend l\'escalier. Ses voisins le soutiennent.', 'On a retrouvé l\'étoile qui manquait. Un nuage la cachait.', 'Le théâtre cherche un fantôme. Débutants acceptés.', 'Un distributeur rend la monnaie en poèmes. La file s\'allonge.', 'Concours du plus petit balcon : le gagnant y tient debout, de profil.', 'Les pigeons descendent désormais au bon arrêt.', 'Un pianiste accorde son piano sur le bruit de la rocade.', 'Pénurie de silence : une livraison est promise pour mardi.', 'Le boulanger de nuit a rencontré celui du jour. Ils s\'entendent bien.', 'Un ascenseur s\'arrête chaque matin au même étage. Le chat l\'attend.', 'Un livre rendu après quarante ans. L\'amende est payée en confiture.', 'Un robot jardinier refuse de couper une fleur. La Ville réfléchit.', 'Un taxi volant a pris un moineau. La course était offerte.'];
const RUBRIQUES = [[/^Incendie|en feu|le feu gagne|Feu maîtrisé|feu éteint/, 'Incendie', 'feu'], [/^Accident/, 'Secours', 'secours'], [/^Effondrement/, 'Effondrement', 'feu'], [/réacteur|Réacteur/, 'Énergie', 'coupure'], [/eau est|Réservoirs/, 'Eau', 'eau'], [/^Orage|^Tempête|^Neige|^Grand froid/, 'Météo', 'pluie'], [/Circulation/, 'Circulation', 'trafic'], [/Récolte|Semis|Labours|Chaumes|Tonte|serres|ferme|fromage/, 'Campagne', 'campagne'], [/^Rupture de stock/, 'Commerces', 'resto'], [/embauché/, 'Emploi', 'rue']];
const AGE = 180 * SPM, PRES = 320; // une nouvelle de la partie passe à l'antenne pendant trois heures ; un commerce est « tout près » à moins de 320 m

const hh = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`, fmt = n => Math.round(n).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
export const horloge = t => hh(t / SPM % 1440);

export function makeRegie({ graine, city, ecrans, port = true }) {
  const B = city.B, G = makeGrille({ graine, ecrans, port }), E = { t: 0, clim: null, stats: null, pow: null, vols: null, shops: null }, faits = []; let salles = null;
  const choix = (L, ...q) => L.length ? L[Math.floor(melange(graine, ...q) * L.length) % L.length] : null, bloc = b => !E.pow || E.pow[b.block];
  const pres = (L, e, r = PRES) => { const P = L.map(b => [b, Math.round(Math.hypot(b.door.x - e.x, b.door.z - e.z) / 10) * 10]).sort((a, b) => a[1] - b[1]), Q = P.filter(q => q[1] < r); return Q.length > 2 ? Q : P.slice(0, 5); };
  const cinemas = () => salles ??= B.filter(b => b.sub === 'cine');

  // Où voir ce film, et quand : la prochaine séance des vrais cinémas de la ville, qui ont du courant
  function seance(titre) { const h = E.t / SPM / 60 % 24; let m = null; for (const b of cinemas()) { if (!bloc(b) || b.al) continue; for (let d = 0; d < 24; d += .5) { const S = showOf(b, (h + d) % 24, 0), w = d + S.wait; if (S.on || S.title !== titre || w >= 24) continue; if (!m || w < m.w) m = { b, w, at: S.at, cost: S.cost }; break; } } return m; }
  // Les nouvelles de la partie : ce que la simulation annonce, tel quel, avec l'heure. Un feu éteint retire l'annonce de l'incendie
  function vraies() { const L = []; for (const f of faits) { if (E.t - f.t > AGE || E.t < f.t) continue; const r = RUBRIQUES.find(q => q[0].test(f.m)); if (!r) continue; L.push({ vrai: true, rub: r[1], img: r[2], m: f.m, h: hh(f.t / SPM % 1440), t: f.t }); } return L; }
  function etats() { // ce qui est vrai à l'instant
    const L = [], S = E.stats; if (!S) return L; const q = (rub, img, m) => L.push({ vrai: true, etat: true, rub, img, m, h: horloge(E.t) });
    if (E.pow) { const C = new Map(); E.pow.forEach((v, i) => { if (!v) C.set(city.zone[i], (C.get(city.zone[i]) || 0) + 1); }); if (C.size) { const [z, k] = [...C].sort((a, b) => b[1] - a[1])[0]; q('Énergie', 'coupure', k > 1 ? `${ZONES[z]} : ${k} îlots sont privés de courant` : `${ZONES[z]} : un îlot est privé de courant`); } }
    const R = E.vols?.L?.find(v => !v.a && v.e === 'retard' && v.q >= 5); if (R) q('Spatioport', 'port', `Vol ${R.vol} pour ${VILLES[R.v]} : ${Math.round(R.q)} minutes de retard`);
    if (S.vie?.offres > 0) q('Emploi', 'rue', `${fmt(S.vie.offres)} postes sont à pourvoir en ville`); if (S.vie && !S.vie.coupe) q('Eau', 'eau', `Les réservoirs sont pleins à ${Math.round(S.vie.eau * 100)} %`);
    if (S.cars) q('Circulation', 'trafic', `${fmt(S.cars)} véhicules roulent en ce moment`); if (S.sos) q('Secours', 'secours', S.sos.iv?.length > 1 ? `${S.sos.iv.length} interventions en cours` : S.sos.iv?.length ? 'Une intervention en cours' : 'Aucune intervention en cours');
    return L; }
  const inventee = (i, c) => ({ vrai: false, rub: choix(['Insolite', 'Vie de quartier', 'On en parle'], i, c, 9), img: 'rue', m: FAUSSES[Math.floor(melange(graine, i, c, 3) * FAUSSES.length)], h: horloge(E.t) });
  const nouvelles = () => [...vraies().sort((a, b) => b.t - a.t), ...etats()];
  const ciel = h => { const C = E.clim, a = Math.abs(C.lat), A = (4.6 + a * .02) * (1 - .65 * C.cover) * (.5 + .5 * Math.min(1, daylight(C.lat, C.doy) / 14)); return A * Math.cos((h - 15) / 12 * Math.PI); };

  const DIT = {
    flash(i, v, c) { const N = nouvelles(), k = v.i, n1 = N.length && !(k === 2) ? N[(k + Math.floor(melange(graine, c, 4) * 2)) % N.length] : inventee(i, c), n2 = k === 2 && N.length ? N[0] : inventee(i, c + 1); return { a: [n1, n2], qui: (c + k) % 2 ? 'ilan' : 'ada' }; },
    meteo() { const C = E.clim || { T: 12, label: 'nuageux', lat: 48.86, doy: 200, cover: .5, wind: 3, rain: 0, snow: 0 }; E.clim = C; const h = E.t / SPM / 60 % 24, { m, amp } = annuel(C.lat), s = Math.sin(lambda(C.doy) - .52) * Math.sign(C.lat || 1), d = riseSet(C.lat, C.doy).split(', '); return { T: Math.round(C.T), l: C.label, nuit: Math.round(C.T + ciel(4) - ciel(h)), jour: Math.round(C.T + ciel(15) - ciel(h)), vent: Math.round(C.wind * 3.6), norme: Math.round(m + s * amp), lever: d[0], coucher: d[1] || '', pluie: C.rain > .06, neige: C.snow > .08 }; },
    trafic() { const S = E.stats, n = S?.cars || 0, a = S?.slow || 0, r = n ? a / n : 0; return { n, a, mot: r > .6 ? 'Prenez le tram, ou patience' : r > .35 ? 'Ça avance, par politesse' : 'Ça roule, profitez-en', r }; },
    vols() { const L = (E.vols?.L || []).filter(q => !q.a && q.e !== 'parti').slice(0, 4).map(q => ({ h: hh(q.t % 1440), v: VILLES[q.v], vol: q.vol, c: CIES[q.co].c[1], e: { heure: 'à l\'heure', retard: `+ ${Math.round(q.q)} min`, orage: 'orage', appel: 'embarquement', ferme: 'portes fermées' }[q.e] || '', mal: q.e === 'retard' || q.e === 'orage' })); return { L }; },
    energie() { const S = E.stats, u = S ? S.power / S.cap : .7, z = E.pow ? E.pow.reduce((a, v) => a + !v, 0) : 0; return { u: Math.min(1, u), z, mot: z > 1 ? `${z} îlots délestés` : z ? 'Un îlot délesté' : 'Tous les quartiers sont éclairés', eau: S?.vie ? Math.min(1, S.vie.eau) : .7 }; },
    resto(i, v, c) { const L = pres(B.filter(b => b.type === 2 && !b.sub && !b.al && PLATS[b.name] && bloc(b) && (!E.shops?.[b.id] || E.shops[b.id][0] >= 1)), ecrans[i]), q = L.length ? L[(c * 4 + v.i) % L.length] : null; if (!q) return DIT.marque(i, { i: v.i }, c); const [b, d] = q, P = PLATS[b.name]; return { k: 'resto', b: b.id, n: b.name, t: P[0], s: P[1], prix: E.shops?.[b.id]?.[1] ?? b.price ?? 9, d, j: SHOPS.indexOf(b.name) }; },
    commerce(i, v, c) { const L = pres(B.filter(b => VEND[b.sub] && !b.al && bloc(b)), ecrans[i], 500), q = L.length ? L[(c * 3 + v.i) % L.length] : null; if (!q) return DIT.ville(i, { i: v.i }, c); const [b, d] = q, O = Object.entries(OBJ).filter(([, o]) => VEND[b.sub][1].includes(o.t) && !o.ferme), o = choix(O, b.id, c)?.[1]; return { k: 'commerce', b: b.id, n: b.name, t: o ? o.n : VEND[b.sub][0], prix: o?.p, s: RAYONS[b.sub], d, sub: b.sub }; },
    voiture: (i, v) => ({ ...VOITURES[v.i], i: v.i }),
    cie(i, v, c) { const F = (E.vols?.L || []).filter(q => !q.a && q.e === 'heure'), f = F.length ? F[(c + v.i) % F.length] : null, co = f ? f.co : (c + v.i) % CIES.length; return { i: v.i % 2, n: CIES[co].n, c: CIES[co].c[1], v: VILLES[f ? f.v : (c * 3 + v.i) % VILLES.length], h: f ? hh(f.t % 1440) : null }; },
    marque: (i, v) => ({ k: 'marque', ...MARQUES[v.i % MARQUES.length] }), ville: (i, v) => ({ k: 'ville', ...CAMPAGNES[v.i % CAMPAGNES.length] }),
    cuisine: (i, v, c) => { const r = RECETTES[c % RECETTES.length]; return { t: r[0], s: r[1] }; }, jeu: (i, v, c) => QUIZ[(c * 7 + i) % QUIZ.length],
    debat: (i, v, c) => { const q = DEBATS[(c * 3 + i) % DEBATS.length], p = 46 + Math.floor(melange(graine, c, 31) * 9); return { q: q[0], a: q[1], b: q[2], p }; },
    sport(i, v, c) { const a = Math.floor(melange(graine, c >> 3, 41) * 6), b = (a + 1 + Math.floor(melange(graine, c >> 3, 42) * 5)) % 6, s = k => Math.floor(melange(graine, c >> 3, k) * 5) + Math.floor((c & 7) * melange(graine, c >> 3, k + 9) * .5); return { a: EQUIPES[a], b: EQUIPES[b], sa: s(43), sb: s(44), m: 8 + (c & 7) * 11 }; },
    feuilleton: (i, v, c) => ({ n: 1800 + Math.floor(E.t / SPM / 1440), s: EPISODES[c % EPISODES.length] }), betes: (i, v, c) => { const q = BETES[c % BETES.length]; return { t: q[0], s: q[1], j: c % BETES.length }; },
    film(i, v) { const f = FILMS[v.i], s = seance(f.t); return { f, ou: s ? s.b.name : null, h: s ? hh(s.at * 60) : null, prix: s?.cost, b: s?.b.id }; },
  };
  return { G, E, faits, nouvelles, etats, vraies, seance,
    recoit(s, t, clim) { E.t = t; E.stats = s.stats; E.pow = s.pow; E.vols = s.vols; E.shops = s.shops; if (clim || s.stats?.sky) E.clim = { ...(clim || s.stats.sky) }; }, temps(t) { E.t = t; }, oublie() { faits.length = 0; },
    evenement(m, t, bon) { if (!m || faits[0]?.m === m) return; const fini = /^Feu maîtrisé : (.+)$/.exec(m)?.[1] || /^(.+) : feu éteint/.exec(m)?.[1]; if (fini) for (let i = faits.length; i--;) if (faits[i].m.includes(fini)) faits.splice(i, 1); faits.unshift({ m, t, bon: !!bon }); if (faits.length > 40) faits.pop(); },
    // Le contenu d'un programme pour l'écran i : arrêté au moment où il commence, il ne change plus jusqu'à la fin
    contenu(i, P, c) { const q = DIT[P.k](i, P, c); return { k: P.k, ch: P.ch, f: P.f, id: P.id, heure: horloge(E.t), ...q }; },
    // Le bandeau de titres : des nouvelles de la partie et des inventées, à tour de rôle
    titres(c = 0) { const V = nouvelles().filter(x => x.img !== 'trafic' || !x.etat).slice(0, 7), L = [], n = FAUSSES.length, a = Math.floor(melange(graine, c, 61) * n); for (let k = 0; k < Math.max(V.length, 5); k++) { if (V[k]) L.push({ vrai: true, h: V[k].etat ? null : V[k].h, m: V[k].m }); L.push({ vrai: false, h: null, m: FAUSSES[(a + k * 5) % n] }); } return L.slice(0, 11); } };
}
export const TEXTES = { PLATS, RAYONS, QUIZ, DEBATS, EPISODES, RECETTES, BETES, EQUIPES, FAUSSES }; // pour l'essai des langues et des largeurs
export const TOUS_BARS = BARS;
