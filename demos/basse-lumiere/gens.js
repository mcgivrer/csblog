// Basse-Lumière — habitants photoréalistes : 16 personnages complets (corps MakeHuman CC0, vêtements simulés), squelette de 22 os animé
// sur le processeur, matrices lues par la carte graphique, trois niveaux de détail, peau / tissu / cheveux / ciré mouillé.
import { makeLot } from './champ.js';
import * as THREE from 'three';
import { mat, mesh, U } from './world.js';
import { S } from './sky.js';
import { prises } from './prise.js';
import { gonfle } from './gonfle.js';

export const MAXG = 760; const NB = 22, TW = NB * 3 + 6, NV = 8, R = Math.PI / 180;
const [HIPS, SP, SP1, SP2, NECK, HEAD, LSH, LARM, LFORE, LHAND, RSH, RARM, RFORE, RHAND, LUP, LLEG, LFOOT, LTOE, RUP, RLEG, RFOOT, RTOE] = Array.from({ length: NB }, (_, i) => i);
const h11 = p => { p = p * .1031 % 1; if (p < 0) p += 1; p *= p + 33.33; p *= p + p; return p % 1; };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// --- quaternions dans des tableaux plats
const eul = (o, i, x, y, z) => { x *= R / 2; y *= R / 2; z *= R / 2; const a = Math.cos(x), b = Math.cos(y), c = Math.cos(z), d = Math.sin(x), e = Math.sin(y), f = Math.sin(z); o[i] = d * b * c + a * e * f; o[i + 1] = a * e * c - d * b * f; o[i + 2] = a * b * f + d * e * c; o[i + 3] = a * b * c - d * e * f; }; // ordre XYZ
const mulTo = (o, i, a, j, b, k) => { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z; };
const mixQ = (o, i, b, j, t) => { const s = o[i] * b[j] + o[i + 1] * b[j + 1] + o[i + 2] * b[j + 2] + o[i + 3] * b[j + 3] < 0 ? -t : t, u = 1 - t; let x = o[i] * u + b[j] * s, y = o[i + 1] * u + b[j + 1] * s, z = o[i + 2] * u + b[j + 2] * s, w = o[i + 3] * u + b[j + 3] * s; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const T4 = new Float32Array(4), add = (q, j, x, y, z) => { eul(T4, 0, x, y, z); mulTo(q, j * 4, q, j * 4, T4, 0); };

// --- cycles de marche et de course : angles articulaires usuels de l'analyse du mouvement (pour cent du cycle, degrés)
const curve = pts => t => { t = (t % 1 + 1) % 1 * 100; let i = 0; while (i < pts.length - 2 && pts[i + 1][0] <= t) i++; const n = pts.length - 1, a = pts[i], b = pts[i + 1], p = pts[(i + n - 1) % n], q = pts[(i + 2) % n === 0 && i + 2 === n ? 0 : (i + 2) % n], h = b[0] - a[0], k = (t - a[0]) / h, m0 = (b[1] - p[1]) / (b[0] - (p[0] > a[0] ? p[0] - 100 : p[0])) * h, m1 = (q[1] - a[1]) / ((q[0] < b[0] ? q[0] + 100 : q[0]) - a[0]) * h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * b[1] + (k3 - k2) * m1; };
const W_HIP = curve([[0, 31], [10, 26], [20, 16], [30, 5], [40, -6], [50, -13], [60, -7], [70, 12], [80, 27], [90, 33], [100, 31]]), W_KNEE = curve([[0, 4], [5, 11], [14, 18], [20, 16], [30, 9], [40, 6], [50, 14], [60, 38], [71, 61], [80, 52], [90, 20], [96, 5], [100, 4]]), W_ANK = curve([[0, 1], [6, -6], [14, -1], [24, 5], [36, 9], [45, 10], [52, 2], [61, -17], [68, -10], [78, 0], [90, 2], [100, 1]]);
const R_HIP = curve([[0, 38], [10, 31], [20, 14], [30, -2], [38, -11], [48, -2], [58, 24], [70, 49], [80, 57], [90, 49], [100, 38]]), R_KNEE = curve([[0, 17], [8, 36], [15, 43], [25, 33], [35, 20], [45, 44], [55, 84], [65, 104], [75, 92], [85, 52], [94, 20], [100, 17]]), R_ANK = curve([[0, 5], [10, 18], [20, 21], [30, 0], [38, -24], [50, -12], [70, 0], [85, 5], [100, 5]]);
const NF = 64, TAU = Math.PI * 2;
function cycle(run) {
  const o = new Float32Array(NF * NB * 4), [H, K, A] = run ? [R_HIP, R_KNEE, R_ANK] : [W_HIP, W_KNEE, W_ANK], hop = new Float32Array(NF);
  for (let f = 0; f < NF; f++) {
    const q = o.subarray(f * NB * 4, (f + 1) * NB * 4), t = f / NF, c = Math.cos(t * TAU), s = Math.sin(t * TAU), c2 = Math.cos(t * 2 * TAU), k = run ? 1.25 : 1;
    // t = 0 : le talon gauche touche le sol
    const py = -6.5 * k * c, pz = -3.6 * Math.sin((t + .05) * TAU) * k, px = run ? 7 : 2.2 + .8 * c2;
    eul(q, HIPS * 4, px, py, pz); eul(q, SP * 4, run ? 2 : -.5, -py * .55, -pz * .8); eul(q, SP1 * 4, run ? 1 : .4, -py * .6, -pz * .5); eul(q, SP2 * 4, run ? 0 : .6, -py * .55, 0); eul(q, NECK * 4, run ? -4 : -1, -py * -.35, 0); eul(q, HEAD * 4, run ? -5 : -1.6 - .7 * c2, py * -.02, 0);
    for (const [L, sh, ar, fo, ha, up, le, fe, to] of [[1, LSH, LARM, LFORE, LHAND, LUP, LLEG, LFOOT, LTOE], [-1, RSH, RARM, RFORE, RHAND, RUP, RLEG, RFOOT, RTOE]]) {
      const u = L > 0 ? t : t + .5, h = H(u), kn = K(u), an = A(u), sw = Math.cos((u + .5) * TAU), e = run ? 86 + 14 * sw : 20 + 15 * Math.max(0, sw + .15);
      eul(q, up * 4, -(h) - px * .9, -py, -pz + L * (run ? -1 : -.6)); eul(q, le * 4, kn, 0, 0); eul(q, fe * 4, -an + (run ? 2 : 0), L * 4, 0);
      const pitch = px * .1 - h + kn - an, un = (u % 1 + 1) % 1; eul(q, to * 4, un > .3 && un < .72 ? -Math.max(0, Math.min(38, pitch * .85)) : -Math.max(-9, Math.min(0, pitch * .1)), 0, 0);
      eul(q, sh * 4, 0, L * 3 * sw, 0); eul(q, ar * 4, run ? -38 * sw + 14 : -21 * sw + 3, L * (run ? 10 : 3), L * (run ? 7 : 1.5)); eul(q, fo * 4, -e, 0, L * -(run ? 14 : 3)); eul(q, ha * 4, run ? -6 : -4, 0, 0);
    }
    const g = (t * 2 % 1); hop[f] = run ? .055 * Math.max(0, Math.sin((g - .76) / .24 * Math.PI)) * (g > .76 ? 1 : 0) : 0;
  }
  return { o, hop };
}
const still = f => { const q = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) q[i * 4 + 3] = 1; const e = (j, x, y = 0, z = 0) => eul(q, j * 4, x, y, z); f(e); return q; };
const WALK = cycle(0), RUN = cycle(1);
const IDLE = [ // appui franc, déhanché à gauche, déhanché à droite
  still(e => { e(SP, 1.5); e(HEAD, 2); e(LUP, -2, 4, 1.5); e(RUP, 1, -7, -1.5); e(LLEG, 3); e(RLEG, 2); e(LFOOT, -1, 3); e(RFOOT, -3, -3); e(LFORE, -10); e(RFORE, -12); }),
  still(e => { e(HIPS, 1, 5, 4); e(SP, 1, -2, -4); e(SP1, 0, -2, -2); e(NECK, 0, 0, 1); e(LUP, 0, -2, -5); e(RUP, -13, -12, -6); e(RLEG, 22); e(RFOOT, -9, -4, 2); e(LFORE, -9); e(RFORE, -16); e(RARM, 4); }),
  still(e => { e(HIPS, 1, -5, -4); e(SP, 1, 2, 4); e(SP1, 0, 2, 2); e(NECK, 0, 0, -1); e(RUP, 0, 2, 5); e(LUP, -13, 12, 6); e(LLEG, 22); e(LFOOT, -9, 4, -2); e(RFORE, -9); e(LFORE, -16); e(LARM, 4); })];
const SIT = still(e => { e(HIPS, -6); e(SP, 5); e(SP1, 4); e(SP2, 2); e(NECK, -1); e(LUP, -80, 5, 5); e(RUP, -78, -6, -5); e(LLEG, 82); e(RLEG, 76); e(LFOOT, 2, 5); e(RFOOT, 8, -5); });
const DANCE = still(e => { e(LUP, -20, 6, 5); e(RUP, -20, -6, -5); e(LLEG, 38); e(RLEG, 38); e(LFOOT, -18); e(RFOOT, -18); });
const CIVIERE = still(e => { e(LFOOT, 18); e(RFOOT, 18); e(LUP, -1, 3, 1); e(RUP, -1, -3, -1); e(LFORE, -14); e(RFORE, -14); }); // couché sur un brancard, bras le long du corps
const LIE = still(e => { e(LUP, -22, 8, 9); e(LLEG, 40); e(LFOOT, 24); e(RUP, -6, -10, -6); e(RLEG, 12); e(RFOOT, 26); e(LARM, -40, 0, 48); e(LFORE, -55); e(RARM, -20, 0, -35); e(RFORE, -30); e(NECK, -4, 14); e(HEAD, -6, 14); e(SP1, 0, 8); });

