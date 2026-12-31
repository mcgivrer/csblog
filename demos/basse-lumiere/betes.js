// Basse-Lumière — les animaux : corps sculptés (outils/animaux), pelage en coques, écailles, plumes, gelée et écorce, équipement de la ville.
// Tous partagent un maillage et trois appels de dessin au plus : les corps, le pelage de près, les voiles translucides. Les os viennent de betes-os.js.
import * as THREE from 'three';
import { mat, mesh, ROT } from './world.js';
import { makeLot, vue } from './champ.js';
import { lire, tente, octets } from './gens.js';
import { makeEspece, pose, appuis, NBOS } from './betes-os.js';

export const POIDS_BETES = 2.41e6; const TETE = 3, TW = TETE + NBOS * 3, MAXB = 360, COQ = 14, RAS = .012; // texels avant les os ; animaux dessinés ; coques du pelage ; en dessous, le poil est peint
// ce que la couleur de base devient d'un individu à l'autre : [r, v, b, robe] ; robe : 0 unie, 1 pie, 2 tachetée
export const TEINTES = {
  chiena: [[1, 1, 1, 0], [.36, .36, .40, 0], [1.75, 1.75, 1.8, 0], [.62, .60, .60, 1], [1.35, 1.0, .72, 0]], chienb: [[1, 1, 1, 0], [.45, .42, .42, 0], [1.25, .9, .62, 0]], chienc: [[1, 1, 1, 0], [.5, .45, .45, 0], [1.05, .82, .62, 0]], chat: [[1, 1, 1, 0], [.22, .21, .22, 0], [1.25, .78, .42, 0], [1.6, 1.6, 1.62, 1], [.72, .78, .88, 0]],
  vache: [[1, 1, 1, 0], [.86, .80, .74, 0], [1.16, 1.08, .98, 0], [.60, .48, .42, 0]], cheval: [[1, 1, 1, 0], [.42, .40, .42, 0], [1.75, 1.35, 1.0, 0], [1.9, 2.2, 2.6, 0], [1.15, .95, .85, 1]], mouton: [[1, 1, 1, 0], [.94, .92, .88, 0], [.42, .38, .36, 0]], chevre: [[1, 1, 1, 0], [.45, .42, .42, 0], [1.9, 2.1, 2.4, 0], [1.2, .95, .8, 1]],
  pigeon: [[1, 1, 1, 0], [.62, .64, .70, 0], [1.6, 1.6, 1.6, 1], [1.2, .95, .85, 0]], canard: [[1, 1, 1, 0], [1.3, 1.1, .85, 0]], rat: [[1, 1, 1, 0], [1.4, 1.2, 1.05, 0]],
  lumia: [[1, 1, 1, 0], [1.5, .62, 1.25, 0], [.72, 1.25, .72, 0], [1.3, 1.0, .6, 0]], quadros: [[1, 1, 1, 0], [1.6, .72, .60, 0], [.72, .75, 1.7, 0]], hautcol: [[1, 1, 1, 0], [1.7, .75, .95, 0], [.75, 1.1, .75, 0]], nouk: [[1, 1, 1, 0], [1.5, .72, 1.6, 0], [1.7, 1.15, .75, 0], [.8, 1.1, 2.0, 0]], vitrelin: [[1, 1, 1, 0], [1.5, .75, 1.2, 0], [1.2, 1.1, .6, 0]],
  brouteciel: [[1, 1, 1, 0], [1.15, .95, .92, 0], [.85, 1.02, 1.0, 0]], arpenteur: [[1, 1, 1, 0], [1.12, 1.0, .88, 0]], toufar: [[1, 1, 1, 0], [.62, .60, .66, 0], [1.25, 1.15, 1.05, 0]],
};
const REGARD = { chat: [.35, .05, 1, 1], quadros: [.75, .25, .6, 1], hautcol: [1, .05, .25, 0], nouk: [0, 0, 0, 2], pigeon: [1, 0, .15, 0], canard: [1, 0, .15, 0] }; // axe de l'œil droit et fente ; 2 : vers l'extérieur
const VS = `attribute vec4 aG,aN,aC,aM,aB,iP,iQ,iC;uniform highp sampler2D uOs;varying vec3 vW,vN,vO,vR;varying vec4 vC,vM,vK;flat varying vec4 vI,vH,vG;flat varying float vF;${ROT}
void main(){int y=int(iQ.x+.5);vec4 h0=texelFetch(uOs,ivec2(0,y),0),h1=texelFetch(uOs,ivec2(1,y),0);vH=h1;vG=texelFetch(uOs,ivec2(2,y),0);vec3 p=aG.xyz*h0.x,n=aN.xyz/127.;vO=p;vR=n;
 int a=${TETE}+int(aB.x+.5)*3,b=${TETE}+int(aB.y+.5)*3,c=${TETE}+int(aB.z+.5)*3;float w0=aB.w/255.,w1=min(aG.w/32000.,1.-w0),w2=1.-w0-w1;vec4 m0=texelFetch(uOs,ivec2(a,y),0)*w0+texelFetch(uOs,ivec2(b,y),0)*w1+texelFetch(uOs,ivec2(c,y),0)*w2,m1=texelFetch(uOs,ivec2(a+1,y),0)*w0+texelFetch(uOs,ivec2(b+1,y),0)*w1+texelFetch(uOs,ivec2(c+1,y),0)*w2,m2=texelFetch(uOs,ivec2(a+2,y),0)*w0+texelFetch(uOs,ivec2(b+2,y),0)*w1+texelFetch(uOs,ivec2(c+2,y),0)*w2; /* trois os par sommet */
 vec3 q=vec3(dot(m0,vec4(p,1.)),dot(m1,vec4(p,1.)),dot(m2,vec4(p,1.))),m=normalize(vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n)));float fx=aM.a/255.;if(fx>.003){float f=uT*1.5+iC.w*40.,k=fx*fx*h0.y;q+=k*vec3(sin(f+p.y*5./h0.y+p.z*3./h0.y),.35*sin(f*1.3+p.x*4./h0.y),cos(f*.83+p.y*4./h0.y+p.x*3./h0.y))*.085;}
 vC=vec4(aC.rgb*aC.rgb/65025.,aC.a/255.);float ma=aN.w;vF=ma>4.5&&ma<6.5?ma:0.;vK=vec4(equal(vec4(ma),vec4(1.,2.,3.,4.)));vM=vec4(aM.xyz/255.,step(6.5,ma)); /* la matière est portée par des poids : entre la peau (0) et la corne (4), rien ne passe par l'écaille ou l'écorce */float L=vM.x*.25*iQ.z;vI=vec4(fract(iC.w),floor(iC.w),iQ.w,L);
 #ifdef POIL
 vec3 g=vec3(0.,-1.,-.25);g-=m*dot(g,m);q+=m*L*iQ.w*h0.z+g*L*iQ.w*iQ.w*h0.w;
 #endif
 vW=ry(q*iQ.y,iP.w)+iP.xyz;vN=ry(m,iP.w);vC.rgb*=mix(vec3(1.),iC.rgb,step(ma,3.5)*(1.-step(.5,ma)*step(ma,2.5)*.35)+step(6.5,ma));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const FS = `varying vec3 vW,vN,vO,vR;varying vec4 vC,vM,vK;flat varying vec4 vI,vH,vG;flat varying float vF;
