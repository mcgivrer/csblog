// Basse-Lumière — rendu three.js : matériaux, géométries instanciées, sol mouillé, ciel, pluie.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { bodyHi, BODY_VS } from './bodies.js';
import { MODELS, convert } from './fleet.js';
import { S } from './sky.js';
import { PARC, carrefourFerme, dansParc } from './quartiers.js';
import { VEND } from './objets.js';
import { SOL, SOL2, lieux } from './lieux.js';
import { voiesRendu } from './voies-rendu.js';
import { makeDrones } from './drones-rendu.js';
import { EMPRISE } from './voies.js';
import { makeChamp, makeBosquet, makeLot, decoupe, regarde } from './champ.js';
import { NSEG, CASE0, PITCH, N, P, H, PLAZA, SHOPS, BARS, light, linePos, rng } from './sim.js';

// Uniformes partagés par tous les matériaux
export const U = {
  uT: { value: 0 }, uDay: { value: 0 }, uRain: { value: 1 }, uWet: { value: 1 }, uFlick: { value: 1 }, uPow: { value: null }, uPark: { value: null }, uRf: { value: 1 }, uFog: { value: .0062 },
  ...S, uTilt: { value: new THREE.Vector3() }, uCab: { value: 0 }, uTur: { value: 0 }, uIn: { value: 0 }, uInA: { value: new THREE.Vector3() }, uInB: { value: new THREE.Vector3() }, uHo: { value: 0 }, uHoA: { value: new THREE.Vector3() }, uHoB: { value: new THREE.Vector3() }, uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
};
const COMMON = /* glsl */`
uniform float uT,uDay,uRain,uWet,uFlick,uFog,uLamp,uJour,uFlash,uSnow,uSnowF,uIce,uCold,uNoel; uniform sampler2D uPow,uSky;uniform vec4 uSeason;uniform vec3 uSkyB;uniform vec2 uWind;
uniform float uIn,uHo;uniform vec3 uInA,uInB,uHoA,uHoB;uniform vec4 uLp[4];uniform vec3 uLc[4];
float inbox(vec3 p,vec3 a,vec3 b){vec3 q=step(a,p)*step(p,b);return q.x*q.y*q.z;}
float hole(vec3 p){return uHo*inbox(p,uHoA,uHoB);}
const float P=${P}.;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float pw(vec2 p){vec2 q=p/(P*${N}.);if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;return texture2D(uPow,q).r;}
vec3 lampCol(float k){float r=h11(k*3.7+1.3);return r<.4?vec3(1.,.5,.16):r<.7?vec3(.2,.85,.9):r<.88?vec3(1.,.22,.42):vec3(.9,.85,.7);}
vec3 lampOne(vec3 p,float a,float b,float s){float r=floor(a/P+.5);float da=abs(a-r*P)-7.7,db=mod(b,32.)-16.,dy=p.y-6.4;float d2=da*da+db*db+dy*dy*.6;return lampCol(r+s)*(20./(d2+14.)+ .10/(1.+da*da*.02))*smoothstep(16.,6.,abs(da));}
vec3 room(vec3 p){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec3 d=p-uLp[i].xyz;s+=uLc[i]*(.07+uLp[i].w/(dot(d,d)+uLp[i].w));}return s*.62;}
// éclairage des voies rapides : un mât tous les 36 m, froid sur la rocade, ambre sur la traversée
vec3 voieL(vec3 p){vec2 c=p.xz-320.,a=abs(c);float r=max(a.x,a.y)-352.;vec3 s=vec3(0.);if(p.y>6.3&&p.y<12.&&abs(r)<10.){float t=mod(a.x>a.y?p.z:p.x,36.)-18.;s=vec3(.60,.86,1.)*(30./(t*t*.5+r*r*.45+24.));}else if(p.y>12.9&&abs(p.z-256.)<10.&&a.x<334.&&p.y>12.95+1.8*clamp((311.-a.x)/100.,0.,1.)){float t=mod(p.x,36.)-18.,q=p.z-256.;s=vec3(1.,.66,.34)*(30./(t*t*.5+q*q*.45+24.));}return s;}
vec3 lamps(vec3 p){if(uIn*inbox(p,uInA-.45,uInB+.45)>.5)return room(p);vec3 nq=vec3(p.x-288.,(p.y-3.)*.8,p.z-352.);return (lampOne(p,p.x,p.z,0.)+lampOne(p,p.z,p.x,40.))*pw(p.xz)*uLamp*smoothstep(26.,4.,p.y)+voieL(p)*uLamp*.62+(uNoel>0.?uNoel*vec3(1.,.60,.29)*.62*exp(-dot(nq,nq)*.0036):vec3(0.));}
vec2 skuv(vec3 d){return vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(max(d.y,0.)));}
vec3 sky(vec3 d){return textureLod(uSky,skuv(normalize(vec3(d.x,abs(d.y),d.z))),1.5).rgb;}
// Reflet de rue dans une vitre : le ciel, la silhouette des immeubles d'en face, quelques fenêtres et enseignes la nuit
vec3 ville(vec3 r,vec3 w){float az=atan(r.z,r.x)*9.55+(w.x+w.z)*.045,k=floor(az),h=.16+.62*h11(k*1.7+3.),e=r.y/max(.05,length(r.xz));vec3 s=textureLod(uSky,skuv(normalize(vec3(r.x,max(r.y,.02),r.z))),2.).rgb;float m=smoothstep(h+.012,h-.012,e),nu=1.-uDay;vec2 q=vec2(fract(az)*4.,e*13.),i=floor(q),f=fract(q);float wi=smoothstep(.16,.24,f.x)*smoothstep(.84,.76,f.x)*smoothstep(.2,.3,f.y)*smoothstep(.8,.7,f.y),on=step(.80,h21(i+k*13.));vec3 b=mix(vec3(.018,.024,.032),s*.34+vec3(.05,.055,.06)*uDay,.75)*(1.-.35*wi)+wi*on*nu*mix(vec3(1.,.66,.32),vec3(.35,.8,1.),step(.75,h11(k*3.1)))*.34;b+=nu*smoothstep(.06,0.,abs(fract(az)-.5))*step(.72,h11(k*7.3))*step(e,h*.8)*mix(vec3(1.,.12,.42),vec3(.08,.85,1.),step(.5,h11(k*5.7)))*.55;return mix(s,b,m)*smoothstep(-.35,.05,e);}
// lumière ambiante : lueur de la ville la nuit, ciel réel le jour
vec3 amb(vec3 n){vec3 g=vec3(.030,.042,.055)*(.65+.35*n.y)+vec3(.10,.055,.04)*max(0.,dot(n,normalize(vec3(.55,.35,-.6))))*.8+vec3(.05,.016,.022)*max(0.,-n.y+.4);vec3 k=textureLod(uSky,skuv(normalize(n+vec3(0.,.75,0.))),6.).rgb;k=mix(k,vec3(dot(k,vec3(.3,.55,.15))),.42);return g*(1.-uDay*.95)+k*(.66+.34*n.y)*2.5+uSkyB*(.75-.35*n.y)+vec3(.5,.58,.95)*uFlash*.35;}
float inr(vec3 p){return uIn*inbox(p,uInA-.02,uInB+.02);}
float ao(vec3 p){return mix(mix(1.,mix(.46,1.,smoothstep(-2.,46.,p.y)),uDay),.10+.12*(1.-uDay),inr(p));}
vec3 fogged(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);float f=1.-exp(-pow(d*uFog,1.35));f*=mix(1.,.62,smoothstep(40.,190.,w.y));f*=1.-inr(w);return mix(c,textureLod(uSky,skuv(normalize(vec3(v.x,max(v.y,0.)*.35+d*.02,v.z))),4.).rgb*mix(1.,mix(.32,.8,uDay),smoothstep(.08,.6,-v.y/d)),clamp(f,0.,1.));}
`;
const FRAG = /* glsl */`uniform sampler2D uShM;uniform mat4 uShV;uniform float uShP;uniform vec3 uSunDir,uSunCol;
float shad(vec3 p,vec3 n){vec4 q=uShV*vec4(p+n*.16+uSunDir*.05,1.);vec3 s=q.xyz*.5+.5;vec2 e=abs(s.xy-.5);float ed=smoothstep(.495,.45,max(e.x,e.y));if(ed<=0.)return .7;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,v=0.;for(int i=0;i<7;i++){float r=sqrt((float(i)+.5)/7.)*.00115,t=float(i)*2.4+a;v+=step(s.z-.00035,texture2D(uShM,s.xy+vec2(cos(t),sin(t))*r).r);}return mix(.7,v/7.,ed);}
vec3 sunl(vec3 p,vec3 n){float k=max(dot(n,uSunDir),0.);if(k<=0.||uSunCol.r<.002)return vec3(0.);return uSunCol*k*shad(p,n)*.62;}
vec3 snowOn(vec3 b,vec3 p,float up){float k=smoothstep(.35,.75,up)*smoothstep(.05,.6,uSnow*(1.25-.5*vn(p.xz*1.7))*(1.-inr(p)));return mix(b,vec3(.72,.76,.82),k);}
`;
const lit = fs => { const h = fs.includes('hole(vW)'); fs = fs.replace(/amb\((\w+|vec3\(0,1,0\)|vec3\(0\.?,1\.?,0\.?\))\)\*(\(2\.-ins\)|[\d.]+)/g, '(amb($1)*$2*ao(vW)+sunl(vW,$1))'); return fs.includes('uShP>') ? fs : fs.replace('void main(){', `void main(){if(uShP>.5){${h ? 'if(hole(vW)>.5)discard;' : ''}gl_FragColor=vec4(0.);return;}`); };
export const mat = (vs, fs, o = {}) => { const { uniforms, ...q } = o; return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vs, fragmentShader: COMMON + FRAG + lit(fs), ...q }); };
const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
export const inst = (geo, attrs, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k in attrs) { const [s, a, dyn] = attrs[k], b = new THREE.InstancedBufferAttribute(a, s); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = count; return g; };
export const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
export const ROT = 'vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}';