// --- cinématique inverse des bras, calculée une fois par personnage pour chaque geste
function ik(c, side, tgt, pole, fing, norm) {
  const V = a => new THREE.Vector3(...a), [A, F, H] = side < 0 ? [RARM, RFORE, RHAND] : [LARM, LFORE, LHAND], s = V(c.j[A]), e = V(c.j[F]), h = V(c.j[H]), m = V(c.m[side < 0 ? 1 : 0]), t = V(tgt), l1 = e.distanceTo(s), l2 = h.distanceTo(e), d = t.clone().sub(s), D = Math.min(d.length(), (l1 + l2) * .995); d.normalize();
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = V(pole); p.addScaledVector(d, -p.dot(d)).normalize(); const E = s.clone().addScaledVector(d, a).addScaledVector(p, hh), W = s.clone().addScaledVector(d, D);
  const q1 = new THREE.Quaternion().setFromUnitVectors(e.clone().sub(s).normalize(), E.clone().sub(s).normalize()), fr = h.clone().sub(e).normalize().applyQuaternion(q1), q2 = new THREE.Quaternion().setFromUnitVectors(fr, W.clone().sub(E).normalize()).multiply(q1), l = q1.clone().invert().multiply(q2);
  let q3 = new THREE.Quaternion(); if (fing) { const fr3 = (x, n) => { x = x.clone().normalize(); n = n.clone(); n.addScaledVector(x, -n.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(x, n), x, n); }; const r0 = fr3(m.clone().sub(h), V([side < 0 ? 1 : -1, 0, 0])), r1 = fr3(V(fing), V(norm)); q3 = q2.clone().invert().multiply(new THREE.Quaternion().setFromRotationMatrix(r1.multiply(r0.transpose()))); }
  return new Float32Array([...q1.toArray(), ...l.toArray(), ...q3.toArray()]);
}

