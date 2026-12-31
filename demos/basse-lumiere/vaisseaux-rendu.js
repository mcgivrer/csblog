// Basse-Lumière — les vaisseaux du spaceport côté image, et tout ce qui travaille autour des conteneurs : Cigognes, Toucan, Héron, Pétrel, engins et bâtiments de la zone de fret. Deux ou trois niveaux de détail par modèle, une seule matière opaque et une seule matière de vitre pour tous : chaque nuanceur n'est compilé qu'une fois.
// La Cigogne règle ses portes, sa rampe et son train dans le nuanceur ; les autres modèles ont une matrice par groupe qui bouge, rangée dans une petite texture (une ligne par appareil).
import * as THREE from 'three';
import { mesh, mat, inst, ROT } from './world.js';
import { CIG, LIVREES } from './cigogne.js';
import { pieces, RAMPE } from './cigogne-forme.js';
import { FRETS, MARQUES } from './fret.js';
import { modele, placement } from './fret-forme.js';
import { LOURDS } from './fret-lourds.js';
import { engin } from './fret-engins.js';
import { decor } from './fret-decor.js';
import { atelier } from './atelier.js';
const PRES = 105, NG = 24, NL = 80, S_ = -CIG.ground, f3 = v => v.toFixed(4);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
//            tôle  métal noir  vitre lisere phare feu  patin conten toile tuyère dedans écran chrome marque givre reflet gyro
const LUI = [.55, .50, .32, 1, .3, .6, .4, .10, .3, .05, .45, .10, .5, 1, .5, .2, .5, .5], FER_ = [0, .75, .25, 0, 0, 0, 0, 0, .2, 0, .5, .05, 0, 1, 0, 0, 0, 0], T3 = L => `float[18](${L.map(v => v.toFixed(2)).join(',')})`;
// aP : place et cap ; aQ : tangage, roulis, train sorti, porte des voyageurs ; aR : poussée, sustentation, phares, cabine ; aS : braquage de la roue de nez, porte du traiteur, rampe de soute, compagnie
const VS = () => { const R = RAMPE; return `uniform float uShP;uniform highp sampler2D uOs;attribute vec4 aP,aQ,aR,aS,aC,aT;varying vec3 vW,vN,vL,vM;varying vec4 vC;varying vec4 vR;flat varying vec4 vT;flat varying float vI;${ROT}
 vec2 to(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
 void main(){vec3 p=position,n=normal;float g=floor(aT.w+.5),t=aQ.z;vT=floor(aT+.5);vC=aC;vI=floor(aS.w+.5);
 if(vT.y>4.5&&vT.y<5.5&&vT.z>.5&&abs(vT.z-1.-vI)>.5)p=vec3(0.); // le nom des autres compagnies
 if(g>9.5){int l=int(aS.x+.5),k=(int(g)-10)*3;vec4 a=texelFetch(uOs,ivec2(k,l),0),b=texelFetch(uOs,ivec2(k+1,l),0),d=texelFetch(uOs,ivec2(k+2,l),0),q=vec4(p,1.);p=vec3(dot(a,q),dot(b,q),dot(d,q));n=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(d.xyz,n));}
 else if(g>.5&&g<3.5){float o=g<2.?aQ.w:aS.y;p.x+=(g<2.?.16:-.16)*min(1.,o*4.);p.z-=1.5*smoothstep(.18,1.,o);}
 else if(g>3.5&&g<5.5){if(g>4.5)p.xy+=vec2(${f3(R.up[0])},${f3(R.up[1])})*${f3(R.sort)}*(smoothstep(.55,1.,aS.z));vec2 o=vec2(${f3(R.p[0])},${f3(R.p[1] - S_)});float a=${f3(-R.angle)}*smoothstep(0.,.72,aS.z);p.xy=o+to(p.xy-o,a);n.xy=to(n.xy,a);}
 else if(g>5.5&&g<6.5){vec2 o=vec2(${f3(CIG.nez.z)},${f3(1.55 - S_)});float a=aS.x;vec2 q=vec2(p.x,p.z-o.x);float ca=cos(a),sa=sin(a);p.x=q.x*ca+q.y*sa;p.z=o.x-q.x*sa+q.y*ca;n.xz=vec2(n.x*ca+n.z*sa,-n.x*sa+n.z*ca);a=1.5708*(1.-t);p.zy=o+to(p.zy-o,-a)+vec2(0.,.62*(1.-t));n.zy=to(n.zy,-a);}
 else if(g>6.5&&g<7.5){p.y=min(p.y+1.22*(1.-t),max(p.y,${f3(1.88 - S_)}));}
 else if(g>7.5&&g<9.)p.y+=.5*(1.-smoothstep(.0,.35,t));
 vL=p;vM=n;vR=aR;float c=cos(aQ.x),s=sin(aQ.x);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);c=cos(aQ.y);s=sin(aQ.y);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);vN=ry(n,aP.w);vW=ry(p,aP.w)+aP.xyz;if(uShP>.5)vW=mix(aP.xyz,vW,1.-smoothstep(1.,7.,aP.y-${f3(S_)}));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`; }; // en vol, pas d'ombre portée ; elle grandit à la pose