// --- Immeubles : volumes instanciés, fenêtres procédurales pilotées par l'occupation réelle
function buildings(city) {
  const R = rng(city.seed + 5), L = [], own = [], roof = [];
  const push = (x, y, z, w, h, d, b, style, id) => { L.push([x, y, z, w, h, d, b.seed ?? R(), style]); own.push(id); };
  for (const b of city.B) {
    if (b.type === PARC) continue; if (b.maison) { push(b.x, 0, b.z, b.w, b.h, b.d, b, .3, b.id); continue; } const s = b.type; let y = 0, w = b.w, d = b.d, h = b.h; const tiers = h > 60 ? 3 : h > 26 && b.seed > .4 ? 2 : 1;
    for (let k = 0; k < tiers; k++) { const th = tiers === 1 ? h : k === tiers - 1 ? h - y : (h * (k ? .3 : .42)); push(b.x, y, b.z, w, th, d, b, s, b.id); y += th; if (k < tiers - 1) { w *= .74 + R() * .16; d *= .74 + R() * .16; } }
    if (s === 4) for (let k = 0; k < 2; k++) roof.push([b.x + (k - .5) * w * .45, h, b.z + (R() - .5) * d * .5, 2.6, 9 + R() * 12, 2.6, .10, .10, .11, 0], [b.x + (k - .5) * w * .45, h + 8.6, b.z, .1, .1, .1, 0, 0, 0, 0]);
    for (let k = 0; k < 4; k++) roof.push([b.x + (R() - .5) * w * .7, h, b.z + (R() - .5) * d * .7, 1.5 + R() * 3, 1 + R() * 2.6, 1.5 + R() * 3, .06, .07, .08, 0]);
    if (h > 40) roof.push([b.x, h, b.z, .35, 9 + h * .1, .35, .08, .08, .09, 0], [b.x, h + 9 + h * .1, b.z, .8, .8, .8, 1, .08, .05, 3]);
  }
  const E = N * P; // couronne d'immeubles lointains, simple décor
  for (let k = 0; k < 230; k++) { const a = k / 230 * 4, s = a | 0, f = (a - s) * (E + 160) - 80, o = 30 + (k % 3) * 62 + R() * 20, at = o => [[f, -o], [E + o, f], [f, E + o], [-o, f]][s], w = 30 + R() * 22, h = 30 + R() * 130 * (.4 + (k % 3) * .3), d = 30 + R() * 22, gene = ([x, z]) => { for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (EMPRISE(x + a * w / 4, z + b * d / 4, 4)) return true; return false; }; let p = o; while (p < 260 && gene(at(p))) p += 5; const [x, z] = at(p); push(x, 0, z, w, h, d, { seed: R() }, R() < .5 ? 0 : 1, -1); }
  const n = L.length, A = new Float32Array(n * 4), S = new Float32Array(n * 4), lit = new Float32Array(n).fill(.4), dmg = new Float32Array(n * 4); L.forEach((q, i) => { A.set([q[0], q[1], q[2], q[6]], i * 4); S.set([q[3], q[4], q[5], q[7]], i * 4); });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), g = inst(box, { aP: [4, A], aS: [4, S], aLit: [1, lit, true], aD: [4, dmg, true] }, n);
  const m = mat(`attribute vec4 aP,aS,aD;attribute float aLit;varying vec3 vW,vN;varying vec2 vF;flat varying vec4 vI;flat varying float vL,vB,vTop;flat varying vec2 vD;
  void main(){vec3 w=position*aS.xyz+aP.xyz;vW=w;vD=aD.xy;if(aD.z>9e3){gl_Position=vec4(0.,0.,-2.,1.);return;}if(aD.z>0.){float k=aD.z/aD.w;w.x+=w.y*k*.16*sin(aP.w*77.)+k*.9*sin(uT*31.);w.z+=w.y*k*.16*cos(aP.w*77.)+k*.7*sin(uT*37.);w.y-=aD.z;}vN=normal;vL=aLit;vB=aP.y;vTop=aP.y+aS.y;vF=abs(normal.x)>.5?vec2((position.z+.5)*aS.z,aS.z):vec2((position.x+.5)*aS.x,aS.x);vI=vec4(aP.w,aS.w,normal.x*2.+normal.z*3.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  `varying vec3 vW,vN;varying vec2 vF;flat varying vec4 vI;flat varying float vL,vB,vTop;flat varying vec2 vD;
  void main(){if(hole(vW)>.5)discard;float sd=vI.x,ty=vI.y,on=pw(vW.xz-vN.xz*3.);vec3 n=normalize(vN),em=vec3(0.);
   vec3 base=mix(vec3(.10,.115,.13),vec3(.17,.135,.115),h11(sd*91.));if(ty>3.5)base=vec3(.13,.115,.10);if(ty>.5&&ty<1.5)base=vec3(.05,.065,.08);
   vec3 vd=normalize(vW-cameraPosition);float dn=max(-dot(vd,n),.06),tg=abs(n.x)>.5?vd.z:vd.x,vdist=length(vW-cameraPosition),nr=smoothstep(55.,18.,vdist);
   float wt=floor(h11(sd*23.)*3.),ru=vF.x,rv=vW.y;base*=.62+.55*vn(vec2(ru*1.1+sd*30.,rv*.10))+.18*vn(vec2(ru,rv)*2.7);
   bool mais=ty>.2&&ty<.4;if(mais){float k=h11(sd*57.)*4.;base=(k<1.?vec3(.34,.30,.24):k<2.?vec3(.24,.29,.30):k<3.?vec3(.33,.24,.17):vec3(.38,.37,.34))*(.82+.25*vn(vec2(ru*.8+sd*9.,rv*.4)));base*=mix(.62,1.,smoothstep(.0,.55,rv));wt=9.;}
   vec3 tn=abs(n.x)>.5?vec3(0,0,1):vec3(1,0,0),nn=n;
   if(ty<.5||(ty>1.5&&ty<3.5)){if(wt<.5){vec2 q=vec2(ru/.42+step(.5,fract(rv/.42))*.5,rv/.21),f0=fract(q);float mo=smoothstep(.0,.07,f0.x)*smoothstep(.0,.13,f0.y);base*=mix(1.,mix(.55,.80+.4*h21(floor(q)),mo),nr);nn=normalize(n+tn*(1.-smoothstep(.0,.12,f0.x))*.5*nr);}
    else if(wt<1.5){vec2 f0=fract(vec2(ru/2.1,rv/1.65));base*=mix(1.,mix(.45,1.,smoothstep(.0,.014,min(f0.x,f0.y))),nr);vec2 bt=abs(f0-.5);base*=1.-.5*nr*step(length((bt-.44)*vec2(2.1,1.65)),.03);}
    else if(wt<3.){float w0=sin(ru*21.);nn=normalize(n+tn*w0*.55*nr);base*=mix(1.,.82+.18*w0,nr);base=mix(base,vec3(.16,.07,.035),nr*.5*smoothstep(.55,.8,vn(vec2(ru*.9,rv*.25)+sd*50.)));}}
   if(ty>3.5){float w0=sin(ru*14.);nn=normalize(n+tn*w0*.5*nr);base=mix(base,vec3(.17,.075,.035),.55*smoothstep(.5,.8,vn(vec2(ru*.7,rv*.2)+sd*50.)));}
   if(n.y>.5){base*=.5;base=snowOn(base,vW,1.);}
   else{float cw=ty>3.5?5.5:ty>.5&&ty<1.5?1.7+h11(sd*7.)*1.2:2.6+h11(sd*7.)*1.4,ch=ty>3.5?6.:3.3;
    float cols=max(1.,floor((vF.y-1.2)/cw));cw=(vF.y-1.2)/cols;vec2 g=vec2((vF.x-.6)/cw,(vW.y-4.6)/ch),c=floor(g),f=fract(g);
    float in0=step(0.,g.x)*step(g.x,cols)*step(0.,g.y)*step(vW.y,vTop-1.);
    vec2 px=fwidth(g);float hw=ty<.5?.30:ty<1.5?.44:.36,hh=ty<1.5&&ty>.5?.40:.30;
    vec2 e=smoothstep(vec2(hw,hh)+px*.8,vec2(hw,hh)-px*.8,abs(f-.5));float win=e.x*e.y,far=smoothstep(.5,1.4,max(px.x,px.y));win=mix(win,4.*hw*hh,far)*in0;
    float r=h21(c+vec2(sd*531.,vI.z*17.)),fl=h21(vec2(c.y,sd*77.));
    // allumage = présence réelle (vL) × besoin de lumière (uJour : 0 nuit, 1 plein jour clair), avec un seuil propre à chaque fenêtre.
    // Une pièce sur quatre change d'état de temps en temps, chacune à son heure ; bureaux vides : un étage en ménage ; veilleuses des étages techniques et des escaliers.
    float lit=0.,ve=0.;if(win>0.){float bu=ty>3.5||(ty>.5&&ty<1.5)?1.:0.,h0=fract(r*97.),tb=mix(.86,.95,bu),tj=mix(.16,tb,h0),mg=bu*smoothstep(.30,.10,vL),k=h11(bu>.5?c.y*1.7+sd*61.:sd*67.+vI.z*3.);
     if(fract(r*31.)>.75)r=fract(r*57.+mod(floor(uT/120.+h0),30.)*.618);
     lit=max(smoothstep(r-.02,r+.02,vL*mix(1.,.55+fl*.9,.6)),mg*step(h0,.82)*step(.94,h21(vec2(c.y+mod(floor(uT/240.+fl+c.x/cols*.15),15.)*3.7,sd*113.))));
     ve=mais?0.:step(lit,.4)*(bu>.5?step(.93,k):step(abs(c.x-floor(k*cols)),.1));
     lit=mix(max(lit,.17*ve)*(1.-smoothstep(tj-.04,tj+.04,uJour)),(vL+mg*.06)*clamp((tb-uJour)/(tb-.16),0.,1.),far);}
    float hue=h21(c*1.7+sd*99.);vec3 wc=hue<.5?vec3(1.,.62,.28):hue<.72?vec3(1.,.82,.58):hue<.92?vec3(.45,.85,.95):vec3(1.,.25,.5);if(ty>.5&&ty<1.5)wc=mix(sd>.5?vec3(.35,.80,.95):vec3(1.,.70,.40),wc,.3);wc=mix(wc,vec3(.52,.78,.70),ve);vec3 dj=vec3(0.);
    float inner=.55+.45*smoothstep(.1,.9,f.y)-.35*step(.5,h21(c+3.))*smoothstep(.12,.0,abs(f.x-.3-.4*r));
    if(nr>.01&&win>.01){ // pièce en trompe-l'œil derrière chaque fenêtre
     float q1=h21(c+vec2(5.,sd*61.)),q2=h21(c+vec2(11.,sd*19.)),D=ty>.5&&ty<1.5?5.5:3.4;vec3 o3=vec3(f.x*cw,f.y*ch,0.),d3=vec3(tg,vd.y,dn);d3+=step(abs(d3),vec3(1e-3))*1e-3;
     vec3 t3=vec3(((d3.x>0.?cw:0.)-o3.x)/d3.x,((d3.y>0.?ch:0.)-o3.y)/d3.y,D/d3.z);float tt=min(t3.x,min(t3.y,t3.z));vec3 hp=o3+d3*tt;vec3 wall=mix(vec3(.72,.62,.5),vec3(.45,.58,.6),step(.55,q1));float lum;
     if(tt==t3.z){lum=.62;vec2 a0=abs(hp.xy-vec2(cw*(.3+.4*q2),1.75));lum*=1.-.55*step(max(a0.x/.42,a0.y/.30),1.);lum*=hp.y<.95&&abs(hp.x-cw*(1.-q1))<.8?.32:1.;lum+=.5*step(.86,q2)*step(abs(hp.y-1.5),.4)*step(abs(hp.x-cw*.5),.6);}
     else if(tt==t3.y)lum=d3.y>0.?.75+2.2*step(length(hp.xz-vec2(cw*.5,D*.5)),.35):.26;else lum=.42+.12*step(.5,fract(hp.z*1.2));
     vec2 mp=(o3+d3*(1.3/d3.z)).xy;float mx=cw*(.25+.5*q2),mn=step(q1,.34)*max(step(length((mp-vec2(mx,1.62))*vec2(1.,.85)),.13),step(abs(mp.x-mx),.23-.05*smoothstep(1.,1.5,mp.y))*step(mp.y,1.47));lum*=1.-.85*mn;
     vec3 rc=wall*lum*1.5;float bl=step(.72,q2)*step(q2,.9),cu=step(.9,q1);rc=mix(rc,vec3(.8,.72,.6)*(.30+.45*smoothstep(.2,.8,abs(fract(f.y*ch*7.)-.5)*2.)),bl*step(q1*.9,f.y));rc=mix(rc,vec3(.75,.5,.42)*(.42+.22*sin(f.x*46.)),cu*step(.16+.2*q2,abs(f.x-.5)));
     dj=rc*nr*uJour*(.035+.13*max(bl*step(q1*.9,f.y),cu*step(.16+.2*q2,abs(f.x-.5))));inner=mix(inner,1.,nr);wc=mix(wc,wc*rc*1.35,nr);}
    vec2 fr0=abs(f-.5)-vec2(hw,hh);float frm=(smoothstep(.055,.045,abs(fr0.x-.02)*cw/1.8)*step(fr0.y,.04)+smoothstep(.055,.045,abs(fr0.y-.02)*ch/1.8)*step(fr0.x,.04))*step(max(fr0.x,fr0.y),.05)*in0*nr;frm=max(frm,win*nr*(step(abs(f.x-.5),.012*3./cw)+(ty<.5?step(abs(f.y-.56),.010):0.)));
    win*=1.-min(frm,1.);em=vec3(0.)+wc*win*lit*inner*on*(.35+1.5*r*r)*(1.-uDay*.62);base=mix(base,vec3(.05,.055,.06),min(frm,1.)*.85);base=mix(base,vec3(.012,.016,.020)+dj,win*(1.-lit*.6));if(win>0.){vec3 rv=reflect(vd,n);float fr=.10+.75*pow(clamp(1.-dn,0.,1.),3.);vec3 sk=min(sky(rv),vec3(1.4));em+=sk*fr*win*(1.-lit*.35*(1.-uDay))*mix(.55,1.,step(.5,ty)*step(ty,1.5))+uSunCol*pow(max(dot(rv,uSunDir),0.),260.)*win*1.2;}
    base*=1.-.35*smoothstep(.06,.0,abs(f.y-.02))*in0*(1.-far);
    if(vB<.5&&vW.y<4.4){ // rez-de-chaussée
     float shop=step(1.5,ty)*step(ty,3.5),gx=fract(vF.x/4.2),fr=smoothstep(.0,.03,gx-.05)*smoothstep(.0,.03,.95-gx)*smoothstep(.5,.6,vW.y)*smoothstep(3.7,3.6,vW.y);
     vec3 sc=ty>2.5?(sd>.5?vec3(1.,.16,.42):vec3(.36,.28,1.)):(sd>.5?vec3(1.,.66,.3):vec3(.55,.95,.85));
     // intérieur en trompe-l'œil : on prolonge le regard jusqu'au mur du fond, 3 m derrière la vitre
     vec2 bk=vec2(vF.x+tg/dn*3.,vW.y+vd.y/dn*3.);float flr=step(bk.y,.3),cei=step(3.7,bk.y);
     vec2 sh=vec2(floor(bk.x*2.4),floor(bk.y*1.7));float it=h21(sh+sd*9.),lip=step(.16,fract(bk.y*1.7)),px2=fract(bk.x*2.4);
     float shelf=(.10+.62*it*it*lip*step(.12,px2)*step(px2,.88)*(.6+.4*step(.3,h21(sh*1.3))))*(1.-flr)*(1.-cei)+flr*.16+cei*(.12+1.6*step(.8,fract(bk.x*.24+.4)));
     if(ty>2.5){vec2 q=vec2(bk.x/2.6,bk.y);float tb=abs(fract(q.x)-.5),id=h11(floor(q.x)+sd*37.);it=0.;shelf=(.10+.30*smoothstep(3.6,.4,bk.y)+1.5*smoothstep(.030,.012,tb)*step(.9,bk.y)*step(bk.y,3.1)*step(.35,id)+.5*step(abs(bk.y-1.05),.05))*(1.-flr)*(1.-cei)+flr*.14+cei*.10;}
     vec2 cu=vec2(vF.x+tg/dn*1.3,vW.y+vd.y/dn*1.3);float cw2=fract(cu.x/2.1+sd*5.)-.5,cid=h21(vec2(floor(cu.x/2.1+sd*5.),sd*31.));float man=step(cid,.25+vL*.8)*max(step(length(vec2(cw2*2.1,(cu.y-1.62)*.9)),.14),step(abs(cw2*2.1),.24)*step(cu.y,1.42));shelf*=1.-man*.88;shelf+=.10*smoothstep(1.4,.5,vW.y)+.06;
     sc=mix(sc,mix(vec3(1.,.35,.2),vec3(.3,.75,.6),step(.8,it)),step(.55,it)*.55*(1.-man));em+=sc*fr*shop*shelf*on*1.5*(1.-.72*uDay);base=mix(base,vec3(.045),shop*.7);if(fr*shop>.01&&far<.95){float fz=pow(clamp(1.-dn,0.,1.),3.),kr=mix(.20,.34,uDay)+.60*fz;em=mix(em,ville(reflect(vd,n),vW),kr*fr*shop*(1.-far));}base*=mix(.75+.25*step(.12,fract(vW.y*1.3)),1.,shop);}
    float ed=min(vF.x,vF.y-vF.x);vec3 nc=h11(sd*41.)<.45?vec3(.1,.9,1.):h11(sd*41.)<.75?vec3(1.,.13,.38):vec3(1.,.5,.1);
    if(!mais){if(sd>.62&&vW.y>4.6)em+=nc*smoothstep(.26,.10,ed)*on*2.6*(1.-uDay*.6);
    if(sd<.3&&ty<3.5)em+=nc*smoothstep(.16,.06,abs(mod(vW.y-4.4,ch*7.)-.2))*on*2.4*(1.-uDay*.6);
    em+=nc*smoothstep(.8,.0,vTop-vW.y)*step(.45,h11(sd*13.))*on*1.6*(1.-uDay*.6);}
   }
   if(vD.x>.004||vD.y>.004){ // façade touchée : suie, vitres soufflées, fissures, fenêtres en feu
    float so=vn(vec2(vF.x*.19+sd*9.,vW.y*.10))*.62+vn(vec2(vF.x*.9,vW.y*.38)+sd*31.)*.38;so=smoothstep(.92-vD.x*.95,1.15-vD.x*.72,so);
    vec2 gw=vec2(vF.x/2.9,(vW.y-4.6)/3.3),cw=floor(gw),fw=fract(gw);float h1=h21(cw+vec2(sd*37.,vI.z)),h2=h21(cw.yx+vec2(vI.z*3.,sd*61.)),up=step(n.y,.5);
    em*=1.-max(so*.92,step(h1,vD.x*1.15)*up);base*=1.-.9*so;float cr=abs(vn(vec2(vF.x*.55,vW.y*.42)+sd*17.)-.5)+.03*vn(vW.xy*6.+vW.zz);base*=1.-.75*smoothstep(.020,.006,cr)*smoothstep(.12,.4,vD.x)*up;
    float fl=vn(vec2(vF.x*1.3,vW.y*.9-uT*2.7))*.65+vn(vec2(vF.x*3.1+5.,vW.y*2.2-uT*4.6))*.35,box=smoothstep(.12,.2,fw.x)*smoothstep(.88,.8,fw.x)*smoothstep(.12,.2,fw.y)*smoothstep(.95,.7,fw.y);
    float on2=step(h2,vD.y*.55)*up*step(4.6,vW.y);em+=on2*(box*mix(vec3(1.,.13,.01),vec3(1.,.56,.14),smoothstep(.42,.75,fl))*(.08+2.4*fl*fl*fl)*(1.-.45*fw.y)*1.5)+vec3(1.,.22,.03)*.035*vD.y*(.5+fl)*up;
    float hl=step(h21(cw+vec2(sd*37.,vI.z)-vec2(0.,1.)),vD.x*1.15);base*=1.-.75*hl*up*smoothstep(1.,.0,fw.y)*smoothstep(.5,.2,abs(fw.x-.5));}
   vec3 c=base*(amb(nn)*1.5+lamps(vW+nn*1.4)*1.15)+em+base*vec3(.5,.16,.12)*smoothstep(60.,0.,vW.y)*.12*(1.-uDay);
   gl_FragColor=vec4(fogged(c,vW),1.);}`);
  const o = mesh(g, m); const par = city.B.map(() => []); own.forEach((id, i) => { if (id >= 0) par[id].push(i); }); o.userData = { own, lit: g.attributes.aLit, dm: g.attributes.aD, par }; return { o, roof };
}

// --- Nuage de boîtes : mobilier urbain, rails, quais, portes
// Ombrage commun aux boîtes et aux rubans : couleur vC.rgb, éclairement propre vC.a
export const FS_BOITE = pierce => `varying vec3 vW,vN;varying vec4 vC;void main(){${pierce ? 'if(hole(vW)>.5)discard;' : ''}vec3 n=normalize(vN);float e=vC.a;vec3 B=snowOn(vC.rgb,vW,n.y*step(e,.4));if(e>2.2&&e<2.5)e*=uLamp;vec3 rv=vec3(0.);if(e<-.1){float t=-e-1.;e=2.4*step(0.,t)*(1.-smoothstep(t-.04,t+.04,uJour));float o=1.-min(e,1.);B=mix(B,vec3(.012,.016,.020),o);vec3 vd=normalize(vW-cameraPosition);rv=min(ville(reflect(vd,n),vW),vec3(1.4))*(.26+.6*pow(1.-abs(dot(vd,n)),3.))*o;}vec3 c=rv+B*(amb(n)*1.6+lamps(vW+n*.3)*1.2)*(1.-min(e,1.))+vC.rgb*e*pw(vW.xz)*(e>2.5?.35+.65*step(.5,fract(uT*.6+h21(floor(vW.xz/9.)))):1.);gl_FragColor=vec4(fogged(c,vW),1.);}`;
export function boxes(list, geo, pierce = true) {
  const n = list.length, A = new Float32Array(n * 3), S = new Float32Array(n * 3), C = new Float32Array(n * 4); list.forEach((q, i) => { A.set(q.slice(0, 3), i * 3); S.set(q.slice(3, 6), i * 3); C.set(q.slice(6, 10), i * 4); });
  const o = mesh(inst(geo || new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), { aP: [3, A], aS: [3, S], aC: [4, C] }, n), mat(`attribute vec3 aP,aS;attribute vec4 aC;varying vec3 vW,vN;varying vec4 vC;void main(){vW=position*aS+aP;vN=normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    FS_BOITE(pierce))); o.userData.fixe = !geo && pierce; return o;
}
// Toutes les boîtes fixes de la ville dans un seul appel : voir champ.js
export function champDe(scene) {
  const L = scene.children.filter(o => o.userData.fixe); for (const o of L) scene.remove(o); const c = makeChamp(L, { geo: () => { const b = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); return g; },
    mat: mat(`attribute vec4 aP,aS,aC;varying vec3 vW,vN;varying vec4 vC;varying float vB;${ROT}void main(){vec3 p=position*aS.xyz,n=normal;if(abs(aP.w)>.0001){p=ry(p,aP.w);n=ry(n,aP.w);}vW=p+aP.xyz;vN=n;vC=aC;vB=aS.w;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, FS_BOITE(true).replace('varying vec4 vC;', 'varying vec4 vC;varying float vB;').replace('snowOn(vC.rgb,vW', 'snowOn(vC.rgb*mix(1.,.82+.3*vn(vW.xz*5.+vW.y*7.),vB),vW')) }); scene.add(c.o); return c;
}
export const SEGS = []; // encombrement des rubans, par tronçons de 4 m au plus : [x, bas, haut, z, cap, largeur, longueur]
// Rubans : sections rectangulaires continues le long d'un tracé. q = { pts: [[x, y, z]…], w, h, dy, off, c: [r, g, b, e], ferme } ; dy : bas de la section, off : décalage à droite
export function rubans(list, pierce = true) {
  const P_ = [], N_ = [], C_ = [], quad = (a, b, c, d, n, k) => { for (const v of [a, b, c, a, c, d]) P_.push(...v); for (let i = 0; i < 6; i++) { N_.push(...n); C_.push(...k); } };
  for (const { pts, w, h, dy = 0, off = 0, c, ferme } of list) { const n = pts.length, S = pts.map((p, i) => { const a = pts[i ? i - 1 : ferme ? n - 2 : 0], b = pts[i < n - 1 ? i + 1 : ferme ? 1 : n - 1], u = [p[0] - a[0], p[2] - a[2]], v = [b[0] - p[0], b[2] - p[2]], lu = Math.hypot(...u), lv = Math.hypot(...v), t = [(lu ? u[0] / lu : 0) + (lv ? v[0] / lv : 0), (lu ? u[1] / lu : 0) + (lv ? v[1] / lv : 0)], l = Math.hypot(...t) || 1, m = 2 / Math.max(.6, lu && lv ? l : 2), r = [-t[1] / l * m, t[0] / l * m], f = o => [p[0] + r[0] * o, p[2] + r[1] * o], [x0, z0] = f(off - w / 2), [x1, z1] = f(off + w / 2), y = p[1] + dy; return [[x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], [r[0] / m, 0, r[1] / m]]; });
    for (let i = 1; i < n; i++) { const p = [0, 1].map(k => [(S[i - k][0][0] + S[i - k][1][0]) / 2, S[i - k][0][1], (S[i - k][0][2] + S[i - k][1][2]) / 2]).reverse(), l = Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]), m = Math.max(1, Math.ceil(l / 4)), cap = Math.atan2(p[1][0] - p[0][0], p[1][2] - p[0][2]); for (let k = 0; k < m; k++) { const f = q => p[0][q] + (p[1][q] - p[0][q]) * (k + .5) / m, d = Math.abs(p[1][1] - p[0][1]) / m / 2; SEGS.push([f(0), f(1) - d, f(1) + d + h, f(2), cap, w, l / m]); } }
    for (let i = 1; i < n; i++) { const a = S[i - 1], b = S[i], g = a[4]; quad(a[3], a[2], b[2], b[3], [0, 1, 0], c); quad(a[0], b[0], b[1], a[1], [0, -1, 0], c); quad(a[1], b[1], b[2], a[2], g, c); quad(a[0], a[3], b[3], b[0], [-g[0], 0, -g[2]], c); } if (!ferme) for (const [s, d] of [[S[0], -1], [S[n - 1], 1]]) quad(s[0], s[1], s[2], s[3], [-s[4][2] * -d, 0, s[4][0] * -d], c); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N_, 3)); G.setAttribute('aC', new THREE.Float32BufferAttribute(C_, 4));
  return mesh(G, mat('attribute vec4 aC;varying vec3 vW,vN;varying vec4 vC;void main(){vW=position;vN=normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', FS_BOITE(pierce), { side: THREE.DoubleSide }));
}

// --- Enseignes
export const ENSEIGNES = []; // noms propres aux boutiques de biens, aux écoles et aux parcs, dans un second atlas
function signAtlas(noms) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = '"Saira Condensed","Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif', all = noms || [...SHOPS, ...BARS];
  all.forEach((s, i) => { const x = i % 4 * 256, y = (i >> 2) * 128; g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.75)'; if (i % 3) g.strokeRect(x + 12, y + 16, 232, 96); g.fillStyle = '#fff'; let z = 58; do g.font = `700 ${z--}px ${F}`; while (g.measureText(s).width > 208); g.fillText(s, x + 128, y + 67); });
  ['酒場', '薬局', '電脳', '夜市', '未来', '中古', '温泉', '質屋', 'HOTEL', 'OUVERT', 'BAR', 'CRÉDIT', 'IMPLANTS', '24 H', 'SOUPE', 'BAINS'].forEach((s, i) => { const x = 1024 + i % 8 * 128, y = (i >> 3) * 512, k = [...s.replace(' ', '')], z = Math.min(104, 440 / k.length); g.font = `700 ${z}px ${F}`; g.fillStyle = '#fff'; k.forEach((ch, q) => g.fillText(ch, x + 64, y + 256 + (q - (k.length - 1) / 2) * z * .98)); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.7)'; g.strokeRect(x + 10, y + 14, 108, 484); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export const NEON = [[1, .16, .4], [.1, .9, 1], [1, .55, .12], [.35, 1, .55], [.62, .4, 1], [1, .9, .6]];
function signs(city) {
  const R = rng(city.seed + 9), L = [], L2 = [], OUT = [[0, -1, Math.PI], [0, 1, 0], [-1, 0, -Math.PI / 2], [1, 0, Math.PI / 2]], num = n => { let i = ENSEIGNES.indexOf(n); if (i < 0) i = ENSEIGNES.push(n) - 1; return i; };
  for (const b of city.B) {
    if (b.sub === 'noel') continue; if (b.type === PARC) { const [nx, nz, a] = OUT[b.door.side]; for (const s of [-1, 1]) L2.push([b.door.x - nx * (1.9 - s * .16), 3.95, b.door.z - nz * (1.9 - s * .16), a + (s < 0 ? Math.PI : 0), 5, 2.5, num(b.name), 0, .35, 1, .55]); continue; } if (b.maison) continue;
    if (VEND[b.sub] || b.sub === 'ecole') { const [nx, nz, a] = OUT[b.door.side], fw = b.door.side < 2 ? b.w : b.d, fx = b.x + nx * b.w / 2, fz = b.z + nz * b.d / 2, w = Math.min(fw * .8, 10), c = { epicerie: [.45, 1, .35], pharmacie: [.2, 1, .5], mode: [1, .4, .75], bagages: [1, .62, .2], librairie: [1, .85, .5], jeux: [.45, .6, 1], ecole: [1, .75, .3] }[b.sub]; L2.push([fx + nx * .35, 5.6, fz + nz * .35, a, w, w / 2, num(b.name), 0, ...c]); if (b.sub === 'ecole') continue; }
    const [nx, nz, a] = OUT[b.door.side], fw = b.door.side < 2 ? b.w : b.d, fx = b.x + nx * b.w / 2, fz = b.z + nz * b.d / 2, tx = Math.abs(nz), tz = Math.abs(nx), col = NEON[b.seed * 60 % 6 | 0];
    if ((b.type === 2 || b.type === 3) && !VEND[b.sub]) {
      const i = b.type === 2 ? SHOPS.indexOf(b.name) : 16 + BARS.indexOf(b.name), w = Math.min(fw * .8, 9.5); L.push([fx + nx * .35, 5.6, fz + nz * .35, a, w, w / 2, i, 0, ...col]);
    }
    if (b.sub === 'cine' || b.sub === 'theatre') for (const s of [-1, 1]) L.push([fx + nx * .19 + tx * s * 4.6, 1.83, fz + nz * .19 + tz * s * 4.6, a, 1.7, 2.3, 16 + BARS.indexOf(b.name), 2, ...NEON[(b.id + s + 1) % 6]]);
    const v = b.type === 4 ? 0 : b.zone === 1 ? 3 : b.zone === 4 || b.zone === 0 ? 1.4 : 1;
    if (b.id === city.home) continue; // la vue de l'appartement reste dégagée
    for (let k = 0; k < v; k++) if (R() < .85) { const o = (R() - .5) * fw * .85, h = 5 + R() * 5, y = 7 + R() * Math.max(1, Math.min(b.h - 14, 24)); if (y + h / 2 > b.h) continue; L.push([fx + nx * 1.4 + tx * o, y + h / 2, fz + nz * 1.4 + tz * o, a + Math.PI / 2, h / 4, h, R() * 16 | 0, 1, ...NEON[R() * 6 | 0]]); }
    if (b.h > 34 && b.zone < 3 && R() < .5) { const w = Math.min(fw * .6, 15); L.push([fx + nx * .5, Math.min(b.h * .42, 26 + R() * 22) * .8, fz + nz * .5, a, w, w * 1.1, R() * 32 | 0, 2, ...NEON[R() * 6 | 0]]); }
  }
  return [signMesh(L), signMesh(L2, true)];
}
let TEX = null, TEX2 = null;
export function signMesh(L, autre) {
  const n = L.length, A = new Float32Array(n * 4), S = new Float32Array(n * 4), C = new Float32Array(n * 3); L.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); S.set(q.slice(4, 8), i * 4); C.set(q.slice(8), i * 3); });
  const tex = autre ? TEX2 ??= signAtlas(ENSEIGNES) : TEX ??= signAtlas();
  return mesh(inst(new THREE.PlaneGeometry(1, 1), { aP: [4, A], aS: [4, S], aC: [3, C] }, n), mat(`attribute vec4 aP,aS;attribute vec3 aC;varying vec2 vU,vQ;varying vec3 vC,vW;flat varying vec3 vK;${ROT}
  void main(){vW=ry(vec3(position.xy*aS.xy,0.),aP.w)+aP.xyz;vQ=uv;float i=aS.z;vU=aS.w>.5&&aS.w<1.5?vec2(.5+(mod(i,8.)+uv.x)/16.,1.-(floor(i/8.)+1.-uv.y)/2.):vec2((mod(i,4.)+uv.x)/8.,1.-(floor(i/4.)+1.-uv.y)/8.);vC=aC;vK=vec3(aS.w,h21(aP.xz),0.);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `uniform sampler2D uTex;varying vec2 vU,vQ;varying vec3 vC,vW;flat varying vec3 vK;void main(){vec2 u=vU;float k=vK.x,s=vK.y;if(k>.5&&k<1.5&&!gl_FrontFacing)u.x=.5+(floor((u.x-.5)*16.)*2.+1.)/16.-(u.x-.5);
    float fl=1.-uFlick*step(.88,s)*step(.55,vn(vec2(uT*9.,s*90.)))*.8;vec3 c;
    if(k>1.5){float y=vQ.y,sc=.7+.3*sin(vW.y*22.-uT*3.);vec2 q=vec2(u.x,0.);float band=(vQ.y-.08)/.3;vec3 a=vC,b=vC.gbr;float g=vn(vQ*vec2(3.,4.)+vec2(uT*.12,s*40.)),r=length((vQ-vec2(.5,.66))*vec2(1.,1.1)),rings=smoothstep(.03,.0,abs(fract(r*5.-uT*.12+g*.5)-.5)-.12)*smoothstep(.31,.28,r);
      c=mix(a*.22,b*.5,g)+a*rings*1.8+b*smoothstep(.08,.07,r)*1.1;if(band>0.&&band<1.){float i0=floor(vU.x*8.)+0.;float cy=floor(vU.y*8.);c+=vec3(1.5)*texture2D(uTex,vec2(vU.x,(cy+band)/8.)).r*.9;}c*=sc;c*=smoothstep(.0,.01,vQ.x)*smoothstep(1.,.99,vQ.x);}
    else{float t=texture2D(uTex,u).r,g=texture2D(uTex,u,3.5).r;c=vC*(t*2.3+g*.5)+vec3(1.)*smoothstep(.7,1.,t)*.35+vec3(.012);}
    c*=fl*mix(.03,1.,pw(vW.xz))*(1.-uDay*.45);gl_FragColor=vec4(fogged(c,vW),1.);}`, { uniforms: { uTex: { value: tex } }, side: THREE.DoubleSide }));
}

// --- Habitants : corps articulé animé dans le shader
function part(g, id, col) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2 ? col : id), 2)); return g; }
function peopleGeo() {
  const cy = (a, b, h, y, x = 0, z = 0, s = 7) => new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z), bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), G = [];
  G.push(part(cy(.2, .25, .62, 1.17).scale(1, 1, .72), 0, 0), part(cy(.25, .3, .34, .8).scale(1, 1, .72), 0, 0), part(cy(.07, .08, .12, 1.52), 0, 2), part(new THREE.SphereGeometry(.125, 9, 7).scale(.92, 1.15, 1).translate(0, 1.66, .01), 0, 2), part(new THREE.SphereGeometry(.142, 9, 5, 0, 6.3, 0, 1.7).translate(0, 1.70, -.022), 0, 3), part(bx(.2, .035, .03, 0, 1.68, .125), 0, 4), part(bx(.05, .3, .02, .13, 1.2, .16), 0, 4), part(bx(.24, .34, .13, 0, 1.22, -.22), 0, 5));
  for (const s of [-1, 1]) G.push(part(cy(.085, .065, .8, .45, s * .105), s < 0 ? 1 : 2, 1), part(bx(.11, .09, .25, s * .105, .045, .045), s < 0 ? 1 : 2, 5), part(cy(.062, .05, .58, 1.14, s * .285), s < 0 ? 3 : 4, 0), part(new THREE.SphereGeometry(.05, 6, 4).translate(s * .285, .83, 0), s < 0 ? 3 : 4, 2));
  G.push(part(new THREE.ConeGeometry(.62, .24, 9, 1, true).translate(.12, 2.12, .1), 5, 6), part(cy(.012, .012, 1.1, 1.55, .12, .1, 4), 5, 5));
  const g = mergeGeometries(G); g.computeVertexNormals(); return g;
}
export const MAXP = 700, MAXH = 110;
function people(hi) {
  const max = hi ? MAXH : MAXP, a = new Float32Array(max * 4), b = new Float32Array(max * 4), g = inst(hi ? bodyHi() : peopleGeo(), { aP: [4, a, true], aQ: [4, b, true] }, 0);
  const PAL = `float r=h11(s*13.),q=h11(s*29.);vec3 coat=r<.16?vec3(.10,.12,.15):r<.3?vec3(.42,.29,.11):r<.44?vec3(.38,.08,.09):r<.58?vec3(.09,.27,.30):r<.72?vec3(.50,.48,.44):r<.86?vec3(.17,.20,.11):vec3(.26,.13,.30);vec3 gl=q<.35?vec3(.1,.9,1.):q<.6?vec3(1.,.2,.45):q<.8?vec3(1.,.55,.12):vec3(.4,1.,.6);if(s<0.){coat=vec3(.74,.50,.07);gl=vec3(.9,.95,1.);}
   vec3 skin=mix(vec3(.17,.085,.052),vec3(.66,.44,.33),h11(s*17.)),hair=h11(s*19.)>.80?gl*.6:mix(vec3(.018,.015,.014),vec3(.22,.12,.055),pow(h11(s*23.),2.)),pant=mix(vec3(.045,.05,.065),vec3(.17,.145,.13),h11(s*5.));`;
  const VS = hi ? `attribute vec4 aP,aQ;attribute vec3 aK;varying vec3 vW,vN,vC,vL;flat varying vec3 vI;${ROT}${BODY_VS}
  void main(){vec3 p=position,n=normal;float s=aQ.x,k=aK.x,c=aK.y,w=aQ.w;vL=p;
   if(aK.z>=0.){float g=floor(aK.z/10.),i=aK.z-g*10.;bool on=g>8.5?(w>.5&&w<1.5):abs(pick(s,g)-i)<.5;if(g<.5&&pick(s,0.)>4.5&&i>4.5)on=true;if(!on){gl_Position=vec4(0.,0.,-2.,1.);return;}}
   if(k<.5&&p.y<1.44)p.x*=mix(.93,1.05,h11(s*7.7));p.xz*=mix(.92,1.10,h11(s*41.));pose(p,n,k,aQ.y,aQ.z,w,s);p*=.93+.12*h11(s*3.1);${PAL}
   vC=c<.5?coat:c<1.5?pant:c<2.5?skin:c<3.5?hair:c<4.5?gl:c<5.5?vec3(.028,.031,.036):c<6.5?mix(vec3(.10),gl,.22):c<7.5?mix(vec3(.30),coat,.4)*.6:c<8.5?vec3(.62):c<9.5?mix(skin*.75,vec3(.42,.10,.10),.55):c<10.5?vec3(.30,.31,.33):vec3(.10);
   vI=vec3(c,s,k);if(w>4.5){float f=w-5.;p=rx(p,-1.52*f);n=rx(n,-1.52*f);p.y+=.15*f;}vN=ry(n,aP.w);vW=ry(p,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}` :
  `attribute vec4 aP,aQ;attribute vec2 aK;varying vec3 vW,vN,vC;varying float vE;${ROT}
  vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
  void main(){vec3 p=position,n=normal;float s=aQ.x,ph=aQ.y,m=aQ.z,k=aK.x,sw=sin(ph)*.62*m;bool um=aQ.w>.5&&aQ.w<1.5;
   if(k>.5&&k<2.5){float a=k<1.5?sw:-sw;p.y-=.86;p=rx(p,a);p.y+=.86;n=rx(n,a);}else if(k>2.5&&k<4.5){float a=k<3.5?-sw*.8:sw*.8;if(k>3.5&&um)a=-1.1;p.y-=1.4;p=rx(p,a);p.y+=1.4;n=rx(n,a);}else if(k>4.5&&!um)p=vec3(0.,.9,0.);
   p*=.93+.12*h11(s*3.1);p.y+=abs(cos(ph))*.035*m;if(aQ.w>4.5){float f=aQ.w-5.;p=rx(p,-1.52*f);n=rx(n,-1.52*f);p.y+=.15*f;}float c=aK.y;vE=0.;${PAL}
   vC=c<.5?coat:c<1.5?pant:c<2.5?skin:c<3.5?hair:c<4.5?gl:c<5.5?vec3(.035,.04,.045):mix(vec3(.10),gl,.22);
   if(c>3.5&&c<4.5){vE=q<.4?1.6:0.;if(vE<.5)vC=skin;}
   vN=ry(n,aP.w);vW=ry(p,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
  const FS = hi ? `varying vec3 vW,vN,vC,vL;flat varying vec3 vI;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float c=vI.x,s=vI.y,k=vI.z;vec3 v=normalize(cameraPosition-vW),b=vC;float ds=length(cameraPosition-vW),nr=smoothstep(14.,4.,ds),E=0.,gs=.25;
   if(c<.5||(c>.5&&c<1.5)||(c>6.5&&c<7.5)){float fo=vn(vec2(vL.x*16.+vL.z*11.,vL.y*7.))-.5;n=normalize(n+vec3(fo*.35,0.,(vn(vec2(vL.y*13.,vL.x*9.+vL.z*8.))-.5)*.35)*nr);b*=mix(1.,.86+.28*vn(vL.xy*190.),nr)*(.88+.24*(fo+.5));
    if(c<.5){if((k<.5||k>9.5)&&vL.z>.05){b*=1.-.65*smoothstep(.007,.004,abs(vL.x));b*=1.-.4*nr*smoothstep(.004,.002,abs(abs(vL.x)-.085-(1.4-vL.y)*.05))*step(vL.y,1.36);}
     if(s<0.){float bd=max(smoothstep(.018,.014,abs(vL.y-1.17))*step(k,.5),max(smoothstep(.014,.010,abs(vL.y-1.03))*step(6.5,k)*step(k,8.5),smoothstep(.018,.014,abs(vL.y-.56))*step(9.5,k)));b=mix(b,vec3(.75,.78,.80),bd);E+=bd*.35;gs=.55;}
     else if(h11(s*47.)>.72&&(k<.5||k>4.5)){float bd=smoothstep(.007,.003,abs(vL.y-1.33+abs(vL.x)*.25))*step(k,.5);E+=bd*2.2;b=mix(b,h11(s*29.)<.5?vec3(.1,.9,1.):vec3(1.,.3,.35),bd);}}}
   else if(c<2.5&&c>1.5){b*=.94+.12*vn(vL.xy*60.);b+=vec3(.05,.006,.0)*smoothstep(.05,.0,length(vL-vec3(sign(vL.x)*.052,1.612,.08)));b*=mix(1.,.78,h11(s*53.)*nr*step(vL.y,1.61)*step(1.5,vL.y)*step(.6,h11(s*59.))*step(.02,vL.z));gs=.35;}
   else if(c>2.5&&c<3.5){b*=.65+.7*vn(vec2(vL.x*150.+vL.z*60.,vL.y*14.));gs=.6;}
   else if(c>3.5&&c<4.5)E=1.7;else if(c>4.5&&c<5.5)gs=.8;else if(c>5.5&&c<6.5){E=.07;gs=.7;}else if(c>9.5)gs=1.;
   vec3 l=lamps(vW+n*1.1),l2=lamps(vW);float ins=uIn*inbox(vW,uInA,uInB),wetc=uWet*uRain*(1.-ins),rim=pow(1.-clamp(dot(n,v),0.,1.),3.),wrap=.42+.58*max(n.y*.6+.4,0.);
   vec3 rf=reflect(-v,n);float sp=pow(max(rf.y*.55+.45,0.),9.)*gs*(.35+.9*wetc);vec3 col=b*(amb(n)*(2.-ins)+l*1.55*wrap)+l2*sp*.32+rim*(l2*.30+sky(rf)*(.7-.5*ins))+b*E;gl_FragColor=vec4(fogged(col,vW),1.);}` :
  `varying vec3 vW,vN,vC;varying float vE;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW);float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);vec3 l=lamps(vW);float up=.45+.55*max(n.y,0.)+.2*dot(n,normalize(vec3(.4,.2,.5)));vec3 c=vC*(amb(n)*2.+l*1.5*up)+rim*(l*.35+sky(n)*.8)+vC*vE;gl_FragColor=vec4(fogged(c,vW),1.);}`;
  const o = mesh(g, mat(VS, FS, { side: THREE.DoubleSide }));
  // ombre de contact
  const sg = inst(new THREE.PlaneGeometry(1.15, 1.0).rotateX(-Math.PI / 2), {}, 0); sg.setAttribute('aP', g.attributes.aP); sg.setAttribute('aQ', g.attributes.aQ); const sh = mesh(sg, shadowMat(1)); sh.layers.set(1); sh.renderOrder = 1;
  o.userData = { a, b, g, hq: sg }; return [o, sh];
}
const shadowMat = k => mat(`attribute vec4 aP;varying vec2 vU;varying vec3 vW;${ROT}void main(){vU=uv-.5;vW=ry(position,aP.w)+vec3(aP.x,aP.y+.035,aP.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, `varying vec2 vU;varying vec3 vW;void main(){float d=length(vU)*2.;float a=smoothstep(1.,.1,d);gl_FragColor=vec4(0.,0.,0.,a*${(.55 * k).toFixed(2)}*exp(-length(vW-cameraPosition)*.02));}`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -60 });