float h3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float v3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bos(vec3 n,float h,float k){vec3 x=dFdx(vW),y=dFdy(vW),a=cross(y,n),b=cross(n,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(mix(n,normalize(abs(d)*n-g),k));}
void main(){vec3 n=normalize(vN),e=cameraPosition-vW;float d=length(e),t=vF>.5?vF:vM.w>.5?7.:vK.w>.5?4.:vK.x>.5?1.:vK.y>.5?2.:vK.z>.5?3.:0.,ro=vM.z,taille=vH.x,pr=smoothstep(9.*taille+3.,2.5*taille+1.5,d),A=1.;vec3 v=e/d,b=vC.rgb,em=vec3(0.);float rb=vI.y,se=vI.x;
 if(rb>.5&&(t<.5||t==7.)&&vM.x>.002){float m=v3(vO*2.6/taille+se*50.);b=mix(b,vec3(.70,.66,.58)*(.7+.5*dot(vC.rgb,vec3(1.))),smoothstep(.50,.53,m));}
 #ifdef POIL
 {if(vI.w<${RAS / 2}*min(1.,taille*1.6))discard;float h=vI.z;vec3 r=normalize(vR),pe=vec3(0.,-1.,-.35);pe-=r*dot(pe,r);vec3 p=(vO-pe*vI.w*h*h*.9)*vH.y+1.3*v3(vO*vH.y*.13)*h,i=floor(p),f=p-i;float a=9.,id=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 g=vec3(x,y,z)-step(f,vec3(.5)),q=i+g,o=vec3(h3(q),h3(q+5.1),h3(q+9.7)),w=g+o-f;w-=r*dot(w,r);float l=dot(w,w);if(l<a){a=l;id=h3(q+3.3);}}float u=h*(1.+.55*id);if(u>=1.||a>.384*(1.-u))discard;b*=mix(.42,1.18,h)*(.82+.36*id);}
 #else
 if(vM.x>.01&&t<.5)b*=mix(1.,mix(.86,.55,smoothstep(16.,9.,d))*(.72+.56*v3(vO*vH.y*.35)),smoothstep(.006,.05,vI.w)); /* le fond du pelage est sombre sous un poil long, pas sous un poil ras */
 if(t<.5&&pr>0.){float q=v3(vO*vH.y*.55)*.6+v3(vO*vH.y*1.1)*.4;b*=mix(1.,.78+.44*q,pr);n=bos(n,q*mix(.0006,.0022,smoothstep(.02,.10,vM.x))*taille,pr*.7);}
 else if(t==1.){vec3 a=abs(vR);vec2 q=(a.x>a.y&&a.x>a.z?vO.zy:a.y>a.z?vO.zx:vO.yx)*vec2(58.,74.)/max(.6,taille/.55);q.y+=.5*mod(floor(q.x),2.);vec2 f=fract(q)-.5;float s=1.-smoothstep(.18,.52,length(f*vec2(.92,1.)));b*=mix(1.,.55+.60*s,pr);n=bos(n,(s*.0034+f.x*.0024)*taille,pr);ro=mix(ro,.62-.30*s,pr);}
 else if(t==2.){float q=v3(vO*vec3(16.,3.4,16.)/taille*2.6)*.6+v3(vO*vec3(40.,9.,40.)/taille*2.6)*.4,s=smoothstep(.34,.66,q);b*=mix(.88,.5+.75*s,pr);n=bos(n,s*.016*taille,pr);}
 else if(t==3.){float q=v3(vO*110.);n=bos(n,q*.0016,pr*.8);}
 else if(t==5.){vec3 r=normalize(vR),g=vG.w>1.5?normalize(vec3(vO.x,.05,vO.z)):normalize(vec3(vG.x*(vO.x<0.?-1.:1.),vG.yz));vec3 u=r-g*dot(r,g);float l=length(u),c=dot(r,g),fe=vG.w>.5&&vG.w<1.5?length(vec2(length(u.xz)*3.2,u.y)):l*1.55;float ir=step(0.,c)*smoothstep(.94,.86,l);b=mix(vec3(.02),b*(1.4-.9*l)*1.5,ir);b=mix(b,vec3(.004),step(0.,c)*smoothstep(.62,.54,fe));ro=.05;em+=vC.rgb*.06*(1.-uDay)*ir*step(.5,vG.w)*step(vG.w,1.5);}
 else if(t==7.&&pr>0.){float q=sin((vO.z*1.2+abs(vO.x)*.5+vO.y*.6)*210./max(.25,taille)*.5)*.5+.5;b*=mix(1.,.80+.36*q*v3(vO*60./max(.25,taille)*.4),pr);n=bos(n,q*.0012*taille,pr*.6);}
 #endif
 float wet=uWet*.55*(1.-uIn*inbox(vW,uInA,uInB));if(t<4.5||t>6.5){b*=1.-.42*wet*step(.4,ro);ro=mix(ro,.34,wet*.7);}if(t<2.5||t>6.5)b=mix(b,snowOn(b,vW,n.y-.18),.55);
 float nv=max(dot(n,v),0.),oc=vC.a,up=.35+.75*max(n.y*.55+.35,0.);vec3 l=lamps(vW+n*.2),am=amb(n)*1.7;vec3 c=b*(am+l*1.9*up)*oc;
 float gl=1.-ro,fz=.04+(gl*.9)*pow(1.-nv,5.);vec3 r=reflect(-v,n);c+=mix(sky(r),amb(r),smoothstep(.12,.6,ro))*fz*(1.-ro*.75)*oc+l*pow(max(dot(n,normalize(v+vec3(0.,1.,0.))),0.),exp2(1.5+8.*gl*gl))*(.02+.5*gl*gl*gl)*oc;if(uSunCol.r>.002){vec3 hv=normalize(v+uSunDir);c+=uSunCol*shad(vW,n)*pow(max(dot(n,hv),0.),exp2(2.+8.*gl*gl))*(.01+.45*gl*gl*gl)*oc;}
 if(t<.5||t==7.)c+=(amb(n)*1.0+l*.3)*(b+.03)*pow(1.-nv,3.)*.55*oc;
 float pu=.78+.22*sin(uT*1.7+vO.y*5./taille+vO.z*4./taille+se*30.),k=mix(1.15,.16,uDay);if(t==6.){em+=vC.rgb*vM.y*mix(2.6,.9,uDay)*step(.5,vM.y);}else if(vM.y>.02){vec3 g=normalize(vC.rgb+.02);em+=g*g*vM.y*vH.z*pu*k*1.7;}
 if(t==3.){float f=pow(1.-nv,1.6);c+=vC.rgb*f*(.22+.5*(1.-uDay));
 #ifdef VOILE
 A=clamp(.12+.62*f,0.,.86);c*=1.15;
 #endif
 }
 c+=em;gl_FragColor=vec4(fogged(c,vW),A);}`;

export async function chargeBetes(dit = () => { }, rate = () => { }) {
  const buf = await tente(async k => octets(await lire('./betes.png', n => dit(Math.min(1, n / POIDS_BETES)), k)), (k, e) => { console.warn("betes.png", k, e.message); rate(k); }), u8 = new Uint8Array(buf), hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl))), O = 4 + hl;
  const col = (k, n, sz, T) => { const [o, l] = H[k], out = new Uint8Array(l), a = u8.subarray(O + o, O + o + l); for (let b = 0; b < sz; b++) { const p = b * n; for (let i = 0; i < n; i++) out[i * sz + b] = a[p + i]; } return new T(out.buffer); }, I = col('I', H.i, 4, Uint32Array); { let a = 0; for (let i = 0; i < I.length; i++) { const z = I[i]; a += (z >>> 1) ^ -(z & 1); I[i] = a; } }
  return { H, at: { aG: [col('P', H.v, 8, Int16Array), 4], aN: [col('N', H.v, 4, Int8Array), 4], aC: [col('C', H.v, 4, Uint8Array), 4], aM: [col('M', H.v, 4, Uint8Array), 4], aB: [col('B', H.v, 4, Uint8Array), 4] }, I };
}
export function makeBetes({ H, at, I }, rafale = true) { // rafale : faux sans WEBGL_multi_draw, chaque modèle est alors dessiné à part
  const D = new Float32Array(TW * MAXB * 4), tO = new THREE.DataTexture(D, TW, MAXB, THREE.RGBAFormat, THREE.FloatType); tO.minFilter = tO.magFilter = THREE.NearestFilter; tO.needsUpdate = true; const U1 = { uOs: { value: tO } };
  const ix = new THREE.BufferAttribute(I, 1), AT = {}; for (const k in at) AT[k] = new THREE.BufferAttribute(at[k][0], at[k][1]);
  const M = [mat(VS, FS, { uniforms: U1 }), mat(VS, FS, { uniforms: U1, defines: { POIL: 1 } }), mat(VS, FS, { uniforms: U1, defines: { VOILE: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide })];
  const membre = (m, [a, c], n) => { const g = new THREE.InstancedBufferGeometry(); g.index = ix; for (const k in AT) g.setAttribute(k, AT[k]); for (const k of ['iP', 'iQ', 'iC']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setDrawRange(a, c); g.instanceCount = 0; const o = mesh(g, M[m]); o.n = 0; o.max = n; o.r = 3; return o; };
  const ESP = {}, listes = [[], [], []]; for (const k in H.b) { const h = H.b[k], E = makeEspece(k, h), gros = k === 'pigeon' ? 150 : 48; E.lod = h.lod.map(q => membre(0, q, gros)); E.eq = h.eq && membre(0, h.eq, 32); E.vo = h.vo && membre(2, h.vo, 32); { let m = 0; const [a, c] = h.lod[1], q = at.aM[0]; for (let i = a; i < a + c; i++) m = Math.max(m, q[I[i] * 4]); E.poil = m / 255 * .25; } if (E.poil > RAS) E.co = membre(1, h.lod[1], COQ * 4); for (const o of [...E.lod, E.eq, E.vo, E.co]) if (o) { o.r = h.h * 1.2; listes[M.indexOf(o.material)].push(o); } ESP[k] = E; }
  const o = new THREE.Group(), ou = (m, i) => { const a = m.geometry.attributes.iP.array; return [a[i * 4], a[i * 4 + 2], m.r]; }, LOT = rafale ? listes.map((L, i) => { const l = makeLot(L, ['iP', 'iQ', 'iC'], { ou, max: [640, 260, 60][i], loin: i ? 0 : 45, ombre: i ? 0 : 70 }); l.o.frustumCulled = false; if (i === 2) l.o.renderOrder = 3; o.add(l.o); return l; }) : (listes.forEach((L, i) => L.forEach(m => { m.visible = false; m.frustumCulled = false; if (i === 2) m.renderOrder = 3; o.add(m); })), []);
  let nb = 0, im = 0, poils = 0; const TOUS = listes.flat(), REST = new Float64Array(NBOS * 12);
  const instance = (m, x, y, z, h, r, t, la, w, c, ro) => { if (m.n >= m.max) return; const g = m.geometry.attributes, i = m.n++ * 4, a = g.iP.array, b = g.iQ.array, e = g.iC.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = h; b[i] = r; b[i + 1] = t; b[i + 2] = la; b[i + 3] = w; e[i] = c[0]; e[i + 1] = c[1]; e[i + 2] = c[2]; e[i + 3] = ro; };
  const api = { o, ESP, H, get n() { return nb; }, get poils() { return poils; },
    debut() { nb = poils = 0; im++; for (const m of TOUS) m.n = 0; },
    // a : { x, y, z, h, taille, s (hasard propre, 0 à 1), robe : numéro de teinte, eq, laine, lu, incl : matrice 3 × 3 (vitrelin sur un mur), et tout ce que lit pose() }
    montre(k, a) {
      const E = ESP[k]; if (!E || nb >= MAXB) return false; const T = a.taille || 1, dx = a.x - vue.x, dy = a.y - vue.y, dz = a.z - vue.z, d = Math.hypot(dx, dy, dz), u = d / (Math.sqrt(E.h * T) * vue.k), L = u < 11 ? 0 : u < 42 ? 1 : 2, c = TEINTES[k][(a.robe || 0) % TEINTES[k].length];
      if (!a.M || a.nM !== E.n) { a.M = new Float32Array(E.n * 12); a.nM = E.n; a.im = -9; } const pas = d < 45 ? 1 : d < 140 ? 2 : 4; if (im - a.im >= pas) { a.im = im; pose(E, a, REST); if (a.incl) incline(REST, E.n, a.incl); a.M.set(REST.subarray(0, E.n * 12)); }
      if (d < 45 && api.pas) { const A = appuis(E, a.v || 0); if (A && A.r * T > .013) api.pas(a, A.L, a.x, a.z, a.h, a.ph || 0, a.v || 0, T, A.r * T, A.sabot); } const r = nb++; let q = r * TW * 4; D[q] = E.ech / 32000; D[q + 1] = E.h; D[q + 2] = E.vol; D[q + 3] = E.droop; D[q + 4] = E.h; D[q + 5] = E.h < .7 ? 420 : E.h < 1 ? 300 : E.h < 2 ? 220 : E.h < 3 ? 110 : 60; D[q + 6] = a.lu ?? 1; D[q + 7] = 0; const g = REGARD[k] || [1, .05, .3, 0]; D[q + 8] = g[0]; D[q + 9] = g[1]; D[q + 10] = g[2]; D[q + 11] = g[3]; q += TETE * 4;
      for (let i = 0; i < E.n; i++) { const m = i * 12, N = a.M; D[q] = N[m]; D[q + 1] = N[m + 1]; D[q + 2] = N[m + 2]; D[q + 3] = N[m + 9]; D[q + 4] = N[m + 3]; D[q + 5] = N[m + 4]; D[q + 6] = N[m + 5]; D[q + 7] = N[m + 10]; D[q + 8] = N[m + 6]; D[q + 9] = N[m + 7]; D[q + 10] = N[m + 8]; D[q + 11] = N[m + 11]; q += 12; }
      const la = a.laine ?? 1, ro = c[3] + Math.min(.999, a.s || 0); instance(E.lod[L], a.x, a.y, a.z, a.h, r, T, la, 0, c, ro); if (a.eq && E.eq && d < 130 * Math.max(1, E.h) * T) instance(E.eq, a.x, a.y, a.z, a.h, r, T, la, 0, c, ro); if (E.vo) instance(E.vo, a.x, a.y, a.z, a.h, r, T, la, 0, c, ro);
      if (E.co && api.pelage && u < 11.5 && poils < 6 && E.poil * la > RAS) { poils++; const n = Math.round(COQ * (u < 6 ? 1 : .65)); for (let i = 1; i <= n; i++) instance(E.co, a.x, a.y, a.z, a.h, r, T, la, i / n, c, ro); } return true;
    },
    fin() { for (const m of TOUS) { m.geometry.instanceCount = m.n; if (!rafale) { m.visible = m.n > 0; if (m.n) for (const k of ['iP', 'iQ', 'iC']) m.geometry.attributes[k].needsUpdate = true; } } for (const l of LOT) l.fin(); if (nb) { tO.clearUpdateRanges?.(); tO.needsUpdate = true; } },
    pelage: true, LOT,
    // un point de l'animal dans le monde : le collier pour la laisse, l'anneau de la longe
    point(k, a, os, x, y, z, out) { const E = ESP[k], M = a.M; if (!M) return null; const i = E.id[os] * 12, T = a.taille || 1, X = M[i] * x + M[i + 1] * y + M[i + 2] * z + M[i + 9], Y = M[i + 3] * x + M[i + 4] * y + M[i + 5] * z + M[i + 10], Z = M[i + 6] * x + M[i + 7] * y + M[i + 8] * z + M[i + 11], c = Math.cos(a.h), s = Math.sin(a.h); out[0] = a.x + (X * c + Z * s) * T; out[1] = a.y + Y * T; out[2] = a.z + (-X * s + Z * c) * T; return out; } };
  return api;
}
const incline = (O, n, R) => { for (let i = 0; i < n; i++) { const k = i * 12, a = O.slice(k, k + 12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) O[k + r * 3 + c] = R[r * 3] * a[c] + R[r * 3 + 1] * a[3 + c] + R[r * 3 + 2] * a[6 + c]; O[k + 9 + r] = R[r * 3] * a[9] + R[r * 3 + 1] * a[10] + R[r * 3 + 2] * a[11]; } } };
