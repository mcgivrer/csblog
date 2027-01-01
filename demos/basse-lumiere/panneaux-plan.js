// Basse-Lumière — où vont les écrans des immeubles, leur format et leur taille. Calcul pur : ni rendu, ni tirage (world.js donne les siens, pour que rien d'autre ne bouge dans la ville).
// Un écran reste au-dessus de l'enseigne et de la porte, sous le haut du mur, et seul à sa place : ni enseigne verticale, ni balcon, ni fil tendu devant lui.
const { min, max } = Math;
export const SAILLIE = .5, CADRE = .34; // le plan des diodes, en mètres devant la façade ; largeur du cadre
// fw : largeur de la façade ; mur : hauteur où elle reste droite ; r : trois nombres de 0 à 1. Rend { o, y, w, h, v, titres } : milieu, en mètres, sur la façade ; v : en hauteur ; titres : bandeau de titres au-dessous
export function ecranDe(b, fw, mur, r) {
  const bas = b.type === 2 || b.type === 3 || b.sub ? 9.6 : 7.6, haut = mur - 2, v = r[0] < .30 && haut - bas > 11, w0 = v ? min(7.4, fw * .36) : min(fw * .70, fw > 30 ? 19 : 14.6), h0 = v ? w0 * 16 / 9 : w0 * 9 / 16, titres = !v && r[1] < .42 && haut - bas > h0 + 3, sous = titres ? 2.1 : 0, k = min(1, (haut - bas - sous) / h0); if (k < .62) return null;
  const w = w0 * k, h = h0 * k, libre = haut - bas - sous - h, monte = min(libre, (mur > 75 ? 12 : 6) * r[2]); return { o: 0, y: bas + sous + monte + h / 2, w, h, v, titres: titres ? { y: bas + monte + .78, h: 1.3 } : null };
}
// Un bandeau de titres seul, au-dessus du rez-de-chaussée d'un immeuble de bureaux sans écran ni enseigne
export const bandeauDe = (b, fw, mur) => b.type === 1 && !b.sub && !b.fil && b.h > 16 && mur > 7.4 && b.seed * 29 % 1 < .5 ? { o: 0, y: 6.1, w: min(fw * .84, 26), h: 1.3 } : null;
// Cette place de la façade (o, y, demi-largeur, demi-hauteur) est-elle prise par un écran ou son bandeau ?
export const derriere = (e, o, y, l = 0, h = 0) => !!e && [e, e.titres].some(q => q && Math.abs(o - (e.o || 0)) < (q.w || e.w) / 2 + CADRE + l && Math.abs(y - q.y) < q.h / 2 + CADRE + h);
