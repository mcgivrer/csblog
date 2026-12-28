// Basse-Lumière — services et filières : quels immeubles deviennent hôpital, caserne, épicerie, et quel métier fait chaque usine. Données pures, sans tirage :
// la même graine donne toujours la même ville, et une ancienne partie reçoit le même classement au chargement.
import { VILLE } from './ville.js';
export const FIL = { // k : unités par ouvrier présent et par minute de jeu ; mat : matière par unité ; max : réserve ; w : part de l'effectif
  alim: { n: 'Alimentation', u: 'repas', k: .98, mat: .4, max: 5200, w: 1.5, noms: ['Conserverie', 'Minoterie', 'Cuisines', 'Fermes verticales'] },
  eau: { n: 'Eau potable', u: 'm³', k: .066, mat: 0, max: 0, w: .8, noms: ['Station d\'eau'] },
  log: { n: 'Entrepôts', u: 'colis', k: .16, mat: .5, max: 2600, w: .7, noms: ['Entrepôt'] },
  sante: { n: 'Pharmacie', u: 'lots', k: .045, mat: .8, max: 900, w: .8, noms: ['Laboratoire'] },
  textile: { n: 'Textile', u: 'pièces', k: .085, mat: 1, max: 1500, w: .9, noms: ['Filature'] },
  elec: { n: 'Électronique', u: 'composants', k: .11, mat: .8, max: 1800, w: 1, noms: ['Composants'] },
  meca: { n: 'Mécanique', u: 'pièces', k: .07, mat: 1.5, max: 1500, w: 1, noms: ['Ateliers'] },
  recyc: { n: 'Recyclage', u: 'tonnes', k: .055, mat: 6, max: 1200, w: .8, noms: ['Recyclerie'] },
};
export const FILK = Object.keys(FIL);
const PLAN = ['alim', 'eau', 'alim', 'elec', 'alim', 'sante', 'textile', 'meca', 'eau', 'recyc', 'alim', 'elec'];
export const METIERS = {
  alim: ['à la chaîne des repas', 'aux cuves', 'au contrôle des cuissons', 'cariste'], eau: ['aux filtres', 'aux pompes', 'au laboratoire de l\'eau'], log: ['cariste', 'à la préparation des commandes', 'au quai de chargement'], sante: ['à la préparation', 'au contrôle des lots', 'à la mise sous blister'],
  textile: ['au métier à tisser', 'à la coupe', 'à la teinture'], elec: ['au câblage', 'à la soudure fine', 'au contrôle des cartes'], meca: ['à la soudure', 'à la presse', 'mécano'], recyc: ['au tri', 'à la broyeuse', 'à la fonderie'],
  hopital: ['aux urgences', 'aux soins', 'au bloc opératoire', 'au brancardage', 'en ambulance', 'à l\'accueil'], clinic: ['aux soins', 'en consultation', 'à l\'accueil'], caserne: ['aux lances', 'au volant d\'un engin', 'à la tête d\'un équipage', 'au standard des secours'],
};
const HOP = VILLE.hopitaux.length > 1 ? ['Hôpital Orme', 'Hôpital des Forges', 'Hôpital du Port'] : ['Hôpital Orme'], CAS = VILLE.casernes.length > 1 ? ['Caserne Nord', 'Caserne des Forges', 'Caserne du Port', 'Caserne des Remparts', 'Caserne du Centre'] : ['Caserne du Village'], EPI = ['Le Cageot', 'Épicerie du Quai', 'La Halle des Forges', 'Chez Mirko', 'Aux Quatre Saisons', 'Le Panier Vert', 'Épicerie Lumen'];
export const PRODUIT = b => b.type === 2 || b.type === 3 ? { pharmacie: 'sante', mode: 'textile', bagages: 'textile', librairie: 'textile', jeux: 'elec' }[b.sub] || 'alim' : b.sub === 'hopital' || b.sub === 'clinic' ? 'sante' : 'log'; // ce que chaque lieu consomme
export const aires = b => { const L = b.sub === 'hopital' ? [0, 0] : b.sub === 'caserne' ? [1, 1, 1, 2] : [], lx = b.w >= b.d, n = L.length; return L.map((t, q) => { const u = b.sub === 'hopital' ? q ? 8.6 : -8.6 : (q - (n - 1) / 2) * 5.3, v = b.sub === 'caserne' && b.w > 40 && b.d > 40 ? 6 : 0; return [b.x + (lx ? u : v), b.z + (lx ? v : u), t]; }); }; // aires des drones : 0 évacuation, 1 incendie, 2 recherche
export function services(B) {
  if (B.some(b => b.fil)) return B;
  const qg = new Set([1, 3, 2, 4, 4].map((t, f) => { const L = B.filter(b => b.zone === f && b.type && b.type < 5 && !b.sub).sort((a, b) => b.vol - a.vol); return (L.find(b => b.type === t) || L[0])?.id; })); // on ne touche pas aux quartiers généraux
  const prend = (x, z, types, ok, type, sub, name) => { const b = B.filter(b => types.includes(b.type) && !b.sub && !qg.has(b.id) && ok(b)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (b) Object.assign(b, { type, sub, name }); return b; };
  VILLE.hopitaux.forEach(([x, z, T, s, h0, h1], i) => prend(x, z, T, b => b.w * b.d > s && b.h < h1 && b.h > h0, 1, 'hopital', HOP[i]) || prend(x, z, [1, 0, 3], b => b.w * b.d > 380 && !b.maison, 1, 'hopital', HOP[i]));
  VILLE.casernes.forEach(([x, z], i) => prend(x, z, [3, 1], b => b.h < 24 && b.w * b.d > 700, 1, 'caserne', CAS[i]) || prend(x, z, [3, 1], b => b.h < 40, 1, 'caserne', CAS[i]) || prend(x, z, [2, 0, 1, 3], b => !b.maison, 1, 'caserne', CAS[i]));
  VILLE.epiceries.forEach(([x, z], i) => prend(x, z, [3, 2], b => b.h < 60, 2, 'epicerie', EPI[i]));
  let q = 0; const nb = {}; for (const b of B) if (b.type === 4) { b.fil = /^Entrep/.test(b.name) ? 'log' : PLAN[q++ % PLAN.length]; if (b.fil === 'log') continue; const L = FIL[b.fil].noms, n = nb[b.fil] = (nb[b.fil] || 0) + 1; b.name = `${L[(n - 1) % L.length]} ${b.name.replace(/^Usine /, '')}`; }
  return B;
}
