// Basse-Lumière — les volumes courbes du style futuriste : tours torsadées, tulipes, vagues, voiles, arches, coques et couronnes ; passerelles vitrées ; et les terrasses plantées, communes au style contemporain.
// La forme de chaque immeuble vient d'architecture.js ; le socle, avec sa porte, ses vitrines et son garage, reste une boîte de world.js. Même état que les autres immeubles : lumière par présence, suie, feu, effondrement.
// Trois niveaux de détail, triés à chaque déplacement de la caméra ; le reflet et les ombres se contentent du moyen, et de ce qui est proche.
import * as THREE from 'three';
import { STY, AMB } from './ville.js';
import { forme, volumes, passerelles, hasard, recul, NACRE } from './architecture.js';
import { mat, boxes, SEGS } from './world.js';
import { vue, dehors, passe } from './champ.js';

const { abs, sign, sin, cos, PI, floor, max } = Math;
// Anneaux : quatre faces de FA facettes, NV étages, un toit. Trois sections toutes prêtes (ronde, douce, carrée aux angles ronds), avec leur normale et leur abscisse le long de la face
function anneaux(FA, NV) {
  const E = [2, 3.1, 7], P = [], A = [[], [], []], K = [], I = [], sec = (e, u) => { const a = PI / 4 * sign(u) * (1 - (1 - abs(u)) ** 1.35), x = cos(a), z = sin(a), r = (abs(x) ** e + abs(z) ** e) ** (-1 / e); return [x * r, z * r]; };
  const coupe = E.map(e => { const L = []; let s = 0; for (let i = 0; i <= FA; i++) { const p = sec(e, i / FA * 2 - 1); if (i) s += Math.hypot(p[0] - L[i - 1].p[0], p[1] - L[i - 1].p[1]); L.push({ p, s }); } for (const q of L) { q.s = q.s / s * 2 - 1; const nx = abs(q.p[0]) ** (e - 1) * sign(q.p[0]), nz = abs(q.p[1]) ** (e - 1) * sign(q.p[1]), l = Math.hypot(nx, nz); q.n = [nx / l, nz / l]; } return L; });
  const rang = (v, bord) => { const o = P.length / 3; for (let f = 0; f < 4; f++) { const c = [1, 0, -1, 0][f], s = [0, 1, 0, -1][f], t = (x, z) => [x * c - z * s, x * s + z * c]; for (let i = 0; i <= FA; i++) { P.push(f, v, bord); coupe.forEach((L, k) => { A[k].push(...t(...L[i].p), ...t(...L[i].n)); }); K.push(...coupe.map(L => L[i].s)); } } return o; };
  const n = 4 * (FA + 1); let av = rang(0, 2); for (let j = 1; j <= NV; j++) { const o = rang(j / NV, 2); for (let f = 0; f < 4; f++) for (let i = 0; i < FA; i++) { const a = av + f * (FA + 1) + i, b = o + f * (FA + 1) + i; I.push(a, b, a + 1, a + 1, b, b + 1); } av = o; }
  const t0 = rang(1, 1), t1 = rang(1, 0); for (let f = 0; f < 4; f++) for (let i = 0; i < FA; i++) { const a = t0 + f * (FA + 1) + i; I.push(a, t1 + f * (FA + 1) + i, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); A.forEach((a, k) => g.setAttribute('aA' + k, new THREE.Float32BufferAttribute(a, 4))); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); return g;
}
const VS = `attribute vec4 aA0,aA1,aA2;attribute vec3 aK;attribute vec4 aP,aS,aF,aG,aD;varying vec3 vW,vN;varying vec4 vA;flat varying vec4 vI;flat varying vec2 vD;flat varying float vL;varying float vH;
  void prof(float t,out vec2 s,out vec2 o,out float ph){float k=aS.w,a=aF.x,b=aF.y,c=aF.z;s=vec2(1.);o=vec2(0.);ph=0.;
   if(k<.5){s=vec2(1.-b*pow(t,1.5)-a*sin(3.14159*t));ph=c*t;}
   else if(k<1.5)s=vec2(1.-a*(.5+.5*cos(6.28318*b*t)));
   else if(k<2.5)s=vec2(1.-a*pow(max(0.,sin(3.14159*pow(t,1.6))),1.3));
   else if(k<4.5){float d=a*pow(t,c);s=b<.5?vec2(1.-d,1.-.08*t):vec2(1.-.08*t,1.-d);o=b<.5?vec2(d*aS.x,0.):vec2(0.,d*aS.z);}
   else if(k<5.5){float g=c*sqrt(max(0.,1.-t*t/.66))-.16*smoothstep(.62,.80,t);vec2 q=vec2((1.-g)*.5,a*(1.+g)*.5);s=b<.5?vec2(q.x,1.):vec2(1.,q.x);o=b<.5?vec2(q.y*aS.x,0.):vec2(0.,q.y*aS.z);}
   else if(k<6.5)s=vec2(pow(max(0.,1.-pow(t,a)),1./a));
   else if(k<7.5)s=vec2(1.-a*sin(3.14159*min(1.,t/b)));
   else s=vec2(sqrt(max(0.,1.-(2.*t-1.)*(2.*t-1.)))*(1.+.10*sin(aP.w*90.+t*9.)));}
  void main(){float k=aS.w,v=position.y,t=k>5.5&&k<6.5?1.-pow(1.-v,1.7):k>8.?.5-.5*cos(3.14159*v):v;bool cap=position.z<1.5;if(cap&&k>6.5&&k<7.5)t=aF.y;
   vec4 A=aG.x<.5?aA0:aG.x<1.5?aA1:aA2,B=aG.y<.5?aA0:aG.y<1.5?aA1:aA2;float ka=aG.x<.5?aK.x:aG.x<1.5?aK.y:aK.z,kb=aG.y<.5?aK.x:aG.y<1.5?aK.y:aK.z;vec2 X=mix(A.xy,B.xy,t),M=mix(A.zw,B.zw,t),s,o,s1,o1,s2,o2;float ph,p1,p2;if(cap)X*=position.z;
   prof(t,s,o,ph);prof(max(0.,t-.012),s1,o1,p1);prof(min(1.,t+.012),s2,o2,p2);vec2 h=aS.xz;mat2 R=mat2(cos(ph),sin(ph),-sin(ph),cos(ph)),R1=mat2(cos(p1),sin(p1),-sin(p1),cos(p1)),R2=mat2(cos(p2),sin(p2),-sin(p2),cos(p2));
   vec2 q=R*(X*h*s)+o,nh=normalize(R*(M/(h*max(s,vec2(.02))))),d=(R2*(X*h*s2)+o2-R1*(X*h*s1)-o1)/((min(1.,t+.012)-max(0.,t-.012))*aS.y);
   vW=vec3(aP.x+q.x,aP.y+t*aS.y,aP.z+q.y);vN=cap?vec3(0.,1.,0.):normalize(vec3(nh.x,-dot(nh,d),nh.y));
   vA=vec4(mix(ka,kb,t),(mod(position.x,2.)<.5?h.y:h.x)*2.*(aG.x<.5&&aG.y<.5?.8:.94),t,cap?1.:0.);vI=vec4(aP.w,k>.5&&k<1.5||k>6.5?aF.y:aF.z,k,aS.y);vL=aG.z;vD=aD.xy;vH=t*aS.y;
   if(aD.z>9e3){gl_Position=vec4(0.,0.,-2.,1.);return;}if(aD.z>0.){float z=aD.z/aD.w;vW.x+=vW.y*z*.16*sin(aP.w*77.)+z*.9*sin(uT*31.);vW.z+=vW.y*z*.16*cos(aP.w*77.)+z*.7*sin(uT*37.);vW.y-=aD.z;}
   gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const v3 = c => `vec3(${c.map(v => Number(v).toFixed(3)).join(',')})`, tiers = (L, k) => `(${k}<.34?${v3(L[0])}:${k}<.67?${v3(L[1])}:${v3(L[2])})`;
export const VERDURE = `vec3 vert(vec2 p){float a=vn(p*1.7),b=vn(p*6.3+9.);vec3 g=mix(vec3(.030,.075,.020),vec3(.085,.145,.035),a*.6+b*.5);return flore(mix(g,vec3(.17,.12,.04),clamp(uSeason.y*.55*a+uSeason.z*.25,0.,.7)));}`;
const FS = () => `varying vec3 vW,vN;varying vec4 vA;flat varying vec4 vI;flat varying vec2 vD;flat varying float vL;varying float vH;${VERDURE}
  void main(){if(hole(vW)>.5)discard;float sd=vI.x,k=vI.z,cap=step(.001,vA.w),on=pw(vW.xz),t=vA.z,H=vI.w,cour=k>6.5&&k<7.5?step(vI.y+.002,t)*(1.-step(.001,vA.w)):0.;vec3 vd=normalize(vW-cameraPosition),n=normalize(vN);if(!gl_FrontFacing)n=-n;if(k>8.5){vec3 b=vert(vW.xz*1.6+vW.y*1.1+sd*40.)*(.62+.75*vn(vec2(vW.x+vW.z,vW.y)*4.3))*mix(.55,1.1,t);b=snowOn(b,vW,n.y+.1);n=normalize(n+vec3(0.,.5,0.));vec3 c=b*(amb(n)*1.6+lamps(vW)*1.2);gl_FragColor=vec4(fogged(c,vW),1.);return;}float dn=clamp(-dot(vd,n),.05,1.),dist=length(vW-cameraPosition),nr=smoothstep(70.,22.,dist);
   float NC=2.*max(1.,floor(vA.y/5.6)),fx=(vA.x*.5+.5)*NC,fy=vH/3.5;float kc=(t-vI.y)/max(.001,1.-vI.y);if(cour>.5&&abs(fract(fx*1.5)-.5)<.31&&kc>.12&&kc<.86)discard;
   float g0=h11(sd*37.),gr=k>.5&&k<1.5?0.:k>1.5&&k<2.5?1.:k>3.5&&k<5.5?2.:k>5.5&&k<6.5?floor(g0*2.):floor(g0*3.),zc=h11(sd*53.),zl=h11(sd*71.);
   vec3 c0=zc<.40?${v3(NACRE.n[0][0])}:zc<.72?${v3(NACRE.n[1][0])}:${v3(NACRE.n[2][0])},c1=zc<.40?${v3(NACRE.n[0][1])}:zc<.72?${v3(NACRE.n[1][1])}:${v3(NACRE.n[2][1])};
   float fz=pow(1.-dn,2.2);float na=sin(atan(n.z,n.x)*1.5+vH*.022+sd*6.28);vec3 base=mix(c0,c1,clamp(fz*.8+.42+.42*na,0.,1.))*(.90+.16*vn(vec2(fx*.7+sd*30.,fy*.35))),em=vec3(0.);
   // étages : bandeaux courbes, résille en losanges, ou ailettes verticales
   vec2 g=vec2(fx,fy),px=fwidth(g);float win=0.,cote=0.,far=smoothstep(.35,1.1,max(px.x,px.y));vec2 c=floor(g);
   if(gr<.5){float y=fract(fy),m=smoothstep(.30-px.y,.30+px.y,y)*smoothstep(.88+px.y,.88-px.y,y);win=mix(m*(1.-.8*nr*step(abs(fract(fx)-.5),.012)),.56,far);base*=1.-.30*nr*smoothstep(.05,.0,abs(y-.30))-.18*nr*smoothstep(.03,.0,abs(y-.92));}
   else if(gr<1.5){vec2 q=vec2(fx*.5,vH/7.4),w=vec2(q.x+q.y,q.x-q.y);vec2 e=abs(fract(w)-.5),pw2=fwidth(w);float m=max(e.x,e.y);win=mix(smoothstep(.455+pw2.x,.455-pw2.x,m),.80,smoothstep(.3,.9,max(pw2.x,pw2.y)));c=floor(w)+.5;cote=nr*(e.x-e.y)*.35;base*=1.-.25*nr*smoothstep(.02,.0,abs(m-.47));}
   else{float x=abs(fract(fx*2.)-.5),y=fract(fy),m=smoothstep(.40+px.x*2.,.40-px.x*2.,x)*smoothstep(.10-px.y,.10+px.y,y);win=mix(m,.70,far);c=vec2(floor(fx),floor(fy));base*=1.-.35*nr*smoothstep(.36,.44,x)*step(x,.46);}
   float up=smoothstep(.10,.30,n.y)*(1.-cap);win*=(1.-cap)*(1.-cour);
   // jardins suspendus : ce qui regarde le ciel se couvre de vert
   if(up>.01&&k>.5&&k<1.5){vec3 v=vert(vW.xz+vec2(vW.y));base=mix(base,v,up*.95);win*=1.-up;}
   if(cap>.5){float d=smoothstep(.40,.56,vn(vW.xz*.23+sd*40.));base=mix(vec3(.26,.27,.28)*(.8+.3*vn(vW.xz*3.)),vert(vW.xz),d*${AMB === 1 ? '.35' : '.85'});}
   float r=h21(c+vec2(sd*531.,k*17.)),h0=fract(r*97.);if(fract(r*31.)>.75)r=fract(r*57.+mod(floor(uT/120.+h0),30.)*.618);float tj=mix(.16,.90,h0),lit=smoothstep(r-.02,r+.02,vL*mix(1.,.6+h21(vec2(c.y,sd*77.))*.7,.6))*(1.-smoothstep(tj-.04,tj+.04,uJour));
   vec3 wc=mix(${v3(NACRE.p[0])},${v3(NACRE.p[1])},step(.62,h21(c*1.7+sd*99.)));float lm=(.55+.7*r)*(.55+.9*r*r);em=wc*win*lit*on*mix(lm/(1.+.9*lm),lm*1.25,far)*(1.-uDay*.62); /* de près, sous le seuil du halo ; au loin, la silhouette garde son éclat */
   base=mix(base,${v3(NACRE.v)},win*(1.-lit*.5));vec3 m=normalize(n+vec3(0.,cote,0.)),rv=reflect(vd,m);vec3 sk=min(sky(rv),vec3(1.4));em+=sk*win*(.10+.72*pow(1.-dn,3.))*(1.-lit*.3*(1.-uDay))+sk*(1.-win)*(1.-cap)*(.035+.20*fz)*(1.-up)+uSunCol*pow(max(dot(rv,uSunDir),0.),180.)*(win*1.2+.25*(1.-win)*(1.-cap));
   if(nr>.01&&win>.05){vec3 vi=ville(rv,vW);em=mix(em,em*.72+vi*.22,win*nr*smoothstep(40.,10.,vW.y));}
   // lignes de lumière, fines : arêtes des tours torsadées, crête des vagues, bord des voiles et des arches, couronne
   vec3 lc=${tiers(NACRE.l, 'zl')};float w=max(.10,dist*.0011),ar=(1.-abs(vA.x))*.5*vA.y,li=0.;
   if(k<.5)li=smoothstep(w,w*.3,abs(H-vH-.35))+(abs(vI.y)>.1?1.:.7*step(.6,g0))*smoothstep(w,w*.3,ar);else if(k<1.5){float wv=fract(vI.y*t);li=smoothstep(w,w*.3,abs(wv-.5)/max(vI.y,.1)*H);}
   else if(k<2.5)li=smoothstep(w,w*.3,abs(H-vH-.35))+.7*smoothstep(w,w*.3,abs(vH-H*.65));else if(k<5.5)li=smoothstep(w,w*.3,ar)+smoothstep(w,w*.3,abs(H-vH-.35));
   else if(k<6.5)li=smoothstep(w,w*.3,abs(vH-.25));else li=cour*.45+smoothstep(w,w*.3,abs(H*vI.y-vH-.3))+step(.984,t);
   em+=lc*li*(1.-cap)*${(NACRE.f * .85).toFixed(2)}*(1.-uDay*.6)*on;
   if(vD.x>.004||vD.y>.004){vec2 q=vec2(fx*2.8+sd*9.,vH);float so=vn(q*vec2(.19,.10))*.62+vn(q*vec2(.9,.38)+sd*31.)*.38;so=smoothstep(.92-vD.x*.95,1.15-vD.x*.72,so);float h2=h21(c.yx+vec2(sd*61.,3.));em*=1.-max(so*.92,step(h21(c+sd*37.),vD.x*1.15));base*=1.-.9*so;float cr=abs(vn(q*vec2(.55,.42)+sd*17.)-.5);base*=1.-.75*smoothstep(.020,.006,cr)*smoothstep(.12,.4,vD.x);
    float fl=vn(vec2(q.x*1.3,vW.y*.9-uT*2.7))*.65+vn(vec2(q.x*3.1+5.,vW.y*2.2-uT*4.6))*.35;em+=step(h2,vD.y*.55)*(1.-cap)*win*mix(vec3(1.,.13,.01),vec3(1.,.56,.14),smoothstep(.42,.75,fl))*(.08+2.4*fl*fl*fl)*1.6;}
   base=snowOn(base,vW,n.y);vec3 cc=base*(amb(n)*1.5+lamps(vW+n*1.4)*1.15)+em;gl_FragColor=vec4(fogged(cc,vW),1.);}`;
// L : [immeuble ou -1, forme, base, graine]. La liste maîtresse, et ce que chaque passe en voit : fin, moyen et léger pour la vue, moyen encore pour le reflet et l'ombre
const PAS = 20, CLES = ['aP', 'aS', 'aF', 'aG', 'aD'];
function courbes(L, nb) {
  const n = L.length, M = new Float32Array(n * PAS), own = [], par = Array.from({ length: nb }, () => []), R = new Float32Array(n), D = new Float32Array(n), V = new Uint8Array(n); let sale = true, px = 1e9, py = 0, pz = 0, pa = 0;
  L.forEach(([id, f, y0, s], i) => { M.set([f.x, y0, f.z, s, f.hw, f.H, f.hd, f.k, f.a, f.b, f.c, 0, f.e0, f.e1, .4, 0, 0, 0, 0, 0], i * PAS); R[i] = Math.hypot(f.hw, f.hd); own.push(id); if (id >= 0) par[id].push(i); });
  const m = mat(VS, FS(), { side: THREE.DoubleSide }), moyen = anneaux(7, 14), N = [anneaux(9, 22), moyen, anneaux(4, 8), moyen].map((geo, q) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const at = CLES.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const o = new THREE.Mesh(g, m), w = { o, at, m: 0, nb: [0, 0, 0] }; o.frustumCulled = false; o.name = 'courbes'; if (q !== 3) o.layers.set(1); o.onBeforeRender = (r, s, c) => { g.instanceCount = w.nb[passe(c)]; }; return w; });
  const met = (w, i) => { for (let c = 0; c < 5; c++) w.at[c].array.set(M.subarray(i * PAS + c * 4, i * PAS + c * 4 + 4), w.m * 4); w.m++; };
  const etat = { own, par, allume(lit) { own.forEach((id, i) => { if (id >= 0) M[i * PAS + 14] = lit[id]; }); sale = true; }, dm: { array: { set: (v, i) => M.set(v, i / 4 * PAS + 16) }, set needsUpdate(v) { sale = true; } } };
  return { o: N.map(w => w.o), etat, total: n, tombe: id => par[id].length > 0 && M[par[id][0] * PAS + 18] > 9e3, maj() { const an = Math.atan2(vue.fx, vue.fz); let da = an - pa; da -= Math.round(da / 6.2832) * 6.2832; if (!sale && Math.hypot(vue.x - px, vue.y - py, vue.z - pz) < 2 && abs(da) < .05) return; sale = false; px = vue.x; py = vue.y; pz = vue.z; pa = an; const k = vue.k;
      for (let i = 0; i < n; i++) { const p = i * PAS, x = M[p], z = M[p + 2], e = R[i]; D[i] = max(0, Math.hypot(x - vue.x, z - vue.z, max(0, vue.y - M[p + 1] - M[p + 5])) - e) * (e < 4 ? 9 : 1); V[i] = dehors(x, z, e, .12) ? 0 : 1; if (e < 4 && D[i] > 1500 * k) V[i] = 2; }
      for (const w of N) w.m = 0; const [A, B, C, S] = N; for (let i = 0; i < n; i++) if (V[i] === 1) met(D[i] < 85 * k ? A : D[i] < 300 * k ? B : C, i); for (const w of [A, B, C]) w.nb = [w.m, 0, 0];
      const suit = f => { for (let i = 0; i < n; i++) if (f(D[i], V[i])) met(S, i); return S.m; }; suit((d, v) => v === 1 && d < 95); const om = suit((d, v) => v === 0 && d < 95), re = suit((d, v) => v === 1 && d >= 95 && d < 210); S.nb = [0, re, om]; // reflet et ombres : le niveau moyen, d'abord ce qui sert aux deux, puis les ombres venues du hors-champ, puis les reflets plus lointains
      for (const w of N) { w.o.visible = w.m > 0; if (w.m) for (const a of w.at) { a.clearUpdateRanges(); a.addUpdateRange(0, w.m * 4); a.needsUpdate = true; } } } };
}

// ───────── Tout ce que le style ajoute aux immeubles : volumes courbes, passerelles, haies et arbres des terrasses
export function formes(city) {
  const o = [], suite = [], pieces = [], L = [], H = [], V0 = [.034, .080, .024], vert = k => V0.map(v => v * (.8 + .7 * k)), nue = { o, suite, pieces, maj() { } }; if (STY !== 1 && STY !== 3) return nue;
  // une haie et quelques arbres le long d'un bord de terrasse
  const boule = (b, x, y, z, s, k) => L.push([b.id, { x, z, hw: s * .78, hd: s * .78, H: s * 1.4, k: 9, e0: 0, e1: 0, a: 0, b: 0, c: 0 }, y, hasard(b, k)]);
  const bord = (b, x0, z0, x1, z1, y, k) => { const l = Math.hypot(x1 - x0, z1 - z0), hz = abs(x1 - x0) > abs(z1 - z0); if (l < 3) return; const q = hasard(b, k); if (q < .2) return; const m = (x0 + x1) / 2, n = (z0 + z1) / 2, e = .62, L1 = l * (.55 + .4 * hasard(b, k + 1)); H.push([m, y, n, hz ? L1 : e, .34, hz ? e : L1, ...(STY === 3 ? [.42, .43, .44] : [.30, .30, .29]), 0], [m, y + .3, n, hz ? L1 - .1 : e - .1, .30 + .35 * hasard(b, k + 2), hz ? e - .1 : L1 - .1, ...vert(q), 0]);
    const c = Math.ceil(l / 5.5); for (let a = 0; a < c; a++) if (hasard(b, k + 5 + a) < .5) { const f = (a + .5) / c * .8 + .1, X = x0 + (x1 - x0) * f, Z = z0 + (z1 - z0) * f, s = 1.1 + hasard(b, k + 9 + a) * .9; H.push([X, y, Z, .10, 1.3 + s * .4, .10, .10, .075, .055, 0]); boule(b, X, y + 1.0 + s * .3, Z, s, k + 13 + a); } };
  const autour = (b, x, z, w, d, y, k, libre) => { const a = w / 2 - .5, c = d / 2 - .5; [[x - a, z - c, x + a, z - c], [x - a, z + c, x + a, z + c], [x - a, z - c, x - a, z + c], [x + a, z - c, x + a, z + c]].forEach((q, i) => { if (libre[i] > .95) bord(b, ...q, y, k + i * 20); }); };
  for (const b of city.B) {
    const F = forme(b), V = volumes(b);
    if (F) { const f = F.L[0], r = f.k === 1 ? f.a : f.k === 5 ? 0 : 0, ax = b.w / 2 - f.hw * (1 - r), az = b.d / 2 - f.hd * (1 - r); for (const q of F.L) L.push([b.id, q, F.y0, b.seed]); if (f.k !== 6) autour(b, b.x, b.z, b.w, b.d, F.y0, 100, [az, az, ax, ax]); }
    if (V) for (let i = 1; i < V.length; i++) { const [x, , z, w, , d] = V[i - 1], [X, Y, Z, W, , D] = V[i]; autour(b, x, z, w, d, Y, 100 + i * 90, [Z - D / 2 - (z - d / 2), z + d / 2 - (Z + D / 2), X - W / 2 - (x - w / 2), x + w / 2 - (X + W / 2)]); }
  }
  for (const [x0, z0, x1, z1, y] of passerelles(city.B)) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, hz = abs(x1 - x0) > 1, l = max(abs(x1 - x0), abs(z1 - z0)), w = 3; H.push([x, y - .35, z, hz ? l : w, .35, hz ? w : l, .46, .47, .49, 0], [x, y + 3, z, hz ? l : w, .22, hz ? w : l, .46, .47, .49, 0], [x, y, z, hz ? l : w - .25, 3, hz ? w - .25 : l, .78, .86, .92, -1.45]); for (const s of [-1, 1]) H.push([x + (hz ? 0 : s * w / 2), y - .30, z + (hz ? s * w / 2 : 0), hz ? l : .06, .07, hz ? .06 : l, ...NACRE.l[0], NACRE.f]); SEGS.push([x, y - .4, y + 3.3, z, hz ? PI / 2 : 0, w + .2, l]); }
  if (H.length) { const m = boxes(H); o.push(m); pieces.push(m); } if (!L.length) return nue; const C = courbes(L, city.B.length); o.push(...C.o); suite.push(C.etat);
  const murs = L.filter(q => q[1].k === 9).map(([id, f, y]) => [id, f.x, y, y + f.H, f.z, f.hw * .9, f.hd * .9, 1]); for (const b of city.B) { const F = forme(b); if (!F) continue; const H = b.h - F.y0, n = Math.ceil(H / 6); for (let k = 0; k < n; k++) { const y = F.y0 + H * (k + .5) / n, [a, c, e, f] = [0, 1, 2, 3].map(q => recul(b, q, y)), hw = (b.w - e - f) / 2, hd = (b.d - a - c) / 2; if (hw > .4 && hd > .4) murs.push([b.id, b.x + (e - f) / 2, F.y0 + H * k / n, F.y0 + H * (k + 1) / n, b.z + (a - c) / 2, hw, hd]); } } // pour la caméra du jeu : [immeuble, x, bas, haut, z, demi-largeur, demi-profondeur, 1 : feuillage], par tranches
  return { o, suite, pieces, murs, tombe: C.tombe, maj: C.maj };
}
