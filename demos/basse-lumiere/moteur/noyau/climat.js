// Ce que l'étoile et la distance font d'une planète : sa température, son temps, la couleur de son ciel et de ses plantes. Vu de l'orbite comme de la rue.
import { hashUnite } from './hasard.js';

export const KIND_ID = { ocean:0, continental:1, desert:2, ice:3, volcanic:4, gas:5 }; // le rang de chaque genre, tel que les shaders le lisent
// part de nuages, puis couleurs de l'air et du couchant, par genre de planète
export const COVER = { ocean:.48, continental:.41, desert:.08, ice:.24, volcanic:0, gas:0 };
export const ATMO = {
  ocean:       { ray:[.28,.52,1.0], sunset:[1.0,.42,.18], k:1.25 },
  continental: { ray:[.30,.54,1.0], sunset:[1.0,.44,.2],  k:1.2 },
  desert:      { ray:[.85,.62,.42], sunset:[1.0,.4,.2],   k:.9 },
  ice:         { ray:[.55,.78,1.0], sunset:[1.0,.6,.4],   k:1.0 },
  gas:         { ray:[.92,.82,.66], sunset:[1.0,.5,.3],   k:.8 }
};

/* La flore d'un monde habitable : sa teinte suit l'étoile. Sans tirage : la température de l'étoile (K) et le hueShift de la planète, déjà tiré.
   Étoile jaune : vert. Naine rouge : bronze vert, cuivre ou prune, de plus en plus sombre quand l'étoile est froide (des feuilles qui captent le peu de
   lumière utile). Étoile blanche : doré, puis turquoise ou bleu. Pourpre, rare, sous n'importe quelle étoile.
   Rend { m : matrice 3 × 3 par colonnes, à appliquer au vert de chaque plante, nom : code de la teinte }. */
export const FLORE = function(temp, hueShift){
  const cl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = cl((x - a)/(b - a)); return x*x*(3 - 2*x); }, mel = (a, b, t) => a.map((v, i) => v + (b[i] - v)*t);
  const teinte = (c, k) => [.3, .6, .1].flatMap(w => c.map(v => v*w*k));      /* une couleur, à la luminance du vert d'origine */
  const VERTE = [1, 0, 0, 0, 1, 0, 0, 0, 1], h = Number.isFinite(hueShift) ? hueShift : 0, T = temp > 0 ? temp : 5500, u = h/.94;
  if(h > .94) return { m: [0, 0, 1.1, 1.15, 0, 0, 0, 1, 0], nom: 'pourpre' };
  if(T < 5000){
    const c = mel(mel([.80, .92, .34], [1.55, .78, .30], ss(.2, .45, u)), [1.10, .40, .62], ss(.6, .82, u)), k = .25 + .75*ss(2300, 3300, T), v = ss(3700, 5000, T);
    return { m: mel(teinte(c, k), VERTE, v), nom: v > .6 ? 'verte' : v > .12 ? 'olive' : k < .5 ? 'noire' : u < .32 ? 'bronze' : u < .71 ? 'cuivre' : 'prune' };
  }
  const v = ss(6000, 6900, T); if(v <= 0) return { m: VERTE, nom: 'verte' };
  const b = ss(7300, 8800, T);
  return { m: mel(VERTE, teinte(mel([1.75, 1.42, .34], mel([.42, 1.10, 1.15], [.50, .78, 1.60], ss(.35, .65, u)), b), 1), v), nom: v < .5 ? 'verte' : b < .5 ? 'doree' : u < .5 ? 'turquoise' : 'bleue' };
};

/* Le temps d'après la température de surface (K), l'humidité et une part de hasard propre à la ville (0 à 1) */
export function temps(Ts, hum, r){
  if(Ts < 271) return hum + .25*r > .95 ? 'blizzard' : 'neige';
  if(Ts < 275) return hum + .3*r > .8 ? 'neige' : 'sec';
  if(hum + .3*r > .98 && Ts > 282) return 'orage';
  return hum + .3*r > .66 ? 'pluie' : 'sec';
}
/* Le temps qu'il fait au sol : température de surface Ts (K), pesanteur g (terrestre = 1), humidité, durée du jour (h), et
   wx : 'sec' | 'pluie' | 'orage' | 'neige' | 'blizzard'. leg : { lum, cell } ; p : la planète, telle que univers() la rend (p.fx : sa couverture de nuages, si elle est dessinée). */
const AU = 1.496e11, G0 = 9.81, borne = (x, a, b) => Math.max(a, Math.min(b, x));
export function astro(leg, p){
  const L = leg.lum || 1, a = (p.orbitA || AU)/AU;
  const Teq = 278.6*Math.pow(L, .25)/Math.sqrt(a)*Math.pow(.7, .25);
  const ocean = p.oceanFrac != null ? p.oceanFrac : (p.kind && p.kind.ocean) || .3;
  const cover = (p.fx && p.fx.shared && p.fx.shared.uCover) ? p.fx.shared.uCover.value : .4;
  const Ts = Teq + 30 + 8*ocean;
  const g = p.GM && p.radius ? p.GM/(p.radius*p.radius)/G0 : 1;
  const hum = borne(.55*ocean + .7*cover, 0, 1.4), r = hashUnite((p.properName || '') + ':' + (leg.cell || ''));   // part d'aléa propre à la ville
  return { Ts, g, wx: temps(Ts, hum, r), hum, day: Math.abs(p.dayLen || 86400)/3600 };
}
