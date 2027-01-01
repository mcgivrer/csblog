// Les étoiles : tirées d'une population réelle, puis tout en découle par les lois de l'astrophysique.
// Parts observées autour du Soleil ; masses en M☉, températures en K. Les naines rouges dominent de très loin.
export const SPECTRAL_CLASSES = [
  {cls:'M', frac:0.7645,  mMin:0.08, mMax:0.45, tMin:2400,  tMax:3700},
  {cls:'K', frac:0.1210,  mMin:0.45, mMax:0.80, tMin:3700,  tMax:5200},
  {cls:'G', frac:0.0760,  mMin:0.80, mMax:1.04, tMin:5200,  tMax:6000},
  {cls:'F', frac:0.0300,  mMin:1.04, mMax:1.40, tMin:6000,  tMax:7500},
  {cls:'A', frac:0.0060,  mMin:1.40, mMax:2.10, tMin:7500,  tMax:10000},
  {cls:'B', frac:0.0013,  mMin:2.10, mMax:16.0, tMin:10000, tMax:30000},
  {cls:'O', frac:0.00003, mMin:16.0, mMax:60.0, tMin:30000, tMax:45000}
];
export const LUMINOSITY_CLASSES = [
  {code:'V',   label:'naine (séquence principale)', frac:0.880},
  {code:'IV',  label:'sous-géante',                 frac:0.030},
  {code:'III', label:'géante',                      frac:0.045},
  {code:'I',   label:'supergéante',                 frac:0.003},
  {code:'D',   label:'naine blanche',               frac:0.042}
];
export const T_SUN = 5772;       // température du Soleil (K)
export const MBOL_SUN = 4.74;    // sa magnitude absolue
export function pickWeighted(rng, table){ let total = 0; for(const e of table) total += e.frac; let r = rng()*total; for(const e of table){ r -= e.frac; if(r <= 0) return e; } return table[table.length - 1]; }
export function blackbodyRGB(T){
  const t = Math.max(1700, Math.min(40000, T));
  const x = t <= 4000 ? -0.2661239e9/(t*t*t) - 0.2343589e6/(t*t) + 0.8776956e3/t + 0.179910
                      : -3.0258469e9/(t*t*t) + 2.1070379e6/(t*t) + 0.2226347e3/t + 0.240390;
  const y = t <= 2222 ? -1.1063814*x*x*x - 1.34811020*x*x + 2.18555832*x - 0.20219683
          : t <= 4000 ? -0.9549476*x*x*x - 1.37418593*x*x + 2.09137015*x - 0.16748867
                      :  3.0817580*x*x*x - 5.87338670*x*x + 3.75112997*x - 0.37001483;
  const X = x/y, Y = 1.0, Z = (1 - x - y)/y;
  let r = 3.2406*X - 1.5372*Y - 0.4986*Z, g = -0.9689*X + 1.8758*Y + 0.0415*Z, b = 0.0557*X - 0.2040*Y + 1.0570*Z;
  const max = Math.max(r, g, b, 1e-6);
  return { r: Math.max(0, r/max), g: Math.max(0, g/max), b: Math.max(0, b/max) };
}
export function luminosityFromMass(M){ if(M < 0.43) return 0.23*Math.pow(M, 2.3); if(M < 2.0) return Math.pow(M, 4.0); if(M < 55.0) return 1.4*Math.pow(M, 3.5); return 32000*M; }
export const radiusFromLT = (L, T) => Math.sqrt(L)*Math.pow(T_SUN/T, 2);
export function apparentMagnitude(L, distPc){ const Mbol = MBOL_SUN - 2.5*Math.log10(Math.max(L, 1e-8)); return Mbol + 5*Math.log10(Math.max(distPc, 1e-4)/10); }
export function generateStar(rng){
  const sc = pickWeighted(rng, SPECTRAL_CLASSES), lc = pickWeighted(rng, LUMINOSITY_CLASSES), alpha = 2.35;
  const a = Math.pow(sc.mMin, 1 - alpha), b = Math.pow(sc.mMax, 1 - alpha);
  let mass = Math.pow(a + rng()*(b - a), 1/(1 - alpha));
  const tFrac = rng(); let temp = sc.tMax - tFrac*(sc.tMax - sc.tMin);
  const sub = Math.min(9, Math.floor(tFrac*10));
  let lum = luminosityFromMass(mass);
  if(lc.code === 'IV'){ lum *= 2.5 + rng()*3; }
  else if(lc.code === 'III'){ lum *= 25 + rng()*60; temp *= 0.72; }
  else if(lc.code === 'I'){ lum *= 4000 + rng()*20000; temp *= 0.62; }
  else if(lc.code === 'D'){ temp = 6000 + rng()*24000; mass = 0.5 + rng()*0.7; lum = 4*Math.PI*Math.pow(0.013, 2)*Math.pow(temp/T_SUN, 4); }
  if(lc.code !== 'D') temp = Math.max(temp, 2100);
  const radius = lc.code === 'D' ? 0.013*Math.pow(0.6/mass, 1/3) : radiusFromLT(lum, temp);
  return { spectralClass: sc.cls, subClass: sub, lumClass: lc.code, lumLabel: lc.label,
    designation: lc.code === 'D' ? 'D' + sc.cls + ' ' + sub : sc.cls + sub + ' ' + lc.code,
    temp, mass, lum, radius, color: blackbodyRGB(temp) };
}
