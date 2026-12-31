// Basse-Lumière — propulseurs d'attitude des navettes, côté image : jets, bouffées de gaz, et faisceaux des projecteurs des aires. Les règles sont dans rcs.js.
import * as THREE from 'three';
import { mesh, mat, inst } from './world.js';
import { buses, LONGUEUR, enVol, demandes } from './rcs.js';
import { hasard, lisse } from './spaceport.js';

const VAP = '(amb(vec3(0.,1.,0.))*1.5+lamps(vW)*.8+uSunCol*.55)', MELANGE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const MAXJ = 150, MAXP = 110;
export function makeRcs() {
  const dyn = (n, w = 4) => [w, new Float32Array(n * w), true], aj = { aA: dyn(MAXJ), aB: dyn(MAXJ), aK: dyn(MAXJ, 3) }, cone = new THREE.CylinderGeometry(1, .10, 1, 18, 5, true).translate(0, .5, 0), gJ = inst(cone, aj, 0);
  // aA : départ et longueur ; aB : direction et force ; aK : ouverture, sorte (0 jet de gaz, 1 faisceau de projecteur), graine
  const jets = mesh(gJ, mat(`attribute vec4 aA,aB;attribute vec3 aK;varying vec3 vW,vN;varying float vL;varying vec3 vK;void main(){vec3 d=normalize(aB.xyz),e=normalize(cross(d,abs(d.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),f=cross(d,e);vL=position.y;vK=vec3(aB.w,aK.y,aK.z);vW=aA.xyz+(d*position.y+(e*position.x+f*position.z)*aK.x)*aA.w;vN=normalize(e*normal.x+f*normal.z+d*normal.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW,vN,vK;varying float vL;void main(){vec3 v=vW-cameraPosition;float dl=length(v),s=abs(dot(normalize(vN),v/dl)),l=clamp(vL,0.,1.),br=exp(-dl*uFog*.45);if(vK.y>.5){float k=pow(s,2.2)*pow(1.-l,1.5)*vK.x*(.04+.13*uRain+uFog*4.)*(1.-.88*uDay)*smoothstep(3.,22.,dl);gl_FragColor=vec4(vec3(1.,.95,.86)*k*br,0.);return;}
     float so=pow(s,1.3),al=pow(1.-l,1.6),co=exp(-l*7.),fl=.84+.16*sin(uT*61.+vK.z*7.3+l*11.),a=clamp(vK.x*so*al*(.30+.42*uDay),0.,.8);vec3 g=mix(vec3(.42,.64,1.),vec3(.93,.97,1.),co)*vK.x*fl*so*(.85*al+1.3*co)*mix(1.,.35,uDay);gl_FragColor=vec4(fogged(${VAP},vW)*a+g*br,a);}`, MELANGE));
  const ap = { aA: dyn(MAXP), aB: dyn(MAXP, 2) }, gP = inst(new THREE.PlaneGeometry(2, 2), ap, 0), bouf = mesh(gP, mat(`attribute vec4 aA;attribute vec2 aB;varying vec3 vW;varying vec2 vU,vB;void main(){vU=position.xy;vB=aB;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vW=aA.xyz+(r*position.x+u*position.y)*aA.w;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW;varying vec2 vU,vB;void main(){float d=length(vU),n=vn(vU*1.5+vB.y*13.)*.7+vn(vU*3.4-vB.y*7.)*.3,a=vB.x*pow(clamp(1.-d*(1.15-.35*n),0.,1.),1.7)*(.25+1.25*n)*mix(.8,.9,uDay);if(a<.004)discard;gl_FragColor=vec4(fogged(${VAP}*mix(1.,.62,uDay),vW)*a,a);}`, MELANGE));
  for (const o of [jets, bouf]) { o.layers.set(1); o.renderOrder = 3; o.visible = false; }
  const etats = new Map(), P = Array.from({ length: MAXP }, () => ({ v: 0 })), v = new THREE.Vector3(), w = new THREE.Vector3(), D = []; let T = 0, nj = 0, ip = 0, pas = 0; const bruit = { n: 0, x: 0, y: 0, z: 0, d: 1e9 }; // buses qui viennent de s'ouvrir, et la plus proche
  const jet = (x, y, z, l, dx, dy, dz, k, ouv, sorte, g) => { if (nj >= MAXJ) return; aj.aA[1].set([x, y, z, l], nj * 4); aj.aB[1].set([dx, dy, dz, k], nj * 4); aj.aK[1].set([ouv, sorte, g], nj * 3); nj++; };
  return {
    o: [jets, bouf], bruit,
    debut(dt) { pas = Math.min(.1, Math.max(0, dt)); T += pas; nj = 0; bruit.n = 0; bruit.d = 1e9; },
    navette(e, M, C, point) { // e : { id, s, ph, u, x, y, z } ; M : attitude de l'appareil ; point : pose un point lumineux dans le repère de la navette
      const d = Math.hypot(e.x - C.x, e.y - C.y, e.z - C.z); let q = etats.get(e.id); if (!enVol(e.ph, e.u) || d > 800) { if (q) etats.delete(e.id); return; } if (!q) etats.set(e.id, q = { l: new Float32Array(24), b: new Float32Array(24), x: e.x, y: e.y, z: e.z, v: [0, 0, 0] }); if (pas > 0) { const k = 1 / pas, f = Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) * k > 140 ? 0 : k; q.v = [(e.x - q.x) * f, (e.y - q.y) * f, (e.z - q.z) * f]; q.x = e.x; q.y = e.y; q.z = e.z; } demandes(e.s, e.ph, e.u, T, e.id, D); const BUSES = buses(e.s);
      for (let i = 0; i < BUSES.length; i++) { const on = D[i], av = q.l[i], l = q.l[i] += (on - av) * (1 - Math.exp(-pas * (on ? 38 : 13))); if (l < .02) continue; const b = BUSES[i]; v.set(...b.p).applyMatrix4(M); w.set(...b.n).transformDirection(M); jet(v.x, v.y, v.z, LONGUEUR * (.55 + .45 * l), w.x, w.y, w.z, l, .30, 0, i + e.id % 50); point(b.p, [.80, .90, 1], 1.5 * l, .9); if (l > .3 && av <= .3) { bruit.n++; if (d < bruit.d) { bruit.d = d; bruit.x = v.x; bruit.y = v.y; bruit.z = v.z; } }
        if (l > .25 && d < 420) { q.b[i] += pas * 20 * l; while (q.b[i] >= 1) { q.b[i]--; const g = P[ip++ % MAXP]; g.t = T; g.v = .75 + .5 * hasard(ip, i, 1); g.k = l; g.g = ip % 97 / 97; g.p = [v.x, v.y, v.z]; g.d = [w.x, w.y, w.z]; g.e = q.v; } } } },
    faisceaux(K, k, monde, cap) { // les huit projecteurs d'une aire, chacun à son tour ; K : l'aire, k : allumage
      K.L.forEach(([x, z, a], i) => { const f = lisse(k * 1.7 - i * .09); if (f < .01) return; const [X, Z] = monde(x, z), h = a + cap; jet(X, .74, Z, K.r * 1.05, Math.sin(h), .30, Math.cos(h), f, .13, 1, i); }); },
    fin() { let n = 0; for (const g of P) { if (!g.v) continue; const a = (T - g.t) / g.v; if (a >= 1) { g.v = 0; continue; } const s = LONGUEUR * (.16 + .85 * Math.sqrt(a)), r = LONGUEUR * 1.5 * a * (1 - .4 * a), m = g.v * a * (1 - .5 * a); /* le gaz garde d'abord la vitesse de la navette, puis l'air le freine */ ap.aA[1].set([g.p[0] + g.d[0] * r + g.e[0] * m, g.p[1] + g.d[1] * r + g.e[1] * m + .5 * a * a, g.p[2] + g.d[2] * r + g.e[2] * m, s], n * 4); ap.aB[1].set([.24 * g.k * Math.min(1, a * 8) * (1 - a) ** 1.7, g.g], n * 2); n++; }
      for (const [g, L, k] of [[gJ, aj, nj], [gP, ap, n]]) { g.instanceCount = k; if (k) for (const c in L) { const b = g.attributes[c]; b.clearUpdateRanges(); b.addUpdateRange(0, k * b.itemSize); b.needsUpdate = true; } } jets.visible = nj > 0; bouf.visible = n > 0; },
  };
}