// --- Véhicules
// Un modèle = une version proche (habitacle, conducteur, roues qui tournent), une vitre transparente et une version lointaine
const NEARC = 42, FARC = 170;
const CAR_VS = `uniform vec3 uTilt;uniform float uTur,uHl;attribute vec4 aP,aQ,aZ;attribute vec3 aK,aC;varying vec3 vW,vN,vC,vL,vM;flat varying vec4 vI,vZ;${ROT}
 void main(){vec3 p=position,n=normal;vZ=aZ;if(aK.y>.05){float a=aQ.w/aK.y,c=cos(a),s=sin(a);vec2 q=p.yz-aK.yz;p.yz=aK.yz+vec2(q.x*c-q.y*s,q.x*s+q.y*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);
  if(aK.z>.5&&aQ.y>1.5){float sx=abs(p.x)<.35?0.:sign(p.x)*.88,t=1.-floor(aQ.y/2.)/100.,cc=cos(t),ss=sin(t);vec2 w=vec2(p.x-sx,p.z-aK.z);p.x=sx+w.x*cc+w.y*ss;p.z=aK.z-w.x*ss+w.y*cc;n.xz=vec2(n.x*cc+n.z*ss,-n.x*ss+n.z*cc);}}
 if(aK.x>19.5&&abs(aQ.z-5.)<.4)p=vec3(0.,.5,0.);bool mine=abs(aQ.z-2.)<.4||aQ.z>19.5;if(mine&&abs(aK.x-14.)<.4){float c=cos(uTur),s=sin(uTur);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);}if(abs(aQ.z-4.)<.4){p.y=p.y*.72+.05*sin(p.z*5.+p.x*3.);p.x+=.06*sin(p.z*7.+p.y*9.);}
 vec3 rp=p;if(aK.y<.05&&max(max(aZ.x,aZ.y),max(aZ.z,aZ.w))>.02){ // tôle froissée, zone par zone : avant, arrière, gauche (+x), droite
  float f=smoothstep(.15,1.,p.z/uHl)*aZ.x,r=smoothstep(.15,1.,-p.z/uHl)*aZ.y,g=smoothstep(.25,1.,p.x)*aZ.z,d=smoothstep(.25,1.,-p.x)*aZ.w,h=vn(vec2(p.x*2.3+aQ.x,p.y*3.1)),k=vn(vec2(p.z*1.9+aQ.x*1.7,p.y*2.7));
  rp.z+=(r-f)*(.18+.95*h)*min(uHl*.26,.95);rp.x+=(d-g)*(.05+.62*k);rp.y+=(f+r)*(vn(p.xz*2.9+aQ.x)-.38)*.42*step(.3,p.y);n=normalize(n+vec3(k-.5,h-.5,vn(p.xy*4.1)-.5)*(f+r+g+d)*1.1);}
 if(mine){float c=cos(uTilt.x),s=sin(uTilt.x);rp.xy=vec2(rp.x*c-rp.y*s,rp.x*s+rp.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);c=cos(uTilt.y);s=sin(uTilt.y);rp.yz=vec2(rp.y*c+rp.z*s,rp.z*c-rp.y*s);n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);}
 vL=p;vM=n;vC=aC;vI=vec4(abs(aK.x-14.)<.4?0.:aK.x>19.5?aK.x-20.:aK.x,aQ.x,mod(aQ.y,2.),aQ.z);rp.y+=rp.z*((aQ.z-floor(aQ.z+.5))/3.);vN=ry(n,aP.w);vW=ry(rp,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const CAR_FS = `uniform float uPaint;varying vec3 vW,vN,vC,vL,vM;flat varying vec4 vI,vZ;uniform float uHl;
 vec3 neonC(float s){float r=h11(s*1.37+.5);return r<.32?vec3(.08,.92,1.):r<.56?vec3(1.,.12,.42):r<.72?vec3(1.,.48,.08):r<.86?vec3(.5,.25,1.):vec3(.55,1.,.25);}
 void main(){float c=floor(vI.x+.5),s=vI.y;vec3 n=normalize(vN),v=normalize(vW-cameraPosition),gl=neonC(s),b=vC,E=vec3(0.);float ds=length(vW-cameraPosition),nr=smoothstep(34.,9.,ds),gs=.12,q=h11(s*3.1),pt=h11(s*2.3+.7);if(dot(n,v)>0.)n=-n;
 if(c<.5){vec3 p0=q<.22?vec3(.022,.026,.034):q<.38?vec3(.40,.41,.43):q<.52?vec3(.42,.025,.07):q<.66?vec3(.015,.13,.20):q<.78?vec3(.50,.25,.02):q<.9?vec3(.14,.035,.24):vec3(.30,.36,.05);if(uPaint>.5)p0=abs(vL.z+.1)<1.05&&vL.y>.35?vec3(.62,.64,.66):vec3(.012,.016,.03);if(abs(vI.w-1.)<.4)p0=vec3(.80,.48,.02);if(abs(vI.w-3.)<.4){p0=vec3(.72,.75,.78);gl=mix(vec3(.08,.25,1.),vec3(1.,.05,.08),step(.5,fract(uT*2.3)))*2.2;}
  vec3 p1=mix(p0*.28,gl*.35,step(.5,h11(s*5.)));if(uPaint<.5&&abs(vI.w-1.)>.4){if(pt<.22)p0=mix(p0,p1,step(abs(abs(vL.x)-.34),.085)*step(.6,vM.y+.001+step(.2,vM.y)));else if(pt<.42){vec2 h=vec2(vL.z*1.7+vL.y*.5,vL.y*2.1+vL.x);float k=h21(floor(h+vec2(floor(h.y)*.5,0.))+floor(s));p0=mix(p0,p1,step(.55,k)*.85);}else if(pt<.62){float k=fract((vL.z+vL.y*.9)*.9);p0=mix(p0,p1,step(.5,k)*step(vL.z,-.4)*step(.3,abs(vM.x)));}else if(pt<.72)p0=mix(p0,p1,step(vL.y,.62+.12*vL.z));}
  else if(abs(vI.w-1.)<.4)p0=mix(p0,vec3(.02),step(.5,fract((vL.z*1.1+vL.y)*1.4))*step(abs(vL.y-.62),.075));
  if(vI.w>9.5){float f=mod(vI.w,10.);gl=f<.5?vec3(.30,.78,1.):f<1.5?vec3(1.,.22,.52):f<2.5?vec3(.42,.95,.34):f<3.5?vec3(1.,.50,.12):vec3(.58,.38,1.);vec3 A=f<.5?vec3(.17,.20,.23):f<1.5?vec3(.13,.10,.12):f<2.5?vec3(.12,.15,.075):f<3.5?vec3(.20,.145,.085):vec3(.085,.08,.11);float k=vn(vec2(vL.z*1.1+vL.x*.6,vL.y*1.5+vL.x*.9)*1.25+f*7.)+.35*vn(vec2(vL.z,vL.y+vL.x)*4.);k=floor(k*4.)/4.;p0=A*(.55+k*1.05);p0=mix(p0,gl*.42,step(abs(vL.z-.35),.13)*step(.35,vL.y)*step(.5,abs(vM.x)+step(.6,vM.y)));}
  float fre=pow(1.-clamp(dot(-v,n),0.,1.),2.);b=mix(p0,p0.gbr*1.5+gl*.06,fre*step(.55,h11(s*9.))*.7*step(vI.w,9.));gs=vI.w>9.5?.16:.62;float ln0=min(abs(vL.z+.62),abs(vL.z-.52));b*=1.-.7*nr*step(.6,abs(vM.x))*smoothstep(.012,.006,ln0)*step(vL.y,1.7);b=mix(b,vec3(.06,.052,.045),smoothstep(.8,.25,vL.y)*(.25+.4*uSnow));}
 else if(c<1.5){b=vec3(.010,.016,.022);gs=1.;}else if(c<2.5)E=vec3(.85,.95,1.)*2.6;else if(c<3.5)E=vec3(1.,.03,.045)*(.75+vI.z*2.8);else if(c<4.5)E=gl*1.5;else if(c<5.5){b=vec3(.022,.025,.030);gs=.2;}else if(c<6.5)E=mix(vec3(.25,.75,1.),gl,.3)*2.2;else if(c<7.5){b=vec3(.20,.215,.235);gs=.5;}else if(c<8.5){b=vC*vC*.9;gs=.15;}else if(c>14.5&&c<15.5){float f=mod(vI.w,10.);b=(f<.5?vec3(.15,.17,.18):f<1.5?vec3(.12,.10,.11):f<2.5?vec3(.13,.15,.085):f<3.5?vec3(.21,.16,.10):vec3(.10,.095,.12))*(.8+.4*vn(vL.zy*3.));gs=.05;}
 else if(c<9.5)E=vec3(1.,.55,.10)*(.5+.9*step(.35,fract(vL.x*7.+floor(uT*3.)*.31))*step(.3,h21(floor(vL.xy*vec2(11.,9.))+s)));else if(c<10.5)E=vec3(1.,.86,.66)*.85;else if(c<11.5){float x=fract(vL.z/1.35);E=mix(vec3(.9,.78,.56)*.65,vec3(.03),max(smoothstep(.06,.03,min(x,1.-x)),step(h21(vec2(floor(vL.z/.62),s)),.45)*step(length((vec2(fract(vL.z/.62),vL.y-1.72)-vec2(.5,0.))*vec2(.62,.8)),.19)));}
 else if(c<12.5){vec2 u=vec2(vL.z,vL.y);float t=uT*.35+s;vec3 a=gl,d=gl.brg;float w=sin(u.x*2.3+t*3.)+sin(u.y*5.-t*2.),r=length(u-vec2(-.6+sin(t)*.7,1.45));E=mix(a*.35,d*.7,smoothstep(-1.,1.,w))+a*smoothstep(.05,.0,abs(fract(r*2.6-t)-.5)-.12)*.9;E*=.55+.45*step(.3,fract(u.y*26.));E+=vec3(1.)*step(.62,h21(floor(vec2(u.x*9.-t*3.,u.y*9.))))*step(abs(u.y-1.0),.09)*.9;}
 else{float k=step(.5,fract(uT*2.2+step(0.,vL.x)*.5));E=mix(vec3(.05,.2,1.),vec3(1.,.03,.05),step(0.,vL.x))*(.25+3.2*k);}
 {float zf=smoothstep(.0,1.,vL.z/uHl)*vZ.x,zr=smoothstep(.0,1.,-vL.z/uHl)*vZ.y,zg=smoothstep(.1,1.,vL.x)*vZ.z,zd=smoothstep(.1,1.,-vL.x)*vZ.w,dg=max(max(zf,zr),max(zg,zd));
  if(dg>.02){float k=vn(vL.zy*vec2(3.1,6.3)+vL.x*3.7+s),k2=vn(vL.zy*vec2(2.2,17.)+vL.xx*9.);b=mix(b,vec3(.19,.19,.195)*(.5+.9*k2),step(1.-dg*.62,k*.6+k2*.4)*step(c,8.5));b*=1.-.55*smoothstep(.3,1.,dg)*smoothstep(.35,.7,k);gs*=1.-.6*dg;if(c>1.5&&c<4.5)E*=step(dg,.38+.3*h21(floor(vL.xy*3.)+s));if(c>.5&&c<1.5)b+=vec3(.16)*step(.80,vn(vL.zy*21.))*dg;}}
 if(abs(vI.w-5.)<.4)E*=.035;
 if(abs(vI.w-4.)<.4){b=vec3(.024,.020,.018)*(.5+vn(vL.xz*6.+vL.y*4.));E=vec3(1.,.25,.03)*.5*smoothstep(.70,.9,vn(vL.zy*5.+uT*.25));gs=.06;}
 float dr=c<1.5?smoothstep(.72,.80,vn(vW.xz*38.+vL.y*31.))*uRain*nr:0.;n=normalize(n+vec3(dr*.3,0.,dr*.2));if(E==vec3(0.))b=snowOn(b,vW,n.y*.95*step(vI.z,2.)*step(c,7.5));
 vec3 r=reflect(v,n);float f=(.05+.95*pow(1.-clamp(dot(-v,n),0.,1.),4.5))*gs;vec3 l=lamps(vW+n*1.2),env=sky(r)*(.6+.6*step(0.,r.y))+lamps(vW+r*3.5)*.8+lamps(vW+r*9.)*.6;env*=smoothstep(-.35,.1,r.y)*.85+.15;float sp=pow(max(dot(r,uSunDir),0.),180.)*gs;
 vec3 col=b*(amb(n)*1.7+l*(.45+.65*max(n.y,0.)))+env*(f+.05*gs)+E*mix(1.,.62,uDay);col+=uSunCol*sp*3.*shad(vW,n);
 #ifdef GLASS
 gl_FragColor=vec4(fogged(min(env,vec3(1.1))*(f*.8+.05)+uSunCol*sp*4.+vec3(.004,.008,.010),vW),clamp(.42+f*.7+uSnow*.25*max(n.y,0.),0.,.95));
 #else
 gl_FragColor=vec4(fogged(col,vW),1.);
 #endif
 }`;
function fleet() {
  const out = [], M = MODELS.map(m => { const hi = convert(m.f(true)), lo = convert(m.f(false)), mk = (g, max, glass) => { const a = new Float32Array(max * 4), b = new Float32Array(max * 4), z = new Float32Array(max * 4); return { a, b, z, g: inst(g, { aP: [4, a, true], aQ: [4, b, true], aZ: [4, z, true] }, 0) }; }, o = {}; hi.solid.computeBoundingBox(); const near = mk(hi.solid, NEARC), far = mk(lo.solid, FARC), opt = { uniforms: { uHl: { value: hi.solid.boundingBox.max.z }, uPaint: { value: m.paint || 0 } }, side: THREE.DoubleSide };
    near.mesh = mesh(near.g, mat(CAR_VS, CAR_FS, opt)); far.mesh = mesh(far.g, mat(CAR_VS, CAR_FS, opt)); out.push(near.mesh, far.mesh);
    if (hi.glass) { const g = inst(hi.glass, {}, 0); g.setAttribute('aP', near.g.attributes.aP); g.setAttribute('aQ', near.g.attributes.aQ); g.setAttribute('aZ', near.g.attributes.aZ); const w = mesh(g, mat(CAR_VS, CAR_FS, { ...opt, defines: { GLASS: 1 }, transparent: true, depthWrite: false })); w.layers.set(1); w.renderOrder = 2; near.glass = w; out.push(w); } return { near, far, kind: m.kind }; });
  // au sol, pour tous : ombre de contact, phares, néon sous caisse. aS = (demi-longueur, demi-largeur, graine, moto)
  const max = 760, a = new Float32Array(max * 4), b = new Float32Array(max * 4), base = inst(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), { aP: [4, a, true], aS: [4, b, true] }, 0), gd = [base], VS = k => `attribute vec4 aP,aS;varying vec2 vU;varying vec3 vW;flat varying float vS;${ROT}void main(){vU=position.xz;vS=aS.z;vec3 p=vec3(position.x*${k ? '(aS.y*2.1+.4),0.,position.z*(aS.x*1.25+.3)' : '(aS.y*1.35+.1),0.,position.z*(aS.x*1.12+.2)'});p.y+=p.z*((aS.w-floor(aS.w+.5))/3.);vW=ry(p,aP.w)+vec3(aP.x,aP.y+${k ? '.075' : '.055'},aP.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);${k ? 'if(aS.w>1.5)gl_Position=vec4(0.,0.,-2.,1.);' : ''}}`;
  const sh = mesh(base, mat(VS(0), 'varying vec2 vU;varying vec3 vW;flat varying float vS;void main(){vec2 q=smoothstep(1.,.45,abs(vU));gl_FragColor=vec4(0.,0.,0.,q.x*q.y*.85*exp(-length(vW-cameraPosition)*.012));}', { transparent: true, depthWrite: false })); sh.renderOrder = 1;
  const ng = base.clone(); ng.setAttribute('aP', base.attributes.aP); ng.setAttribute('aS', base.attributes.aS); gd.push(ng); const ne = mesh(ng, mat(VS(1), `varying vec2 vU;varying vec3 vW;flat varying float vS;vec3 neonC(float s){float r=h11(s*1.37+.5);return r<.32?vec3(.08,.92,1.):r<.56?vec3(1.,.12,.42):r<.72?vec3(1.,.48,.08):r<.86?vec3(.5,.25,1.):vec3(.55,1.,.25);}void main(){vec2 q=1.-abs(vU);float a=smoothstep(0.,.6,q.x)*smoothstep(0.,.35,q.y);gl_FragColor=vec4(neonC(vS)*a*step(.28,h11(vS*6.1))*.42*(1.-uDay*.92)*exp(-length(vW-cameraPosition)*.02),1.);}`, add)); ne.renderOrder = 2;
  const hg = inst(new THREE.PlaneGeometry(1, 15).rotateX(-Math.PI / 2).translate(0, .05, 7.4), {}, 0); hg.setAttribute('aP', base.attributes.aP); hg.setAttribute('aS', base.attributes.aS); gd.push(hg); const hd = mesh(hg, mat(`attribute vec4 aP,aS;varying vec2 vU;varying vec3 vW;${ROT}void main(){vU=uv;vec3 p=vec3(position.x*(aS.y*4.+1.),0.,position.z+aS.x);p.y+=p.z*((aS.w-floor(aS.w+.5))/3.);vW=ry(p,aP.w)+vec3(aP.x,aP.y+.03,aP.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);if(aS.w>1.5)gl_Position=vec4(0.,0.,-2.,1.);}`, 'varying vec2 vU;varying vec3 vW;void main(){float y=1.-vU.y,w=.12+.36*y,a=smoothstep(w,0.,abs(vU.x-.5))*smoothstep(1.,.15,y)*smoothstep(0.,.05,y);gl_FragColor=vec4(vec3(.85,.93,1.)*a*.15*uLamp*exp(-length(vW-cameraPosition)*.012),1.);}', add)); hd.renderOrder = 2;
  for (const o of [sh, ne, hd]) { o.material.polygonOffset = true; o.material.polygonOffsetFactor = -3; o.material.polygonOffsetUnits = -60; o.layers.set(1); out.push(o); } return { o: out, M, ground: { a, b, gd, attr: base.attributes, max } };
}
// --- Tram aérien : caisse creuse, vitres transparentes, sièges, barres, et autant de voyageurs dessinés que la simulation en compte
function trainMesh() {
  const max = 60, bx = (w, h, d, x, y, z, id) => { const g = part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), 0, id); g.userData.gros = id < 5 || id === 7 || w > 1.05; return g; }, L = [], E = 4.6;
  for (const s of [-1, 1]) { L.push(bx(.08, .78, 9.2, s * 1.21, .64, 0, 0), bx(.08, .46, 9.2, s * 1.21, 2.36, 0, 0), bx(.10, .07, 9.24, s * 1.22, 1.0, 0, 4), bx(.10, .02, 8.7, s * .62, 2.545, 0, 7)); for (let q = 0; q <= 6; q++) L.push(bx(.07, 1.12, q % 6 ? .10 : .16, s * 1.21, 1.57, -E + .08 + q * (E * 2 - .16) / 6, 0)); // flancs, liseré, néons de plafond, montants
    for (const z of [-2.6, 1.0]) L.push(bx(.46, .10, 2.3, s * .93, .82, z, 6), bx(.08, .52, 2.3, s * 1.11, 1.13, z, 6), bx(.32, .34, 2.1, s * .95, .60, z, 5), bx(.045, 2.1, .045, s * .70, 1.5, z + 1.2, 8)); L.push(bx(.04, .04, 7, s * .42, 2.24, -.6, 8)); }
  for (const s of [-1, 1]) L.push(bx(2.34, .78, .08, 0, .64, s * (E - .04), 0), bx(2.34, .34, .08, 0, 2.42, s * (E - .04), 0), bx(1.6, .12, .06, 0, .72, s * (E + .02), s > 0 ? 2 : 3)); // les deux bouts, vitrés eux aussi
  L.push(bx(2.44, .08, 9.1, 0, .40, 0, 5), bx(2.5, .08, 9.2, 0, 2.59, 0, 0), bx(1.6, .25, 7, 0, 2.74, 0, 5), bx(1.1, .5, 8, 0, .1, 0, 5));
  const loin = L.filter(q => q.userData.gros), VOY = 26; for (let i = 0; i < VOY; i++) { // voyageurs : seize assis, dix debout
    const assis = i < 16, id = 10 + (i * 7) % VOY, s = i % 2 ? 1 : -1, z = assis ? [-2.6, 1.0][(i >> 1) % 2] + ((i >> 2) - 1.5) * .56 : -3.6 + (i - 16) * .82, x = assis ? s * .94 : s * (.12 + .2 * (i % 3)), y = assis ? .87 : .45, P_ = (g, k) => part(g, k, id), r = assis ? -s * Math.PI / 2 : i * 1.9, M = g => g.rotateY(r).translate(x, y, z);
    if (assis) L.push(P_(M(new THREE.CapsuleGeometry(.17, .34, 2, 7).scale(1.15, 1, .8).translate(0, .32, 0)), 1), P_(M(new THREE.IcosahedronGeometry(.115, 1).scale(.9, 1.15, 1).translate(0, .80, .02)), 2), P_(M(new THREE.BoxGeometry(.34, .15, .46).translate(0, .06, .24)), 3), P_(M(new THREE.BoxGeometry(.32, .44, .15).translate(0, -.20, .42)), 3));
    else L.push(P_(M(new THREE.CapsuleGeometry(.18, .38, 2, 7).scale(1.15, 1, .8).translate(0, 1.16, 0)), 1), P_(M(new THREE.IcosahedronGeometry(.115, 1).scale(.9, 1.15, 1).translate(0, 1.66, .02)), 2), P_(M(new THREE.BoxGeometry(.32, .88, .20).translate(0, .44, 0)), 3));
  }
  const fond = q => { const g = mergeGeometries(q); g.computeVertexNormals(); return g; };
  const VS = `attribute vec4 aP,aQ;attribute vec2 aK;varying vec3 vW,vN,vQ;varying vec2 vK;flat varying vec2 vF;${ROT}void main(){vQ=position;vK=aK;float i=floor(aK.y-9.5);bool moi=aQ.z>.5&&i<.5;vF=vec2(i+aQ.y*7.,moi?1.:0.);vec3 p=position;if(aK.y>9.5&&!moi&&i>=aQ.x*${VOY}.)p=vec3(0.,1.,0.);vN=ry(normal,aP.w);vW=ry(p,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
  const FS = `varying vec3 vW,vN,vQ;varying vec2 vK;flat varying vec2 vF;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float c=floor(vK.y+.5),nu=1.-uDay;vec3 b=vec3(.30,.31,.32),e=vec3(0.);bool dedans=abs(vQ.x)<1.172&&abs(vQ.z)<${(E - .09).toFixed(2)}&&vQ.y>.42&&vQ.y<2.56;
    if(c>1.5&&c<2.5)e=vec3(1.,.95,.85)*2.4;else if(c>2.5&&c<3.5)e=vec3(1.,.06,.04)*1.8;else if(c>3.5&&c<4.5)e=vec3(1.,.42,.08)*1.5;else if(c>4.5&&c<5.5)b=vec3(.05);else if(c>5.5&&c<6.5)b=vec3(.34,.15,.07);else if(c>6.5&&c<7.5)e=vec3(1.,.93,.80)*mix(.9,1.9,nu);else if(c>7.5&&c<8.5)b=vec3(.62,.47,.06);
    else if(c>9.5){float s=vF.x*3.7+1.,k=vK.x;b=k<1.5?mix(vec3(.05,.06,.09),mix(vec3(.30,.09,.07),vec3(.10,.22,.26),h11(s*2.3)),h11(s)):k<2.5?mix(vec3(.62,.42,.30),vec3(.16,.09,.06),h11(s*5.1)):vec3(.035,.04,.06);if(k>1.5&&k<2.5&&(vQ.y>1.70&&vQ.y<1.8||vQ.y>2.14))b=mix(vec3(.02),vec3(.35,.2,.08),h11(s*9.));if(vF.y>.5&&k<1.5)b=vec3(.85,.60,.05);}
    if(dedans)e+=b*vec3(1.,.88,.70)*(.55+.45*n.y)*mix(.42,1.15,nu);gl_FragColor=vec4(fogged(b*(amb(n)*(dedans?.8:1.7)+lamps(vW))+e,vW),1.);}`;
  // Vitres : le ciel et la silhouette de la ville s'y reflètent, fenêtres allumées la nuit ; de loin, une simple teinte
  const VV = `attribute vec4 aP;varying vec3 vW,vN;${ROT}void main(){vN=ry(normal,aP.w);vW=ry(position,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, FV = pres => `varying vec3 vW,vN;
  void main(){vec3 n=normalize(vN),d=normalize(vW-cameraPosition);if(!gl_FrontFacing)n=-n;float c=abs(dot(n,d)),f=pow(1.-c,3.2);${pres ? 'vec3 g=n+(vec3(vn(vW.xz*.9+vW.y),vn(vW.zy*1.1+7.),vn(vW.yx*.9+3.))-.5)*.012;vec3 r=reflect(d,normalize(g)),s=ville(r,vW);float so=pow(max(0.,dot(r,normalize(uSunDir))),260.)*uDay*step(.02,uSunDir.y);gl_FragColor=vec4(fogged(s*mix(.9,1.15,f)+uSunCol*so*2.5,vW),clamp(.30+.62*f+so,0.,.96));' : 'gl_FragColor=vec4(fogged(textureLod(uSky,skuv(normalize(vec3(d.x,abs(d.y)+.12,d.z))),4.).rgb*.7+(1.-uDay)*vec3(.55,.40,.22),vW),.62);'}}`;
  const pl = (w, h, r, x, y, z) => new THREE.PlaneGeometry(w, h).rotateY(r).translate(x, y, z), VG = mergeGeometries([pl(9.1, 1.12, Math.PI / 2, 1.225, 1.57, 0), pl(9.1, 1.12, -Math.PI / 2, -1.225, 1.57, 0), pl(2.3, 1.24, 0, 0, 1.64, E - .02), pl(2.3, 1.24, Math.PI, 0, 1.64, -E + .02)]);
  const niveau = (geo, pres) => { const a = new Float32Array(max * 4), b = new Float32Array(max * 4), g = inst(geo, { aP: [4, a, true], aQ: [4, b, true] }, 0), o = mesh(g, mat(VS, FS, { side: THREE.DoubleSide })), v = inst(VG, {}, 0); v.setAttribute('aP', g.attributes.aP); v.setAttribute('aQ', g.attributes.aQ); const w = mesh(v, mat(VV, FV(pres), { transparent: true, depthWrite: false, side: THREE.DoubleSide })); w.layers.set(1); w.renderOrder = 2; return { a, b, g, v, o, w, n: 0 }; };
  const N0 = niveau(fond(L), true), N1 = niveau(fond(loin), false), T = { niv: [N0, N1], a: new Float32Array(max * 4), n: 0, o: [N0.o, N0.w, N1.o, N1.w],
    debut() { N0.n = N1.n = this.n = 0; }, pose(x, y, z, h, plein, graine, moi, d) { if (this.n >= max) return; this.a.set([x, y, z, h], this.n++ * 4); const q = d < 110 || moi ? N0 : N1; q.a.set([x, y, z, h], q.n * 4); q.b.set([plein, graine, moi, 0], q.n++ * 4); }, fin() { for (const q of this.niv) { q.g.instanceCount = q.v.instanceCount = q.n; q.o.visible = q.w.visible = q.n > 0; if (q.n) q.g.attributes.aP.needsUpdate = q.g.attributes.aQ.needsUpdate = true; } } };
  return T;
}

// --- Sol : chaussée, trottoirs, marquages, lampadaires et flaques réfléchissantes
function ground(size) {
  const sh = { name: 'Sol', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: `uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: COMMON + FRAG + lit(`uniform sampler2D tDiffuse,uPark;uniform float uRf;varying vec4 vR;varying vec3 vW;
  // case de stationnement sous ce point : -1, ou position 0..1 dans la case
  float slotAt(vec2 p,vec2 r,vec2 q,vec2 a){vec2 c;float d,al;if(a.x<8.&&a.y>11.){float j=floor(p.y/P);if(q.x<0.){d=1.;al=p.y-j*P;}else{d=3.;j+=1.;al=j*P-p.y;}c=vec2(r.x,j);}else if(a.y<8.&&a.x>11.){float i=floor(p.x/P);if(q.y>0.){d=0.;al=p.x-i*P;}else{d=2.;i+=1.;al=i*P-p.x;}c=vec2(i,r.y);}else return -1.;if(c.x<0.||c.y<0.||c.x>${N}.||c.y>${N}.)return -1.;float u=(al-8.-${(CASE0 - PITCH / 2).toFixed(2)})/${PITCH.toFixed(2)},k=floor(u);if(k<0.||k>4.)return -1.;return texelFetch(uPark,ivec2(int(k),int((c.y*${N + 1}.+c.x)*4.+d)),0).r>.5?fract(u):-1.;}
  float ln(float d,float w){float a=fwidth(d);return smoothstep(w+a,w-a,abs(d));}
  ${SOL}
  void main(){vec2 p=vW.xz;vec2 r=floor(p/P+.5),q=p-r*P,a=abs(q);float dist=length(vW-cameraPosition);float su=slotAt(p,r,q,a),bay=step(0.,su);int pk=parcAt(p),ru=rueAt(p);bool rx=a.x<7.+.6*bay&&pk<0,rz=a.y<7.+.6*bay&&pk<0;float n1=vn(p*1.3),n2=vn(p*.17+9.),n3=vn(p*9.);vec3 base;float wet;
   if(rx||rz){base=vec3(.062,.064,.068)*(.7+.35*n3+.3*n2);wet=smoothstep(.62-.60*uWet,.95-.55*uWet,n2*.7+n1*.3+.12)*.75+.35*uWet;float m=0.;
    if(!(rx&&rz)){float c=rx?q.x:q.y,l=rx?p.y:p.x,al=rx?a.y:a.x;m+=(ln(c-.14,.05)+ln(c+.14,.05))*step(13.,al);m+=ln(abs(c)-5.55,.05)*step(12.5,al)*mix(.6,step(.5,fract(l/1.3))*.55,bay);m+=ln(abs(c)-2.93,.05)*step(13.,al)*step(.45,fract(l/4.));if(bay>.5&&abs(c)>5.5){m+=ln(min(su,1.-su)*${PITCH.toFixed(2)},.06)*.9;base*=.80+.12*n2;base=mix(base,vec3(.018),smoothstep(.62,.85,vn(p*1.1+3.))*.6*smoothstep(1.5,.4,abs(abs(c)-6.6)));wet=max(wet,uWet*smoothstep(6.9,7.5,abs(c))*.9);}
     if(al>7.2&&al<10.8)m+=step(.5,fract(c/1.0))*.8;if(al>11.4&&al<11.9)m+=step(rx?c*sign(-q.y)*-1.:c*sign(q.x)*-1.,0.)*.9*step(abs(c),5.55);}
    base=mix(base,vec3(.42,.40,.34)*(.55+.45*n3),clamp(m,0.,1.)*(.35+.5*n1)*smoothstep(160.,60.,dist));}
   else{vec2 t=fract(p/1.6);float j=smoothstep(.0,.03,t.x)*smoothstep(.0,.03,t.y);base=vec3(.105,.105,.108)*(.7+.35*h21(floor(p/1.6)))*mix(.6,1.,mix(j,1.,smoothstep(20.,60.,dist)));wet=smoothstep(.72-.58*uWet,1.02-.55*uWet,n2*.6+n1*.4+.1)*.6+.22*uWet;float cu=min(a.x,a.y);if(cu<7.35+.5*bay)base=vec3(.20,.20,.20);
    vec2 bl=floor(p/P);if(bl.x==${PLAZA[0]}.&&bl.y==${PLAZA[1]}.){vec2 c=p-(bl+.5)*P;float d=length(c);base*=.8;base=mix(base,vec3(.02,.03,.03),smoothstep(11.,10.8,d));wet=mix(wet,1.,smoothstep(11.,10.8,d));base+=vec3(.05,.55,.42)*ln(d-11.4,.09)*3.*pw(p);base+=vec3(.05,.4,.32)*ln(d-17.,.05)*1.4*pw(p);}}
   ${SOL2}
   float cv=0.;{float ac=rx?a.x:a.y;bool jn=rx&&rz;float tr=rx||rz?min(abs(abs(ac-1.6)-.78),abs(abs(ac-4.25)-.78)):9.;float tk=rx||rz?(jn?.55:smoothstep(.42,.12,tr)*.95):smoothstep(1.5,.3,abs(min(a.x,a.y)-9.))*.55*smoothstep(.25,.6,vn(p*2.1));cv=smoothstep(.1,.62,uSnow*(1.35-.6*n1)-tk*(1.05-.55*uSnowF));vec3 sn=mix(vec3(.74,.78,.84),vec3(.42,.43,.45),clamp(tk*.8+(rx||rz?.25:0.),0.,1.))*(.92+.10*n3);base=mix(base,mix(vec3(.17,.17,.175),base,.4),uSnow*tk);base=mix(base,sn,cv);wet=mix(wet,.10,cv);wet=max(wet*smoothstep(.02,.22,uWet),uIce*.75*(1.-cv));wet=max(wet,.05);
    float lf=uSeason.y*smoothstep(6.,7.2,min(a.x,a.y))*smoothstep(10.8,8.,min(a.x,a.y))+uSeason.y*.25*(rx||rz?smoothstep(4.5,7.,ac):0.);vec2 lc=floor(p*5.5),lq=fract(p*5.5)-.5;float lh=h21(lc);lq+=vec2(h21(lc+3.)-.5,h21(lc+9.)-.5)*.5;base=mix(base,mix(vec3(.42,.17,.03),vec3(.46,.33,.05),h21(lc+5.)),step(lh,lf*.55)*step(length(lq*vec2(1.,1.7)),.24)*(1.-cv)*smoothstep(70.,20.,dist));}
   vec3 v=normalize(vW-cameraPosition);float fr=.10+.90*pow(1.-clamp(-v.y,0.,1.),3.2);
   vec2 rip=vec2(0.);if(uRain>.04&&dist<45.){for(int k=0;k<2;k++){vec2 g=p*(1.6+float(k)*.7)+float(k)*7.,c=floor(g),f=fract(g)-.5;float h=h21(c+float(k)*31.),t=fract(uT*1.3+h*7.),d=length(f+vec2(h-.5,h11(h*9.)-.5)*.5);rip+=normalize(f+1e-3)*smoothstep(.06,0.,abs(d-t*.42))*(1.-t)*.045*step(h,uRain*1.6);}}
   vec2 di=(vec2(vn(p*2.3+uT*.25),vn(p*2.3+40.-uT*.2))-.5)*.035*(1.2-wet)+rip;vec2 uv=vR.xy/vR.w+di*smoothstep(60.,4.,dist);vec3 rf=vec3(0.);float sp=(.012+.075*(1.-wet));if(uRf<.5){vec3 q=reflect(v,normalize(vec3(rip.x*3.,1.,rip.y*3.)));rf=sky(q)*mix(.45,.9,uDay)+lamps(vW+q*6.)*.5;}else for(int k=0;k<6;k++){float o=(float(k)/5.-.35+(h21(gl_FragCoord.xy+float(k)*7.)-.5)*.07)*sp;rf+=min(texture2D(tDiffuse,uv+vec2(0.,o)).rgb,vec3(3.));}if(uRf>.5)rf/=6.;if(any(isnan(rf))||any(isinf(rf)))rf=vec3(0.);
   vec3 L=lamps(vW);vec3 c=base*(amb(vec3(0,1,0))*1.5+L*mix(2.4,.95,cv))*(1.-.45*wet)+rf*fr*wet*mix(1.7,1.0,uDay);gl_FragColor=vec4(fogged(c+uSunCol*pow(max(dot(reflect(v,vec3(0.,1.,0.)),uSunDir),0.),400.)*wet*2.*shad(vW,vec3(0.,1.,0.)),vW),1.);}`) };
  const g = new Reflector(new THREE.PlaneGeometry(1700, 1700, 68, 68), { textureWidth: size, textureHeight: size / 2, shader: sh, clipBias: .001, multisample: 0 }); Object.assign(g.material.uniforms, U); g.rotation.x = -Math.PI / 2; g.position.set(N * P / 2, 0, N * P / 2); const ob = g.onBeforeRender; g.onBeforeRender = (...a) => { if (U.uRf.value > .5) ob.apply(g, a); }; return g;
}