const LOINTAIN = 'float dl=length(vW-cameraPosition);vec3 dv=normalize(vW-cameraPosition);c=mix(c,textureLod(uSky,skuv(normalize(vec3(dv.x,max(dv.y,.01),dv.z))),2.).rgb,smoothstep(900.,1750.,dl));'; // au loin, l'appareil se fond dans le ciel : il ne surgit jamais
const TETE = 'varying vec3 vW,vN,vL,vM;varying vec4 vC;varying vec4 vR;flat varying vec4 vT;flat varying float vI;';
// Livrée : le biais, le filet ou l'arrière plein, qui penchent comme les flancs. Une bande de couleur suit la hauteur, de l'arête au toit
const LIV = [...LIVREES, ...FRETS, ...MARQUES];
const FS = () => `uniform vec4 uLi[${LIV.length * 5}];${TETE}const float LUI[18]=${T3(LUI)},FE[18]=${T3(FER_)};
 vec3 livree(int i,vec3 q,float w){float bd=vT.z,m=uLi[i].w;vec3 P=uLi[i].rgb,S=uLi[i+1].rgb,A=uLi[i+2].rgb,c=P;if(m>4.5)return P;
  if(m>2.5){float y=q.y+${f3(S_)}+1.;if(bd>15.5)return mix(P,S,smoothstep(4.7-w,4.7+w,q.z));if(bd<2.5||bd>5.5)return P;float z=q.z-(y<5.05?0.:y<5.72?(y-5.05)*.627:.42+(y-5.72)*.368);vec4 b=m<3.5?vec4(-2.9,-2.1,4.4,7.5):vec4(-2.9,-2.3,3.4,7.5);
   c=mix(c,S,smoothstep(b.x-w,b.x+w,z)*smoothstep(b.y+w,b.y-w,z));c=mix(c,S,smoothstep(b.z-w,b.z+w,z));if(m<3.5)c=mix(c,P,smoothstep(b.x-w,b.x+w,z)*smoothstep(b.y+w,b.y-w,z)*smoothstep(.5-w*2.5,.5+w*2.5,abs(fract((q.z-y*.5)/.40)*2.-1.)));else c=mix(c,A,smoothstep(-2.2-w,-2.2+w,z)*smoothstep(-2.05+w,-2.05-w,z));return c;} // les transporteurs : zébrures ou bandeau
  if(bd>15.5){float k=m<.5?smoothstep(10.-w,10.+w,q.z)*step(18.5,bd):1.;return mix(P,S,k);}
  if(bd<2.5)return P;float y=q.y+${f3(S_)},f=y<4.28?(y-1.85)*.2551:y<4.56?.62+(y-4.28)*2.214:y<6.05?1.24+(y-4.56)*.4161:y<6.9?1.86+(y-6.05)*.7294:2.48+(y-6.9)*5.17,z=q.z-f;
  vec4 b=m<.5?vec4(5.6,6.5,6.65,13.3):m<1.5?vec4(6.3,6.45,8.,13.3):vec4(4.2,4.6,4.9,13.3);c=mix(c,A,smoothstep(b.x-w,b.x+w,z)*smoothstep(b.y+w,b.y-w,z));c=mix(c,S,smoothstep(b.z-w,b.z+w,z)*smoothstep(b.w+w,b.w-w,z));
  if(m>.5&&m<1.5&&bd<3.5)c=mix(c,S,smoothstep(-6.6-w,-6.6+w,q.z)*smoothstep(12.6+w,12.6-w,q.z));return c;}
 void main(){int k=int(vT.x),ro=int(vT.y),i=int(vI)*5;float dist=length(vW-cameraPosition),nr=smoothstep(60.,14.,dist),cab=vR.w;vec3 n=normalize(vN),v=normalize(vW-cameraPosition),E=vec3(0.),b=pow(vC.rgb,vec3(2.2));
 if(ro>0){float po=pow(vC.r/.8,2.2);b=(ro==1&&k==0?livree(i,vL,max(.012,fwidth(vL.z)*.6)):uLi[i+ro-1].rgb)*po;}
 vec3 an=abs(vM);vec2 u=an.x>=an.y&&an.x>=an.z?vL.zy:an.y>=an.z?vL.xz:vL.xy;float gs=LUI[k],me=FE[k],bas=smoothstep(1.2,-2.2,vL.y),sa=vn(u*1.7+vI*9.)*.6+vn(vec2(u.x*.7,u.y*4.))*.4;bool in_=k==11||k==12||k==9;
 if(k==0){float co=smoothstep(.55,.92,vn(vec2(vL.z*2.3+vI*5.,vL.y*.35))*.7+vn(vec2(vL.z*9.,vL.y*.9))*.4)*step(an.y,.75);b*=(.90+.16*sa)*(1.-.20*co);b=mix(b,vec3(.12,.10,.085),bas*.26*sa);gs*=1.-.35*co;}else if(k==8){float ro_=smoothstep(.62,.80,vn(vL.zy*vec2(1.7,2.9)+vI*7.)*.6+vn(vL.zy*vec2(9.,3.)+vI)*.4);b*=.86+.24*sa;b=mix(b,vec3(.10,.045,.025),ro_*.45);}else if(k==1){b*=.80+.35*sa;b=mix(b,vec3(.09,.08,.075),bas*.25*sa);}else if(k==2)b*=.85+.3*sa;else if(k==7)b*=.7+.6*sa;
 else if(k==4){E=b*(.55+1.0*(1.-uDay));b*=.1;}else if(k==5){b=vec3(.06);E=vec3(1.,.95,.85)*(.05+2.6*vR.z);}else if(k==6){E=b*(.12+.9*uLamp);b*=.3;}
 else if(k==10){float p=vL.y<-1.9?vR.y:vR.x;b=vec3(.055,.057,.065)*(.8+.5*sa);E=mix(vec3(.10,.20,.42),vec3(.75,.88,1.),clamp(p*.8,0.,1.))*(.02+2.1*p*p);}
 else if(k==12){E=b*(.35+.5*step(.4,h21(floor(vL.xy*vec2(26.,34.)))));b*=.05;}else if(k==16){E=b*uLamp*.42;}else if(k==17){E=b*(.10+2.6*vR.x*step(fract(uT*1.55+vI*.31),.42));b*=.25;}else if(k==11){b*=.85+.3*vn(u*9.);}
 vec3 r=reflect(v,n);float fr=(.05+.95*pow(1.-clamp(dot(-v,n),0.,1.),4.))*gs;if(!in_)b=snowOn(b,vW,n.y*step(float(k),3.));
 vec3 env=sky(r)*(.6+.6*step(0.,r.y))+lamps(vW+r*4.)*.7;env*=smoothstep(-.35,.1,r.y)*.85+.15;float lum=in_?.35:1.;vec3 am=amb(n)*1.7;vec3 c=b*(1.-.6*me)*(am+lamps(vW+n*1.1)*(.55+.6*max(n.y,0.)))*lum+env*(fr+.05*gs)*(in_?.15:1.)+env*b*me*1.2+E;c+=uSunCol*pow(max(dot(r,uSunDir),0.),160.)*gs*3.*(in_?0.:1.)*shad(vW,n);
 if(in_)c+=b*vec3(1.,.88,.72)*(.55+.35*n.y+.2*max(0.,-n.y))*mix(1.45,.55,uDay)*cab*(vL.z<-8.7?.35:1.);c=fogged(c,vW);${LOINTAIN}gl_FragColor=vec4(c,1.);}`;
