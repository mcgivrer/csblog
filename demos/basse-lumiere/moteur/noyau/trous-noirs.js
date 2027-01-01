// Les trous noirs : une étoile sur deux cents environ en est un.
// Leur suite de tirages est à part (« graine:bh:x:y:z »), lue après celles de la cellule : l'étoile remplacée garde sa place, son nom et ses planètes,
// et le reste de l'univers ne bouge pas. Ordre des tirages, figé : existence, masse (2), spin (2), débit, disque extérieur, teinte, inclinaison, azimut, puis le type.
const BH_PROB = 1/200;        /* part des étoiles remplacées par un trou noir (≈ 0,9 dans les 343 cellules suivies) */
const BH_SAFE_CELLS = 2;      /* cube (2·2+1)³ autour de l'origine sans trou noir : système de départ, séquence de titre */
const BH_BIN_P = 0.10, BH_BIG_P = 0.03;   /* parmi les trous noirs : binaires (compagnon lié), supermassifs (10⁴ à 10⁵ M☉) ; le jumeau est toujours stellaire */
const BH_TWIN_RING = 2;       /* trou noir JUMEAU d'un univers lié : cellule étoilée de l'anneau de Tchebychev 2 (dans le cube sûr, donc seul trou noir proche) */
const BH_G = 6.6743e-11, BH_C = 299792458, BH_MSUN = 1.98847e30, BH_LSUN = 3.828e26, BH_RSUN = 6.957e8, BH_YEAR = 3.15576e7;
/* rayon de la dernière orbite circulaire stable, prograde (Bardeen 1972), en GM/c² : 6 pour a = 0, 1 pour a → 1 */
export function bhIsco(a){
  const z1 = 1 + Math.cbrt(1 - a*a)*(Math.cbrt(1 + a) + Math.cbrt(1 - a)), z2 = Math.sqrt(3*a*a + z1*z1);
  return 3 + z2 - Math.sqrt((3 - z1)*(3 + z1 + 2*z2));
}
/* cellule du trou noir jumeau (« x,y,z » ou null) : seulement pour une graine d'univers lié `<parent>~TN<n>-…` ; tirage séparé `:bh-twin:` parmi
   les cellules de l'anneau dont l'étoile existe (premier tirage du flux `:star:`, lu sans rien consommer d'autre) ; mémorisé par graine */
const BH_TWIN_MEMO = new Map();
export function blackHoleTwinCell(seed, rngFor){
  const s = String(seed); if(s.indexOf('~TN') < 0) return null;
  if(BH_TWIN_MEMO.has(s)) return BH_TWIN_MEMO.get(s);
  const cand = [], n = BH_TWIN_RING;
  for(let x = -n; x <= n; x++) for(let y = -n; y <= n; y++) for(let z = -n; z <= n; z++)
    if(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === n && rngFor(s + ':star:' + x + ':' + y + ':' + z)() <= 0.5) cand.push(x + ',' + y + ',' + z);
  const cell = cand.length ? cand[Math.floor(rngFor(s + ':bh-twin')()*cand.length)] : null;
  if(BH_TWIN_MEMO.size > 64) BH_TWIN_MEMO.clear();
  BH_TWIN_MEMO.set(s, cell); return cell;
}
export function blackHoleDraw(seed, ix, iy, iz, rngFor){
  const twin = blackHoleTwinCell(seed, rngFor) === ix + ',' + iy + ',' + iz;
  if(!twin && Math.max(Math.abs(ix), Math.abs(iy), Math.abs(iz)) <= BH_SAFE_CELLS) return null;
  const r = rngFor(seed + ':bh:' + ix + ':' + iy + ':' + iz);
  const u0 = r(); if(!twin && u0 >= BH_PROB) return null;
  const massSun = 4*Math.pow(10, r()*r());            /* 4 à 40 M☉, plutôt vers le bas */
  const spin = Math.min(0.998, r()*r()*1.1);          /* a/M, limite de Thorne 0,998 ; les faibles spins dominent */
  const mdotSunYr = 3e-13*Math.pow(10, 2*r());        /* débit d'accrétion : 3·10⁻¹³ à 3·10⁻¹¹ M☉/an */
  const outFactor = Math.pow(10, 3.2 + 1.3*r());      /* rayon extérieur du disque, en rayons de Schwarzschild */
  const diskTemp = 3500 + 6000*r();                   /* température de COULEUR apparente du disque (K), pas sa température X interne */
  const tilt = Math.acos(1 - 2*r()), phase = r()*Math.PI*2;   /* normale du disque : inclinaison sur l'axe y, azimut */
  /* type : tirages ajoutés APRÈS les précédents (les trous noirs stellaires déjà tirés restent identiques) */
  const kU = r(), cA = r(), cB = r(), cC = r();
  const kind = twin ? 'stellar' : kU < BH_BIG_P ? 'supermassive' : kU < BH_BIG_P + BH_BIN_P ? 'binary' : 'stellar';
  const mass = kind === 'supermassive' ? 1e4*Math.pow(10, cA) : massSun;
  const rsM = 2*BH_G*mass*BH_MSUN/(BH_C*BH_C);        /* rayon de Schwarzschild (m) */
  const iscoGM = bhIsco(spin), rIscoM = iscoGM*rsM/2;
  const mdot = kind === 'supermassive' ? mdotSunYr*mass/40 : mdotSunYr;   /* le débit suit la masse : l'éclat (donc la zone habitable) aussi */
  const lumW = 0.1*mdot*BH_MSUN/BH_YEAR*BH_C*BH_C;    /* L = η·Ṁ·c², rendement η = 0,1 */
  let diskOutM = outFactor*rsM, companion = null;
  if(kind === 'binary'){                              /* compagnon lié : 0,35 à 0,95 de la masse, séparation 4·10³ à 4·10⁴ Rs, disque tronqué à 40 % de la séparation */
    const m2 = mass*(0.35 + 0.6*cA), sepM = rsM*4000*Math.pow(10, cB), M12 = (mass + m2)*BH_MSUN*BH_G;
    companion = { massSun: m2, rsM: 2*BH_G*m2*BH_MSUN/(BH_C*BH_C), sepM: sepM, period: 2*Math.PI*Math.sqrt(sepM*sepM*sepM/M12), phase0: cC*Math.PI*2 };
    diskOutM = Math.min(diskOutM, 0.4*sepM);
  }
  return { massSun: mass, kind: kind, companion: companion, spin: spin, rsM: rsM, photonM: 1.5*rsM, iscoM: rIscoM, diskInM: rIscoM, diskOutM: diskOutM,
    mdotSunYr: mdot, lum: lumW/BH_LSUN, diskTemp: diskTemp, tilt: tilt, phase: phase, twin: twin };
}
/* l'« étoile » du système : mêmes champs que generateStar (temp, lum, rayon en R☉…) pour que tout le code existant tourne,
   `lum` étant la luminosité du disque d'accrétion et `compact` marquant l'objet */
export function blackHoleStar(bh, blackbodyRGB){
  return { spectralClass: 'BH', subClass: 0, lumClass: 'BH', lumLabel: 'trou noir', designation: (bh.kind === 'supermassive' ? 'TNS ' : bh.kind === 'binary' ? 'TNB ' : 'TN ') + (bh.massSun >= 1000 ? Math.round(bh.massSun/1000) + 'k' : Math.round(bh.massSun)),
    temp: bh.diskTemp, mass: bh.massSun, lum: bh.lum, radius: bh.rsM/BH_RSUN, color: blackbodyRGB(bh.diskTemp), compact: 'bh', bh: bh };
}