function rainMesh() {
  const n = 5200, p = new Float32Array(n * 6), k = new Float32Array(n * 2), R = rng(4); for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(k, 1));
  const o = new THREE.LineSegments(g, mat('uniform float uCab;attribute float aE;varying float vA;varying vec3 vW;void main(){vec3 b=vec3(44.,26.,44.);vec3 q=position*b;q.y-=uT*(19.+position.x*6.);q.xz+=uWind*uT*.55;q=mod(q-cameraPosition+b*.5,b)-b*.5+cameraPosition;q.y+=aE*.62;q.xz-=uWind*aE*.022;vW=q;vA=(1.-aE*.8)*smoothstep(uCab,uCab+1.,length(q-cameraPosition)+step(uCab,.01)*2.)*(1.-uIn*inbox(vec3(q.x,uInA.y+1.,q.z),uInA-.4,uInB+.4));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);if(fract(position.z*37.7+position.x*11.3)>uRain)gl_Position=vec4(0.,0.,-2.,1.);}', 'varying float vA;varying vec3 vW;void main(){vec3 c=vec3(.10,.13,.15)*(1.-uDay)+lamps(vW)*.55+textureLod(uSky,vec2(.5,.7),7.).rgb*.45;gl_FragColor=vec4(c*vA*.5,1.);}', add)); o.frustumCulled = false; o.layers.set(1); return o;
}

