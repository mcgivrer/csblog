// Basse-Lumière — ce qu'une autre page demande : un modèle du parc, sa peinture, son néon, son équipage. Lu et vérifié ici, une fois pour le garage (garage.js) et pour la ville (conduite.js) :
// ainsi le même véhicule, avec les mêmes visages, passe de l'un à l'autre.
import { MODELS, LIVREE } from './fleet.js';

// Les quinze personnages (gens.js), sans le coursier. La graine fixe ce que le tirage donne aux passants : teint, reflets des cheveux, pantalon, gestes
const CORPS = { m1: 0.581, m2: 28.01, m3: 50.01, m4: 71.296, m5: 75.581, m6: 96.153, m7: 114.296, f1: 123.724, f2: 133.153, f3: 142.581, f4: 144.867, f5: 183.01, f6: 219.867, f7: 245.01, f8: 265.867 };
export const NOMS_CORPS = Object.keys(CORPS);
const couleur = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
export const lisEquipier = q => q && typeof q === 'object' && Object.hasOwn(CORPS, q.corps) ? { corps: q.corps, teinte: parseInt((couleur(q.livree) || '#2a3442').slice(1), 16), coupe: [0, 1, 2].includes(q.coupe) ? q.coupe : 0 } : null;
/** Tout ce qui n'est pas connu est ignoré ; un modèle inconnu, ou un engin volant, donne null. */
export function lisVehicule(o) {
  const rang = o && typeof o === 'object' ? MODELS.findIndex(m => m.n === o.modele && m.kind !== 5) : -1; if (rang < 0) return null; const m = MODELS[rang], imposee = LIVREE(m);
  return { rang, m, imposee, peinture: imposee ? null : couleur(o.peinture), neon: imposee ? null : couleur(o.neon), equipage: (Array.isArray(o.equipage) ? o.equipage.slice(0, 12) : []).map(lisEquipier) };
}
// Chacun prend sa place : le premier conduit. joueur : c'est lui qui conduit (en ville), et l'on garde son visage à pied
const ROLE = 90001, JOUEUR = -3;
export function embarque(gens, bord, id, equipage, places, joueur) {
  debarque(gens, bord); const L = []; equipage.forEach((q, i) => { if (!q || i >= places && !(joueur && !i)) return; const w = joueur && !i ? JOUEUR : ROLE + i; gens.roles.set(w, { k: gens.corps(q.corps), s: CORPS[q.corps], teinte: q.teinte, coupe: q.coupe }); gens.humeur(w, .35); if (w !== JOUEUR) L.push([w, i]); }); bord.equipes.set(id, L);
}
export function debarque(gens, bord) { for (const w of [...gens.roles.keys()]) { gens.roles.delete(w); gens.humeur(w, null); } bord.equipes.clear(); }
// Le néon sous la caisse, au sol (world.js, fleet) : sa couleur voyage dans un seul nombre, cinq bits par teinte
export const teinte = (neon, force = 1) => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(neon.slice(i, i + 2), 16) / 255) ** 2.2), m = 31 * force / Math.max(r, g, b, .02); return 1e4 + Math.round(r * m) * 1024 + Math.round(g * m) * 32 + Math.round(b * m) + .5; };
