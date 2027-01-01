// Le relief d'une planète : le portage de celui que planets.js dessine en GLSL, et le sol sous une ville.
// siteRelief(p, portLocal, o) rend { macro, sea, profile, site }. Scalaires seulement : aucun tableau ni objet créé par appel (les tableaux reçus sont lus, jamais copiés).
// Le chemin de hachage est émulé en float32 comme le fait la carte graphique (mod289 : x·(1/289) arrondi) ; le reste est en double.
import { KIND_ID } from './climat.js';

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

export { snoise, fbmA, ridgedA, terrainS, terrain, fields, classOf, frame, dirAt, KIND_ID, sstep, HK, siteRelief };