const FV = `${TETE}void main(){vec3 n=normalize(vN),d=normalize(vW-cameraPosition);if(!gl_FrontFacing)n=-n;float k=pow(1.-abs(dot(n,d)),3.2),lo=(1.-uDay)*smoothstep(28.,120.,length(vW-cameraPosition))*step(-8.7,vL.z)*step(vI,5.5)*vR.w; /* la nuit, vues de loin, les fenêtres de la cabine sont chaudes */ vec3 c=fogged(ville(reflect(d,n),vW)*mix(.9,1.2,k)+vec3(.004,.008,.010)+uSunCol*pow(max(dot(reflect(d,n),uSunDir),0.),220.)*3.,vW);${LOINTAIN}gl_FragColor=vec4(c+vec3(1.,.80,.52)*.85*lo,mix(clamp(.14+.62*k,0.,.95),.62,lo));}`;
// Le modèle brut : un vaisseau, un engin et ses roues, ou les bâtiments de la zone
function brut(id, niveau, plan) {
  if (LOURDS[id]) { const A = atelier(niveau, 7), meta = { tuyeres: [], rcs: [], feux: [], phares: [], conteneurs: [], portes: [], places: [] }; LOURDS[id](A, meta); return { groupes: A.fini(), meta }; } if (id === 'decor') return decor(plan, niveau); if (id === 'toucan' || id === 'conteneur') return modele(id, niveau);
  const e = engin(id, { niveau, livree: id === 'mante' ? 1 : 0 }); return { groupes: [...e.groupes, ...e.meta.roues.map((_, i) => ({ ...e.roue, nom: 'roue' + i }))], meta: e.meta }; // une matrice par roue
}
// Un modèle articulé, prêt pour la carte graphique : comme pieces() de la Cigogne, avec le rang du groupe à partir de 10
function morceaux(M) {
  const O = [0, 1].map(v => { let n = 0; for (const g of M.groupes) for (const m of g.m) if ((m === 3) === !!v) n++; return { p: new Float32Array(n * 3), n: new Int8Array(n * 4), c: new Uint8Array(n * 4), t: new Uint8Array(n * 4), k: 0 }; });
  M.groupes.forEach((g, j) => { for (let i = 0; i < g.m.length; i++) { const o = O[g.m[i] === 3 ? 1 : 0], k = o.k++; o.p.set([g.p[i * 3], g.p[i * 3 + 1] - S_, g.p[i * 3 + 2]], k * 3); for (let a = 0; a < 3; a++) { o.n[k * 4 + a] = Math.round(g.n[i * 3 + a] * 127); o.c[k * 4 + a] = Math.round(g.c[i * 3 + a] * 255); } o.t.set([g.m[i], g.q[i * 2], g.q[i * 2 + 1], 10 + j], k * 4); } }); return { opaque: O[0], vitres: O[1], M: { meta: M.meta, groupes: M.groupes.map(({ nom, parent, mouvements }) => ({ nom, parent, mouvements })) } };
}
export function makeVaisseaux(plan) { // plan : celui de la zone de fret (fret-plan.js)
  const V = (h, k = 1) => new THREE.Vector4(...lin(h).map(v => v * k), 0), uLi = { value: LIV.flatMap(q => { const L = [V(q.p, .80), V(q.s2 || q.s, .80), V(q.a || q.p, .80), V(q.l || q.p), V(q.t)]; L[0].w = q.m; return L; }) }, uSk = { value: null }, dyn = n => [4, new Float32Array(n * 4), true];
  const UN = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], os = new Float32Array(NG * 3 * 4 * NL); for (let k = 0; k < NG; k++) for (let i = 0; i < 3; i++) os[k * 12 + i * 5] = 1; /* la première ligne reste celle de ce qui ne bouge pas */ const tx = uSk.value = new THREE.DataTexture(os, NG * 3, NL, THREE.RGBAFormat, THREE.FloatType); tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true;
  const geo = q => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(q.c, 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(q.t, 4)); return g; };
  const lots = [], fait = (id, max, f, seuils = [PRES]) => Object.assign([...seuils, 0].map((_, k) => { const q = f(k), at = { aP: dyn(max), aQ: dyn(max), aR: dyn(max), aS: dyn(max) }, g = inst(geo(q.opaque), at, 0), L = { id, max, g, at, n: 0, M: q.M, tri: (q.opaque.k + q.vitres.k) / 3 }; if (q.vitres.k) { L.v = inst(geo(q.vitres), {}, 0); for (const a in at) L.v.setAttribute(a, g.attributes[a]); } at.aP[1][1] = -5e3; /* tant que rien ne vole, le premier exemplaire attend sous terre */ lots.push(L); return L; }), { seuils }), N = {}, art = (id, max, seuils) => { N[id] = fait(id, max, k => morceaux(brut(id, k, plan)), seuils); };
  N.cigogne = fait('cigogne', 6, pieces); art('toucan', 1); art('heron', 1, [105, 420]); art('petrel', 1, [105, 420]); art('conteneur', 40, [38, 120]); for (const [id, n] of [['tatou', 2], ['faucheux', 1], ['mante', 1], ['mammouth', 1], ['trompe', 2]]) art(id, n, [52, 210]); if (plan) art('decor', 1, [130]); // la forme d'abord : la rampe donne ses nombres au nuanceur
  const mo = mat(VS(), FS(), { uniforms: { uLi, uOs: uSk } }), mv = mat(VS(), FV, { uniforms: { uOs: uSk }, transparent: true, depthWrite: false, side: THREE.DoubleSide }); const o = lots.flatMap(L => { L.o = [mesh(L.g, mo)]; if (L.v) { const b = mesh(L.v, mv); b.layers.set(1); b.renderOrder = 2; L.o.push(b); } return L.o; }); let ligne = 0;
  const met = (L, a, b, c, d) => { const i = L.n++ * 4; L.at.aP[1].set(a, i); L.at.aQ[1].set(b, i); L.at.aR[1].set(c, i); L.at.aS[1].set(d, i); };
  return { o, lots, debut() { ligne = 1; for (const L of lots) L.n = 0; },
    meta: id => N[id][0].M.meta, cigogne(x, y, z, cap, tang, roul, train, porte, pou, sus, pha, cab, braq, serv, soute, cie, d) { const L = N.cigogne[d < PRES ? 0 : 1]; if (L.n < L.max) met(L, [x, y, z, cap], [tang, roul, train, porte], [pou, sus, pha, cab], [braq, serv, soute, cie]); },
    // un modèle articulé. canaux : de 0 à 1 ; ou une matrice 4 × 4 en colonnes, dans le repère de l'appareil, pour un modèle d'un seul morceau ; ou une liste { nom du groupe: matrice }. null : rien ne bouge
    articule(id, x, y, z, cap, tang, roul, canaux, pou, sus, pha, livree, d) {
      const T = N[id], S = T.seuils; let k = 0; while (k < S.length && d >= S[k]) k++; const L = T[k]; if (L.n >= L.max || canaux && ligne >= NL) return; const l = canaux ? ligne++ : 0, w = l * NG * 12, ecrit = (k, m) => os.set([m[0], m[4], m[8], m[12] + S_ * m[4], m[1], m[5], m[9], m[13] + S_ * (m[5] - 1), m[2], m[6], m[10], m[14] + S_ * m[6]], w + k * 12); /* les matrices comptent la hauteur depuis le sol, l'appareil depuis son centre */
      if (!canaux) ; else if (canaux.length) ecrit(0, canaux); else if (canaux.caisse) L.M.groupes.forEach((g, k) => ecrit(k, canaux[g.nom] || UN)); else { const F = placement(L.M, canaux); L.M.groupes.forEach((g, k) => ecrit(k, F.get(g.nom))); } met(L, [x, y, z, cap], [tang, roul, 1, 0], [pou, sus, pha, 1], [l, 0, 0, livree]);
    },
    fin() { if (ligne > 1) tx.needsUpdate = true; for (const L of lots) { L.g.instanceCount = L.n; if (L.v) L.v.instanceCount = L.n; for (const m of L.o) m.visible = L.n > 0; if (L.n) for (const k in L.at) L.g.attributes[k].needsUpdate = true; } } };
}