// --- nuanceurs
const VS = far => `uniform highp sampler2D uB,uV;attribute vec4 aG,aN,aJ,aQw;attribute vec2 aU;attribute float aI;varying vec3 vW,vN;varying vec2 vU;varying vec4 vO;flat varying vec4 vI;flat varying vec4 vK;
 void main(){int row=int(aI+.5);vec4 d0=texelFetch(uB,ivec2(66,row),0),d1=texelFetch(uB,ivec2(67,row),0);float mv=aG.w,var=floor(mv/32.),m=mv-var*32.,bits=d1.x;
  if(var>.5&&(int(bits+.5)>>int(var+.5)&1)==0){gl_Position=vec4(0.,0.,-2.,1.);return;}
  vec4 p=vec4(aG.xyz/14000.,1.);vec3 n=aN.xyz;
  ${far ? '' : `vec4 v2=texelFetch(uB,ivec2(70,row),0),v3=texelFetch(uB,ivec2(71,row),0);int vi=gl_VertexID-int(v3.x+.5);
  if(vi>=0&&vi<int(v3.z+.5)){vec4 w0=texelFetch(uB,ivec2(68,row),0),w1=texelFetch(uB,ivec2(69,row),0);int o=(vi+int(v3.y+.5))*16;for(int q=0;q<8;q++){float w=q<4?w0[q]:w1[q-4];if(w<.004)continue;ivec2 t=ivec2((o+q*2)%2048,(o+q*2)/2048);p.xyz+=w*texelFetch(uV,t,0).xyz;n+=w*texelFetch(uV,t+ivec2(1,0),0).xyz;}n=normalize(n);}
  if(m==3.&&v3.w!=0.){vec3 e=vec3(sign(p.x)*v2.x,v2.yz),d=p.xyz-e;float gx=v3.w,gy=v2.w;mat3 G=mat3(cos(gx),0.,-sin(gx),0.,1.,0.,sin(gx),0.,cos(gx))*mat3(1.,0.,0.,0.,cos(gy),sin(gy),0.,-sin(gy),cos(gy));p.xyz=e+G*d;n=G*n;}`}
  vec4 a=vec4(0.),b=a,c=a;
  for(int i=0;i<${far ? 2 : 4};i++){float w=aQw[i];if(w<.004)continue;int k=int(aJ[i]+.5)*3;a+=w*texelFetch(uB,ivec2(k,row),0);b+=w*texelFetch(uB,ivec2(k+1,row),0);c+=w*texelFetch(uB,ivec2(k+2,row),0);}
  ${far ? 'float iw=1./(aQw.x+aQw.y);a*=iw;b*=iw;c*=iw;' : ''}
  vW=vec3(dot(a,p),dot(b,p),dot(c,p))+vec3(d0.x,0.,d0.y);vN=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));vU=aU;vO=vec4(p.xyz,max(aN.w,0.));vI=vec4(d0.z,m,d0.w,d1.y);vK=vec4(d1.zw,bits,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const PAL = `vec3 coatCol(float s,float t){float r=h11(s*13.7+.3);if(s<0.)return vec3(.62,.40,.028);if(t>10.5)return vec3(.022,.10,.11);if(t>9.5)return vec3(.80,.235,.018);if(t>8.5)return vec3(.016,.024,.052);if(t>7.5)return vec3(.085,.095,.045);if(t>6.5)return vec3(.50,.53,.54);if(t>5.5)return vec3(.105,.075,.030);
  if(t<1.5)return r<.30?vec3(.018,.019,.022):r<.48?vec3(.045,.048,.055):r<.62?vec3(.20,.135,.075):r<.74?vec3(.018,.028,.055):r<.86?vec3(.085,.088,.090):vec3(.095,.018,.022); // manteau de laine
  if(t<2.5)return r<.28?vec3(.020,.022,.025):r<.46?vec3(.050,.060,.036):r<.60?vec3(.020,.036,.065):r<.72?vec3(.19,.145,.080):r<.82?vec3(.20,.045,.016):r<.92?vec3(.10,.11,.12):vec3(.020,.090,.095); // parka
  if(t<3.5)return r<.26?vec3(.024,.024,.027):r<.48?vec3(.14,.145,.15):r<.64?vec3(.026,.036,.062):r<.78?vec3(.11,.018,.024):r<.90?vec3(.035,.060,.045):vec3(.36,.33,.28); // coton
  if(t<4.5)return r<.36?vec3(.017,.018,.020):r<.56?vec3(.048,.055,.030):r<.72?vec3(.055,.016,.022):r<.86?vec3(.020,.030,.055):vec3(.23,.20,.16); // blouson
  return r<.34?vec3(.020,.024,.028):r<.56?vec3(.030,.070,.085):r<.76?vec3(.15,.025,.028):vec3(.13,.14,.15);} // ciré
 vec3 neonCol(float s){float q=h11(s*29.);return s<0.?vec3(.75,.92,1.):q<.35?vec3(.1,.85,1.):q<.6?vec3(1.,.16,.42):q<.8?vec3(1.,.5,.1):vec3(.35,1.,.6);}`;
// lampadaires, enseignes et luminaires d'intérieur deviennent de vraies sources orientées
const LUM = `struct Lum{vec3 d,c;};
 void lampL(vec3 p,float a,float b,float s,bool xz,out Lum l){float r=floor(a/P+.5),sd=a<r*P?-1.:1.;vec3 q=xz?vec3(r*P+sd*7.7,6.4,floor(b/32.)*32.+16.):vec3(floor(b/32.)*32.+16.,6.4,r*P+sd*7.7);l.d=normalize(q-p);l.c=lampOne(p,a,b,s)*pw(p.xz)*uLamp*smoothstep(26.,4.,p.y);}
 vec3 bump(vec3 p,vec3 n,float h,float k){vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);vec3 q=abs(det)*n-g*k;float ln=dot(q,q);return ln>1e-30?q*inversesqrt(ln):n;}`;
const FS = `uniform float uLo;uniform highp sampler2DArray uA,uR;varying vec3 vW,vN;varying vec2 vU;varying vec4 vO;flat varying vec4 vI;flat varying vec4 vK;${PAL}${LUM}
 vec3 nmap(vec3 n,vec2 uv,float l,float k){vec3 t=texture(uR,vec3(uv,l)).xyz*2.-1.;t.xy*=k;vec3 q1=dFdx(vW),q2=dFdy(vW);vec2 s1=dFdx(uv),s2=dFdy(uv);vec3 a=cross(q2,n),b=cross(n,q1),T=a*s1.x+b*s2.x,B=a*s1.y+b*s2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(mat3(T*iv,-B*iv,n)*vec3(t.xy,max(t.z,.2)));}
 float edge(float d,float w){return smoothstep(w,w*.35,abs(d));}
 void main(){float s=vI.x,m=floor(vI.y+.5),L=vI.z,ty=vI.w,A=1.,E=0.;vec3 n=normalize(vN);if(!gl_FrontFacing&&!(m>1.5&&m<2.5))n=-n;vec3 v=normalize(cameraPosition-vW),b=vec3(.03),ec=neonCol(s),N0=n;float ds=length(cameraPosition-vW)/uLo,nr=smoothstep(13.,2.5,ds),ins=uIn*inbox(vW,uInA,uInB),wet=uWet*uRain*(1.-ins)*(1.-uSnowF),up=clamp(n.y*.6+.4,0.,1.);
  float rough=.8,f0=.035,sheen=0.,sss=0.,hairy=0.,oa=clamp(vO.w,.02,1.);if(m>4.5&&m!=7.)oa=mix(1.,sqrt(oa),.95)*mix(.75,1.,oa);vec2 q=vU*2.5-1.25;
  if(m<4.5||m==7.||m==17.){vec4 t=texture(uA,vec3(vU,L));A=t.a;b=pow(max(t.rgb,1e-4),vec3(2.2));
   if(m<.5){n=nmap(n,vU,L,.75*nr);float tn=h11(s*17.);b*=mix(vec3(.80,.78,.77),vec3(1.10,1.06,1.03),tn);sss=1.;rough=mix(.50,.36,wet);b*=mix(vec3(1.),vec3(.96,.86,.82),.5*smoothstep(.5,0.,oa));}
   else if(m<1.5){n=nmap(n,vU,L,1.);float g=dot(b,vec3(.3,.5,.2)),r=h11(s*5.3);vec3 tt=r<.36?vec3(.16,.17,.19):r<.58?vec3(.34,.44,.62):r<.74?vec3(.24,.27,.22):r<.88?vec3(.50,.44,.36):vec3(.72,.86,1.);b=(r<.36||r>.58&&r<.88?mix(b,vec3(g)*1.1,.88):b)*tt*1.25;rough=.86;sheen=.25;}
   else if(m<2.5){float r=h11(s*23.),r2=h11(s*31.);vec3 dye=neonCol(s);float g=dot(b,vec3(.33));if(g<.12&&s>=0.){b*=mix(vec3(.7,.7,.75),vec3(2.4,1.7,1.15),r*r);if(r2>.93)b=mix(b,dye*.20,.75);}b*=.55+.9*vn(vec2(vU.x*900.,vU.y*130.));hairy=1.;rough=.38;f0=.045;b*=1.-.35*wet;}
   else if(m<3.5){rough=.08;f0=.05;b*=.80;oa=max(oa,.62);b*=1.15;}else if(m<4.5){rough=.6;if(A<.22)discard;}else if(m>16.5){rough=.22;f0=.05;{float em=smoothstep(.55,.8,b.b/max(b.r,.001));b=mix(b*.34,vec3(.40,.385,.355),em);oa=mix(.40+.45*oa,.62,em);n=normalize(mix(n,N0,.5));}}
   else{n=nmap(n,vU,L,.8);b=b*1.15+.004;rough=mix(.42,.20,wet);f0=.05;}
   A=clamp(A*1.35,0.,1.);if(m<1.5||m>2.5&&m<3.5||m>4.5)A=1.;if(m>1.5&&m<2.5&&A<.30)discard;}
  else if(m==5.||m==6.||m>=11.&&m<14.){ // vêtement de dessus : motifs en mètres, sans texture
   b=coatCol(s,ty);bool wool=ty<1.5,park=ty>1.5&&ty<2.5,cot=ty>2.5&&ty<3.5,bom=ty>3.5&&ty<4.5,cir=ty>4.5;float u=q.x,w=q.y,h=0.;
   float fo=vn(vec2(u*9.+3.,w*22.))*.6+vn(vec2(u*23.,w*51.+7.))*.3+vn(vec2(u*61.,w*70.))*.12;if(m==11.){float el=exp(-pow((w-vK.x*.52)/.11,2.));fo=fo*(.5+.9*el)+el*.35*vn(vec2(u*12.,w*60.));}h+=fo*(cir?.0042:wool?.0034:.0055)*(m==12.?.55:1.);
   float we=wool?vn(vec2(u*1400.,w*900.))*.6+vn(vec2(u*420.,w*420.))*.4:cot?sin(u*2600.)*.25+vn(vec2(u*1100.,w*260.))*.6:vn(vec2(u*1900.,w*1900.))*.35;float fn=smoothstep(5.,1.2,ds);h+=we*fn*(wool?.00055:cot?.00045:.00012);fn*=smoothstep(1.4,.35,fwidth(u*1400.)/3.14)*.8+.0;b*=1.+(we-.4)*fn*(wool?.9:cot?.5:.15);b*=.86+.28*vn(vec2(u*5.+s,w*4.));
   rough=wool?.92:cot?.95:park?.58:bom?.42:.30;f0=cir?.05:.04;sheen=wool?.55:cot?.35:.08;float sn=0.;
   if(m==5.){float hw=vK.y,au=abs(u),pw2=wool?.0:.0;
    float fr=wool?edge(u-.075,.0028):edge(u,.0045);sn=max(sn,fr);h-=fr*.0016;
    if(!wool&&!cot){h+=smoothstep(.034,.030,au)*.0016;sn=max(sn,edge(au-.032,.0018)*.6);if(park||cir){float bt=length(vec2(u-.018,mod(w-.06,.115)-.0575));float k=smoothstep(.0085,.0070,bt)*step(.05,w)*step(w,hw-.12);b=mix(b,vec3(.30),k*.8);h+=k*.002;}}
    if(wool){for(int i=0;i<2;i++){float bt=length(vec2(au-.062,mod(w-.02,.135)-.0675))*step(hw*.38,w);float k=smoothstep(.0125,.0108,bt)*step(hw*.40,w)*step(w,hw*.86);b=mix(b,vec3(.012),k);h+=k*.0015;rough=mix(rough,.35,k);}}
    float px=au-(cot?.0:.150),py=w-(cot?.13:bom?.12:hw*.42),hx=cot?.135:.078,hy=cot?.075:park?.085:.012;if(!wool||true){vec2 e=vec2(abs(px)-hx+(cot?max(py,0.)*.55:0.),abs(py)-hy);float rc=max(e.x,e.y);float k=smoothstep(.0,-.004,rc);h+=k*.0022;sn=max(sn,edge(rc,.0022)*.8);b*=1.-.35*edge(rc,.004);if(park){sn=max(sn,edge(py-hy+.035,.0018)*step(rc,0.)*.8);}}
    if(cot||bom){float rb=step(w,.062);b*=1.-.22*rb*(.5+.5*sin(u*900.));h+=rb*sin(u*900.)*.0011*fn;sn=max(sn,edge(w-.063,.0025));}else sn=max(sn,edge(w-.024,.0018)*.7);
    if(cot){float cd=min(length(vec2(au-.035+.02*sin(w*20.)*.2,max(abs(w-hw+.13)-.10,0.)))-.0028,1.);float k=smoothstep(.0012,0.,cd);b=mix(b,vec3(.35),k);h+=k*.003;}
    if(ty>5.5&&(ty<7.5||ty>8.5)){float bd=max(smoothstep(.030,.029,abs(w-hw*.34)),smoothstep(.030,.029,abs(w-hw*.58)));vec3 bc=ty>6.5?vec3(.02,.36,.33):vec3(.62,.60,.18);b=mix(b,bc,bd);b=mix(b,vec3(.55,.58,.60),bd*step(abs(fract((w-hw*.34)/(hw*.24)+.5)-.5)*hw*.24,.011));E+=bd*.12*(1.-uDay);rough=mix(rough,.35,bd);ec=vec3(.8,.9,1.);}
    if(s<0.){float bd=smoothstep(.0265,.0255,abs(w-hw*.50));b=mix(b,vec3(.50,.53,.56)*(.85+.15*step(.5,fract(u*180.))*step(.5,fract(w*180.))),bd);E+=bd*.10*(1.-uDay);rough=mix(rough,.35,bd);ec=vec3(.8,.9,1.);}
    if(cir&&s>=0.&&ty<5.5||park&&h11(s*47.)>.7){float bd=smoothstep(.0045,.0025,abs(w-hw*.73-.0*u));float on=step(.45,h11(s*61.));E+=bd*on*1.3;}}
   if(m==11.){sn=max(sn,edge(abs(u)-.0,.0022)*.5);if(cot||bom){float rb=step(vK.x-.055,w);b*=1.-.22*rb*(.5+.5*sin(u*900.));h+=rb*sin(u*900.)*.0010*fn;}else{sn=max(sn,edge(w-vK.x+.045,.0020)*.8);if(park||cir){float k=edge(w-vK.x+.075,.018);h+=k*.0016;}}
    if(ty>5.5&&(ty<7.5||ty>8.5)){float bd=smoothstep(.026,.025,abs(w-vK.x*.62));b=mix(b,ty>6.5?vec3(.02,.36,.33):vec3(.62,.60,.18),bd);b=mix(b,vec3(.55,.58,.60),bd*smoothstep(.011,.010,abs(w-vK.x*.62)));E+=bd*.12*(1.-uDay);ec=vec3(.8,.9,1.);}
    if(s<0.){float bd=smoothstep(.0245,.0235,abs(w-vK.x*.56));b=mix(b,vec3(.50,.53,.56),bd);E+=bd*.10*(1.-uDay);ec=vec3(.8,.9,1.);}
    if(bom&&h11(s*71.)>.6&&u>0.){vec2 pc=vec2(u-.06,w-.17);float k=smoothstep(.031,.029,length(pc));b=mix(b,ec*.35+.05,k*.8);h+=k*.001;}}
   if(m==12.){float rm=smoothstep(.93,.95,w);h+=rm*.001;sn=max(sn,edge(w-.93,.004)*.6);}
   b*=1.-.45*sn;h-=sn*.0009;float at=smoothstep(9.,3.,ds);n=bump(vW,n,h,(.35+.65*at));
   if(m==6.){b=coatCol(s,ty)*.45;oa*=.5;n=N0;rough=.9;}
   float soak=wet*(cir?0.:.55)*smoothstep(.0,.8,up+.2*vn(vec2(u*8.,w*8.)));b*=1.-.42*soak;rough=mix(rough,.34,soak*.8);sheen*=1.-soak;
   if((cir||park||bom)&&wet>.02&&nr>.3){float nd=smoothstep(.3,.8,nr);vec2 g=vec2(u,w)*vec2(230.,170.);vec2 c0=floor(g);float r=h21(c0);vec2 o=fract(g)-.5-(vec2(h21(c0+7.),h21(c0+13.))-.5)*.5;float dr=smoothstep(.30,.10,length(o*vec2(1.,.8)))*step(r,.22*wet);n=bump(vW,n,dr*.0003,.6*nd);rough=mix(rough,.16,dr*nd);}
   }
  else if(m==14.){b=mix(vec3(.016,.017,.020),ec*.18,step(.8,h11(s*83.)));float h=vn(q*vec2(900.,900.))*.0002;float x=abs(q.x);vec2 fc=vec2(x-.034,q.y+.075);float k=length(fc);float disc=smoothstep(.0165,.0155,k);h+=disc*.003+.0008*disc*sin(k*1500.);float sm=edge(q.x,.0016);h-=sm*.0006;b=mix(b,vec3(.05,.053,.058),disc);n=bump(vW,n,h,1.);rough=mix(.62,.35,disc);}
  else if(m==15.){float g=vn(q*vec2(1300.,1300.));b=s<0.?vec3(.020,.022,.025):mix(vec3(.018),coatCol(s*1.7+3.,2.),.55);b*=.8+.4*g;float h=g*.0002-.0007*edge(fract(q.y*6.)-.5,.03);n=bump(vW,n,h,nr);rough=mix(.72,.38,wet);}
  else if(m==8.){b=vec3(.012,.013,.015);rough=.34;f0=.05;}
  else if(m==9.){b=vec3(.01);E=1.8;if(abs(q.x)<=1.01&&vK.z>0.&&mod(floor(vK.z/16.),2.)>.5){float sc=.55+.45*step(.35,fract(q.x*7.+uT*.4))*step(.2,fract(q.x*23.));E=.12+.75*sc*smoothstep(1.,.6,abs(q.y));}}
  else if(m==10.){b=vec3(.20,.21,.22);rough=.28;f0=.5;}
  else if(m==16.){vec2 k=fract(vO.xy*vec2(60.,34.)+vec2(0.,uT*.05));b=vec3(.01);ec=mix(vec3(.55,.75,1.),vec3(1.,.8,.6),step(.6,h21(floor(vO.xy*vec2(60.,34.)+s))));E=1.5;}
  // éclairage
  Lum l0,l1;vec3 dif=vec3(0.),spc=vec3(0.);float gl=1.-rough,pwr=exp2(1.5+9.5*gl*gl),nf=(pwr+8.)*.045;float nv=clamp(dot(n,v),.02,1.);vec3 ww=mix(vec3(.12),vec3(.48,.22,.14),sss);vec3 T=normalize(vec3(0.,1.,0.)-n*n.y+1e-4);
  int cnt=ins>.5?4:2;for(int i=0;i<4;i++){if(i>=cnt)break;vec3 d,c;if(ins>.5){vec3 r=uLp[i].xyz-vW;float d2=dot(r,r);d=normalize(r+vec3(0.,.4,0.));c=uLc[i]*(.07+uLp[i].w/(d2+uLp[i].w))*.62;}else{if(i==0)lampL(vW+N0*.3,vW.x,vW.z,0.,true,l0);else lampL(vW+N0*.3,vW.z,vW.x,40.,false,l0);d=l0.d;c=l0.c;}
   float nl=dot(n,d),g=clamp(dot(N0,d)*4.+1.2,0.,1.);dif+=c*max((vec3(nl)+ww)/(1.+ww),0.)*g*(ins>.5?1.5:2.5)+c*.24;vec3 hv=normalize(d+v);float sp;if(hairy>.5){float th=dot(T,hv);sp=pow(max(1.-th*th,0.),40.)*.55;}else sp=pow(max(dot(n,hv),0.),pwr)*nf*clamp(nl*3.,0.,1.);if(sss>.5)sp=sp*.6+.10*pow(max(dot(n,hv),0.),9.);float fr=f0+(1.-f0)*pow(1.-max(dot(hv,v),0.),5.);spc+=c*sp*fr*(hairy>.5?1.2:7.);}
  if(ins<.5){float ax=vW.x-floor(vW.x/P+.5)*P,az=vW.z-floor(vW.z/P+.5)*P;bool ex=abs(ax)>7.&&abs(ax)<16.&&abs(ax)<=abs(abs(az)-0.)||abs(az)>16.;vec3 d=ex?vec3(sign(ax),.25,0.):vec3(0.,.25,sign(az));vec3 c=lampCol(floor((ex?vW.z:vW.x)/11.)+floor((ex?vW.x:vW.z)/P+.5)*5.+sign(ax)*3.)*.30*pw(vW.xz)*uLamp*smoothstep(9.,2.5,vW.y);d=normalize(d);float nl=dot(n,d);dif+=c*max((vec3(nl)+ww+.25)/(1.25+ww),0.);spc+=c*(pow(max(dot(n,normalize(d+v)),0.),pwr*.5)*nf*.5*(f0+.3*pow(1.-nv,4.))*4.);}
  vec3 rf=reflect(-v,n);float fz=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);float occ=mix(1.,oa,.92);vec3 oc=mix(vec3(occ),pow(vec3(occ),vec3(.62,.92,1.)),sss);
  vec3 col=b*(amb(n)*1.7+dif)*oc;vec3 env=mix(sky(rf),amb(rf)*1.6,smoothstep(.15,.7,rough))*(1.-.6*ins)+lamps(vW)*.25*ins;col+=env*fz*(1.-rough*.72)*occ*(hairy>.5?.5:1.)+spc*occ;col+=sheen*pow(1.-nv,3.)*(amb(n)+dif*.35)*(.05+b)*occ;
  if(sss>.5&&uSunCol.r>.002){col+=b*vec3(.9,.25,.12)*uSunCol*.05*max(0.,.5-abs(dot(n,uSunDir)))*occ;}
  col+=ec*E;gl_FragColor=vec4(fogged(col,vW),A);}`;
const FAR = `uniform highp sampler2DArray uA;varying vec3 vW,vN;varying vec2 vU;varying vec4 vO;flat varying vec4 vI;flat varying vec4 vK;${PAL}
 void main(){float s=vI.x,m=floor(vI.y+.5),E=0.,ty=vI.w;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW),b;vec2 q=vU*2.5-1.25;
  if(m<4.5||m==7.){b=pow(texture(uA,vec3(vU,vI.z)).rgb,vec3(2.2));if(m>.5&&m<1.5){float g=dot(b,vec3(.3,.5,.2)),r=h11(s*5.3);vec3 tt=r<.36?vec3(.16,.17,.19):r<.58?vec3(.34,.44,.62):r<.74?vec3(.24,.27,.22):r<.88?vec3(.50,.44,.36):vec3(.72,.86,1.);b=(r<.36||r>.58&&r<.88?mix(b,vec3(g)*1.1,.88):b)*tt*1.25;}}
  else if(m==5.||m==6.||m>=11.&&m<14.){b=coatCol(s,ty);if(s<0.&&(m==5.&&abs(q.y-vK.y*.5)<.03||m==11.&&abs(q.y-vK.x*.56)<.03))b=vec3(.5);if(ty>5.5&&(ty<7.5||ty>8.5)&&(m==5.&&(abs(q.y-vK.y*.34)<.035||abs(q.y-vK.y*.58)<.035)||m==11.&&abs(q.y-vK.x*.62)<.03))b=ty>6.5?vec3(.02,.36,.33):vec3(.62,.60,.18);}
  else if(m==9.){b=vec3(.01);E=1.6;}else if(m==16.){b=vec3(.01);E=1.4;}else b=vec3(.02);
  float ins=uIn*inbox(vW,uInA,uInB),rim=pow(max(1.-clamp(dot(n,v),0.,1.),0.),4.);vec3 l=lamps(vW);float upl=.35+.75*max(n.y*.55+.35,0.);vec3 c=b*(amb(n)*1.9+l*2.0*upl)*mix(1.,clamp(vO.w,0.,1.),.9)+rim*(sky(n)*.35+l*.10)*(ty>4.?1.5:.7)*vO.w+(m==16.?vec3(.6,.8,1.):neonCol(s))*E;gl_FragColor=vec4(fogged(c,vW),1.);}`;

// --- chargement
// Les corps sont rangés dans une image PNG en niveaux de gris, sans perte. On en lit les octets directement, sans passer par un canevas : certains navigateurs y ajoutent du bruit.
export const POIDS = { './gens-corps.png': 3997838, './gens-peau.webp': 1824824, './gens-relief.webp': 572662, './gens-peau-petit.webp': 653728, './gens-relief-petit.webp': 131928 }; // en octets, pour l'avancement
const pause = ms => new Promise(r => setTimeout(r, ms));
async function lire(u, dit, k) { // un fichier, morceau par morceau ; une minute sans rien recevoir (vingt secondes une fois commencé), et davantage à chaque essai : on redemande
  const c = new AbortController(), P = []; let g, n = 0; const veille = () => { clearTimeout(g); g = setTimeout(() => { g = setTimeout(() => c.abort(), 4000); }, (n ? 20000 : 60000) * (k + 1)); }; veille();
  try { const r = await fetch(new URL(u, import.meta.url), { signal: c.signal, cache: k ? 'reload' : 'default' }); if (!r.ok) throw new Error(`${u.slice(2)} : ${r.status}`); const R = r.body?.getReader(); if (!R) return await r.blob(); for (;;) { const { done, value } = await R.read(); if (done) break; veille(); P.push(value); dit(n += value.length); } return new Blob(P, { type: u.endsWith('png') ? 'image/png' : 'image/webp' }); } finally { clearTimeout(g); } }
// Un échec (réseau, mémoire) se retente aussi longtemps qu'il faut : les personnages ne sont jamais remplacés en silence par autre chose
async function tente(faire, rate) { for (let k = 0; ; k++) try { return await faire(k); } catch (e) { rate(k + 1, e); await pause(Math.min(12000, 500 * 2 ** k)); } }
const degonfle = async (P, n) => { if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob(P).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch { } const b = new Uint8Array(await new Blob(P).arrayBuffer()); return gonfle(b, n); };
async function image(b) { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { } try { return await createImageBitmap(b); } catch { } const i = new Image(), u = URL.createObjectURL(b); try { i.src = u; await i.decode(); return i; } finally { pause(5000).then(() => URL.revokeObjectURL(u)); } }
async function octets(r) { const b = new Uint8Array(await r.arrayBuffer()), v = new DataView(b.buffer), P = []; let o = 8, w = 0, h = 0; while (o < b.length) { const l = v.getUint32(o), t = v.getUint32(o + 4); if (t === 0x49484452) { w = v.getUint32(o + 8); h = v.getUint32(o + 12); } if (t === 0x49444154) P.push(b.subarray(o + 8, o + 8 + l)); o += 12 + l; } const g = await degonfle(P, (w + 1) * h); if (!w || g.length !== (w + 1) * h) throw new Error('corps illisibles'); const f = new Uint8Array(w * h); for (let y = 0; y < h; y++) f.set(g.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), y * w); return f.buffer; }
async function atlas(bl, n, srgb) { const t = new THREE.DataArrayTexture(null, n, n, 16), px = new Uint8Array(n * n * 64), im = await image(bl), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), w = im.width / 4;
  for (let k = 0; k < 16; k++) { g.clearRect(0, 0, n, n); g.drawImage(im, k % 4 * w, (k >> 2) * w, w, w, 0, 0, n, n); px.set(g.getImageData(0, 0, n, n).data, k * n * n * 4); if (k % 3 === 2) await new Promise(r => setTimeout(r)); }
  im.close?.(); t.image.data = px; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = srgb ? 4 : 2; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; }

const FEM = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30], AS = [1, 6, 9, 14, 21, 24], AF = [31, 27];
export async function loadPeople(scene, dit = () => { }) { // dit(part reçue de 0 à 1, nombre d'échecs de suite sur un même fichier, motif du dernier)
  const vu = {}, rate = {}; let motif = ''; const avance = () => { const a = [0, 0]; for (const k in vu) { a[0] += vu[k][0]; a[1] += vu[k][1]; } dit(Math.min(1, a[0] / (a[1] || 1)), Math.max(0, ...Object.values(rate)), motif); };
  const prend = (nom, choix, lit) => tente(async k => { const u = choix(k); vu[nom] = [0, POIDS[u]]; const b = await lire(u, n => { vu[nom][0] = n; avance(); }, k), x = await lit(b); rate[nom] = 0; avance(); return x; }, (k, e) => { console.warn(`Personnages : ${nom}, essai ${k} manqué (${e.message})`); rate[nom] = k; motif = e.message; vu[nom][0] = 0; avance(); });
  const tactile = matchMedia('(pointer:coarse)').matches, taille = (grand, petit) => k => tactile !== (k % 3 === 2) ? petit : grand; // au téléphone, des images quatre fois plus légères ; au troisième échec, l'autre taille
  const pt = tactile ? 2 : 1, [buf, tA, tR] = await Promise.all([prend('corps', () => './gens-corps.png', octets), prend('peau', taille('./gens-peau.webp', './gens-peau-petit.webp'), b => atlas(b, 1024 / pt, true)), prend('relief', taille('./gens-relief.webp', './gens-relief-petit.webp'), b => atlas(b, 512 / pt))]);
  const u8 = new Uint8Array(buf), hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl))), O = 4 + hl;
  const col = (k, n, sz, T) => { const [o, l] = H[k], out = new Uint8Array(l), a = u8.subarray(O + o, O + o + l); for (let b = 0; b < sz; b++) { const p = b * n; for (let i = 0; i < n; i++) out[i * sz + b] = a[p + i]; } return new T(out.buffer); };
  const n = H.v; let P = col('P', n, 8, Int16Array), N = col('N', n, 4, Int8Array), UV = col('U', n, 4, Uint16Array), J = col('J', n, 4, Uint8Array), W = col('W', n, 4, Uint8Array), I = col('I', H.i, 4, Uint32Array); { let a = 0; for (let i = 0; i < I.length; i++) { const z = I[i]; a += (z >>> 1) ^ -(z & 1); I[i] = a; } }
  const PRISE = prises({ H, P, N, UV, J, W, I }, { RHAND, SP2, LFOOT, RFOOT }, (c, ...a) => ik(c, -1, ...a)); ({ P, N, UV, J, W, I } = PRISE); // main refermée sur le manche, parapluie attaché à la main
  const BA = (a, s, nz) => new THREE.BufferAttribute(a, s, nz), at = { position: BA(P, 4), aG: BA(P, 4), aN: BA(N, 4, true), aU: BA(UV, 2, true), aJ: BA(J, 4), aQw: BA(W, 4, true) }; delete at.position; const ix = BA(I, 1);
  // visages : huit déplacements et huit variations de normale par sommet, lus dans une texture
  const tV = (() => { const E = col('E', H.f, NV * 6, Int16Array), F = col('F', H.f, NV * 3, Int8Array), h = Math.ceil(H.f * 16 / 2048), v = new Float32Array(2048 * h * 4); for (let i = 0; i < H.f * NV; i++) for (let k = 0; k < 3; k++) { v[i * 8 + k] = E[i * 3 + k] / 28000; v[i * 8 + 4 + k] = F[i * 3 + k] / 64; } const t = new THREE.DataTexture(v, 2048, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  // matrices des os et données de chaque habitant
  const D = new Float32Array(TW * MAXG * 4), tB = new THREE.DataTexture(D, TW, MAXG, THREE.RGBAFormat, THREE.FloatType); tB.minFilter = tB.magFilter = THREE.NearestFilter; tB.needsUpdate = true;
  const un = { uLo: { value: 1 }, uB: { value: tB }, uV: { value: tV }, uA: { value: tA }, uR: { value: tR } }, near = mat(VS(false), FS, { uniforms: un, side: THREE.DoubleSide, alphaToCoverage: true }), far = mat(VS(true), FAR, { uniforms: un, side: THREE.DoubleSide });
  const grp = new THREE.Group(), draws = []; for (let l = 0; l < 3; l++) for (let c = 0; c < 16; c++) { const g = new THREE.InstancedBufferGeometry(); g.index = ix; for (const k in at) g.setAttribute(k, at[k]); const a = new Float32Array(l === 0 ? 48 : l === 1 ? 160 : 400), b = new THREE.InstancedBufferAttribute(a, 1); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', b); g.setDrawRange(...H.l[l][c]); g.instanceCount = 0; const o = mesh(g, l < 2 ? near : far); o.visible = false; grp.add(o); draws.push({ o, g, a, b, n: 0 }); }
  scene.add(grp);
  // personnages : repos, gestes préparés
  const TY = { long: 1, parka: 2, hoodie: 3, bomber: 4, rain: 5, rainf: 5, '': 0 }, PR = H.p, C = H.c.map((c, k) => { const j = c.j, sy = j[RARM][1], sx = Math.abs(j[RARM][0]), G = {}; const two = (f) => [ik(c, 1, ...f(1)), ik(c, -1, ...f(-1))];
    G.poche = two(s => [[s * (sx + .035), j[HIPS][1] + .055, j[HIPS][2] + .085], [s * .75, -.1, -1], [-s * .25, -.85, .5], [-s * .9, -.1, -.3]]); G.genou = two(s => [[s * (sx - .02), j[LUP][1] + .125, .30], [s * 1.1, -.2, -.6], [-s * .25, -.30, 1], [-s * .4, -1, -.2]]);
    G.croise = [ik(c, 1, [-.055, sy - .235, .235], [1.1, -.9, .1], [-1, .12, -.18], [0, -.2, -1]), ik(c, -1, [.045, sy - .265, .265], [-1.1, -.9, .1], [1, .20, -.22], [0, -.2, -1])];
    G.tel = [null, ik(c, -1, [-.075, sy - .165, .30], [-1, -1, -.1], [.18, .80, .42], [.18, .42, -.80])]; G.para = [null, PRISE.gestes[k].G]; G.devant = [ik(c, 1, [.04, j[HIPS][1] + .10, .20], [1, -.3, -.5], [-.7, -.6, .25], [-.1, -.2, -1]), ik(c, -1, [-.02, j[HIPS][1] + .085, .215], [-1, -.3, -.5], [.7, -.6, .25], [.1, -.2, -1])];
    const f = new Float32Array(NB * 3); j.forEach((q, i) => f.set(q, i * 3)); return { ...c, vf: c.f, k, f, G, ty: TY[c.t], hw: j[SP2][1] * .35 + sy * .65 - .10 + .17 - c.hem, ml: Math.hypot(j[RARM][0] - j[RFORE][0], j[RARM][1] - j[RFORE][1], j[RARM][2] - j[RFORE][2]) + Math.hypot(j[RFORE][0] - j[RHAND][0], j[RFORE][1] - j[RHAND][1], j[RFORE][2] - j[RHAND][2]) }; });
  const pool = (g, lo, hi) => C.filter(c => c.k && c.g === g && lo.includes(H.noms[c.k])).map(c => c.k), YG = ['m1', 'm5', 'm7', 'f1', 'f2', 'f3', 'f8'], MD = ['m2', 'm3', 'm5', 'm1', 'f4', 'f5', 'f7', 'f8'], OL = ['m4', 'm6', 'f6'], TB = [0, 1].map(g => [pool(g, YG), pool(g, MD), pool(g, OL)]), is = k => H.noms[k];
  const asiat = ['m1', 'm4', 'f1', 'f5'], afr = ['m2', 'm7', 'f3', 'f7'];
  let ages = null; const memo = new Map();
  function who(id, s) { if (s < 0) return 0; const te = tenues.get(id); if (te) return te.k; if (id <= -100) return -100 - id; let k = memo.get(id); if (k !== undefined) return k; const r = h11(s * 3.31 + 7.7), nm = (id * 7 + (id >> 5)) % 32, fem = id < 1e9 && Number.isInteger(id) ? (FEM.includes(nm) && nm !== 0 ? 1 : nm === 0 ? 1 : 0) : r < .5 ? 1 : 0, ag = ages && Number.isInteger(id) ? ages[id] || 30 : 20 + 55 * h11(s * 9.1); let t = TB[fem ? 0 : 1][ag < 36 ? 0 : ag < 60 ? 1 : 2]; const w = AS.includes(nm) ? asiat : AF.includes(nm) ? afr : null, t2 = w && t.filter(k => w.includes(is(k))); if (t2?.length) t = t2; k = t[Math.floor(h11(s * 5.7 + 1.3) * t.length) % t.length]; if (memo.size > 6000) memo.clear(); memo.set(id, k); return k; }

  const Q = new Float32Array(NB * 4), M = new Float32Array(NB * 12), F = new Float32Array(NB * 4); let tgY = 0, tgP = 0, tgW = 0, gest = 1, cnt = 0, cy = 0, cx = 0, cz = 0, fx = 0, fz = 0, tv = .7, time = 0, dq = 1, nearN = 0;
  // siege : { lean, pieds, mains: [avant, haut, demi-largeur] ou null, taille, moto, tete } ; angles en radians, distances depuis les hanches
  let siege = null; const PV = new Map(), prise = (c, side, S) => { const k = c.k + '|' + side + '|' + S.cle; let q = PV.get(k); if (q === undefined) { const s = side ? -1 : 1, [av, ha, l] = S.mains, a = (S.moto ? S.lean * .92 : S.lean) + .05, ca = Math.cos(a), sa = Math.sin(a), e = 1 / (S.taille || 1); q = ik(c, s, [s * l * e, c.j[LUP][1] + .03 + (ha * ca + av * sa) * e, (-ha * sa + av * ca) * e], S.moto ? [s * 1.0, -.35, -.2] : [s * .75, -1, -.15], S.moto ? [-s * .25, -.10, 1] : [-s * .55, .62, .55], S.moto ? [0, -1, -.15] : [-s * .25, -.45, .85]); PV.set(k, q); } return q; };
  const cheville = (j, x) => { eul(T4, 0, x, 0, 0); mulTo(Q, j * 4, T4, 0, Q, j * 4); };
  const lay = (g, side, w) => { const t = g[side]; if (!t || w <= 0) return; const a = side ? RARM : LARM; for (let k = 0; k < 3; k++) mixQ(Q, (a + k) * 4, t, k * 4, w); };
  function pose(c, s, ph, w, p, near, sac) {
    const a = h11(s * 7.13), b = h11(s * 11.9), t = time * (.8 + a * .5) + (s < 0 ? 4 : s * 7), r = Math.min(1, w), run = Math.max(0, Math.min(1, (w - 1) / .35)); let hop = 0, tel = 0, lie = p >= 5 && p < 10 ? Math.min(1, p - 5) : 0;
    const f0 = s < 0 ? ss(-.2, .2, Math.sin(time * .21)) * 1.999 : a * 2.999; Q.set(IDLE[Math.floor(f0) % 3]);
    if (p === 2) { Q.set(SIT); if (siege?.lean !== undefined) { const L = siege.lean / R, x = siege.moto ? -14 : -14 * siege.ext; add(Q, HIPS, L * (siege.moto ? .62 : .8), 0, 0); add(Q, SP1, L * (siege.moto ? .30 : .2), 0, 0); for (const [u, l, f, s] of [[LUP, LLEG, LFOOT, 1], [RUP, RLEG, RFOOT, -1]]) { if (s > 0 && siege.roule) add(Q, HIPS, 0, 0, siege.roule / R); cheville(u, -L * (siege.moto ? .62 : .8) + (siege.moto ? 18 : x)); add(Q, l, siege.moto ? 26 : -44 * siege.ext, 0, 0); if (siege.moto) add(Q, f, 10, 0, 0); } } } else if (p >= 10) { const k = ss(0, 1, p - 10); for (let j = 0; j < NB; j++) mixQ(Q, j * 4, SIT, j * 4, k); } /* il s'assoit, ou se lève */ else if (p === 4) Q.set(DANCE); else if (lie > 0) { if (r > 0) Q.set(IDLE[0]); for (let j = 0; j < NB; j++) mixQ(Q, j * 4, LIE, j * 4, ss(0, .75, lie)); if (siege?.civiere) for (let j = 0; j < NB; j++) mixQ(Q, j * 4, CIVIERE, j * 4, siege.civiere); }
    if (siege?.courbe) { add(Q, SP1, siege.courbe * 17, 0, 0); add(Q, SP2, siege.courbe * 13, 0, 0); } // le dos se plie pour passer une portière
    if (r > .001 && (p < 2 || p === 3 || p === 3.5)) { let u = ph / TAU; u = (u - Math.floor(u)) * NF; const i = Math.floor(u) % NF, k = (i + 1) % NF, fr = u - Math.floor(u); F.set(WALK.o.subarray(i * NB * 4, (i + 1) * NB * 4)); for (let j = 0; j < NB; j++) mixQ(F, j * 4, WALK.o, (k * NB + j) * 4, fr);
      if (run > 0) for (let j = 0; j < NB; j++) { T8.set(RUN.o.subarray((i * NB + j) * 4, (i * NB + j) * 4 + 4)); mixQ(T8, 0, RUN.o, (k * NB + j) * 4, fr); mixQ(F, j * 4, T8, 0, run); } hop = (RUN.hop[i] * (1 - fr) + RUN.hop[k] * fr) * run; for (let j = 0; j < NB; j++) mixQ(Q, j * 4, F, j * 4, r); }
    if (near) { const br = Math.sin(t * 1.5); add(Q, SP2, -1.1 * br, 0, 0); add(Q, SP1, .5 * br, 0, .9 * Math.sin(t * .37) * (1 - r)); add(Q, LSH, 0, 0, 1.1 * br); add(Q, RSH, 0, 0, -1.1 * br); }
    let hx = 1.5 * Math.sin(t * .43), hy = (9 * Math.sin(t * .29) + 6 * Math.sin(t * .71 + 2)) * (1 - .55 * r);
    if (p === 2 && siege?.lean !== undefined) { const f = siege.f ?? 1; /* il s'installe : les mains viennent peu à peu */ if (siege.mains) { lay([prise(c, 0, siege)], 0, f); lay([null, prise(c, 1, siege)], 1, f); const v = siege.tourne || 0; if (v) { add(Q, LARM, -v * 9, 0, 0); add(Q, RARM, v * 9, 0, 0); } hy *= .6; if (siege.moto) hx -= siege.lean / R * .8; else hx -= siege.lean / R * .75; } else { lay(c.G.genou, 0, f); lay(c.G.genou, 1, f); hx -= siege.lean / R * .7; } }
    else if (p === 2) { if (lie === 0) { if (b < .28) { lay(c.G.tel, 1, 1); lay(c.G.genou, 0, 1); tel = 1; } else if (b < .42) { lay(c.G.croise, 0, 1); lay(c.G.croise, 1, 1); } else { lay(c.G.genou, 0, 1); lay(c.G.genou, 1, 1); if (b > .7) { const g = .5 + .5 * Math.sin(t * .6); add(Q, RFORE, -34 * g * g, 0, 0); } } } }
    else if (p === 3) { const g0 = Math.max(0, Math.sin(t * 1.9)) * gest, g1 = Math.max(0, Math.sin(t * 1.55 + 2.1)) * gest, e = .30 + .70 * gest; add(Q, RARM, -16 * e - 14 * g0, 12 * e, -6 * g0); add(Q, RFORE, -44 * e - 34 * g0, -10 * e, 0); add(Q, RHAND, -10 * g0, 28 * e, 12 * g0); add(Q, LARM, -6 * e - 14 * g1, -10 * e, 6 * g1); add(Q, LFORE, -18 * e - 50 * g1, 8 * e, 0); add(Q, LHAND, 0, -20 * g1, -10 * g1); hx = 2.5 + 3.5 * Math.sin(t * 2.3) * g0; hy *= .25; }
    else if (p === 4) { const d = uT4 * 6.6 + s, k = Math.sin(d), k2 = Math.sin(d * 2); add(Q, HIPS, 4, 9 * k, 6 * k); add(Q, SP1, 2 + 4 * k2, -12 * k, -6 * k); add(Q, LARM, -48 - 22 * k, 0, 16); add(Q, RARM, -48 + 22 * k, 0, -16); add(Q, LFORE, -78 + 14 * k2, 0, 0); add(Q, RFORE, -78 - 14 * k2, 0, 0); add(Q, LUP, -9 * k, 0, 0); add(Q, LLEG, 16 * k, 0, 0); add(Q, RUP, 9 * k, 0, 0); add(Q, RLEG, -16 * k, 0, 0); hx = 5 * k2; hy = 10 * k; }
    else if (s < 0 && api.geste && p < 1 && lie === 0) { lay(c.G[api.geste], 0, 1); lay(c.G[api.geste], 1, 1); if (api.geste === 'tel') tel = 1; } // mode photo : le geste demandé au coursier
    else if (lie === 0) {
      const z = 1 - run; if (p === 3.5) { lay(c.G.devant, 0, 1); lay(c.G.devant, 1, 1); add(Q, SP1, 5, 0, 0); } else if (p === 1) { lay(c.G.para, 1, 1); if (b < .5 && !sac) lay(c.G.poche, 0, z); }
      else if (s >= 0) { if (r < .5 ? b < .30 : b < .10) { lay(c.G.tel, 1, z); tel = z > .5 ? 1 : 0; if (a < .6) lay(c.G.poche, 0, z); } else if (b < (r < .5 ? .52 : .34) && c.t !== 'bomber') { lay(c.G.poche, 0, z * .96); lay(c.G.poche, 1, z * .96); } else if (r < .5 && b < .70) { const g = b < .60 ? c.G.croise : c.G.devant; lay(g, 0, (1 - r * 2)); lay(g, 1, (1 - r * 2)); } }
    }
    if (tgW > 0 && !tel) { hx += (tgP - hx) * tgW; hy += (tgY - hy) * tgW; }
    if (tel) { hx += 21; hy *= .2; add(Q, RFORE, 1.2 * Math.sin(t * 2.7), 0, 0); }
    if (lie === 0) { add(Q, NECK, hx * .4, hy * .4, 0); add(Q, HEAD, hx * .6, hy * .6, 0); }
    return [hop, tel, lie];
  }
  // --- visage : clignements, regard, paroles, humeur. Poids des formes : 0 paupières, 1 mâchoire, 2 sourire, 3 lèvres rondes, 4 lèvres étirées, 5 lèvres closes, 6 sourcils hauts, 7 sourcils froncés
  const FW = new Float32Array(10), voix = new Map(), moral = new Map(), tetes = new Map(), tenues = new Map(), mains = new Map(), casques = new Map(), regards = new Map(), gestes = new Map(), gT = new Map(); let tgG = 0;
  const SON = { a: [.62, 0, .10, 0], à: [.62, 0, .10, 0], â: [.62, 0, .10, 0], e: [.26, .22, 0, 0], é: [.26, 0, .50, 0], è: [.44, 0, .38, 0], ê: [.44, 0, .38, 0], i: [.14, 0, .72, 0], y: [.14, 0, .72, 0], o: [.42, .62, 0, 0], ô: [.32, .85, 0, 0], u: [.13, 1, 0, 0], û: [.13, 1, 0, 0], m: [0, 0, 0, .9], b: [0, 0, 0, .85], p: [0, 0, 0, 1], f: [.05, 0, .12, .5], v: [.05, 0, .12, .45], j: [.14, .6, 0, 0], g: [.2, .1, .1, 0], l: [.24, 0, .16, 0], r: [.24, .1, .1, 0], s: [.09, 0, .42, 0], z: [.09, 0, .42, 0], c: [.13, 0, .3, 0], ç: [.09, 0, .42, 0], q: [.18, .2, 0, 0], k: [.2, 0, .1, 0], t: [.12, 0, .26, 0], d: [.14, 0, .22, 0], n: [.14, 0, .2, 0], x: [.12, 0, .35, 0] };
  function phrase(txt) { // la réplique devient une suite de formes de bouche ; les lettres muettes de fin de mot sont passées
    const o = [], m = txt.toLowerCase().replace(/eau|au/g, 'ô').replace(/ou/g, 'û').replace(/oi/g, 'ûa').replace(/ai|ei/g, 'è').replace(/eu|œu/g, 'e').replace(/an|en|am|em/g, 'an').replace(/ph/g, 'f').replace(/ch/g, 'j').replace(/qu/g, 'k').replace(/h/g, '').split(/(\s+|[.,;:!?…]+)/); let t = 0;
    for (const w of m) { if (!w) continue; if (/^\s/.test(w)) { t += .035; continue; } if (/^[.,;:!?…]/.test(w)) { o.push([t + .04, [0, 0, 0, .25]]); t += /[.!?…]/.test(w) ? .42 : .22; continue; } const v = w.length > 2 ? w.replace(/(es|ent|[estdxzp])$/, '') : w; let d = ''; for (const c of v) { const q = SON[c]; if (!q || c === d) continue; d = c; o.push([t, q]); t += 'aàâeéèêiyoôuû'.includes(c) ? .105 : .062; } } o.push([t, [0, 0, 0, 0]]); return { o, fin: t + .12 };
  }
  const bruit = (s, k) => h11(s * 12.9 + k * 78.2 + 3.1);
  function visage(id, s, p, lie, tel, masque) { // remplit FW : huit poids, puis regard en lacet et en tangage
    const t = time + (s < 0 ? 2.3 : (s * 7.77) % 60), W = FW; W.fill(0);
    if (lie > .6) { W[0] = .95 * ss(.6, 1, lie); W[1] = .10; return; }
    { const T = 2.6 + 2.4 * bruit(s, 1), k = Math.floor(t / T), x = (t / T - k) * T - .25 - bruit(s, k) * (T - .9), f = u => u < 0 ? 0 : u < .075 ? u / .075 : Math.max(0, 1 - (u - .075) / .15); W[0] = api.fige ? 0 : Math.max(f(x), bruit(s, k + 9) > .82 ? f(x - .30) : 0); } // sur une photo, personne n'a les yeux fermés
    { const T = 1.1 + 1.3 * bruit(s, 2), k = Math.floor(t / T), u = ss(0, .045, t / T - k), a = p === 3 ? .35 : 1, g = q => [(bruit(s, q) - .5) * .42 * a, (bruit(s, q + 31) - .5) * .16 * a], A = g(k - 1), B = g(k); W[8] = A[0] + (B[0] - A[0]) * u; W[9] = A[1] + (B[1] - A[1]) * u; if (tel) { W[8] *= .25; W[9] = .24 + W[9] * .3; } if (tgW > 0 && !tel) { W[8] = W[8] * (1 - .75 * tgW) + tgG * tgW; W[9] *= 1 - .75 * tgW; } }
    const M = s < 0 && api.air || moral.get(id), h = M ? M.h : s < 0 ? 0 : (bruit(s, 5) - .5) * .7; W[2] = Math.max(0, h) * .55; W[7] = Math.max(0, -h) * .6; if (M?.f) W[0] = Math.max(W[0], .30 * M.f); if (p === 4) W[2] = .6; if (U.uRain.value > .3 && p !== 2) W[7] = Math.max(W[7], .12);
    let v = voix.get(id), x = -1; if (v) { x = time - v.t0; if (x > v.fin) { voix.delete(id); v = null; } }
    if (v) { const o = v.o; let i = 0; while (i < o.length - 1 && o[i + 1][0] <= x) i++; const a = o[i], b = o[Math.min(i + 1, o.length - 1)], u = ss(0, 1, (x - a[0]) / Math.max(.03, b[0] - a[0])), k = .72 + .28 * Math.sin(x * 2.1 + s), m = q => (a[1][q] + (b[1][q] - a[1][q]) * u); W[1] = m(0) * k * .66; W[3] = m(1) * .62; W[4] = m(2) * .5; W[5] = m(3) * .75; W[2] *= .55; const e = Math.max(0, Math.sin(x * 1.7 + 1)) * Math.max(0, Math.sin(x * .63)); W[6] = .75 * e * e; }
    else W[6] = .35 * Math.max(0, Math.sin(t * .31 + s)) ** 8;
    W[0] = Math.min(1, W[0] + Math.max(0, W[9]) * .7); if (masque) { W[1] *= .45; W[3] *= .3; W[4] *= .3; } // un masque retient la bouche
  }
  const T8 = new Float32Array(4); let uT4 = 0;
  function bones(c, o, x, y, z, h, sc, sw, p, hop, lie, w, tete = 1) { // cinématique directe, puis racine posée au sol
    sc *= siege?.taille || 1; if (siege?.tete !== undefined) tete = siege.tete; const f = c.f, m = M, tient = p === 1 && lie === 0 ? PRISE.gestes[c.k].R : null;
    for (let j = 0; j < NB; j++) { const q = j * 4, X = Q[q], Y = Q[q + 1], Z = Q[q + 2], Wq = Q[q + 3], a0 = 1 - 2 * (Y * Y + Z * Z), a1 = 2 * (X * Y - Z * Wq), a2 = 2 * (X * Z + Y * Wq), b0 = 2 * (X * Y + Z * Wq), b1 = 1 - 2 * (X * X + Z * Z), b2 = 2 * (Y * Z - X * Wq), c0 = 2 * (X * Z - Y * Wq), c1 = 2 * (Y * Z + X * Wq), c2 = 1 - 2 * (X * X + Y * Y), n = j * 12, P = PR[j];
      if (P < 0) { m[n] = a0; m[n + 1] = a1; m[n + 2] = a2; m[n + 4] = b0; m[n + 5] = b1; m[n + 6] = b2; m[n + 8] = c0; m[n + 9] = c1; m[n + 10] = c2; m[n + 3] = f[0]; m[n + 7] = f[1]; m[n + 11] = f[2]; continue; }
      const k = P * 12, dx = f[j * 3] - f[P * 3], dy = f[j * 3 + 1] - f[P * 3 + 1], dz = f[j * 3 + 2] - f[P * 3 + 2];
      for (let r = 0; r < 12; r += 4) { const A = m[k + r], B = m[k + r + 1], Cc = m[k + r + 2]; m[n + r] = A * a0 + B * b0 + Cc * c0; m[n + r + 1] = A * a1 + B * b1 + Cc * c1; m[n + r + 2] = A * a2 + B * b2 + Cc * c2; m[n + r + 3] = A * dx + B * dy + Cc * dz + m[k + r + 3]; }
      if (tient && j === RHAND) for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) m[n + r * 4 + q] = tient[r * 3 + q]; } // le poignet garde le parapluie droit pendant la marche
    let ry = 0;
    if (p === 2) ry = .535 / sc - m[LUP * 12 + 7]; else if (p >= 10) { const k = ss(0, 1, p - 10); ry = (.535 / sc) * k + f[LUP * 3 + 1] * (1 - k) - m[LUP * 12 + 7]; } else { let lo = 9; for (const [an, to] of [[LFOOT, LTOE], [RFOOT, RTOE]]) { const A = an * 12, B = to * 12, ha = f[an * 3 + 1], hb = f[to * 3 + 1]; lo = Math.min(lo, m[A + 7] - m[A + 5] * ha - m[A + 6] * .052, m[B + 7] - m[B + 5] * hb + m[B + 6] * .055); } ry = -lo * (1 - lie) + hop; }
    const ch = Math.cos(h), sh = Math.sin(h), cl = Math.cos(-1.52 * lie), sl = Math.sin(-1.52 * lie), up = .15 * lie;
    for (let j = 0; j < NB; j++) { const n = j * 12, q = o + j * 12, fx = f[j * 3], fy = f[j * 3 + 1], fz = f[j * 3 + 2]; let r0 = m[n], r1 = m[n + 1], r2 = m[n + 2], r4 = m[n + 4], r5 = m[n + 5], r6 = m[n + 6], r8 = m[n + 8], r9 = m[n + 9], r10 = m[n + 10]; if (j === HEAD && tete !== 1) { r0 *= tete; r1 *= tete; r2 *= tete; r4 *= tete; r5 *= tete; r6 *= tete; r8 *= tete; r9 *= tete; r10 *= tete; } const tx = (m[n + 3] - r0 * fx - r1 * fy - r2 * fz) * sc * sw; let ty = (m[n + 7] - r4 * fx - r5 * fy - r6 * fz + ry) * sc, tz = (m[n + 11] - r8 * fx - r9 * fy - r10 * fz) * sc * sw; const s1 = sc * sw; r0 *= s1; r1 *= s1; r2 *= s1; r4 *= sc; r5 *= sc; r6 *= sc; r8 *= s1; r9 *= s1; r10 *= s1;
      if (lie > 0) { let a = r4, b = r8; r4 = a * cl - b * sl; r8 = a * sl + b * cl; a = r5; b = r9; r5 = a * cl - b * sl; r9 = a * sl + b * cl; a = r6; b = r10; r6 = a * cl - b * sl; r10 = a * sl + b * cl; a = ty; b = tz; ty = a * cl - b * sl + up; tz = a * sl + b * cl; }
      D[q] = r0 * ch + r8 * sh; D[q + 1] = r1 * ch + r9 * sh; D[q + 2] = r2 * ch + r10 * sh; D[q + 3] = tx * ch + tz * sh; D[q + 4] = r4; D[q + 5] = r5; D[q + 6] = r6; D[q + 7] = ty + y; D[q + 8] = r8 * ch - r0 * sh; D[q + 9] = r9 * ch - r1 * sh; D[q + 10] = r10 * ch - r2 * sh; D[q + 11] = tz * ch - tx * sh; }
  }
  const lots = []; function reunir() { const ou = (m, i) => { const o = m.geometry.attributes.aI.array[i] * TW * 4; return [D[o + 264], D[o + 265], 1.4]; }, bas = new Map(draws.slice(0, 16).map((d, i) => [d.o, draws[16 + i].o])); lots.push(makeLot(draws.slice(0, 32).map(d => d.o), ['aI'], { ou, allege: m => bas.get(m), max: 768, loin: 45, ombre: 60 }), makeLot(draws.slice(32).map(d => d.o), ['aI'], { ou, max: 768, loin: 60, ombre: 60 })); for (const l of lots) grp.add(l.o); }
  const DESSUS = [[8, 13], [4, 7]]; // corps en parka : la coupe des tenues de travail
  const api = { group: grp, mains,
    // Mode photo : temps arrêté, loupe (longue focale : matières et visages restent fins de loin), geste et humeur du coursier ; yeux(i) : place des yeux du corps i, tel qu'il est dessiné
    fige: false, geste: '', air: null, set loupe(v) { un.uLo.value = v; }, yeux(i) { const o = i * TW * 4, n = o + HEAD * 12, c = C[D[o + 267]], Y = c.o[1], Z = c.o[2]; return [D[n + 1] * Y + D[n + 2] * Z + D[n + 3] + D[o + 264], D[n + 5] * Y + D[n + 6] * Z + D[n + 7], D[n + 9] * Y + D[n + 10] * Z + D[n + 11] + D[o + 265]]; },
    habille(id, ty) { if (tenues.get(id)?.ty === ty) return; const nm = (id * 7 + (id >> 5)) % 32, L = DESSUS[FEM.includes(nm) ? 0 : 1]; tenues.set(id, { k: L[id % L.length], ty }); }, deshabille(id) { tenues.delete(id); casques.delete(id); }, vise(id) { if (!casques.has(id)) casques.set(id, null); }, casque: id => casques.get(id), reunir, C, visage, FW, forcer: null, parler(id, txt, suite) { const q = phrase(txt), v = voix.get(id); q.t0 = suite && v ? v.t0 : time; voix.set(id, q); return q.fin; }, taire(id) { voix.delete(id); }, parle: id => voix.has(id), humeur(id, h, f = 0) { if (h === null) moral.delete(id); else moral.set(id, { h, f }); if (moral.size > 300) moral.delete(moral.keys().next().value); }, suivre(id) { tetes.clear(); if (id !== undefined) tetes.set(id, null); }, tete: id => tetes.get(id), regarder(id, p) { p ? regards.set(id, p) : regards.delete(id); }, passant: null, muet() { voix.clear(); moral.clear(); regards.clear(); gestes.clear(); gT.clear(); tetes.clear(); api.sansMasque = -1; }, sansMasque: -1, ages(a) { ages = a; memo.clear(); }, who, D, get n() { return cnt; }, stat: () => draws.map(d => d.n),
    begin(cam, t, k) { cnt = 0; nearN = 0; time = t; uT4 = U.uT.value; dq = k; cx = cam.position.x; cy = cam.position.y; cz = cam.position.z; const e = cam.matrixWorld.elements; fx = -e[8]; fz = -e[10]; const l = Math.hypot(fx, fz); if (l < .35) { fx = fz = 0; } else { fx /= l; fz /= l; } tv = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * R / 2) * Math.max(1, cam.aspect)) / Math.max(.5, l) + .12)); for (const d of draws) d.n = 0; },
    add(id, x, y, z, h, s, ph, w, p, o_ = null) { siege = o_;
      if (cnt >= MAXG) return; const lo = un.uLo.value, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d < (o_ ? .32 : .48) && cy > y - .2 && cy < y + 2) return; /* passe à travers la caméra */ if (d > 7 && (fx || fz) && dx * fx + dz * fz < d * tv - 3.5) return; // hors champ
      const c = C[who(id, s)], l = d < 9.5 * dq && nearN < (api.fige ? 60 : 26) || s < 0 && d < 25 ? 0 : d < 30 * dq ? 1 : 2, e = draws[l * 16 + c.k]; if (e.n >= e.a.length) return; if (!l) nearN++;
      { // vers qui il tourne la tête : son interlocuteur, ou le coursier qui passe tout près
        const q = l ? null : regards.get(id); let X, Y, Z, w = 0; tgW = 0; if (q) { [X, Y, Z] = q; w = q[3] ?? 1; } else if (!l && s >= 0 && p < 2 && api.passant && bruit(s, 77) < .38) { [X, Y, Z] = api.passant; const e = Math.hypot(X - x, Z - z); w = .8 * ss(3.6, 2.2, e) * ss(.3, .8, e); }
        if (w > 0) { const e = Math.hypot(X - x, Z - z), y0 = y + (p === 2 ? 1.16 : c.o[1]), a = ((Math.atan2(X - x, Z - z) - h) / R % 360 + 540) % 360 - 180; if (Math.abs(a) < 115) { tgY = Math.max(-68, Math.min(68, a)); tgP = Math.max(-25, Math.min(30, Math.atan2(y0 - Y, e) / R)); tgW = w * ss(115, 85, Math.abs(a)); tgG = Math.max(-28, Math.min(28, a - tgY)) * R; } }
        const g = p === 3 ? (voix.has(id) ? 1 : .12) : 1; if (p === 3) { const o_ = gestes.get(id) ?? .12; gest = o_ + (g - o_) * Math.min(1, (time - (gT.get(id) ?? time)) * 3.5); gestes.set(id, gest); gT.set(id, time); if (api.fige && s < 0) gest = 1; } }
      const o = cnt * TW * 4, ag = ages && s >= 0 && Number.isInteger(id) ? ages[id] : 30, enf = ag < 18 ? .60 + .40 * Math.min(1, Math.max(0, (ag - 4) / 13)) ** .85 : 1, sc = s < 0 ? 1 : (.97 + .06 * h11(s * 3.1)) * enf, sw = s < 0 ? 1 : .96 + .10 * h11(s * 41), [hop, tel, lie] = pose(c, s, ph, w, p, l < 2, mains.has(id)); bones(c, o, 0, y, 0, h, sc, sw * (enf < 1 ? 1 + (1 - enf) * .22 : 1), p, hop, lie, w, enf < 1 ? 1 + (1 - enf) * .55 : 1);
      const v = h11(s * 19.3), v2 = h11(s * 37.7), v3 = h11(s * 53.1); const te = tenues.get(id); let bits = p === 1 ? 32 : 512; /* main droite fermée sur le manche, ou ouverte */ if (tel) bits += 64; if (s >= 0 && !te) { if (v < .20 && (!y || siege) && enf === 1 && id !== api.sansMasque) bits += 2; if (v2 < .22) bits += 4; else if (v2 < .29 && c.k !== 14) bits += 16; if (v3 < .24 && p !== 2) bits += 8; }
      D[o + 264] = x; D[o + 265] = z; D[o + 266] = s; D[o + 267] = c.k; D[o + 268] = bits; D[o + 269] = te ? te.ty : c.ty; D[o + 270] = c.ml; D[o + 271] = c.hw; D.fill(0, o + 272, o + 288);
      if (l === 0 && d < 12 * lo) { visage(id, s, p, lie, tel, bits & 2); if (api.forcer) FW.set(api.forcer); D.set(FW.subarray(0, 8), o + 272); D[o + 280] = c.o[0]; D[o + 281] = c.o[1]; D[o + 282] = c.o[2]; D[o + 283] = FW[9]; D[o + 284] = c.vf[0]; D[o + 285] = c.vf[1]; D[o + 286] = c.vf[2]; D[o + 287] = FW[8] || 1e-4; }
      if (mains.has(id)) { const m = p === 1 ? LHAND : RHAND /* la droite tient le parapluie */, n = o + m * 12, X = c.f[m * 3], Y = c.f[m * 3 + 1] - .06, Z = c.f[m * 3 + 2]; mains.set(id, [D[n] * X + D[n + 1] * Y + D[n + 2] * Z + D[n + 3] + x, D[n + 4] * X + D[n + 5] * Y + D[n + 6] * Z + D[n + 7], D[n + 8] * X + D[n + 9] * Y + D[n + 10] * Z + D[n + 11] + z, h]); }
      if (casques.has(id)) { const n = o + HEAD * 12, Y = c.o[1], Z = c.o[2] - .06; casques.set(id, [D[n + 1] * Y + D[n + 2] * Z + D[n + 3] + x, D[n + 5] * Y + D[n + 6] * Z + D[n + 7], D[n + 9] * Y + D[n + 10] * Z + D[n + 11] + z]); }
      if (tetes.has(id)) { const n = o + HEAD * 12, X = 0, Y = c.o[1], Z = c.o[2] - .02; tetes.set(id, [D[n] * X + D[n + 1] * Y + D[n + 2] * Z + D[n + 3] + x, D[n + 4] * X + D[n + 5] * Y + D[n + 6] * Z + D[n + 7], D[n + 8] * X + D[n + 9] * Y + D[n + 10] * Z + D[n + 11] + z]); }
       e.a[e.n++] = cnt++;
    },
    end() { for (const d of draws) { d.o.visible = d.n > 0; d.g.instanceCount = d.n; if (d.n) { d.b.clearUpdateRanges(); d.b.addUpdateRange(0, d.n); d.b.needsUpdate = true; } } tB.needsUpdate = cnt > 0; for (const l of lots) l.fin(); } };
  return api;
}
