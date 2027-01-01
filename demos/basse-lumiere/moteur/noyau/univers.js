// L'univers d'une graine : ses étoiles, leurs systèmes, leurs planètes, à l'échelle réelle. Calcul pur : ni three.js, ni page.
// L'espace est découpé en cellules. Une cellule porte une étoile ou rien ; tout ce qu'elle contient vient de la graine et de ses coordonnées, dans des suites séparées :
//   graine:star:x:y:z (place, étoile, nom), graine:bh:… (trou noir), graine:system:x,y,z (orbites, planètes, ville), graine:real:x,y,z (distances et masses réelles), graine:moons-real:… (lunes).
// Un tirage ajouté, retiré ou déplacé dans une de ces suites change les mondes de toutes les parties enregistrées : voir moteur/essais/univers.test.mjs.
import { rngFor } from './hasard.js';
import { V3 as Vecteur } from './vecteur.js';
import { generateName, toRoman } from './lieux.js';
import { generateStar, blackbodyRGB } from './etoiles.js';
import { blackHoleDraw, blackHoleStar } from './trous-noirs.js';

const RSUN = 6.957e8, REARTH = 6.371e6, AU = 1.496e11, GRAV = 6.674e-11, LY = 9.4607e15, PC = 3.0857e16;
const UNIT_GAL = PC/38;                        // une unité du champ d'étoiles : 1/38 de parsec
const STAR_CELL = 190, NEBULA_CELL = 1600; // côté d'une cellule, en unités du champ
export { RSUN, REARTH, AU, GRAV, LY, PC, UNIT_GAL, STAR_CELL, NEBULA_CELL };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Genres de nébuleuses : couleur du cœur (colorA), du bord (colorB)
export const NEBULA_TYPES = [
  {key:'emission',   name:'Nébuleuse en émission',     colorA:0xff5d8a, colorB:0x7a2d6b},
  {key:'hii',        name:'Région HII',                colorA:0xff8fa8, colorB:0x8e3f7a},
  {key:'dark',       name:'Nébuleuse obscure',         colorA:0x3a2a5c, colorB:0x140e26},
  {key:'planetary',  name:'Nébuleuse planétaire',      colorA:0x7dffe8, colorB:0x1d6f82},
  {key:'supernova',  name:'Rémanent de supernova',     colorA:0xffb066, colorB:0x8f3a2a},
  {key:'nursery',    name:'Pouponnière stellaire',     colorA:0xc08cff, colorB:0x3d47a8},
  {key:'reflection', name:'Nébuleuse par réflexion',   colorA:0x8fb8ff, colorB:0x2a3f8f},
  {key:'molecular',  name:'Nuage moléculaire',         colorA:0x5e7ba8, colorB:0x1e2a4d},
  {key:'oiii',       name:'Nébuleuse en émission OIII',colorA:0x6fffc4, colorB:0x2a7a6b}
];
export const PLANET_KINDS = [
  {key:'ocean',      name:'monde océanique',   ocean:0.62, life:true,  atmo:true},
  {key:'continental',name:'monde continental', ocean:0.32, life:true,  atmo:true},
  {key:'desert',     name:'monde désertique',  ocean:0.04, life:false, atmo:true},
  {key:'ice',        name:'monde glacé',       ocean:0.50, life:false, atmo:true,  icy:true},
  {key:'volcanic',   name:'monde volcanique',  ocean:0.00, life:false, atmo:false, volcanic:true},
  {key:'gas',        name:'géante gazeuse',    ocean:0.00, life:false, atmo:true,  gas:true}
];
export const HABITABLE_KIND_COUNT = 2; // océanique et continental, les deux premiers
// Les couleurs d'un dessin à plat, sombre et clair, par genre
export const PLANET_KIND_COLORS = { ocean: ['#123a63', '#5eb8e0'], continental: ['#2e4a26', '#c9a86a'], desert: ['#7a4f22', '#e8c088'], ice: ['#7fa8c0', '#f0fbff'], volcanic: ['#3a0f0a', '#ff7a3d'], gas: ['#8a5a28', '#e8c896'] };

