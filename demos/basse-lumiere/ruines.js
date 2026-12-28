// Basse-Lumière — rendu des dégâts d'immeubles : impacts, suie, fenêtres en feu, fumées, effondrement et gravats.
// L'état vient de la simulation (degats.js) ; ici, uniquement ce qui se voit et ce qui s'entend.
import * as THREE from 'three';
import { mat, inst, mesh, ROT } from './world.js';
import { rng } from './sim.js';
import { recul } from './architecture.js';
const RUINE = 5, MAXG = 5200, MAXI = 420, DUREE = 6.5, NX = [0, 0, -1, 1], NZ = [-1, 1, 0, 0];
function bloc() { // éclat de béton : une boîte aux coins irréguliers
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v) - .5; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + h(x, y, z) * .26, y + h(y, z, x) * .26, z + h(z, x, y) * .26); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
export function makeRuines(W, city, fx, X) { // X : { solides, son(k, d), secousse(k), sim() }
  const B = city.B, orig = B.map(b => ({ type: b.type, sub: b.sub, name: b.name, h: b.h })), etat = new Map(), chutes = new Map(), bat = W.batis;
  // gravats
  const gP = new Float32Array(MAXG * 4), gS = new Float32Array(MAXG * 4), gC = new Float32Array(MAXG * 2), g = inst(bloc(), { aP: [4, gP, true], aS: [4, gS, true], aC: [2, gC, true] }, 0);
  const grav = mesh(g, mat(`attribute vec4 aP,aS;attribute vec2 aC;varying vec3 vW,vN,vL;flat varying vec2 vC;${ROT}void main(){vec3 p=position*aS.xyz,n=normalize(normal/aS.xyz);float c=cos(aS.w),s=sin(aS.w);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);vL=position*aS.xyz;vN=ry(n,aP.w);vW=ry(p,aP.w)+aP.xyz;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW,vN,vL;flat varying vec2 vC;void main(){float so=0.;if(vC.x>1.5){vec2 q=vL.xy/vec2(2.3,2.9)+vec2(.5,.35),f=fract(q);if(f.x>.24&&f.x<.76&&f.y>.30&&f.y<.80)discard;so=.55*smoothstep(.2,.9,vn(vL.xy*.8+vC.x*9.))+.35*step(.80,f.y)*step(abs(f.x-.5),.3);}vec3 n=normalize(vN);float k=vn(vL.xz*2.3+vC.x*40.)*.6+vn(vL.zy*5.+vC.x*9.)*.4,r=fract(vC.x);vec3 b=r<.62?vec3(.165,.16,.155):r<.8?vec3(.12,.075,.055):r<.92?vec3(.075,.08,.085):vec3(.17,.075,.035);b*=.45+.9*k;b*=mix(.35,1.,smoothstep(.0,2.2,vW.y))*(1.-so);if(vC.x>1.5)b*=mix(.7,1.,step(.05,fract(vL.y*2.4))*step(.03,fract(vL.x*1.2+.5*floor(vL.y*2.4))));b=snowOn(b,vW,n.y);
     float e=smoothstep(.62,1.,vn(vL.xz*1.3+vL.y+vC.x*9.)*.7+vn(vL.zy*4.+vC.x*20.)*.42)*vC.y*(.4+.6*vn(vec2(uT*1.7,vC.x*70.)))*smoothstep(3.6,.4,vW.y);vec3 c=b*(amb(n)*1.6+lamps(vW+n*.4)*1.2)+vec3(1.,.17,.02)*e*1.7+vec3(1.,.30,.06)*vC.y*b*.35*smoothstep(4.,.0,vW.y);gl_FragColor=vec4(fogged(c,vW),1.);}`, { side: THREE.DoubleSide }));
  // impacts : trous dans la façade, armature apparente, bord rougeoyant juste après le tir
  const iP = new Float32Array(MAXI * 4), iS = new Float32Array(MAXI * 3), gi = inst(new THREE.PlaneGeometry(2, 2), { aP: [4, iP, true], aS: [3, iS, true] }, 0);
  const imp = mesh(gi, mat(`attribute vec4 aP;attribute vec3 aS;varying vec2 vU;varying vec3 vW,vN;flat varying vec3 vS;${ROT}void main(){vU=position.xy;vS=aS;vN=ry(vec3(0,0,1),aP.w);vW=ry(position*vec3(aS.x,aS.x,1.),aP.w)+aP.xyz+vN*.07;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec2 vU;varying vec3 vW,vN;flat varying vec3 vS;void main(){vec2 q=vU+(vec2(vn(vU*3.+vS.y*31.),vn(vU*3.+vS.y*57.))-.5)*.5;float d=length(q),R=.44,hole=smoothstep(R+.03,R-.03,d),rim=smoothstep(R+.16,R+.02,d)*(1.-hole),so=smoothstep(1.,.35,d+(vn(vU*5.+vS.y*9.)-.5)*.4);float age=uT-vS.z;
     vec3 b=vec3(.20,.19,.18)*(.6+.8*vn(vU*14.));float bar=step(.86,fract(vU.x*4.5+.1*sin(vU.y*7.)))+step(.90,fract(vU.y*4.+.3));vec3 in0=vec3(.012,.011,.010)+vec3(.10,.045,.02)*min(bar,1.)*step(.16,d);vec3 col=mix(vec3(.014,.012,.011),b,rim);col=mix(col,in0,hole);col*=amb(vN)*1.6+lamps(vW+vN)*1.2+.12;
     float hot=age>0.&&age<60.?exp(-age*.11):0.;col+=vec3(1.,.28,.04)*(rim*1.1+hole*.5*vn(vU*6.+uT))*hot*2.2;float a=max(max(hole,rim),so*.82);gl_FragColor=vec4(fogged(col,vW)*a,a);}`,
    { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); imp.layers.set(1); imp.renderOrder = 1; grav.visible = imp.visible = false; W.scene.add(grav, imp);
  let sig = '', nG = 0;
  function tas(b, o) { // les gravats d'un immeuble, toujours les mêmes pour une même graine
    const R = rng(b.id * 977 + 5), H = b.h, w = b.w / 2, d = b.d / 2, n = Math.min(260, Math.round(70 + b.w * b.d * .16)); const put = (x, y, z, sx, sy, sz, r, t, c) => { if (nG >= MAXG) return; gP.set([x, y, z, r], nG * 4); gS.set([sx, sy, sz, t], nG * 4); gC.set([c, o.f], nG * 2); nG++; };
    put(b.x, .25, b.z, b.w * .98, .8, b.d * .98, 0, 0, .1);
    for (let k = 0; k < n; k++) { const a = (R() * 2 - 1) * .97, e = (R() * 2 - 1) * .97, m = Math.max(0, 1 - Math.max(Math.abs(a), Math.abs(e)) ** 2.2), s = 1 + R() ** 2 * 4.6; put(b.x + a * w, m * H * (.35 + R() * .6), b.z + e * d, s * (.7 + R() * .8), s * (.22 + R() * .4), s * (.6 + R() * .7), R() * 6.28, (R() - .5) * 1.1, R()); }
    for (let k = 0; k < 7; k++) { const q = R() * 4 | 0, u = (R() * 2 - 1) * .8, l = 2.4 + R() * 4.5, h = 3 + R() * Math.min(9, orig[b.id].h * .16); put(b.x + (q < 2 ? u * w : NX[q] * (w - .4)), h * .42, b.z + (q < 2 ? NZ[q] * (d - .4) : u * d), l * 1.25, h, .42, q < 2 ? 0 : Math.PI / 2, (R() - .5) * .34, 2 + R() * .5); }
    for (let k = 0; k < 16; k++) put(b.x + (R() * 2 - 1) * w * .85, H * (.5 + R() * .7), b.z + (R() * 2 - 1) * d * .85, .20, .20, 3 + R() * 6, R() * 6.28, (R() - .5) * 1.5, .95);
    for (let k = 0; k < 14; k++) { const q = R() * 4 | 0, u = (R() * 2 - 1), f = 1 + R() * 2.6, s = .25 + R() * .7; put(b.x + (q < 2 ? u * w : NX[q] * (w + f)), .1, b.z + (q < 2 ? NZ[q] * (d + f) : u * d), s, s * .7, s, R() * 6, R(), R() * .7); }
  }
  function refaire() { nG = 0; let n = 0; for (const [i, o] of etat) { const b = B[i]; if (o.r >= 0) { if (!chutes.has(i) || chutes.get(i).t > DUREE * .45) tas(b, o); } else for (const [x, y, z, q, p] of o.im) { if (n >= MAXI) break; const re = recul(b, q, y); iP.set([x - NX[q] * re, y, z - NZ[q] * re, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][q]], n * 4); const k = x * 7.31 + y * 3.7 + z, key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`; o.ne ||= new Map(); if (!o.ne.has(key)) o.ne.set(key, o.neuf ? -1e3 : W.temps()); iS.set([.7 + 1.9 * Math.sqrt(Math.min(1.2, p)), k - Math.floor(k), o.ne.get(key)], n++ * 3); } o.neuf = false; }
    g.instanceCount = nG; grav.visible = nG > 0; for (const k of ['aP', 'aS', 'aC']) g.attributes[k].needsUpdate = true; gi.instanceCount = n; imp.visible = n > 0; for (const k of ['aP', 'aS']) gi.attributes[k].needsUpdate = true; }
  const teinte = (i, d, f, s) => { for (const m of [bat, ...bat.suite]) { for (const q of m.par[i]) m.dm.array.set([d, f, s, orig[i].h], q * 4); m.dm.needsUpdate = true; } };
  function ruiner(b) { b.type = RUINE; b.sub = undefined; X.solides(b.id, b.h); W.effacer(b, orig[b.id].h, true); }
  const R_ = { etat,
    // liste complète des immeubles touchés : ce qui n'y est plus est remis à neuf (nouvelle partie, chantier fini)
    set(L, direct) {
      const vu = new Set(); let chg = false; for (const q of L) { const b = B[q.i]; if (!b) continue; vu.add(q.i); let o = etat.get(q.i); if (!o) { etat.set(q.i, o = { neuf: direct }); chg = true; } if (b.name !== q.n) { b.name = q.n; chg = true; } if (q.r < 0) b.sub = q.s;
        if (q.r >= 0 && !(o.r >= 0)) { b.h = q.h; o.r = q.r; ruiner(b); chg = true; if (direct) { teinte(q.i, 1, 1, 1e4); } else R_.chute(q.i); } if ((o.im?.length || 0) !== q.im.length || Math.abs((o.f || 0) - q.f) > .04 && q.r >= 0) chg = true; o.im = q.im; o.fo = q.o; o.f = q.f; o.d = q.d; o.a = q.a; o.r = q.r; if (q.r < 0) teinte(q.i, q.d, q.f, 0); }
      for (const [i, o] of etat) if (!vu.has(i)) { const b = B[i]; Object.assign(b, orig[i]); if (o.r >= 0) { X.solides(i, b.h); W.effacer(b, b.h, false); } teinte(i, 0, 0, 0); etat.delete(i); chutes.delete(i); chg = true; } if (chg) { refaire(); X.change?.(); } },
    chute(i) { if (chutes.has(i)) return; chutes.set(i, { t: 0, n: 0 }); },
    update(dt, now, cam) {
      for (const [i, c] of chutes) { const b = B[i], h = orig[i].h, d = Math.hypot(b.x - cam.x, b.z - cam.z), t0 = c.t; c.t += dt; const k = Math.min(1, c.t / DUREE), s = h * (k * k * 1.06); teinte(i, 1, 1, k >= 1 ? 1e4 : s + 1e-3);
        const R = Math.random, coin = () => { const q = R() * 4 | 0, u = R() * 2 - 1; return [b.x + (q < 2 ? u * b.w / 2 : NX[q] * b.w / 2), b.z + (q < 2 ? NZ[q] * b.d / 2 : u * b.d / 2), NX[q], NZ[q]]; };
        c.p = (c.p || 0) + dt * (d < 420 ? 46 : 14); while (c.p > 1 && k < 1) { c.p--; const [x, z, nx, nz] = coin(), r = 4 + b.w * .16; fx.poussiere(x, .6 + R() * 5, z, r * (.8 + R() * .9), nx * (5 + R() * 9), 1 + R() * 3, nz * (5 + R() * 9)); if (R() < .55) { const y = Math.max(2, (h - s) * R()); fx.flamme(x, y, z, 2 + R() * 3.4); } if (R() < .4) fx.colonne(b.x + (R() - .5) * b.w, Math.max(3, h - s), b.z + (R() - .5) * b.d, 6 + R() * 5); }
        if (c.t / .55 | 0) if ((c.t / .55 | 0) !== (t0 / .55 | 0)) { X.son(.5 + .5 * Math.random(), d * .6); if (k < .9) { const [x, z] = coin(); fx.boom(x, Math.max(1, (h - s) * Math.random()), z, 4.5); } } if (d < 260) X.secousse((1 - d / 260) * (k < 1 ? .75 : 0)); if (t0 <= DUREE * .45 && c.t > DUREE * .45) refaire(); if (k >= 1) { chutes.delete(i); refaire(); } }
      for (const [i, o] of etat) { if (!(o.f > .02) || chutes.has(i)) continue; const b = B[i], d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d > 460) continue; const q = Math.random, H = o.r >= 0 ? b.h : orig[i].h; o.e = (o.e || 0) + dt * (o.fo ? 1.7 + o.f * 1.6 : o.f) * (d < 160 ? 1 : .55) * (o.r >= 0 ? 7 : 13);
        while (o.e > 1) { o.e--; if (o.fo && o.r < 0) { // feu ordinaire : il sort de sa fenêtre, puis gagne les voisines
            const F = o.fo, w = .8 + o.f * 5, hz = F[3] < 2, u = (q() - .5) * w, re = .35 - recul(b, F[3], F[1]), x = F[0] + (hz ? u : NX[F[3]] * re), z = F[2] + (hz ? NZ[F[3]] * re : u), y = Math.min(orig[i].h, F[1] + (q() - .3) * (.8 + o.f * 4)); if (q() < .62) fx.flamme(x, y, z, (.6 + q() * .9) * (.75 + o.f * 1.3)); else fx.colonne(x + NX[F[3]] * .6, y + .8, z + NZ[F[3]] * .6, (1.2 + q() * 2) * (.6 + o.f)); continue; } const m = o.r < 0 && o.im.length && q() < .7 ? o.im[q() * o.im.length | 0] : null, s = q() * 4 | 0, u = (q() * 2 - 1) * .9, x = m ? m[0] : b.x + (o.r >= 0 ? u * b.w / 2 : s < 2 ? u * b.w / 2 : NX[s] * b.w / 2), z = m ? m[2] : b.z + (o.r >= 0 ? (q() * 2 - 1) * b.d * .45 : s < 2 ? NZ[s] * b.d / 2 : u * b.d / 2), y = m ? m[1] : o.r >= 0 ? .6 + q() * H * .7 : 3 + q() * Math.min(H, 60) * .9, n = m ? m[3] : s;
          if (q() < .52) fx.flamme(x + NX[n] * .5, y, z + NZ[n] * .5, (1.1 + q() * 1.9) * (.6 + o.f * .7)); else fx.colonne(o.r >= 0 || q() < .5 ? b.x + (q() - .5) * b.w * .8 : x + NX[n], o.r >= 0 ? H : q() < .5 ? H : y + 1, o.r >= 0 || q() < .5 ? b.z + (q() - .5) * b.d * .8 : z + NZ[n], 2.6 + q() * 3.6 * (.5 + o.f)); } }
    } };
  return R_;
}
