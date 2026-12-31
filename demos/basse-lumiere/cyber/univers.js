// GÉNÉRÉ par outils/stt.mjs : ne pas modifier ici. L'univers et le relief des planètes de STT, repris tels quels.
// Sources : shared/cosmos.js, shared/relief-planete.js, shared/planets.js, shared/atmosphere.js, demos/observation-des-etoiles/src/plongee.js.
/* eslint-disable */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ───────── V3 : les méthodes de three.js dont ces calculs ont besoin (MIT)
class V3 {
	constructor( x = 0, y = 0, z = 0 ) { this.x = x; this.y = y; this.z = z; }
	set( x, y, z ) {

		if ( z === undefined ) z = this.z; // sprite.scale.set(x,y)

		this.x = x;
		this.y = y;
		this.z = z;

		return this;

	}
	multiplyScalar( scalar ) {

		this.x *= scalar;
		this.y *= scalar;
		this.z *= scalar;

		return this;

	}
	divideScalar( scalar ) {

		return this.multiplyScalar( 1 / scalar );

	}
	clone() {

		return new this.constructor( this.x, this.y, this.z );

	}
	copy( v ) {

		this.x = v.x;
		this.y = v.y;
		this.z = v.z;

		return this;

	}
	add( v ) {

		this.x += v.x;
		this.y += v.y;
		this.z += v.z;

		return this;

	}
	addScaledVector( v, s ) {

		this.x += v.x * s;
		this.y += v.y * s;
		this.z += v.z * s;

		return this;

	}
	dot( v ) {

		return this.x * v.x + this.y * v.y + this.z * v.z;

	}
	length() {

		return Math.sqrt( this.x * this.x + this.y * this.y + this.z * this.z );

	}
	normalize() {

		return this.divideScalar( this.length() || 1 );

	}
	crossVectors( a, b ) {

		const ax = a.x, ay = a.y, az = a.z;
		const bx = b.x, by = b.y, bz = b.z;

		this.x = ay * bz - az * by;
		this.y = az * bx - ax * bz;
		this.z = ax * by - ay * bx;

		return this;

	}
	distanceTo( v ) {

		return Math.sqrt( this.distanceToSquared( v ) );

	}
	distanceToSquared( v ) {

		const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;

		return dx * dx + dy * dy + dz * dz;

	}
}