// graine : un texte ; V3 : la classe de vecteurs de l'hôte (THREE.Vector3, ou celle du noyau) ; portPrefix : devant le nom de la ville, texte ou fonction (la langue peut changer)
export function univers(graine, opts = {}) {
  const SEED = String(graine || 'COSMOS'), V3 = opts.V3 || Vecteur, prefixe = opts.portPrefix !== undefined ? opts.portPrefix : 'Port ';
  const starCache = new Map();

  // Une cellule : { position, star, name, seedNoise, cell }, ou null s'il n'y a pas d'étoile. L'unique source : le dessin, la route et la carte lisent la même
  function starData(ix, iy, iz){
    const key = ix + ',' + iy + ',' + iz;
    if(starCache.has(key)) return starCache.get(key);
    const rng = rngFor(SEED + ':star:' + ix + ':' + iy + ':' + iz);
    let data = null;
    if(rng() <= 0.5){
      const ox = (rng() - 0.5)*STAR_CELL*0.85, oy = (rng() - 0.5)*STAR_CELL*0.85, oz = (rng() - 0.5)*STAR_CELL*0.85;
      let star = generateStar(rng); const name = generateName(rng), seedNoise = rng()*100;
      const bh = blackHoleDraw(SEED, ix, iy, iz, rngFor); if(bh) star = blackHoleStar(bh, blackbodyRGB);   /* suite à part, lue après les tirages ci-dessus */
      data = { position: new V3(ix*STAR_CELL + ox, iy*STAR_CELL + oy, iz*STAR_CELL + oz), star, name, seedNoise, cell: key };
    }
    if(starCache.size > 20000) starCache.clear();
    starCache.set(key, data);
    return data;
  }

  // Deux ou trois planètes, dont une habitable, en unités du jeu. leg : { cell, star, starPosition }
  function generateSystemData(leg){
    const rng = rngFor(SEED + ':system:' + leg.cell);
    const count = 2 + Math.floor(rng()*2), habIdx = Math.floor(rng()*count);
    const planeNormal = new V3(rng() - 0.5, (rng() - 0.5)*0.35, rng() - 0.5).normalize();   /* plan commun, à peine incliné */
    const ref = Math.abs(planeNormal.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
    const u = new V3().crossVectors(ref, planeNormal).normalize(), v = new V3().crossVectors(planeNormal, u).normalize();
    const kinds = [];
    for(let i = 0; i < count; i++){
      const isHab = i === habIdx;
      const kind = isHab ? PLANET_KINDS[Math.floor(rng()*HABITABLE_KIND_COUNT)] : PLANET_KINDS[Math.floor(rng()*PLANET_KINDS.length)];
      kinds.push({ kind, radius: kind.gas ? (200 + rng()*120) : (100 + rng()*100), isHab });
    }
    /* deux orbites voisines : 1,65 fois plus loin, et toujours plus que la somme des deux rayons, quel que soit l'angle */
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
        p.cityName = generateName(rng); p.portName = (typeof prefixe === 'function' ? prefixe() : prefixe) + p.cityName;
        const lat = (rng() - 0.5)*Math.PI*0.65, lon = rng()*Math.PI*2;                       /* la ville, dans le repère de la planète ; on évite les pôles */
        p.portLocal = new V3(Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon));
      }
      planets.push(p);
    }
    let asteroidBelt = null;                                                                 /* ceinture : dans le vide entre deux orbites, deux systèmes sur cinq */
    if(planets.length >= 2 && rng() < 0.4){
      const byDist = planets.map(p => ({ p, d: p.position.distanceTo(leg.starPosition) })).sort((a, b) => a.d - b.d);
      const gi = Math.floor(rng()*(byDist.length - 1));
      const inner = byDist[gi].d + byDist[gi].p.radius + 60, outer = byDist[gi + 1].d - byDist[gi + 1].p.radius - 60;
      if(outer > inner + 150) asteroidBelt = { inner, outer, count: 240 + Math.floor(rng()*260) };
    }
    return { planets, habIdx, asteroidBelt };
  }

  // Le même système en mètres, l'étoile à l'origine : zone habitable à √L UA, orbites de 1,5 à 2,2 fois la précédente, rayons et masses réels
  function realizeSystem(leg){
    const sys = leg.system, st = leg.star, r = rngFor(SEED + ':real:' + leg.cell);
    leg.Rs = Math.max(.008, st.radius || 1)*RSUN; leg.lum = Math.max(1e-4, st.lum || 1);
    const n = sys.planets.length, hi = sys.habIdx, aHZ = Math.sqrt(leg.lum)*AU;
    const engD = sys.planets.map(p => p.position.length()), a = new Array(n);
    a[hi] = aHZ*(.95 + .25*r());
    for(let i = hi + 1; i < n; i++) a[i] = a[i - 1]*(1.5 + .7*r());
    for(let i = hi - 1; i >= 0; i--) a[i] = a[i + 1]/(1.5 + .7*r());
    const off = Math.max(1, (leg.Rs*8)/a[0]); for(let i = 0; i < n; i++) a[i] *= off;         /* aucune planète dans la couronne */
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
  function ensureSystemData(leg){
    if(!leg.system){ leg.system = generateSystemData(leg); leg.planets = leg.system.planets; leg.hab = leg.planets[leg.system.habIdx]; realizeSystem(leg); }
    return leg;
  }

  // Une étoile vue de son système : elle est à l'origine, gal est sa place dans le champ
  function localLeg(sd){
    return { name: sd.name, designation: sd.star.designation, gal: sd.position.clone(), position: new V3(), starPosition: new V3(), cell: sd.cell, star: sd.star };
  }
  function legFor(cell){
    const c = String(cell).split(',').map(Number), sd = starData(c[0], c[1], c[2]);
    return sd ? ensureSystemData(localLeg(sd)) : null;
  }

  // Les lunes d'un système déjà dessiné (p.moonPivots : un pivot par lune, la lune est son premier enfant) : rayon, distance et vitesse réels
  function realizeMoons(leg){
    const r = rngFor(SEED + ':moons-real:' + leg.cell);
    leg.planets.forEach(p => (p.moonPivots || []).forEach((pv, i) => {
      const m = pv.children[0]; if(!m) return;
      if(p.kind.gas) m.scale.multiplyScalar(.13);
      const d = p.radius*(p.kind.gas ? 6 + 6*i + 5*r() : 18 + 20*i + 22*r());
      m.position.set(d, 0, 0);
      pv.userData.n = Math.sqrt(p.GM/(d*d*d))*(pv.userData.speed < 0 ? -1 : 1);
      pv.userData.dist = d;
    }));
  }

  // Le plan des orbites, rejoué depuis la graine : { s, l } dans le plan, n sa normale. Pour dessiner un système vu de dessus
  function planeBasis(cell){
    const n = rngFor(SEED + ':system:' + cell), a = 2 + Math.floor(2*n()); Math.floor(n()*a);
    const r = new V3(n() - .5, .35*(n() - .5), n() - .5).normalize(), i = Math.abs(r.y) < .9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
    const s = new V3().crossVectors(i, r).normalize(), l = new V3().crossVectors(r, s).normalize(); return { s, l, n: r };
  }

  // La fiche d'un système, en nombres et en textes : ce que lisent la carte et la fiche d'une planète. flore(temp, hueShift) : facultatif, ajoute la teinte des plantes
  function infoOf(leg, flore){
    const B = planeBasis(leg.cell), st = leg.star, aHZ = Math.sqrt(leg.lum)*AU;
    return { cell: leg.cell, name: leg.name, designation: leg.designation, color: [st.color.r, st.color.g, st.color.b], lum: leg.lum, Rs: leg.Rs, temp: st.temp, mass: st.mass, lumLabel: st.lumLabel, bh: st.bh || null,
      gal: leg.gal.toArray(), basis: { s: B.s.toArray(), l: B.l.toArray() }, hz: [aHZ*.8, aHZ*1.4], belt: leg.beltInfo ? [leg.beltInfo.inner, leg.beltInfo.outer] : null,
      planets: leg.planets.map((p, i) => { const q = { i, name: p.properName, kind: p.kind.key, gas: !!p.kind.gas, R: p.radius, a: p.orbitA, ang: Math.atan2(p.position.dot(B.l), p.position.dot(B.s)),
        moons: p.moonCount || 0, rings: !!p.hasRings, hab: !!p.isHabitable, atmo: !!p.hasAtmosphere, day: p.dayLen }; if(flore) q.flore = p.isHabitable ? flore(p.starTemp, p.hueShift).nom : null; return q; }) };
  }

  return { seed: SEED, STAR_CELL, starData, generateSystemData, realizeSystem, ensureSystemData, localLeg, legFor, realizeMoons, planeBasis, infoOf };
}