function snowMesh() {
  const n = 9000, p = new Float32Array(n * 3), R = rng(14); for (let i = 0; i < n * 3; i++) p[i] = R(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const o = new THREE.Points(g, mat('uniform float uCab;varying vec3 vW;varying float vA;void main(){vec3 b=vec3(46.,24.,46.);float r=fract(position.x*91.7+position.z*13.1);vec3 q=position*b;q.y-=uT*(1.1+r*.9);q.xz+=uWind*uT*.42;q.x+=sin(uT*(.7+r)+position.y*40.)*.5;q.z+=cos(uT*(.6+r)+position.x*40.)*.5;q=mod(q-cameraPosition+b*.5,b)-b*.5+cameraPosition;vW=q;vA=smoothstep(uCab,uCab+1.,length(q-cameraPosition)+step(uCab,.01)*2.)*(1.-uIn*inbox(q,uInA-.3,uInB+.3));vec4 m=viewMatrix*vec4(q,1.);gl_PointSize=clamp((26.+22.*r)/-m.z,1.2,9.);gl_Position=projectionMatrix*m;if(r>uSnowF*1.25||-m.z<.35)gl_Position=vec4(0.,0.,-2.,1.);}', 'varying vec3 vW;varying float vA;void main(){float a=smoothstep(.5,.15,length(gl_PointCoord-.5))*vA;vec3 c=vec3(.16,.19,.24)*(1.-uDay)+lamps(vW)*.7+textureLod(uSky,vec2(.5,.75),7.).rgb*1.5;gl_FragColor=vec4(c,a*.85);}', { transparent: true, depthWrite: false })); o.frustumCulled = false; o.layers.set(1); return o;
}
// Arbres de rue : bois et feuillage dans une seule géométrie ; feuilles selon la saison, neige sur les branches
function streetTrees(city, plus = []) {
  const R = rng(77); let P0 = [], N0 = [], T0 = []; const branches = [], feuilles = [], tri = (a, b, c, t) => { const u = new THREE.Vector3().subVectors(b, a), v = new THREE.Vector3().subVectors(c, a), n = u.cross(v).normalize(); for (const q of [a, b, c]) { P0.push(q.x, q.y, q.z); N0.push(n.x, n.y, n.z); T0.push(...t); } }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const limb = (a, b, r0, r1, n = 5) => { const d = V().subVectors(b, a).normalize(), s = V().crossVectors(d, Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), t = V().crossVectors(d, s), at = (c, r, k) => V().copy(c).addScaledVector(s, Math.cos(k / n * 6.2832) * r).addScaledVector(t, Math.sin(k / n * 6.2832) * r); for (let k = 0; k < n; k++) { const A = at(a, r0, k), B = at(a, r0, k + 1), C = at(b, r1, k), D = at(b, r1, k + 1); tri(A, B, C, [0, 0]); tri(B, D, C, [0, 0]); } };
  const leaf = (c, r) => { for (let k = 0; k < 3; k++) { const a = R() * 6.28, b = R() * 3.14, u = V(Math.cos(a), Math.sin(b) * .5, Math.sin(a)).normalize().multiplyScalar(r), w = V(-Math.sin(a) * Math.cos(b), Math.sin(b) + .3, Math.cos(a) * Math.cos(b)).normalize().multiplyScalar(r), q = R(), A = V().copy(c).sub(u).sub(w), B = V().copy(c).add(u).sub(w), C = V().copy(c).add(u).add(w), D = V().copy(c).sub(u).add(w); feuilles.push([c, A, B, C, D, q]); } }, feuille = ([c, ...L], e) => { const q = L.pop(), [A, B, C, D] = L.map(p => V().copy(p).sub(c).multiplyScalar(e).add(c)); tri(A, B, C, [1, q]); tri(A, C, D, [1, q]); };
  const grow = (a, d, l, r, k) => { const b = V().copy(a).addScaledVector(d, l); branches.push([a, b, r, r * .62, k]); if (k >= 2) for (let q = 0; q < 3; q++) leaf(V().copy(a).lerp(b, .4 + R() * .7).add(V((R() - .5) * .7, (R() - .3) * .6, (R() - .5) * .7)), .30 + R() * .22); if (k > 2) return; const n = k ? 3 : 4, o = R() * 6; for (let q = 0; q < n; q++) { const g = o + q / n * 6.283 + R() * .5, e = V(Math.cos(g), 0, Math.sin(g)).multiplyScalar(.55 + R() * .3).add(V().copy(d).multiplyScalar(.85)).normalize(); grow(b, e, l * (k ? .72 : .42), r * .6, k + 1); } };
  grow(V(0, 0, 0), V(.02, 1, .01).normalize(), 2.5, .13, 0); // de loin : moins de branches, moins de feuilles mais plus grandes ; la silhouette reste la même
  const geos = [[5, 9, 1, 1], [3, 3, 2, 1.36], [3, 1, 6, 2.3]].map(([n, prof, un, e]) => { P0 = []; N0 = []; T0 = []; for (const [a, b, r0, r1, k] of branches) if (k <= prof) limb(a, b, r0, r1, n); feuilles.forEach((f, i) => { if (i % un === 0) feuille(f, e); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(T0, 2)); return g; });
  const L = [], pots = [], solids = [], put = (x, z) => { const bx = Math.floor(x / P), bz = Math.floor(z / P); if (bx < 0 || bz < 0 || bx >= N || bz >= N) return; const zn = city.zone[bz * N + bx]; if (R() > [.8, .35, .6, .05, .22][zn]) return; if (city.stations.some(s => Math.abs(s.door.x - x) + Math.abs(s.door.z - z) < 6) || city.B.some(b => Math.abs(b.gar.x - x) + Math.abs(b.gar.z - z) < 5)) return; L.push(x, 0, z, R() * 6.28); pots.push([x, 0, z, 1.0, .34, 1.0, .10, .10, .105, 0], [x, .30, z, .86, .06, .86, .05, .035, .025, 0]); solids.push([x, z, .9, .9, .4]); };
  for (let i = 0; i <= N; i++) for (let k = 0; k < N; k++) for (const s of [-1, 1]) for (const o of [24, 40]) { put(i * P + s * 8.05, k * P + o); put(k * P + o, i * P + s * 8.05); }
  for (const [x, z, s] of plus) L.push(x, s || .01, z, R() * 6.28);
  const bosquet = makeBosquet(new Float32Array(L), geos, mat(`attribute vec4 aP;attribute vec2 aK;varying vec3 vW,vN;varying vec2 vU,vK;${ROT}void main(){vK=vec2(aK.x,aK.x>.5?aK.y:0.);float z=(.92+.25*h21(aP.xz))*(1.+aP.y);vec3 p=position*z,n=normal;vU=vec2(float(gl_VertexID%6==1||gl_VertexID%6==2||gl_VertexID%6==4),float(gl_VertexID%6==2||gl_VertexID%6==4||gl_VertexID%6==5));float w=length(uWind),k=max(0.,p.y-1.)*.012;p.xz+=ry(vec3(uWind.x,0.,uWind.y),-aP.w).xz*k*(.5+.5*sin(uT*1.7+aP.x))+sin(uT*(2.+w*.4)+position.yx*4.+aP.x)*k*.35*(1.+w*.3);vN=ry(n,aP.w);vW=ry(p,aP.w)+vec3(aP.x,aP.y==0.?.3:-.05,aP.z);vK.y=fract(aK.y+h21(aP.xz));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `varying vec3 vW,vN;varying vec2 vU,vK;void main(){if(vK.x>.5){vec2 q=vU*5.,c=floor(q),f=fract(q)-.5;float r=h21(c+vK.y*91.);f+=vec2(h21(c+3.+vK.y)-.5,r-.5)*.4;if(r+.0>uSeason.x*.86+.0||length(f*vec2(1.,1.5))>.42)discard;}if(uShP>.5){gl_FragColor=vec4(0.);return;}vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 b;float tr=0.;if(vK.x<.5){b=vec3(.075,.055,.042);b=snowOn(b,vW,n.y+.25);}else{float r=vK.y;vec3 g=mix(vec3(.045,.115,.028),vec3(.10,.17,.035),r),a=r<.4?vec3(.42,.14,.02):r<.75?vec3(.46,.28,.03):vec3(.34,.06,.03);b=mix(mix(g,vec3(.17,.16,.05),uSeason.z*.6),a,smoothstep(r*.5,r*.5+.5,uSeason.y));b*=.75+.5*h21(floor(vU*5.)+r);n=normalize(n+vec3(0.,.8,0.));tr=1.;b=snowOn(b,vW,.62);}
    vec3 l=lamps(vW);vec3 c=b*(amb(n)*1.6+l*1.3)+tr*b*uSunCol*.35*shad(vW,uSunDir);gl_FragColor=vec4(fogged(c,vW),1.);}`, { side: THREE.DoubleSide })); return { o: [...bosquet.o, boxes(pots)], solids, bosquet };
}
// Guidage GPS : tirets en forme de flèche posés au sol, parcourus par une onde vers la destination
function trailMesh() {
  const max = 110, a = new Float32Array(max * 4), v = [], pt = [[0, .62], [.33, .20], [.33, -.50], [0, -.17], [-.33, -.50], [-.33, .20]], tri = [[0, 1, 3], [1, 2, 3], [0, 3, 5], [5, 3, 4]]; for (const t of tri) for (const k of [...t].reverse()) v.push(pt[k][0], 0, pt[k][1]);
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const ys = new Float32Array(max), g = inst(b, { aP: [4, a, true], aY: [1, ys, true] }, 0);
  const o = mesh(g, mat(`attribute vec4 aP;attribute float aY;varying vec3 vW;varying vec2 vL;varying float vS;${ROT}void main(){vL=position.xz;vS=aP.w;vW=ry(position,aP.z)+vec3(aP.x,.085+aY,aP.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, `varying vec3 vW;varying vec2 vL;varying float vS;void main(){float w=fract(vS*.055-uT*.75),p=smoothstep(.0,.12,w)*smoothstep(.5,.12,w),e=smoothstep(.33,.20,abs(vL.x)),d=length(vW-cameraPosition);vec3 c=mix(vec3(.05,.62,.74),vec3(.45,1.,.98),p)*(.42+.75*p*uFlick+.25*(1.-uFlick))*mix(1.,1.9,uDay);gl_FragColor=vec4(c*mix(1.25,1.,e),(.62+.38*p)*smoothstep(150.,60.,d)*smoothstep(.5,2.2,d));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -90 })); o.layers.set(1); o.renderOrder = 2; o.visible = false; o.userData = { a, ys, g, max }; return o;
}
function boltMesh() { const n = 160, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const o = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { uFlash: S.uFlash }, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uFlash;void main(){gl_FragColor=vec4(vec3(.75,.82,1.)*uFlash*14.,1.);}', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); o.frustumCulled = false; o.visible = false;
  o.userData.strike = (x, z, dist) => { const a = Math.random() * 6.28, X = x + Math.cos(a) * dist, Z = z + Math.sin(a) * dist, p = g.attributes.position; let k = 0; const seg = (ax, ay, az, bx, by, bz) => { if (k < n) { p.setXYZ(k * 2, ax, ay, az); p.setXYZ(k * 2 + 1, bx, by, bz); k++; } }, run = (px, py, pz, end, s, br) => { while (py > end && k < n) { const nx = px + (Math.random() - .5) * s, ny = py - s * (.35 + Math.random() * .5), nz = pz + (Math.random() - .5) * s; seg(px, py, pz, nx, ny, nz); if (br && Math.random() < .16) run(nx, ny, nz, ny - 60 - Math.random() * 90, s * .7, false); px = nx; py = ny; pz = nz; } }; run(X, 520, Z, 20, 26, true); for (; k < n; k++) { p.setXYZ(k * 2, 0, -99, 0); p.setXYZ(k * 2 + 1, 0, -99, 0); } p.needsUpdate = true; }; return o; }
// --- Décor statique : lampadaires, rails, stations, portes, arbre holographique
function statics(city, roof) {
  const voies = [], L = [...roof], cones = [], dark = [.07, .075, .085, 0], E = N * P;
  const lamp = (x, z, ax, r, s) => { const k = r + (ax ? 40 : 0); L.push([x, 0, z, .14, 6.6, .14, ...dark], [x - (ax ? 0 : s * .8), 6.5, z - (ax ? s * .8 : 0), ax ? .24 : 1.8, .1, ax ? 1.8 : .24, ...dark]); cones.push([x - (ax ? 0 : s * 1.3), z - (ax ? s * 1.3 : 0), k]); };
  for (let i = 0; i <= N; i++) for (let k = 0; k < N * 2; k++) for (const s of [-1, 1]) { lamp(i * P + s * 7.7, k * 32 + 16, 0, i, s); lamp(k * 32 + 16, i * P + s * 7.7, 1, i, s); }
  // feux tricolores dessinés à part ; poteaux ici
  const OUT = [[0, -1], [0, 1], [-1, 0], [1, 0]], glow = [[1, .62, .3], [.45, .8, 1], [1, .75, .4], [1, .25, .55], [1, .45, .1]];
  for (const b of city.B) { if (b.type === PARC) continue; const [nx, nz] = OUT[b.door.side], x = b.x + nx * (b.w / 2 + .1) + (b.maison && nz ? b.door.x - b.x : 0), z = b.z + nz * (b.d / 2 + .1) + (b.maison && nx ? b.door.z - b.z : 0), c = glow[b.type]; L.push([x, 0, z, nx ? .25 : 2.2, 2.75, nx ? 2.2 : .25, .03, .035, .04, 0], [x + nx * .14, .08, z + nz * .14, nx ? .06 : 1.5, 2.3, nx ? 1.5 : .06, c[0] * .55, c[1] * .55, c[2] * .55, 1], [x + nx * .5, 2.85, z + nz * .5, nx ? 1.2 : 2.8, .1, nx ? 2.8 : 1.2, .08, .085, .09, 0], [x + nx * 1.1, 2.86, z + nz * 1.1, nx ? .06 : 2.8, .07, nx ? 2.8 : .06, ...c, 1.6]); }
  // Garages : portail sombre, cadre et seuil hachuré ; aires de navette sur les toits ; marquises des salles
  for (const b of city.B) { const G = b.gar, [nx, nz] = OUT[G.side], hz = G.side < 2, big = b.h > 7 ? 4.1 : 3.6, ox = G.x - nx * 2.25, oz = G.z - nz * 2.25, q = (o, y, f, w, h, d, ...c) => L.push([ox + (hz ? o : nx * f), y, oz + (hz ? nz * f : o), hz ? w : d, h, hz ? d : w, ...c]), c = glow[b.type] || [.3, .7, 1]; if (b.sub === 'rue' || b.sub === 'noel') continue; q(0, 0, .03, 4.2, big, .06, .010, .011, .013, 0); for (const s of [-1, 1]) q(s * 2.2, 0, .10, .22, big + .2, .24, .11, .115, .12, 0); q(0, big, .10, 4.62, .24, .24, .11, .115, .12, 0); q(0, big - .08, .16, 3.9, .06, .05, ...c, 1.3); for (let k = 0; k < 3; k++) q(0, big - .30 - k * .16, .07, 4.0, .11, .05, .13, .135, .14, 0); q(0, 0, 2.05, 4.3, .022, 4.1, .085, .087, .09, 0); for (const s of [-1, 1]) q(s * 2.05, 0, 2.05, .12, .03, 4.1, .62, .44, .05, 0); for (const s of [-1, 1]) q(s * 2.42, 1.3, .16, .10, .34, .10, s < 0 ? 1 : .1, s < 0 ? .10 : 1, s < 0 ? .06 : .5, 1.2);
    if (b.h > 14) { const x = b.x + b.w * .15, z = b.z + b.d * .15; L.push([x, b.h, z, 5.6, .30, 5.6, .10, .105, .11, 0], [x, b.h + .30, z, 4.2, .02, 4.2, .012, .013, .015, 0]); for (const s of [-1, 1]) for (const e of [-1, 1]) L.push([x + s * 2.5, b.h + .3, z + e * 2.5, .3, .14, .3, .1, .9, 1, 2.8]); }
    if (b.sub === 'cine' || b.sub === 'theatre') { const D = b.door, [mx, mz] = OUT[D.side], h = D.side < 2, fx = b.x + mx * b.w / 2, fz = b.z + mz * b.d / 2, w = Math.min((h ? b.w : b.d) - 3, 15), p = (o, y, f, W, H, De, ...c) => L.push([fx + (h ? o : mx * f), y, fz + (h ? mz * f : o), h ? W : De, H, h ? De : W, ...c]), A = b.sub === 'cine' ? [.1, .85, 1] : [1, .62, .18]; p(0, 3.35, 1.2, w, .75, 2.4, .05, .045, .05, 0); p(0, 3.30, 1.2, w - .5, .05, 2.0, 1, .86, .62, .9); for (const y of [3.33, 4.05]) p(0, y, 2.42, w, .07, .05, ...A, 1.7); for (let k = 0; k < w / .8; k++) p(-w / 2 + .4 + k * .8, 3.64, 2.44, .16, .16, .06, 1, .82, .45, k % 2 ? 2.7 : 1.5); for (const s of [-1, 1]) { p(s * 4.6, .55, .12, 1.9, 2.55, .10, .07, .072, .078, 0); p(s * 7.0 * Math.min(1, w / 15), .0, 2.1, .28, 3.35, .28, .10, .09, .07, 0); } } }
  for (const l of city.lines) { if (l.bus) continue;
    const pts = l.pts.map(([x, z]) => [x, l.y, z]), rub = (w, h, dy, off, ...c) => voies.push({ pts, w, h, dy, off, c, ferme: true }); // poutre continue : caisson, semelle basse reliée par des montants, deux rails de guidage, liseré
    rub(1.0, .50, -.56, 0, .13, .135, .145, 0); rub(.62, .16, -1.02, 0, .09, .095, .105, 0); for (const o of [-.36, .36]) rub(.12, .07, -.06, o, .30, .31, .33, 0); rub(.16, .03, -1.05, 0, 1, .42, .08, .9);
    for (let s = 1; s < l.len; s += 4.1) { const [x, z] = linePos(l, s); L.push([x, l.y - .88, z, .34, .34, .34, .11, .115, .125, 0]); }
    if (l.name === 'Boucle inverse') continue; for (let s = 0; s < l.len; s += 16) { const [x, z] = linePos(l, s), mx = Math.round(x / P) * P, mz = Math.round(z / P) * P, vx = Math.abs(x - mx) < Math.abs(z - mz), px = vx ? mx : x, pz = vx ? z : mz; const q = vx ? Math.abs(z - mz) : Math.abs(x - mx); if (q < 14) continue; L.push([px, 0, pz, .8, l.y - .8, .8, .10, .105, .115, 0], [px, l.y - 1.3, pz, vx ? 5 : 1.1, .76, vx ? 1.1 : 5, .10, .105, .115, 0], [px, l.y - 2.0, pz, vx ? 2.6 : .9, .7, vx ? .9 : 2.6, .09, .095, .105, 0]); }
  }
  for (const s of city.stations) { if (s.bus) { const D = s.door, hz = D.side < 2, nx = D.side === 2 ? 1 : D.side === 3 ? -1 : 0, nz = D.side === 0 ? 1 : D.side === 1 ? -1 : 0, q = (o, y, off, w, h, d, ...c) => L.push([D.x + (hz ? o : nx * off), y, D.z + (hz ? nz * off : o), hz ? w : d, h, hz ? d : w, ...c]); q(0, 2.5, 1.05, 4.4, .10, 1.5, .08, .085, .09, 0); q(0, 2.47, 1.05, 4.0, .03, .16, .75, .92, 1, 1.5); q(0, .3, 1.68, 4.2, 2.1, .05, .05, .10, .115, .10); for (const e of [-2.05, 2.05]) q(e, 0, 1.7, .10, 2.5, .10, .10, .105, .11, 0); q(-1.0, .42, 1.45, 1.9, .07, .42, .30, .17, .08, 0); q(2.9, 0, -.7, .09, 3.3, .09, .10, .105, .11, 0); q(2.9, 2.65, -.7, .62, .62, .10, 1, .5, .08, 1.5); continue; }
    const D = s.door, hz = D.side < 2, cx = hz ? D.x : Math.round(D.x / P) * P, cz = hz ? Math.round(D.z / P) * P : D.z, y = Math.abs(cz - 5 * P) < 1 ? 15 : 9; for (const q of [-1, 1]) { const o = q * 5.2; L.push([hz ? cx : cx + o, y - .3, hz ? cz + o : cz, hz ? 26 : 3.2, .35, hz ? 3.2 : 26, .16, .165, .17, 0], [hz ? cx : cx + q * 3.7, y + .06, hz ? cz + q * 3.7 : cz, hz ? 26 : .14, .08, hz ? .14 : 26, 1, .5, .1, .75], [hz ? cx : cx + o, y + 3.4, hz ? cz + o : cz, hz ? 24 : 3.6, .14, hz ? 3.6 : 24, .1, .105, .11, 0], [hz ? cx : cx + o, y + 3.32, hz ? cz + o : cz, hz ? 22 : .3, .07, hz ? .3 : 22, .8, .92, 1, .8]); for (const e of [-10, -3, 3, 10]) L.push([hz ? cx + e : cx + q * 6.6, y, hz ? cz + q * 6.6 : cz + e, .16, 3.4, .16, ...dark]); }
  }
  const g = new THREE.ConeGeometry(2.6, 6.2, 14, 1, true).translate(0, 3.3, 0), A = new Float32Array(cones.length * 3); cones.forEach((c, i) => A.set(c, i * 3));
  const cone = mesh(inst(g, { aP: [3, A] }, cones.length), mat('attribute vec3 aP;varying vec3 vW,vC;varying float vY,vF;void main(){vW=position+vec3(aP.x,0.,aP.y);vY=position.y/6.4;vC=lampCol(aP.z);vec3 v=normalize(cameraPosition-vW);vF=abs(dot(normalize(normal*vec3(1,0,1)),normalize(v*vec3(1,0,1))));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', 'varying vec3 vW,vC;varying float vY,vF;void main(){float a=vF*vF*pow(clamp(vY,0.,1.),2.2)*(.7+.5*vn(vec2(vW.x+vW.z,vW.y*1.5-uT*.6)));a*=exp(-length(vW-cameraPosition)*.016)*pw(vW.xz)*uLamp*smoothstep(1.5,5.,length(vW-cameraPosition));gl_FragColor=vec4(vC*a*(.08+.13*max(uRain,uSnowF)+.10*smoothstep(.006,.02,uFog)),1.);}', { ...add, side: THREE.DoubleSide })); cone.layers.set(1);
  const bulb = boxes(cones.map(([x, z, k]) => { const f = v => { v = v * .1031 % 1; v *= v + 33.33; v *= v + v; return v % 1; }, r = f(k * 3.7 + 1.3), c = r < .4 ? [1, .55, .2] : r < .7 ? [.3, .9, .95] : r < .88 ? [1, .3, .45] : [.9, .85, .7]; return [x, 6.4, z, .5, .08, .5, ...c, 2.4]; }));
  return [boxes(L), rubans(voies), cone, bulb];
}
const h11 = p => { p = p * .1031 % 1; p *= p + 33.33; p *= p + p; return p % 1; };
// --- Détails de façade et mobilier de rue. Renvoie aussi les obstacles pour la marche.
function dressing(city) {
  const R = rng(city.seed + 31), L = [], solids = [], vents = [], wires = [], OUT = [[0, -1], [0, 1], [-1, 0], [1, 0]], G = [.10, .105, .115, 0], D = [.05, .055, .06, 0];
  for (const b of city.B) if (b.type !== PARC && !b.maison) for (let side = 0; side < 4; side++) {
    const [nx, nz] = OUT[side], hz = side < 2, fw = hz ? b.w : b.d, X = b.x + nx * b.w / 2, Z = b.z + nz * b.d / 2, lot = hz ? (nz < 0 ? Z - Math.floor(Z / P) * P : (Math.floor(Z / P) + 1) * P - Z) : (nx < 0 ? X - Math.floor(X / P) * P : (Math.floor(X / P) + 1) * P - X); if (lot > 14) continue; // façade sur cour
    const put = (o, y, w, h, d, c, off = 0) => L.push([X + (hz ? o : nx * (d / 2 + off)), y, Z + (hz ? nz * (d / 2 + off) : o), hz ? w : d, h, hz ? d : w, ...c]);
    const t1 = b.h > 60 ? b.h * .42 : b.h > 26 && b.seed > .4 ? b.h * .42 : b.h, top = Math.min(t1 - 3, 34), ty = b.type; let cw = ty > 3 ? 5.5 : ty === 1 ? 1.7 + h11(b.seed * 7) * 1.2 : 2.6 + h11(b.seed * 7) * 1.4; const cols = Math.max(1, Math.floor((fw - 1.2) / cw)); cw = (fw - 1.2) / cols; const cx = i => -fw / 2 + .6 + (i + .5) * cw;
    if (ty !== 1 && ty !== 4) {
      const bal = b.seed * 17 % 1 < .5 && ty === 0;
      for (let f = 0; 4.6 + f * 3.3 < top; f++) for (let i = 0; i < cols; i++) { const y = 4.6 + f * 3.3, q = R(); if (bal && (i + (b.seed * 9 | 0)) % 2 === 0) { put(cx(i), y - .12, cw * .92, .12, 1.0, G); put(cx(i), y + .82, cw * .92, .05, .05, D, .95); put(cx(i), y + .0, cw * .92, .74, .03, [.09, .11, .12, 0], .95); for (const s of [-1, 1]) put(cx(i) + s * cw * .45, y, .04, .85, 1.0, D); if (q < .22) for (let k = 0; k < 4; k++) put(cx(i) + (k - 1.5) * .42, y + .95 + (k % 2) * .06, .32, .55, .03, [[.42, .12, .10], [.32, .32, .30], [.08, .22, .26], [.40, .30, .10]][(k + i + f) % 4].concat(0), .45); } else if (q < .24) { put(cx(i) + cw * .22, y - .02, .78, .56, .36, [.21, .215, .22, 0]); put(cx(i) + cw * .22, y + .06, .40, .40, .02, D, .36); if (R() < .3) vents.push([X + (hz ? cx(i) : nx * .7), y + .4, Z + (hz ? nz * .7 : cx(i)), .55]); } }
      for (let k = 0; k < 2; k++) { const o = (R() - .5) * (fw - .6); put(o, 0, .13, top, .13, [.12, .085, .06, 0], .02); for (let y = 2; y < top; y += 4) put(o, y, .2, .07, .18, D); }
    }
    if (ty === 1) for (let k = 1; k < 3; k++) put(0, 4.4 + k * 9.9, fw * .98, .35, .3, G);
    if (ty === 4) { for (let k = 0; k < 3; k++) { const o = (R() - .5) * fw * .8; put(o, 0, .42, Math.min(b.h, 14), .42, [.16, .15, .14, 0], .05); } vents.push([X + (hz ? 0 : nx * .8), 3, Z + (hz ? nz * .8 : 0), 1.2]); }
    if (side !== b.door.side) { if (R() < .3 && side !== b.gar.side) put(0, 0, 2.6, 3.1, .12, [.10, .10, .105, 0]); continue; }
    if (ty === 2 || ty === 3) { const c = NEON[b.seed * 60 % 6 | 0]; put(0, 4.0, Math.min(fw * .9, 13), .16, 1.15, [c[0] * .22 + .03, c[1] * .22 + .03, c[2] * .22 + .03, 0]); put(0, 3.95, Math.min(fw * .9, 13), .05, .05, [...c, 1.8], 1.12); if (ty === 2) { vents.push([X + (hz ? fw * .3 : nx * .5), 3.7, Z + (hz ? nz * .5 : fw * .3), .8]); for (let k = -3; k <= 3; k++) if (Math.abs(k) > 0) put(k * 1.2, 3.35, .30, .42, .30, [1, .22, .08, .85], .7); } }
    for (const s of [-1, 1]) { const o = s * (3.2 + R() * Math.max(.1, fw / 2 - 5)); if (Math.abs(o) > fw / 2 - 1.2) continue; const q = R(), wx = X + (hz ? o : nx * .42), wz = Z + (hz ? nz * .42 : o);
      if (q < .5 && ty !== 1) { const n = R() < .5 ? 2 : 1; for (let k = 0; k < n; k++) { const a = o + k * 1.02 * s, c = NEON[R() * 6 | 0]; put(a, 0, .96, 1.9, .72, [c[0] * .25 + .05, c[1] * .25 + .05, c[2] * .25 + .05, 0]); put(a, .92, .80, .82, .02, [.75, .88, .95, .55], .72); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) put(a - .32 + i * .128, .96 + r * .26, .075, .15, .02, [...NEON[(i * 7 + r * 3 + (b.id | 0)) % 6].map(v => v * .7), .5], .74); put(a, 1.77, .82, .10, .02, [...c, 1.5], .72); put(a, .22, .6, .16, .02, D, .72); } solids.push([wx + (hz ? (n - 1) * .51 * s : 0), wz + (hz ? 0 : (n - 1) * .51 * s), hz ? n : .8, hz ? .8 : n, 1.9]); }
      else if (q < .72) { for (let k = 0; k < 3; k++) { const w = .5 + R() * .3; put(o + (k - 1) * .72, 0, w, .35 + R() * .5, .55, [[.16, .11, .06, 0], [.08, .13, .12, 0], [.14, .14, .14, 0]][k]); } solids.push([wx, wz, hz ? 2.2 : .8, hz ? .8 : 2.2, 1]); }
      else if (q < .86) { put(o, 0, .06, 1.05, .06, D, .3); put(o, 0, 1.3, .9, .7, [.07, .17, .12, 0]); put(o, .9, 1.34, .08, .74, D); solids.push([wx, wz, hz ? 1.4 : .8, hz ? .8 : 1.4, 1]); } }
  }
  // câbles et lanternes au-dessus des rues animées
  for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) for (const ax of [0, 1]) for (let k = 0; k < 3; k++) { const z = [i * P, (j + (k + .7) / 3.7) * P], bx = ax ? j : i, bz = ax ? i : j, zn = city.zone[Math.min(N - 1, bz) * N + Math.min(N - 1, bx)]; if (!(zn === 1 || zn === 4 || (zn === 2 && k === 1))) continue; if (R() < .3) continue; if (dansParc(ax ? z[1] : z[0], ax ? z[0] : z[1], 14)) continue; const y = 8.2 + R() * 4 + (R() < .5 ? 3 : 0), sag = .7 + R(), lan = R() < .5, c = NEON[[0, 2, 5][R() * 3 | 0]]; let pr = null; for (let q = 0; q <= 12; q++) { const f = q / 12, o = -11.2 + 22.4 * f, Y = y - sag * (1 - (2 * f - 1) ** 2), p = ax ? [z[1], Y, z[0] + o] : [z[0] + o, Y, z[1]]; if (pr) wires.push(...pr, ...p); pr = p; if (lan && q > 0 && q < 12 && q % 2) L.push([p[0], Y - .5, p[2], .30, .42, .30, ...c, .95], [p[0], Y - .08, p[2], .16, .08, .16, ...D]); } }
  for (let i = 0; i <= N; i++) for (let k = 0; k < 9; k++) { const o = (k + .15 + R() * .7) / 9 * N * P, s = R() < .5 ? -2.2 : 2.2, v = R() < .5 ? [i * P + s, 0, o, 1] : [o, 0, i * P + s, 1]; if (!dansParc(v[0], v[2], 1)) vents.push(v); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const wire = new THREE.LineSegments(wg, mat('varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', 'varying vec3 vW;void main(){gl_FragColor=vec4(fogged(vec3(.012),vW),1.);}')); wire.frustumCulled = false;
  // vapeur : volutes orientées vers la caméra
  const n = vents.length * 3, A = new Float32Array(n * 4), S = new Float32Array(n); vents.forEach((v, i) => { for (let k = 0; k < 3; k++) { A.set(v, (i * 3 + k) * 4); S[i * 3 + k] = k / 3 + i * .37; } });
  const st = mesh(inst(new THREE.PlaneGeometry(1, 1), { aP: [4, A], aS: [1, S] }, n), mat(`attribute vec4 aP;attribute float aS;varying vec2 vU;varying vec3 vW;varying float vA,vS;void main(){float t=fract(uT*.16+aS),z=aP.w*(.7+t*2.3);vec3 c=aP.xyz+vec3(sin(aS*9.+uT*.4)*.25*t+t*t*.8,t*3.3*aP.w,0.),r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vU=uv;vS=aS;vW=c+(r*position.x+vec3(0,1,0)*position.y)*z;vA=smoothstep(0.,.15,t)*pow(1.-t,1.4);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);if(length(c-cameraPosition)>85.)gl_Position=vec4(0.,0.,-2.,1.);}`,
    `varying vec2 vU;varying vec3 vW;varying float vA,vS;void main(){vec2 q=vU-.5;float d=length(q)*2.,m=vn(vU*3.2+vec2(vS*17.,-uT*.35))*.65+vn(vU*7.+vec2(vS*5.,-uT*.6))*.35,a=smoothstep(1.,.15,d)*smoothstep(.28,.75,m)*vA*.42*smoothstep(1.2,4.,length(vW-cameraPosition));if(uIn*inbox(vW,uInA,uInB)>.5)a=0.;vec3 c=amb(vec3(0,1,0))*1.6+lamps(vW)*.75;gl_FragColor=vec4(fogged(c,vW),a);}`, { transparent: true, depthWrite: false })); st.layers.set(1); st.renderOrder = 3;
  return { o: [boxes(L), wire, st], solids };
}
function tree() { // l'Arbre : hologramme de feuillage, dernier souvenir végétal
  const R = rng(12), p = [], c = [], grow = (x, y, z, a, b, l, d) => { const X = x + Math.cos(a) * Math.sin(b) * l, Y = y + Math.cos(b) * l, Z = z + Math.sin(a) * Math.sin(b) * l; const n = 60 / (d + 1); for (let k = 0; k < n; k++) { const f = k / n, w = .28 / (d + 1) ** .8; p.push(x + (X - x) * f + (R() - .5) * w, y + (Y - y) * f, z + (Z - z) * f + (R() - .5) * w); c.push(0); } if (d > 4) { for (let k = 0; k < 9; k++) { p.push(X + (R() - .5) * 1.8, Y + (R() - .5) * 1.5, Z + (R() - .5) * 1.8); c.push(.4 + R() * .6); } return; } const m = d < 1 ? 5 : 3; for (let k = 0; k < m; k++) grow(X, Y, Z, a + k / m * 6.28 + R(), Math.min(1.5, b * .6 + .28 + R() * .5), l * (.68 + R() * .16), d + 1); };
  grow(0, 0, 0, 0, .04, 4.6, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(c, 1));
  const o = new THREE.Points(g, mat('attribute float aL;varying vec3 vC,vW;void main(){vec3 p=position;float a=uT*.05;p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;p+=aL*.16*sin(uT*.8+position.yzx*1.3);p*=1.15;p+=vec3(' + ((PLAZA[0] + .5) * P).toFixed(1) + ',.6,' + ((PLAZA[1] + .5) * P).toFixed(1) + ');vW=p;float g=smoothstep(.05,.0,abs(fract(p.y*.05-uT*.06)-.5))*uFlick;vC=mix(vec3(.10,.62,.55),mix(vec3(.12,.95,.55),vec3(1.,.42,.55),step(.9,aL)),step(.01,aL))*(.42+g*1.2)*pw(p.xz);vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=clamp((aL>0.?105.:62.)/-m.z,1.2,9.);gl_Position=projectionMatrix*m;}', 'varying vec3 vC,vW;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(q));gl_FragColor=vec4(vC*a*exp(-length(vW-cameraPosition)*.005)*(1.-uDay*.4),1.);}', add)); o.frustumCulled = false; return o;
}
function trafficLights() {
  const n = (N + 1) ** 2 * 4, L = [], A = new Float32Array(n * 4), C = new Float32Array(n * 4); let k = 0; const who = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) for (let d = 0; d < 4; d++) { if (carrefourFerme(i, j)) continue; const dx = [1, 0, -1, 0][d], dz = [0, 1, 0, -1][d], x = i * P - dx * 11.6 - dz * 7.6, z = j * P - dz * 11.6 + dx * 7.6; L.push([x, 0, z, .12, 4.2, .12, .07, .075, .08, 0], [x, 3.4, z, .34, .95, .34, .03, .03, .035, 0]); A.set([x - dx * .2, 3.87, z - dz * .2, Math.atan2(-dx, -dz)], k * 4); who.push([i, j, d & 1]); k++; }
  const g = inst(new THREE.PlaneGeometry(.3, .9), { aP: [4, A], aC: [4, C, true] }, k), o = mesh(g, mat(`attribute vec4 aP,aC;varying vec2 vU;varying float vS;varying vec3 vW;${ROT}void main(){vU=uv;vS=aC.x;vW=ry(position,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, 'varying vec2 vU;varying float vS;varying vec3 vW;void main(){float y=vU.y*3.,i=floor(y),d=length((vec2(vU.x,fract(y))-.5));float on=step(abs(i-(vS>.5?0.:2.)),.1);vec3 c=(i<.5?vec3(.1,1.,.6):i<1.5?vec3(1.,.6,.1):vec3(1.,.08,.06))*smoothstep(.42,.34,d)*(.05+on*2.4);gl_FragColor=vec4(fogged(c,vW),1.);}'));
  return { o, poles: boxes(L), update(t) { const a = g.attributes.aC; for (let q = 0; q < k; q++) { const [i, j, ax] = who[q]; const [gr, e] = light(i, j, t, ax); a.array[q * 4] = gr && e < 16 ? 1 : 0; } a.needsUpdate = true; } };
}
export function makeWorld(city, refl = 1024) {
  const scene = new THREE.Scene(), pd = new Uint8Array(N * N * 4).fill(255), pt = new THREE.DataTexture(pd, N, N); pt.needsUpdate = true; U.uPow.value = pt; { const d = new Uint8Array(NSEG * 5 * 4); for (const o of city.slots) d[(o.seg * 5 + o.k) * 4] = 255; const t = new THREE.DataTexture(d, 5, NSEG); t.needsUpdate = true; U.uPark.value = t; }
  const b = buildings(city), sg = signs(city), st = statics(city, b.roof), pe = people(false), ph = people(true), dr = dressing(city), fl = fleet(), li = lieux(city), vo = voiesRendu(city), dro = makeDrones(city), tr0 = streetTrees(city, li.arbres), sn = snowMesh(), bolt = boltMesh(), trail = trailMesh(), tr = trainMesh(), tl = trafficLights(), gr = ground(refl), rain = rainMesh();
  const arbre = tree(); scene.add(b.o, ...sg, ...li.o, ...st, ...vo.o, ...dro.o, ...dr.o, ...pe, ...ph, ...fl.o, ...tr0.o, sn, bolt, trail, ...tr.o, tl.o, tl.poles, gr, arbre, rain);
  // repère d'objectif : colonne de lumière
  const beam = mesh(new THREE.CylinderGeometry(.9, .9, 60, 20, 1, true).translate(0, 30, 0), mat('varying float vY;varying vec3 vW;void main(){vY=position.y;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', 'varying float vY;varying vec3 vW;void main(){float a=exp(-vY*.07)*(.55+.45*sin(vY*3.-uT*5.));gl_FragColor=vec4(vec3(1.,.62,.12)*a*.8,1.);}', { ...add, side: THREE.DoubleSide })); beam.visible = false; scene.add(beam);
  const own = b.o.userData.own, lit = b.o.userData.lit, vit = li.o[0].geometry.attributes.aC;
  // un immeuble tombé emporte ses enseignes, balcons, portes et toits ; l'inverse le remet à neuf
  const pieces = [...sg, ...li.pieces, st[0], dr.o[0], dro.o[3]], gardes = new Map(), voisins = b => city.B.filter(q => q.block === b.block);
  const effacer = (b, h, on) => { const V = voisins(b), ec = (q, x, z) => Math.max(Math.abs(x - q.x) - q.w / 2, Math.abs(z - q.z) - q.d / 2); if (!on) { for (const [a, i, v] of gardes.get(b.id) || []) { a.array[i] = v; a.needsUpdate = true; } gardes.delete(b.id); return; } if (gardes.has(b.id)) return; const L = []; gardes.set(b.id, L);
    for (const o of [...pieces, ...(W_.ajouts || [])]) { const a = o.geometry.attributes.aP, w = a.itemSize; for (let i = 0; i < a.count; i++) { const x = a.array[i * w], y = a.array[i * w + 1], z = a.array[i * w + 2], e = ec(b, x, z); if (e > 1.75 || y < -500 || V.some(q => q !== b && ec(q, x, z) < e)) continue; L.push([a, i * w + 1, y]); a.array[i * w + 1] = -1e3; a.needsUpdate = true; } } };
  for (const o of [vo.o[0], st[1]]) decoupe(o);
  const W_ = { scene, regarde, bosquet: tr0.bosquet, champ: null, lots: [], allege(multi) { // une fois tout le décor posé : boîtes réunies ; véhicules réunis si la carte sait dessiner en rafale
      this.champ = champDe(scene); if (!multi) return; const V = fl.M.flatMap(m => [m.near.mesh, m.far.mesh]), G = fl.M.filter(m => m.near.glass).map(m => m.near.glass), de = new Map(fl.M.map(m => [m.near.mesh, m.far.mesh])), ou = (m, i) => { const a = m.geometry.attributes.aP.array; return [a[i * 4], a[i * 4 + 2], 8]; }, L = [makeLot(V, ['aP', 'aQ', 'aZ'], { ext: ['uHl', 'uPaint'], ou, allege: m => de.get(m) }), makeLot(G, ['aP', 'aQ', 'aZ'], { ext: ['uHl', 'uPaint'], ou, max: 256 })]; for (const l of L) { scene.add(l.o); this.lots.push(l); } },
    batis: b.o.userData, effacer, ajouts: [], bati: b.o, arbre, temps: () => U.uT.value, gens: null, vieux: [pe[0], ph[0], ph[1]], people: pe[0].userData, near: ph[0].userData, solids: [...vo.solids, ...dr.solids, ...tr0.solids, ...li.solids], fleet: fl.M, under: fl.ground, bolt, trail, trains: tr, drones: dro, lights: tl, rain, snow: sn, ground: gr, beam,
    slow(s) { own.forEach((id, i) => { if (id >= 0) lit.array[i] = s.lit[id]; }); lit.needsUpdate = true; for (const [id, k, r] of li.vitres) { const v = Math.fround(r < .15 + s.lit[id] * 3 ? -1.1 - r * 37 % .6 : -.5); if (vit.array[k] !== v) { vit.array[k] = v; vit.needsUpdate = true; } } for (let i = 0; i < N * N; i++) pd[i * 4] = s.pow[i] ? 255 : 0; pt.needsUpdate = true; } }; return W_;
}