// ───────── shared/cosmos.js : hasard, noms, étoiles
const RSUN = 6.957e8, REARTH = 6.371e6, AU = 1.496e11, GRAV = 6.674e-11, LY = 9.4607e15, PC = 3.0857e16;
const UNIT_GAL = PC/38;
function xmur3(str){
  let h = 1779033703 ^ str.length;
  for(let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return function(){ h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return h >>> 0; };
}
function mulberry32(a){
  return function(){ a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; };
}
const rngFor = tag => mulberry32(xmur3(tag)());
const LANG_BANKS = {
  grec:      ['thal','xan','ory','phe','kass','iot','nyx','ther','poly','aster','dora','krys','helio','sel'],
  latin:     ['sol','lux','via','nova','terra','ignis','stel','magna','fer','rex','aqua','umbra','ventus','ferox'],
  hindi:     ['chandra','tara','veer','anant','surya','maya','indra','shakti','deva','loka','ratna','megha'],
  chinois:   ['xing','tian','long','yun','hai','feng','jing','ming','hua','shan','lan','yue'],
  francais:  ['etoile','ombre','lune','ciel','feu','vent','noir','clair','riviere','songe','brume','aube'],
  anglais:   ['star','drift','shadow','edge','far','deep','light','wander','void','dawn','frost','ash'],
  russe:     ['zvezda','nebo','ogon','burya','tumana','svet','krasny','volna','strannik','zima'],
  espagnol:  ['estrella','sombra','fuego','cielo','luna','viento','lejano','claro','niebla','alba'],
  portugais: ['estrela','nevoa','fogo','ceu','lua','vento','distante','bruma','aurora']
};
const LANG_KEYS = Object.keys(LANG_BANKS);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ROMAN = ['I','II','III','IV','V','VI','VII','VIII'];
const toRoman = n => ROMAN[n - 1] || String(n);
function generateName(rng){
  const l1 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)];
  let l2 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)], guard = 0;
  while(l2 === l1 && guard < 5){ l2 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)]; guard++; }
  const b1 = LANG_BANKS[l1], b2 = LANG_BANKS[l2];
  const p1 = cap(b1[Math.floor(rng()*b1.length)]), p2 = b2[Math.floor(rng()*b2.length)];
  const joiner = rng() < 0.45 ? '-' : ' ';
  let name = p1 + joiner + cap(p2);
  if(rng() < 0.55) name += ' ' + Math.floor(rng()*899 + 100);
  return name;
}
const SPECTRAL_CLASSES = [
  {cls:'M', frac:0.7645,  mMin:0.08, mMax:0.45, tMin:2400,  tMax:3700},
  {cls:'K', frac:0.1210,  mMin:0.45, mMax:0.80, tMin:3700,  tMax:5200},
  {cls:'G', frac:0.0760,  mMin:0.80, mMax:1.04, tMin:5200,  tMax:6000},
  {cls:'F', frac:0.0300,  mMin:1.04, mMax:1.40, tMin:6000,  tMax:7500},
  {cls:'A', frac:0.0060,  mMin:1.40, mMax:2.10, tMin:7500,  tMax:10000},
  {cls:'B', frac:0.0013,  mMin:2.10, mMax:16.0, tMin:10000, tMax:30000},
  {cls:'O', frac:0.00003, mMin:16.0, mMax:60.0, tMin:30000, tMax:45000}
];
const LUMINOSITY_CLASSES = [
  {code:'V',   label:'naine (séquence principale)', frac:0.880},
  {code:'IV',  label:'sous-géante',                 frac:0.030},
  {code:'III', label:'géante',                      frac:0.045},
  {code:'I',   label:'supergéante',                 frac:0.003},
  {code:'D',   label:'naine blanche',               frac:0.042}
];
const T_SUN = 5772, MBOL_SUN = 4.74;
function pickWeighted(rng, table){ let total = 0; for(const e of table) total += e.frac; let r = rng()*total; for(const e of table){ r -= e.frac; if(r <= 0) return e; } return table[table.length - 1]; }
function blackbodyRGB(T){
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
function luminosityFromMass(M){ if(M < 0.43) return 0.23*Math.pow(M, 2.3); if(M < 2.0) return Math.pow(M, 4.0); if(M < 55.0) return 1.4*Math.pow(M, 3.5); return 32000*M; }
const radiusFromLT = (L, T) => Math.sqrt(L)*Math.pow(T_SUN/T, 2);
function generateStar(rng){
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
/*@TROUS-NOIRS@*/
/* --- Trous noirs stellaires (proposition PROP-trous-noirs, lot génération).
   Bloc PUR (ni THREE, ni DOM, aucune globale) copié À L'IDENTIQUE dans le module 04 du jeu et dans shared/cosmos.js :
   le test unitaire blackholes.test.mjs compare les deux textes. Flux de hasard SÉPARÉ `SEED:bh:ix:iy:iz`, consulté après
   les tirages ordinaires de la cellule : aucun tirage n'est ajouté aux flux `:star:`, `:system:`, `:real:` — hors des
   cellules concernées, l'univers est identique à celui d'avant. Une cellule dont l'étoile est remplacée garde sa position,
   son nom et son système planétaire. Ordre des tirages (figé) : existence, masse (2), spin (2), débit, disque extérieur,
   teinte, inclinaison, azimut. --- */
const BH_PROB = 1/200;        /* part des étoiles remplacées par un trou noir (≈ 0,9 dans les 343 cellules suivies) */
const BH_SAFE_CELLS = 2;      /* cube (2·2+1)³ autour de l'origine sans trou noir : système de départ, séquence de titre */
const BH_BIN_P = 0.10, BH_BIG_P = 0.03;   /* parmi les trous noirs : binaires (compagnon lié), supermassifs (10⁴ à 10⁵ M☉) ; le jumeau est toujours stellaire */
const BH_TWIN_RING = 2;       /* trou noir JUMEAU d'un univers lié : cellule étoilée de l'anneau de Tchebychev 2 (dans le cube sûr, donc seul trou noir proche) */
const BH_G = 6.6743e-11, BH_C = 299792458, BH_MSUN = 1.98847e30, BH_LSUN = 3.828e26, BH_RSUN = 6.957e8, BH_YEAR = 3.15576e7;
/* rayon de la dernière orbite circulaire stable, prograde (Bardeen 1972), en GM/c² : 6 pour a = 0, 1 pour a → 1 */
function bhIsco(a){
  const z1 = 1 + Math.cbrt(1 - a*a)*(Math.cbrt(1 + a) + Math.cbrt(1 - a)), z2 = Math.sqrt(3*a*a + z1*z1);
  return 3 + z2 - Math.sqrt((3 - z1)*(3 + z1 + 2*z2));
}
/* cellule du trou noir jumeau (« x,y,z » ou null) : seulement pour une graine d'univers lié `<parent>~TN<n>-…` ; tirage séparé `:bh-twin:` parmi
   les cellules de l'anneau dont l'étoile existe (premier tirage du flux `:star:`, lu sans rien consommer d'autre) ; mémorisé par graine */
const BH_TWIN_MEMO = new Map();
function blackHoleTwinCell(seed, rngFor){
  const s = String(seed); if(s.indexOf('~TN') < 0) return null;
  if(BH_TWIN_MEMO.has(s)) return BH_TWIN_MEMO.get(s);
  const cand = [], n = BH_TWIN_RING;
  for(let x = -n; x <= n; x++) for(let y = -n; y <= n; y++) for(let z = -n; z <= n; z++)
    if(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === n && rngFor(s + ':star:' + x + ':' + y + ':' + z)() <= 0.5) cand.push(x + ',' + y + ',' + z);
  const cell = cand.length ? cand[Math.floor(rngFor(s + ':bh-twin')()*cand.length)] : null;
  if(BH_TWIN_MEMO.size > 64) BH_TWIN_MEMO.clear();
  BH_TWIN_MEMO.set(s, cell); return cell;
}
function blackHoleDraw(seed, ix, iy, iz, rngFor){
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
function blackHoleStar(bh, blackbodyRGB){
  return { spectralClass: 'BH', subClass: 0, lumClass: 'BH', lumLabel: 'trou noir', designation: (bh.kind === 'supermassive' ? 'TNS ' : bh.kind === 'binary' ? 'TNB ' : 'TN ') + (bh.massSun >= 1000 ? Math.round(bh.massSun/1000) + 'k' : Math.round(bh.massSun)),
    temp: bh.diskTemp, mass: bh.massSun, lum: bh.lum, radius: bh.rsM/BH_RSUN, color: blackbodyRGB(bh.diskTemp), compact: 'bh', bh: bh };
}
/*@/TROUS-NOIRS@*/
const PLANET_KINDS = [
  {key:'ocean',      name:'monde océanique',   ocean:0.62, life:true,  atmo:true},
  {key:'continental',name:'monde continental', ocean:0.32, life:true,  atmo:true},
  {key:'desert',     name:'monde désertique',  ocean:0.04, life:false, atmo:true},
  {key:'ice',        name:'monde glacé',       ocean:0.50, life:false, atmo:true,  icy:true},
  {key:'volcanic',   name:'monde volcanique',  ocean:0.00, life:false, atmo:false, volcanic:true},
  {key:'gas',        name:'géante gazeuse',    ocean:0.00, life:false, atmo:true,  gas:true}
];
const HABITABLE_KIND_COUNT = 2;

// ───────── shared/cosmos.js, CO.create : une cellule du ciel, son système, ses planètes à l'échelle réelle
export function univers(graine, opts = {}) {
  const SEED = String(graine || 'COSMOS'), portPrefix = opts.portPrefix !== undefined ? opts.portPrefix : 'Port ', starCache = new Map();
  const STAR_CELL = 190;
  function starData(ix, iy, iz){
    const key = ix + ',' + iy + ',' + iz;
    if(starCache.has(key)) return starCache.get(key);
    const rng = rngFor(SEED + ':star:' + ix + ':' + iy + ':' + iz);
    let data = null;
    if(rng() <= 0.5){
      const ox = (rng() - 0.5)*STAR_CELL*0.85, oy = (rng() - 0.5)*STAR_CELL*0.85, oz = (rng() - 0.5)*STAR_CELL*0.85;
      let star = generateStar(rng); const name = generateName(rng), seedNoise = rng()*100;
      const bh = blackHoleDraw(SEED, ix, iy, iz, rngFor); if(bh) star = blackHoleStar(bh, blackbodyRGB);   /* flux ':bh:' séparé (bloc TROUS-NOIRS, comme le module 04 du jeu) */
      data = { position: new V3(ix*STAR_CELL + ox, iy*STAR_CELL + oy, iz*STAR_CELL + oz), star, name, seedNoise, cell: key };
    }
    if(starCache.size > 20000) starCache.clear();
    starCache.set(key, data);
    return data;
  }
function generateSystemData(leg){
    const rng = rngFor(SEED + ':system:' + leg.cell);
    const count = 2 + Math.floor(rng()*2), habIdx = Math.floor(rng()*count);
    const planeNormal = new V3(rng() - 0.5, (rng() - 0.5)*0.35, rng() - 0.5).normalize();
    const ref = Math.abs(planeNormal.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
    const u = new V3().crossVectors(ref, planeNormal).normalize(), v = new V3().crossVectors(planeNormal, u).normalize();
    const kinds = [];
    for(let i = 0; i < count; i++){
      const isHab = i === habIdx;
      const kind = isHab ? PLANET_KINDS[Math.floor(rng()*HABITABLE_KIND_COUNT)] : PLANET_KINDS[Math.floor(rng()*PLANET_KINDS.length)];
      kinds.push({ kind, radius: kind.gas ? (200 + rng()*120) : (100 + rng()*100), isHab });
    }
    const GAP_MIN = 400, GAP_RANGE = 480, ORBIT_GROWTH = 1.65, planets = [];
    let orbit = 780 + rng()*380;
    for(let i = 0; i < count; i++){
      if(i > 0){ const geometric = orbit*ORBIT_GROWTH, safeFloor = orbit + kinds[i - 1].radius + kinds[i].radius + (GAP_MIN + rng()*GAP_RANGE); orbit = Math.max(geometric, safeFloor); }
      const { isHab, kind, radius } = kinds[i];
      const angle = rng()*Math.PI*2;
      const worldPos = leg.starPosition.clone().add(u.clone().multiplyScalar(Math.cos(angle)*orbit).addScaledVector(v, Math.sin(angle)*orbit));
      const oceanFrac = kind.gas ? 0 : clamp(kind.ocean + (rng() - 0.5)*0.22, 0, 0.92);
      const p = { kind, name: kind.name, properName: generateName(rng) + ' ' + toRoman(i + 1), radius, position: worldPos, oceanFrac,
        spinSpeed: (0.05 + rng()*0.10)*(rng() < 0.5 ? 1 : -1), spinAngle: rng()*Math.PI*2, tilt: (rng() - 0.5)*0.6,
        moonCount: kind.gas ? Math.floor(rng()*3) : (rng() < 0.4 ? 1 : 0), seedNoise: rng()*1000, hueShift: rng(),
        hasAtmosphere: !!kind.atmo, hasRings: kind.gas && rng() < 0.5, ringSeed: rng()*1000, isHabitable: isHab, starTemp: leg.star.temp };
      if(isHab){
        p.cityName = generateName(rng); p.portName = portPrefix + p.cityName;
        const lat = (rng() - 0.5)*Math.PI*0.65, lon = rng()*Math.PI*2;
        p.portLocal = new V3(Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon));
      }
      planets.push(p);
    }
    let asteroidBelt = null;
    if(planets.length >= 2 && rng() < 0.4){
      const byDist = planets.map(p => ({ p, d: p.position.distanceTo(leg.starPosition) })).sort((a, b) => a.d - b.d);
      const gi = Math.floor(rng()*(byDist.length - 1));
      const inner = byDist[gi].d + byDist[gi].p.radius + 60, outer = byDist[gi + 1].d - byDist[gi + 1].p.radius - 60;
      if(outer > inner + 150) asteroidBelt = { inner, outer, count: 240 + Math.floor(rng()*260) };
    }
    return { planets, habIdx, asteroidBelt };
  }
function realizeSystem(leg){
    const sys = leg.system, st = leg.star, r = rngFor(SEED + ':real:' + leg.cell);
    leg.Rs = Math.max(.008, st.radius || 1)*RSUN; leg.lum = Math.max(1e-4, st.lum || 1);
    const n = sys.planets.length, hi = sys.habIdx, aHZ = Math.sqrt(leg.lum)*AU;
    const engD = sys.planets.map(p => p.position.length()), a = new Array(n);
    a[hi] = aHZ*(.95 + .25*r());
    for(let i = hi + 1; i < n; i++) a[i] = a[i - 1]*(1.5 + .7*r());
    for(let i = hi - 1; i >= 0; i--) a[i] = a[i + 1]/(1.5 + .7*r());
    const off = Math.max(1, (leg.Rs*8)/a[0]); for(let i = 0; i < n; i++) a[i] *= off;
    sys.planets.forEach((p, i) => {
      const dir = p.position.clone().normalize();
      p.engineRadius = p.radius;
      p.radius = p.kind.gas ? REARTH*(3.8 + (p.radius - 200)/120*8) : REARTH*(.45 + (p.radius - 100)/100*1.2);
      p.position.copy(dir).multiplyScalar(a[i]); p.orbitA = a[i];
      p.mass = (p.kind.gas ? 1300 : 5500)*4/3*Math.PI*Math.pow(p.radius, 3); p.GM = GRAV*p.mass;
      p.dayLen = (p.kind.gas ? 9 + 8*r() : 16 + 28*r())*3600*(r() < .12 ? -1 : 1);
    });
    if(sys.asteroidBelt){
      const map = d => { let i = 0; while(i < n - 2 && engD[i + 1] < d) i++; const x = clamp((d - engD[i])/Math.max(1, engD[i + 1] - engD[i]), 0, 1); return a[i]*Math.pow(a[i + 1]/a[i], x); };
      leg.beltInfo = { inner: map(sys.asteroidBelt.inner), outer: map(sys.asteroidBelt.outer) };
    }
    leg.realized = true;
  }
function localLeg(sd){
    return { name: sd.name, designation: sd.star.designation, gal: sd.position.clone(), position: new V3(), starPosition: new V3(), cell: sd.cell, star: sd.star };
  }
function legFor(cell){
    const c = String(cell).split(',').map(Number), sd = starData(c[0], c[1], c[2]); if(!sd) return null;
    const leg = localLeg(sd);
    leg.system = generateSystemData(leg); leg.planets = leg.system.planets; leg.hab = leg.planets[leg.system.habIdx];
    realizeSystem(leg);
    return leg;
  }
  return { seed: SEED, STAR_CELL, starData, legFor };
}

// ───────── shared/relief-planete.js : le relief d'une planète et du site de sa ville
const window = {};
/* @provides __RELIEF_PLANETE @requires (rien) */
/* shared/relief-planete.js — le relief d'une planète, pur (ni THREE ni DOM), lot EAU1 E7 (option B).
   Le portage JS du relief de planets.js, déplacé (sans copie) de surface-planete.js, qui le reprend par référence (SP.core inchangé), et
   siteRelief(p, portLocal, o) : le relief sous la ville du jeu ({ macro, sea, profile }, option « relief » de ville-inc.js).
   Aucun Math.random ; rien n'est créé au chargement hors des constantes. */
(function(){
'use strict';
const RP = window.__RELIEF_PLANETE = {};
/* ---------- portage JS (SP.core) de planets.js (GLSL), sans allocation (GP-L2.2) ----------
   Scalaires seulement : aucun tableau ni objet créé par appel (les arguments tableau sont lus, jamais copiés).
   Le chemin de hachage est émulé en float32 comme le GPU (mod289 : x·(1/289) arrondi float32) ; le reste est en double. */
const fl = Math.floor, abs = Math.abs, fr = Math.fround, mn_ = Math.min, mx_ = Math.max;
const INV289 = fr(1/289);
const mod289 = x => x - fl(fr(fr(x)*INV289))*289;
const permute = x => mod289((x*34 + 1)*x);
const NS_ = fr(0.142857142857), NSX = 2*NS_, NSY = 0.5*NS_ - 1;

/* contribution d'un coin du simplexe : hachage p, vecteur (X, Y, Z) du coin au point */
function corner(p, X, Y, Z){
  const j = p - 49*fl(fr(fr(p*NS_)*NS_));   // fround : GLSL float32 (7*n_ doit valoir 1)
  const x_ = fl(fr(j*NS_)), y_ = fl(j - 7*x_);
  const xs = x_*NSX + NSY, ys = y_*NSX + NSY, h = 1 - abs(xs) - abs(ys);
  const sh = h <= 0 ? -1 : 0;
  const ax = xs + (fl(xs)*2 + 1)*sh, ay = ys + (fl(ys)*2 + 1)*sh;
  const nr = 1.79284291400159 - 0.85373472095314*(ax*ax + ay*ay + h*h);
  const dot = (ax*X + ay*Y + h*Z)*nr;
  let m = mx_(0.6 - (X*X + Y*Y + Z*Z), 0); m = m*m;
  return m*m*dot;
}
/* planets.js:14-55 : bruit simplex 3D (Ashima Arts / S. Gustavson, MIT) */
function snoise(vx, vy, vz){
  const s = (vx + vy + vz)/3;
  let ix = fl(vx + s), iy = fl(vy + s), iz = fl(vz + s);
  const t = (ix + iy + iz)/6;
  const x0 = vx - ix + t, y0 = vy - iy + t, z0 = vz - iz + t;
  const gx = y0 <= x0 ? 1 : 0, gy = z0 <= y0 ? 1 : 0, gz = x0 <= z0 ? 1 : 0;
  const lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const i1x = mn_(gx, lz), i1y = mn_(gy, lx), i1z = mn_(gz, ly);
  const i2x = mx_(gx, lz), i2y = mx_(gy, lx), i2z = mx_(gz, ly);
  ix = mod289(ix); iy = mod289(iy); iz = mod289(iz);
  const p0 = permute(permute(permute(iz) + iy) + ix);
  const p1 = permute(permute(permute(iz + i1z) + iy + i1y) + ix + i1x);
  const p2 = permute(permute(permute(iz + i2z) + iy + i2y) + ix + i2x);
  const p3 = permute(permute(permute(iz + 1) + iy + 1) + ix + 1);
  return 42*(corner(p0, x0, y0, z0) + corner(p1, x0 - i1x + 1/6, y0 - i1y + 1/6, z0 - i1z + 1/6)
    + corner(p2, x0 - i2x + 1/3, y0 - i2y + 1/3, z0 - i2z + 1/3) + corner(p3, x0 - 0.5, y0 - 0.5, z0 - 0.5));
}
const cl01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
/* planets.js:57-68 : fBm à nombre d'octaves fractionnaire */
function fbmA(px, py, pz, oct){
  let v = 0, a = 0.5;
  for(let i = 0; i < 12; i++){
    const w = cl01(oct - i); if(w <= 0) break;
    v += a*w*snoise(px, py, pz);
    px = px*2.03 + 1.7; py = py*2.03 + 9.2; pz = pz*2.03 + 3.1;
    a *= 0.5;
  }
  return v;
}
/* planets.js:69-83 : bruit à crêtes */
function ridgedA(px, py, pz, oct){
  let v = 0, a = 0.5, prev = 1;
  for(let i = 0; i < 10; i++){
    const w = cl01(oct - i); if(w <= 0) break;
    let r = 1 - abs(snoise(px, py, pz)); r *= r;
    v += a*w*r*prev; prev = r;
    px = px*2.07 + 4.3; py = py*2.07 + 1.1; pz = pz*2.07 + 7.7;
    a *= 0.5;
  }
  return v;
}
const sstep = (a, b, x) => { const t = cl01((x - a)/(b - a)); return t*t*(3 - 2*t); };
/* planets.js:149-157 : relief, scalaires ; uSeed = (seedNoise % 97) + 3 ; la crête sort dans MTN_ */
let MTN_ = 0;
function terrainS(nx, ny, nz, oct, uSeed){
  const s0 = uSeed*0.137, s1 = uSeed*0.071, s2 = uSeed*0.113;   // SO de SURF_FRAG (planets.js:219)
  const px = (nx*1.7 + s0)*0.9, py = (ny*1.7 + s1)*0.9, pz = (nz*1.7 + s2)*0.9;
  const w0 = snoise(px, py, pz), w1 = snoise(px + 31.7, py + 31.7, pz + 31.7), w2 = snoise(px + 57.1, py + 57.1, pz + 57.1);
  const c = fbmA(nx*2.1 + w0*0.5 + s0, ny*2.1 + w1*0.5 + s1, nz*2.1 + w2*0.5 + s2, mn_(oct, 6));
  let mtn = 0;
  if(oct > 2.2) mtn = ridgedA(nx*7.5 + w0*0.35 + s0*1.31, ny*7.5 + w1*0.35 + s1*1.31, nz*7.5 + w2*0.35 + s2*1.31, oct - 2.2);
  const inland = sstep(-0.02, 0.3, c);
  MTN_ = mtn;
  return c + 0.3*mtn*inland + (oct > 6 ? 0.06*fbmA(nx*140 + s0, ny*140 + s1, nz*140 + s2, oct - 6) : 0);
}
/* n = [x,y,z] unitaire (tableau ou Float64Array) ; out.mtn reçoit la crête */
function terrain(n, oct, uSeed, out){
  const h = terrainS(n[0], n[1], n[2], oct, uSeed || 0);
  if(out) out.mtn = MTN_;
  return h;
}
/* Champs du sol en un point (SURF_FRAG, planets.js:236-294) : out.{e, mtn, canyon, crevasse, coulee, temp, ice}.
   kindId = uKind (0 océanique, 1 continental, 2 désert, 3 glacé, 4 volcanique) : seul le champ du type est calculé (les autres : 0).
   ice = temp + 0.05·snoise(n·12 + SO), seulement pour 0 et 1 (planets.js:246). */
function fields(nx, ny, nz, kindId, uSeed, oceanFrac, oct, out){
  const s0 = uSeed*0.137, s1 = uSeed*0.071, s2 = uSeed*0.113;
  const h = terrainS(nx, ny, nz, oct, uSeed);
  const e = h - (-0.5 + (0.42 + 0.5)*oceanFrac);
  out.mtn = MTN_; out.e = e;
  out.temp = 1 - Math.pow(abs(ny), 1.7)*1.08 - mx_(e - 0.1, 0)*1.3 + 0.1*snoise(nx*4 + s0, ny*4 + s1, nz*4 + s2);
  out.canyon = 0; out.crevasse = 0; out.coulee = 0; out.ice = 0;
  if(kindId < 1.5) out.ice = out.temp + 0.05*snoise(nx*12 + s0, ny*12 + s1, nz*12 + s2);
  else if(kindId < 2.5){   // l. 234-235
    const wx = snoise(nx*6 + s0, ny*6 + s1, nz*6 + s2), wy = snoise(nx*6 + s0 + 3, ny*6 + s1 + 3, nz*6 + s2 + 3);
    out.canyon = ridgedA(nx*5 + s0 + wx*0.3, ny*5 + s1 + wy*0.3, nz*5 + s2, mn_(oct, 7));
  } else if(kindId < 3.5) out.crevasse = ridgedA(nx*11 + s0, ny*11 + s1, nz*11 + s2, mn_(oct, 8));   // l. 246
  else if(kindId < 4.5){   // l. 260
    const sn = snoise(nx*3 + s0, ny*3 + s1, nz*3 + s2)*0.4;
    out.coulee = ridgedA(nx*4.5 + s0 + sn, ny*4.5 + s1 + sn, nz*4.5 + s2 + sn, mn_(oct, 8));
  }
  return out;
}
const KIND_ID = { ocean: 0, continental: 1, desert: 2, ice: 3, volcanic: 4, gas: 5 };
/* Classe du sol : règle unique (GP-L2 amendement du 19/10) — seuil = point où la pondération GLSL de SURF_FRAG vaut 0,5, à l'oct de la grille
   fine (micro = 1). 'eau' | 'terre' | 'glace' | 'lave' | 'sable' ; f = sortie de fields (f.ice pour les types 0 et 1). Seuils confirmés ou
   ajustés en L2.8 sur l'oracle. */
function classOf(kindKey, f){
  switch(kindKey){
    case 'ocean': case 'continental':
      if(f.e < 0) return f.ice < 0.07 ? 'glace' : 'eau';                  // l. 214 : smoothstep(0.12, 0.02, ice) = 0,5 en 0,07
      if(f.temp < 0.085) return 'glace';                                   // l. 232 : smoothstep(0.13, 0.04, temp) = 0,5 en 0,085 (neige, posée en dernier)
      return f.e < 0.0045 ? 'sable' : 'terre';                             // l. 231 : (1 − smoothstep(0.001, 0.009, e))·0.85 = 0,5 en e = 0,0045
    case 'desert': return f.e < -0.05 ? 'eau' : 'sable';                   // l. 241 : smoothstep(0.02, 0.08, −e) = 0,5 en −e = 0,05
    case 'ice': return 'glace';
    case 'volcanic': return f.coulee > 0.61 ? 'lave' : 'terre';            // l. 262 : smoothstep(0.5, 0.72, coulee) = 0,5 en 0,61
  }
  return 'terre';
}
/* Repère du site (§ 6.4) : U haut (normale), E est, Sd sud ; axis = axe de rotation (nord). Tableaux de 3. */
function frame(siteN, axis){
  const a = axis || [0, 1, 0], u = siteN, d = a[0]*u[0] + a[1]*u[1] + a[2]*u[2];
  let nx = a[0] - u[0]*d, ny = a[1] - u[1]*d, nz = a[2] - u[2]*d, l = Math.hypot(nx, ny, nz);
  if(l < 1e-9){ nx = 1 - u[0]*u[0]; ny = -u[0]*u[1]; nz = -u[0]*u[2]; l = Math.hypot(nx, ny, nz); }   // aux pôles : nord = +x projeté
  nx /= l; ny /= l; nz /= l;
  return { U: [u[0], u[1], u[2]], E: [ny*u[2] - nz*u[1], nz*u[0] - nx*u[2], nx*u[1] - ny*u[0]], Sd: [-nx, -ny, -nz] };   // E = N × U
}
/* projection gnomonique fixe du site : n = normalize(U + (E·x + Sd·z)/R) ; out : tableau de 3 */
function dirAt(F, R, x, z, out){
  const E = F.E, U = F.U, S = F.Sd, a = x/R, b = z/R;
  const dx = U[0] + E[0]*a + S[0]*b, dy = U[1] + E[1]*a + S[1]*b, dz = U[2] + E[2]*a + S[2]*b, il = 1/Math.sqrt(dx*dx + dy*dy + dz*dz);
  out[0] = dx*il; out[1] = dy*il; out[2] = dz*il;
  return out;
}

/* GP-L2.4 : Hk, mètres par unité de e */
const HK = { ocean: 9000, continental: 9000, desert: 6000, ice: 5000, volcanic: 7500 };

/* ---------- le relief du site (ville d'un hôte) ----------
   p : planète (jeu ou cosmos.js) : kind.key, seedNoise, oceanFrac, radius (m) ; portLocal : V3 ou [x, y, z], repère de la planète.
   Repère de la ville : x est, z sud. macro(x, z) : hauteur en m relative au sol de la ville ; sea : niveau de la mer, même origine
   (mondes à eau seuls). Le sol de la ville est à la hauteur du site, GROUND_MIN au moins au-dessus de la mer (port tombé à l'eau :
   la ville est sur une île). o.cote : le site est déplacé vers la côte la plus proche, à COAST_D à l'intérieur des terres. */
const GROUND_MIN = 4, COAST_D = 9000, GRID = 1000;
/* la ville demande macro à chaque nœud de 125 m, jusqu'à 60 km, et le bruit de la planète est lourd : il est évalué sur une grille de
   GRID m (en cache), interpolée en Catmull-Rom ; sous quelques kilomètres, seul le détail fin de createRelief compte */
function gridded(exact){
  const M = new Map(), rows = [0, 0, 0, 0];
  const node = (i, j) => { const k = (i + 32768)*65536 + j + 32768; let v = M.get(k);
    if(v === undefined){ if(M.size > 100000) M.clear(); M.set(k, v = exact(i*GRID, j*GRID)); }
    return v; };
  const cr = (p0, p1, p2, p3, t) => p1 + 0.5*t*(p2 - p0 + t*(2*p0 - 5*p1 + 4*p2 - p3 + t*(3*(p1 - p2) + p3 - p0)));
  return (x, z) => {
    const u = x/GRID, w = z/GRID, i = fl(u), j = fl(w), tx = u - i, tz = w - j;
    for(let b = 0; b < 4; b++) rows[b] = cr(node(i - 1, j - 1 + b), node(i, j - 1 + b), node(i + 1, j - 1 + b), node(i + 2, j - 1 + b), tx);
    return cr(rows[0], rows[1], rows[2], rows[3], tz);
  };
}
function siteRelief(p, portLocal, o){
  const key = p && p.kind && p.kind.key, kid = KIND_ID[key];
  if(!HK[key] || !portLocal || !(p.radius > 0)) return null;
  const R = p.radius, uSeed = (p.seedNoise % 97) + 3, ocean = p.oceanFrac || 0, wet = key === 'ocean' || key === 'continental';
  const oct = mn_(mx_(Math.log2(0.4*R/(2.1*GRID)), 1), 11);   // octaves d'un pas de GRID m
  const hk = HK[key], f = {}, at = [0, 0, 0];
  const heightN = n => hk*fields(n[0], n[1], n[2], kid, uSeed, ocean, oct, f).e;
  const v = portLocal.x !== undefined ? [portLocal.x, portLocal.y, portLocal.z] : portLocal, l = Math.hypot(v[0], v[1], v[2]) || 1;
  let F = frame([v[0]/l, v[1]/l, v[2]/l]), moved = 0;
  if(o && o.cote && wet){
    /* anneaux de 1 km à un quart de tour, 24 caps : premier changement terre ↔ mer, puis dichotomie ; le site va du côté des terres */
    const F0 = F, land = heightN(F0.U) > 0;
    const hat = (a, d, out) => heightN(dirAt(F0, R, d*Math.sin(a), -d*Math.cos(a), out));
    let found = null;
    for(let d = 1000, prev = 0; !found && d < R*1.2; prev = d, d *= 1.15){
      for(let k = 0; k < 24; k++){
        const a = k*Math.PI/12;
        if((hat(a, d, at) > 0) === land) continue;
        let lo = prev, hi = d;
        for(let i = 0; i < 16; i++){ const m = (lo + hi)/2; if((hat(a, m, at) > 0) === land) lo = m; else hi = m; }
        found = { a, d: (lo + hi)/2 };
        break;
      }
    }
    if(found){
      moved = found.d + (land ? -COAST_D : COAST_D);
      F = frame(dirAt(F0, R, moved*Math.sin(found.a), -moved*Math.cos(found.a), [0, 0, 0]).slice());
    }
  }
  const h0 = heightN(F.U), ground = wet ? mx_(h0, GROUND_MIN) : h0, q = [0, 0, 0];
  return {
    macro: gridded((x, z) => heightN(dirAt(F, R, x, z, q)) - ground),
    sea: wet ? -ground : undefined,
    profile: key,
    site: { n: F.U.slice(), moved: Math.abs(moved), h0, ground }
  };
}

Object.assign(RP, { snoise, fbmA, ridgedA, terrainS, terrain, fields, classOf, frame, dirAt, KIND_ID, sstep, HK, siteRelief });
})();
export const RELIEF = window.__RELIEF_PLANETE;

// ───────── shared/planets.js : couleurs de l'atmosphère et part de nuages
export const COVER = { ocean:.48, continental:.41, desert:.08, ice:.24, volcanic:0, gas:0 };
export const ATMO = {
  ocean:       { ray:[.28,.52,1.0], sunset:[1.0,.42,.18], k:1.25 },
  continental: { ray:[.30,.54,1.0], sunset:[1.0,.44,.2],  k:1.2 },
  desert:      { ray:[.85,.62,.42], sunset:[1.0,.4,.2],   k:.9 },
  ice:         { ray:[.55,.78,1.0], sunset:[1.0,.6,.4],   k:1.0 },
  gas:         { ray:[.92,.82,.66], sunset:[1.0,.5,.3],   k:.8 }
};

// ───────── shared/planets.js : la teinte de la flore, d'après l'étoile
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

// ───────── shared/atmosphere.js : la graine de la ville est hashStr(SEED + ':' + properName + ':' + cityName)
export function hashStr(s){ let h = 2166136261; for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

// ───────── demos/observation-des-etoiles/src/plongee.js : température de surface, d'après l'étoile et la distance
export const ASTRO = (function(){
const PL = {}, G0 = 9.81, FORCE_WX = null, WX_EN = { sec: 'clear night', pluie: 'rain', orage: 'thunderstorm', neige: 'snow', blizzard: 'blizzard' };
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0)/4294967296; }
PL.astro = function(leg, p){
  const L = leg.lum || 1, a = (p.orbitA || AU)/AU;
  const Teq = 278.6*Math.pow(L, .25)/Math.sqrt(a)*Math.pow(.7, .25);
  const ocean = p.oceanFrac != null ? p.oceanFrac : (p.kind && p.kind.ocean) || .3;
  const cover = (p.fx && p.fx.shared && p.fx.shared.uCover) ? p.fx.shared.uCover.value : .4;
  const Ts = Teq + 30 + 8*ocean;
  const g = p.GM && p.radius ? p.GM/(p.radius*p.radius)/G0 : 1;
  const hum = clamp(.55*ocean + .7*cover, 0, 1.4), r = hash((p.properName || '') + ':' + (leg.cell || ''));   // part d'aléa propre à la ville
  let wx;
  if(Ts < 271) wx = hum + .25*r > .95 ? 'blizzard' : 'neige';
  else if(Ts < 275) wx = hum + .3*r > .8 ? 'neige' : 'sec';
  else if(hum + .3*r > .98 && Ts > 282) wx = 'orage';
  else if(hum + .3*r > .66) wx = 'pluie';
  else wx = 'sec';
  if(WX_EN[FORCE_WX]) wx = FORCE_WX;                               // ?divewx=sec|pluie|orage|neige|blizzard (tests, captures)
  return { Ts, g, wx, hum, day: Math.abs(p.dayLen || 86400)/3600, label: WX_EN[wx] };
};
return PL.astro; })();
