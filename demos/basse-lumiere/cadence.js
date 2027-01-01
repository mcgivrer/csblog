// Basse-Lumière — la qualité « auto » : quel cran d'image la machine tient-elle ? Calcul pur, sans rendu : on lui donne la durée de chaque image, elle répond le nouveau cran quand il faut en changer.
// Cran 0 : le plus beau ; les suivants allègent l'image. Descendre se décide en une centaine d'images. Remonter se tente un cran à la fois, après vingt secondes nettement sous le budget, puis se surveille.
// L'écran impose sa cadence : une image finie en 3 ms ou en 15 dure 16,7 ms dans les deux cas. On ne peut donc pas savoir d'avance si le cran d'au-dessus tiendra ; on essaie, et on redescend aussitôt s'il ne tient pas.
// Jamais de va-et-vient : un essai raté ferme ce cran cinq minutes, deux essais ratés de suite le ferment jusqu'à ce que la scène change (nouveau) : autre temps, autre planète, autre taille de fenêtre.
export const CADENCE = { lourd: 27, facile: 20, image: 100, calme: 20e3, raccord: 1200, surveille: 9e3, ferme: 300e3, retardMax: .05 }; // ms par image, images d'une mesure, puis durées en ms
export function makeCadence({ crans = 4, cran = 0, mieux = 0 } = {}) { // mieux : le plus beau cran que l'on s'autorise (sur un téléphone, le tout premier viderait la batterie)
  const C = CADENCE, rates = new Array(crans).fill(0), ferme = new Array(crans).fill(0); // essais ratés de suite, et fermeture, par cran
  let n = 0, somme = 0, retards = 0, bon = 0, depuis = 0, essai = null, t = 0;
  const vide = () => { n = somme = retards = 0; }, passe = c => { cran = c; depuis = t; bon = 0; vide(); return c; };
  return {
    set mieux(c) { mieux = c; }, // l'appareil a perdu sa carte graphique : on ne remonte plus aussi haut
    get cran() { return cran; }, set cran(c) { cran = Math.max(0, Math.min(crans - 1, c)); bon = 0; essai = null; vide(); }, get essai() { return !!essai; },
    // une image de « ms » millisecondes ; ips : cadence limitée par le joueur (0 : sans limite). Renvoie le nouveau cran, ou null
    image(ms, ips = 0) {
      t += ms; const limite = ips ? 1000 / ips : 0, lourd = Math.max(C.lourd, limite * 1.25), facile = Math.max(C.facile, limite * 1.12); if (t - depuis < C.raccord) return null; // juste après un changement, l'image se met en place
      n++; somme += ms; if (ms > lourd) retards++; const m = somme / n;
      if (essai && n >= 40 && m > (lourd + facile) / 2) { const c = essai.cran; essai = null; rates[c]++; ferme[c] = rates[c] > 1 ? Infinity : t + C.ferme; return passe(c + 1); } // il ne tient pas : retour au cran d'avant, en moins d'une seconde
      if (n < C.image) return null; const tard = retards / n, duree = somme; vide();
      if (m > lourd) { bon = 0; if (essai) { const c = essai.cran; essai = null; rates[c]++; ferme[c] = rates[c] > 1 ? Infinity : t + C.ferme; } return cran < crans - 1 ? passe(cran + 1) : null; }
      if (essai && t - essai.t > C.surveille) { rates[essai.cran] = 0; essai = null; } // il a tenu neuf secondes : adopté
      bon = m < facile && tard < C.retardMax ? bon + duree : 0;
      if (bon >= C.calme && cran > mieux && t >= ferme[cran - 1]) { essai = { cran: cran - 1, t }; return passe(cran - 1); }
      return null;
    },
    oublie() { bon = 0; vide(); depuis = t; }, // la ville était en pause ou se préparait : ces images-là ne disent rien
    nouveau() { rates.fill(0); for (let i = 0; i < crans; i++) ferme[i] = Math.min(ferme[i], t + 60e3); bon = 0; }, // la scène a changé : les crans fermés se rouvrent, une minute plus tard au plus tôt
  };
}
