// Basse-Lumière — la tenue du coursier : ce que les vêtements portés donnent à voir, la capuche qui suit la pluie, le tissu qui se mouille et sèche,
// ce que la Garde a vu de lui, et ce que les passants en disent. Aucun rendu ici : gens.js dessine.
import { OBJ } from './objets.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const CAPUCHE = { cire: 1, impermeable: 1 };
// Objets portés → pièces du personnage (gens.js, habit). plus : un objet essayé, sans le porter
export function tenueDe(A, capuche = 0, plus = '') {
  const p = { ...A.porte }, q = OBJ[plus]; let sac = A.type || ''; if (q?.pose) p[q.pose] = plus; else if (q?.c === 'sac') sac = plus;
  return { haut: p.haut || '', capuche: CAPUCHE[p.haut] && capuche ? 1 : 0, tete: p.tete || '', yeux: p.yeux || '', cou: p.cou || '', poignet: p.poignet || '', taille: p.taille || '', mains: p.mains || '', pieds: p.pieds || '', sac };
}
const cle = T => Object.values(T).join();
export const NOMH = { cire: 'un ciré jaune', impermeable: 'un imperméable vert', veste: 'une veste bleue', '': 'un haut sombre' }; // le signalement donné par la Garde

export function makeTenue({ avoir, me }) { // me.cap : capuche levée ; me.tr : tissu mouillé, de 0 à 1. Les deux sont gardés avec la partie
  let attend = 0, geste = 0, vu = '', chez = null; me.cap ??= 0; me.tr ??= 0;
  return {
    get mouille() { return me.tr; }, tenue: k => tenueDe(avoir(), ['tete', 'yeux', 'cou'].includes(OBJ[k]?.pose) ? 0 : me.cap, k), // un bonnet s'essaie capuche baissée, pour le voir
    // o : { dehors, pluie, abri, parapluie, geste (il peut lever les mains), dt, ds (temps de la ville) }
    frame(G, o) {
      const h = avoir().porte.haut || '', sous = o.dehors && !o.abri, veut = CAPUCHE[h] && sous && !o.parapluie && o.pluie > (me.cap ? .05 : .12) ? 1 : 0;
      if (!CAPUCHE[h]) { me.cap = 0; attend = geste = 0; }
      if (veut === me.cap) attend = 0; else attend += o.dt; if (!geste && attend > .5) { if (o.geste) geste = 1e-6; else { me.cap = veut; attend = 0; } }
      if (geste) { const a = geste; geste += o.dt / 1.1; if (a < .5 && geste >= .5) { me.cap = me.cap ? 0 : 1; attend = 0; } if (geste >= 1 || !o.geste) { if (geste < .5) attend = 0; geste = 0; } }
      { const pl = sous ? o.pluie * (o.parapluie ? .25 : 1) : 0, c = pl > .05 ? pl : 0; me.tr = c > me.tr ? me.tr + (c - me.tr) * (1 - Math.exp(-o.ds / 22)) : Math.max(c, me.tr - o.ds / (o.dehors ? 170 : 90)); } // trempé en une demi-minute de grosse pluie, sec en deux ou trois
      if (!G) return; const T = tenueDe(avoir(), me.cap), k = cle(T); if (k !== vu || G !== chez) { vu = k; chez = G; G.tenue = T; } G.trempe = me.tr; G.leve = geste ? Math.sin(Math.PI * Math.min(1, geste)) * 1.25 : 0;
    } };
}

// --- la chaleur perdue : un vêtement trempé protège moins, un vêtement qui ne prend pas l'eau garde presque tout
export const chaleur = (A, tr) => A.somme('chaud') * (1 - .5 * tr * (1 - cl(A.somme('sec'))));

// --- ce que disent les passants. w : { T, pluie, nuit, tr, dehors }
export function remarque(A, w, r) {
  const p = A.porte, L = [], d = (...t) => L.push(...t);
  if (!p.haut && w.dehors && w.T < 4) d('Sans manteau par ce froid ? Vous allez tomber malade.', 'J\'ai froid rien qu\'à vous regarder.');
  if (!p.haut && w.pluie > .25 && w.dehors) d('Vous êtes trempé. Prenez au moins un ciré.');
  if (w.tr > .55 && !w.dehors) d('Vous gouttez partout, là.', 'Secouez votre manteau avant d\'entrer, enfin !');
  if (p.haut === 'veste' && w.T > 22) d('Une veste doublée, par cette chaleur ?'); if (p.haut === 'veste' && w.T < 2) d('Elle a l\'air chaude, votre veste.');
  if (p.haut === 'cire') d('On vous voit de loin, avec ce ciré.', w.pluie > .2 ? 'Bien vu, le ciré.' : 'Un ciré jaune et pas une goutte. Ça va venir.'); if (p.haut === 'impermeable' && w.nuit) d('Il brille, votre imperméable.');
  if (p.tete === 'bonnetlaine') d('Joli, le pompon.', 'Ma grand-mère tricotait les mêmes bonnets.'); if (p.yeux && w.nuit) d('Des lunettes filtrantes en pleine nuit ?'); if (p.cou) d('Vous m\'entendez, avec ça sur les oreilles ?');
  if (p.pieds === 'baskets' && w.pluie > .25) d('Des baskets par ce temps. Courageux.'); if (p.pieds === 'bottes' && w.pluie > .2) d('Avec des bottes pareilles, les flaques n\'ont qu\'à bien se tenir.');
  if (A.type === 's28') d('Ça sent bon, dans votre sac.'); if (A.type === 's40') d('Vous déménagez tout l\'immeuble ?');
  return L.length ? L[Math.floor(r * L.length) % L.length] : '';
}
