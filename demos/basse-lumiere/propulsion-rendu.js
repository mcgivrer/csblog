// Basse-Lumière — propulsion des navettes, côté image : flammes des moteurs et des bouches ventrales, fumée au ras du tarmac, débris, embruns, lueur portée. Les règles sont dans propulsion.js.
// Deux appels de dessin au plus, aucun quand rien ne tire.
import * as THREE from 'three';
import { mesh, mat, inst, U } from './world.js';
import { SOL, genre } from './spaceport.js';
import { passage, bouffees, lueur, grondement } from './propulsion.js';
const MELANGE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, MAXF = 24, MAXB = 380;
export function makePropulsion(PORT_U) {
  const dyn = (n, w = 4) => [w, new Float32Array(n * w), true];
  // Flammes. aA : bouche et longueur ; aB : direction et force ; aK : rayon, graine, écrasement contre le sol
  const af = { aA: dyn(MAXF), aB: dyn(MAXF), aK: dyn(MAXF, 3) }, gF = inst(new THREE.CylinderGeometry(1, 1, 1, 20, 14, true).translate(0, .5, 0), af, 0);
  const flammes = mesh(gF, mat(`attribute vec4 aA,aB;attribute vec3 aK;varying vec3 vW,vN;varying float vL;varying vec4 vK;void main(){vec3 d=normalize(aB.xyz),e=normalize(cross(d,abs(d.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),f=cross(d,e);float l=position.y,r=aK.x*mix((1.+.35*l-1.2*l*l)*(1.+.05*sin(l*34.-uT*50.+aK.y*9.)),.92+1.9*l*l*l,aK.z);vL=l;vK=vec4(aB.w,aK.y,aK.z,aA.w/aK.x);vW=aA.xyz+d*l*aA.w+(e*position.x+f*position.z)*max(r,.02);vN=normalize(e*normal.x+f*normal.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW,vN;varying float vL;varying vec4 vK;void main(){vec3 v=vW-cameraPosition;float dl=length(v),s=abs(dot(normalize(vN),v/dl)),l=clamp(vL,0.,1.),k=vK.x,fl=.90+.10*sin(uT*53.+vK.y*11.+l*9.)*sin(uT*31.+vK.y*5.);
     float dia=pow(.5+.5*cos(l*vK.w*1.55-.4),5.)*exp(-l*2.2)*step(vK.z,.5),co=pow(s,3.4)*exp(-l*4.6),ga=pow(s,1.7)*pow(1.-l,1.5)*(.72+.28*vn(vec2(l*7.-uT*16.,vK.y*5.+s*2.)));
     vec3 c=(vec3(.86,.94,1.)*(1.25*co+.70*dia*pow(s,3.))+mix(vec3(.10,.27,.95),vec3(.26,.17,.72),l)*ga*.95)*k*fl*mix(1.,.80,uDay);float a=clamp((co*.7+ga*.30)*k,0.,.7)*mix(.25,.9,uDay);gl_FragColor=vec4(c*exp(-dl*uFog*.40),a);}`, MELANGE));
  // Bouffées : un carré face à la caméra. aA : centre et rayon ; aB : opacité, graine, sorte (0 fumée, 1 débris, 2 embrun), âge
  const ab = { aA: dyn(MAXB), aB: dyn(MAXB) }, gB = inst(new THREE.PlaneGeometry(2, 2), ab, 0);
  const bouf = mesh(gB, mat(`attribute vec4 aA,aB;varying vec3 vW,vC;varying vec2 vU;varying vec4 vB;void main(){vB=aB;float a=aB.y*6.283+aB.w*(aB.y-.5)*3.,c=cos(a),s=sin(a);vU=position.xy;vec2 p=aB.z<.5?position.xy:aB.z<1.5?vec2(position.x*c-position.y*s*.5,position.x*s+position.y*c*.5):position.xy;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);u=normalize(mix(u,vec3(0.,1.,0.),.55));vC=aA.xyz;vW=aA.xyz+(r*p.x+u*p.y*(aB.z<.5?.78:1.))*aA.w;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW,vC;varying vec2 vU;varying vec4 vB;void main(){float d=length(vU),dl=length(vW-cameraPosition);vec3 lu=amb(vec3(0.,1.,0.))*1.05+lamps(vec3(mix(vC.xz,vW.xz,.6),max(vW.y,.3)).xzy)*mix(.42,.7,uDay)+uSunCol*.42;
     if(vB.z>.5&&vB.z<1.5){if(max(abs(vU.x),abs(vU.y))>.92)discard;gl_FragColor=vec4(fogged(vec3(.10,.092,.08)*lu*1.3,vW)*vB.x+vec3(1.,.42,.10)*pow(1.-vB.w,3.)*step(.45,vB.y)*1.7*vB.x,vB.x);return;}
     float pres=smoothstep(.6,4.5,dl);if(vB.z>1.5){float g=vn(vU*3.6+vB.y*31.)*.6+vn(vU*8.-vB.y*17.)*.4,a=vB.x*pow(clamp(1.-d,0.,1.),1.1)*smoothstep(.30,.75,g)*pres;if(a<.004)discard;gl_FragColor=vec4(fogged(vec3(.86,.90,.94)*lu,vW)*a,a);return;}
     float t=vB.y*6.283+vB.w*(vB.y-.5)*2.4,c=cos(t),s=sin(t);vec2 q=vec2(vU.x*c-vU.y*s,vU.x*s+vU.y*c);float n=vn(q*1.7+vB.y*41.)*.55+vn(q*3.7-vB.y*23.+vB.w)*.30+vn(q*8.1+vB.y*11.)*.15,f=clamp(1.-d*(1.04+.55*(.5-n)),0.,1.),a=vB.x*smoothstep(0.,.55,f)*(.40+.95*smoothstep(.22,.74,n))*pres*smoothstep(-.02,.55,vW.y);if(a<.004)discard;a=min(a,.86);
     vec3 sec=mix(vec3(.47,.43,.38),vec3(.56,.58,.61),smoothstep(0.,.6,vB.w)*.45+uWet*.5);sec=mix(sec,vec3(.92,.95,1.),clamp(uSnow*1.2,0.,1.));float som=mix(.50,1.12,smoothstep(-.75,.7,vU.y+1.1*(n-.5)));gl_FragColor=vec4(fogged(sec*lu*som,vW)*a,a);}`, MELANGE));
  flammes.renderOrder = 4; bouf.renderOrder = 3; for (const o of [flammes, bouf]) { o.layers.set(1); o.visible = false; }
  const v = new THREE.Vector3(), w = new THREE.Vector3(), L = [], bruit = { p: 0, d: 1e9, x: 0, y: 0, z: 0, tr: null, muettes: new Set() }; // ce que la bande-son lit : poussée la plus proche, tracteur qui roule, navettes moteurs arrêtés
  let nf = 0, nb = 0;
  const flamme = (M, p, dx, dy, dz, r, l, k, g, sol) => { if (nf >= MAXF || k < .01) return; v.set(...p).applyMatrix4(M); w.set(dx, dy, dz).transformDirection(M); let e = 0; if (sol) { const h = v.y / Math.max(.2, -w.y); if (h < l) { e = Math.min(1, (l - h) / l * 1.4); l = h; } } af.aA[1].set([v.x, v.y, v.z, l], nf * 4); af.aB[1].set([w.x, w.y, w.z, k], nf * 4); af.aK[1].set([r, g, e], nf * 3); nf++; };
  return {
    o: [flammes, bouf], bruit,
    debut() { nf = nb = 0; L.length = 0; bruit.p = 0; bruit.d = 1e9; bruit.tr = null; bruit.muettes.clear(); },
    // e : { id, s, ph, u, x, y, z } ; q : pose dans le repère du port ; M : attitude ; monde, cap : repère du port ; point : pose un point lumineux dans le repère de la navette
    navette(e, q, M, C, R, point) {
      const d = Math.hypot(e.x - C.x, e.y - C.y, e.z - C.z), g = grondement(q); if (g > .01 && g / (40 + d) > bruit.p / (40 + bruit.d)) { bruit.p = g; bruit.d = d; bruit.x = e.x; bruit.y = e.y; bruit.z = e.z; } if (e.ph > 1 && e.ph < 5 && (e.s < 4 || e.ph === 3) && e.u > 2.5) bruit.muettes.add('sp' + e.id); if (d > 1500) return; const ar = q[7], ve = q[8];
      const Bq = genre(e.s).bascule; if (Bq) { const a = (1 - q[6]) * Bq.a, f = Math.max(ar, ve), dy = -Math.cos(a), dz = Math.sin(a); if (f > .02) Bq.P.forEach((p, i) => { const b = [p[0], p[1] + dy * Bq.l, p[2] + dz * Bq.l]; flamme(M, b, 0, dy, dz, Bq.r * .95, Bq.f * (.12 + .75 * f), Math.min(1, .25 + f) * Math.min(1, f * 9), i + e.id % 7, ve > .02 ? 1 : 0); point(b, [.62, .80, 1], 1.5 * Math.min(1, f * 1.5), 1.3); }); } /* les moteurs qui basculent : la flamme suit la bouche */
      if (ar > .02) genre(e.s).tuyeres.forEach((n, i) => { const k = Math.min(1, .25 + ar); flamme(M, [n.p[0], n.p[1], n.p[2] - .35], 0, 0, 1, n.r * .92, n.l * (.10 + .62 * ar), k * Math.min(1, ar * 9), i + e.id % 7, 0); point([n.p[0], n.p[1], n.p[2] - .2], [.62, .80, 1], 1.7 * Math.min(1, ar * 1.5), 1.5); });
      if (ve > .02 && !Bq) genre(e.s).ventre.forEach((p, i) => { flamme(M, p, 0, -1, 0, genre(e.s).rv * .9, 1 + 4.4 * ve, ve, i + 3 + e.id % 7, 1); point([p[0], p[1] - .12, p[2]], [.66, .82, 1], 1.1 * ve, .9); });
      const f = lueur(q); if (f > .01) L.push([d, q[0], q[1] - SOL + .75, q[2], f]);
      const t = passage(e.s, e.ph, e.u); if (!t || d > 620) return; const V = U.uWind.value, c = R.c, s = R.s, vent = [V.x * c - V.y * s, V.x * s + V.y * c]; // le vent, dans le repère du port
      bouffees(e.s, t[0], t[1], e.id, vent, U.uWet.value, (k, x, y, z, r, a, age, gr) => { if (nb >= MAXB || a < .004) return; const [X, Z] = R.monde(x, z); ab.aA[1].set([X, y, Z, r], nb * 4); ab.aB[1].set([a, gr, k, age], nb * 4); nb++; }, d > 260 ? 2 : 1);
    },
    fin(clk) {
      L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 2; i++) { const o = L[i], w = PORT_U.uPoV.value[i]; if (o) w.set(o[1], o[2], o[3], o[4] * (.90 + .06 * Math.sin(clk * 47 + i) + .04 * Math.sin(clk * 29))); else w.w = 0; }
      if (nb > 1) { // du plus loin au plus près : la fumée se fond bien
        const A = ab.aA[1], B = ab.aB[1], C = bouf.userData.C, I = Array.from({ length: nb }, (_, i) => i), D = I.map(i => (A[i * 4] - C.x) ** 2 + (A[i * 4 + 2] - C.z) ** 2); I.sort((a, b) => D[b] - D[a]); const a2 = A.slice(0, nb * 4), b2 = B.slice(0, nb * 4); I.forEach((i, j) => { A.set(a2.subarray(i * 4, i * 4 + 4), j * 4); B.set(b2.subarray(i * 4, i * 4 + 4), j * 4); }); }
      for (const [g, T, k, o] of [[gF, af, nf, flammes], [gB, ab, nb, bouf]]) { g.instanceCount = k; o.visible = k > 0; if (k) for (const c in T) { const b = g.attributes[c]; b.clearUpdateRanges(); b.addUpdateRange(0, k * b.itemSize); b.needsUpdate = true; } }
    },
    vue(C) { bouf.userData.C = C; },
  };
}
