// Basse-Lumière — biens et inventaire : catalogue, sacs, vêtements portés, frigo et placard du logement. Aucun rendu, aucun DOM.
// kg : poids d'une unité ; cr : prix de base, multiplié par la rareté du magasin. faim, nrj, vie : effet sur le joueur (0 à 1).
export const CAT = { vivre: ['Vivres', 'vivre'], soin: ['Soins', 'soin'], vetement: ['Vêtements', 'vetement'], accessoire: ['Accessoires', 'accessoire'], sac: ['Sacs', 'sac'], livre: ['Livres', 'livre'], jeu: ['Jeux et jouets', 'jeu'], noel: ['Marché de Noël', 'jeu'] };
const o = (n, c, kg, cr, x = {}) => ({ n, c, kg, cr, ...x });
export const OBJ = {
  eau: o('Eau filtrée, 1 L', 'vivre', 1, 2, { nrj: .02 }), cafe: o('Café en canette', 'vivre', .3, 4, { nrj: .14 }), nouilles: o('Nouilles instantanées', 'vivre', .1, 3, { faim: .30, cuit: .42 }), riz: o('Riz, 1 kg', 'vivre', 1, 5, { cuit: .85 }), legumes: o('Légumes de serre', 'vivre', .8, 7, { faim: .18, cuit: .55, vie: .03 }), proteine: o('Pavé de protéine', 'vivre', .4, 9, { faim: .25, cuit: .60 }), pain: o('Pain d\'algues', 'vivre', .5, 4, { faim: .34 }), fruit: o('Pomme de contrebande', 'vivre', .2, 6, { faim: .14, vie: .04 }), gateau: o('Gâteau de lune', 'vivre', .3, 8, { faim: .28, nrj: .06, don: 1 }),
  pansement: o('Pansement actif', 'soin', .1, 14, { vie: .20 }), trousse: o('Trousse de soins', 'soin', .9, 45, { vie: .65 }), stimulant: o('Patch stimulant', 'soin', .05, 18, { nrj: .35 }),
  bonnet: o('Bonnet thermique', 'vetement', .1, 18, { pose: 'tete', chaud: 3 }), veste: o('Veste doublée', 'vetement', 1.4, 85, { pose: 'haut', chaud: 9, sec: .3 }), impermeable: o('Imperméable technique', 'vetement', .9, 70, { pose: 'haut', chaud: 4, sec: .8 }), gants: o('Gants isolants', 'vetement', .15, 16, { pose: 'mains', chaud: 2 }), bottes: o('Bottes de chantier', 'vetement', 1.6, 60, { pose: 'pieds', chaud: 3, sec: .2 }), baskets: o('Baskets de course', 'vetement', .6, 75, { pose: 'pieds', vit: .08 }),
  parapluie: o('Parapluie', 'accessoire', .5, 12, { pose: 'main', sec: .6 }), lunettes: o('Lunettes filtrantes', 'accessoire', .05, 28, { pose: 'yeux' }), montre: o('Montre à quartz', 'accessoire', .08, 48, { pose: 'poignet', don: 2 }), casque: o('Casque audio', 'accessoire', .3, 55, { pose: 'cou', don: 2 }), ceinture: o('Ceinture lombaire', 'accessoire', .7, 65, { pose: 'taille', port: 4 }),
  s18: o('Sac à dos urbain', 'sac', 0, 60, { cap: 18 }), s28: o('Sac de livraison isotherme', 'sac', 0, 150, { cap: 28 }), s40: o('Cadre de portage', 'sac', 0, 340, { cap: 40 }),
  roman: o('Roman de quai', 'livre', .3, 9, { lire: 1, don: 1 }), poemes: o('Poèmes de pluie', 'livre', .2, 11, { lire: 1, don: 2 }), manuel: o('Manuel de mécanique', 'livre', .9, 24, { lire: 2, don: 1 }), atlas: o('Atlas des colonies', 'livre', 1.8, 38, { lire: 2, don: 2 }),
  cartes: o('Jeu de cartes', 'jeu', .1, 6, { jouer: 1, don: 1 }), console: o('Console de poche', 'jeu', .3, 90, { jouer: 2, don: 3 }), puzzle: o('Puzzle orbital', 'jeu', .7, 16, { jouer: 1, don: 1 }), ballon: o('Ballon', 'jeu', .4, 10, { don: 2, enfant: 1 }), peluche: o('Peluche de lumia', 'jeu', .3, 14, { don: 2, enfant: 1 }),
  // Marché de Noël : ne se vendent qu'aux chalets de la place de l'Arbre, en décembre
  boule: o('Boule de verre soufflé', 'noel', .1, 12, { don: 2 }), bougie: o('Bougie en cire', 'noel', .3, 9, { don: 1 }), santon: o('Santon peint', 'noel', .2, 11, { don: 2 }), train: o('Petit train en bois', 'noel', .5, 15, { jouer: 1, don: 3, enfant: 1 }), bonnetlaine: o('Bonnet de laine', 'noel', .1, 18, { pose: 'tete', chaud: 4, don: 2 }),
  cire: o('Ciré jaune', 'vetement', .8, 35, { pose: 'haut', chaud: 2, sec: .5 }), // la tenue de départ ; ajouté en dernier, pour que les rayons des boutiques restent ceux d'avant
  // Produits des fermes (ferme : la boutique qui les vend) : en rayon seulement quand la ville en a reçu, et toujours en fin de liste
  lait: o('Lait de ferme, 1 L', 'vivre', 1, 3, { faim: .10, cuit: .16, nrj: .03, vie: .02, ferme: 'epicerie' }), fromage: o('Tomme de ferme', 'vivre', .4, 11, { faim: .32, cuit: .46, don: 1, ferme: 'epicerie' }),
};
OBJ.bonnetlaine.ferme = 'mode'; // vendu aux chalets en décembre, et dans les boutiques de vêtements quand la laine des fermes est tissée en ville
export const VEND = { epicerie: ['Épicerie', ['vivre']], pharmacie: ['Pharmacie', ['soin']], mode: ['Vêtements', ['vetement', 'accessoire']], bagages: ['Sacs et bagages', ['sac', 'accessoire']], librairie: ['Librairie', ['livre']], jeux: ['Jeux et jouets', ['jeu']] };
export const SLOT = { tete: 'Tête', haut: 'Manteau', mains: 'Gants', pieds: 'Pieds', main: 'En main', yeux: 'Yeux', poignet: 'Poignet', cou: 'Cou', taille: 'Taille' };
export const BASE = 12, FRIGO = 30, PLACARD = 60; // kg : sacoche de coursier, frigo, placard
export const kilo = v => v.toFixed(v < 10 && v % 1 ? 1 : 0).replace('.', ',');
export const poidsDe = L => L.reduce((s, [k, n]) => s + (OBJ[k]?.kg || 0) * n, 0);
export const compte = (L, k) => L.find(q => q[0] === k)?.[1] || 0;
export function ajoute(L, k, n = 1) { const q = L.find(q => q[0] === k); if (q) { q[1] += n; if (q[1] <= 0) L.splice(L.indexOf(q), 1); } else if (n > 0) L.push([k, n]); }
export class Avoir { // tout ce que possède le joueur
  constructor(j) { const L = a => Array.isArray(a) ? a.filter(q => Array.isArray(q) && OBJ[q[0]] && q[1] > 0).map(([k, n]) => [k, Math.min(99, n | 0)]) : []; this.sac = L(j?.sac); this.frigo = j ? L(j.frigo) : [['nouilles', 3], ['eau', 2]]; this.placard = L(j?.placard); this.porte = {}; for (const s in SLOT) if (OBJ[j?.porte?.[s]]?.pose === s) this.porte[s] = j.porte[s]; if (!j) this.porte.haut = 'cire'; else if (!j.habits) { if (this.porte.haut) ajoute(this.placard, 'cire'); else this.porte.haut = 'cire'; } /* parties d'avant la garde-robe : le ciré qu'on voyait devient un objet */ this.type = OBJ[j?.type]?.cap ? j.type : null; this.colis = Math.max(0, +j?.colis || 0); }
  get cap() { return (this.type ? OBJ[this.type].cap : BASE) + this.somme('port'); } get poids() { return poidsDe(this.sac) + this.colis; } get libre() { return this.cap - this.poids; } get nomSac() { return this.type ? OBJ[this.type].n : 'Sacoche de coursier'; }
  somme(k) { let s = 0; for (const p in this.porte) s += OBJ[this.porte[p]][k] || 0; return s; } // chaud, sec, vit, port
  passe(k, n = 1) { return OBJ[k].kg * n <= this.libre + 1e-6; }
  prend(k, n = 1) { if (!this.passe(k, n)) return false; ajoute(this.sac, k, n); return true; }
  met(k) { const s = OBJ[k].pose; if (!s || !compte(this.sac, k)) return false; ajoute(this.sac, k, -1); if (this.porte[s]) ajoute(this.sac, this.porte[s]); this.porte[s] = k; return true; }
  ote(s) { const k = this.porte[s]; if (!k || poidsDe(this.sac) + this.colis + OBJ[k].kg > this.cap - (OBJ[k].port || 0) + 1e-6) return false; delete this.porte[s]; ajoute(this.sac, k); return true; }
  perdu() { this.frigo = []; this.placard = []; } // le logement a disparu avec ce qu'il contenait
  plat() { return { habits: 1, sac: this.sac, frigo: this.frigo, placard: this.placard, porte: this.porte, type: this.type, colis: this.colis }; }
}
export const rayon = (b, F) => VEND[b.sub] ? [...Object.keys(OBJ).filter((k, i) => !OBJ[k].ferme && VEND[b.sub][1].includes(OBJ[k].c) && (OBJ[k].c === 'vivre' || OBJ[k].c === 'sac' || (i * 7 + b.id) % 4 > 0)), ...Object.keys(OBJ).filter(k => OBJ[k].ferme === b.sub && F?.[k] >= 1)] : []; // F : ce que la boutique a reçu des fermes
export const prixDe = (k, p) => Math.max(1, Math.round(OBJ[k].cr * (.55 + .45 * (p || 9) / 9)));
// Poids d'un colis : de 0,5 à 24 kg, surtout des petits ; toujours le même pour un même client et un même trajet
export const poidsColis = m => { const r = (Math.imul((m.c | 0) + 7, 2654435761) ^ Math.imul(m.from + 3, 40503) ^ Math.imul(m.to + 1, 9973)) >>> 0; const u = r % 1000 / 1000; return Math.round((.5 + 23.5 * u ** 2.6) * 2) / 2; };
