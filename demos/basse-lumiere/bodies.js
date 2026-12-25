// Basse-Lumière — modèles détaillés : habitants articulés et véhicules profilés.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tag = (g, k, c, v = -1) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k, c, v], i * 3); g.setAttribute('aK', new THREE.BufferAttribute(a, 3)); return g; };
const lathe = (pts, seg = 14, sx = 1, sz = 1, x = 0, z = 0) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); g.scale(sx, 1, sz); g.computeVertexNormals(); return g.translate(x, 0, z); };
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);
export const manche = (a, b, r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r, r, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l))).translate(...A.addScaledVector(d, l / 2).toArray()); };
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Articulations : 0 buste, 1-2 cuisses, 3-4 tibias, 5-6 bras, 7-8 avant-bras, 9 tête, 10 pan de manteau
// Couleurs : 0 manteau, 1 pantalon, 2 peau, 3 cheveux, 4 néon, 5 noir, 6 parapluie, 7 chemise, 8 blanc de l'œil, 9 lèvres, 10 métal, 11 semelle
// Variantes : groupe x 10 + indice (0 coiffure, 1 tenue, 2 bagage, 3 visage, 9 parapluie)
export function bodyHi() {
  const G = [], P = (g, k, c, v) => G.push(tag(g, k, c, v));
  P(lathe([[.001, .84], [.13, .87], [.148, .95], [.13, 1.04]], 14, 1.12, .78), 0, 1); P(lathe([[.13, 1.0], [.148, 1.14], [.166, 1.27], [.158, 1.37], [.10, 1.44], [.05, 1.475]], 16, 1.14, .70), 0, 7);
  P(lathe([[.056, 1.40], [.05, 1.50], [.056, 1.57]], 10), 9, 2);
  // tenues
  P(lathe([[.150, .90], [.170, .885], [.172, .93], [.160, 1.04], [.176, 1.18], [.188, 1.29], [.176, 1.39], [.112, 1.455], [.085, 1.49], [.094, 1.535], [.082, 1.535]], 18, 1.16, .74), 0, 0, 10); P(box(.30, .035, .012, 0, .925, .128), 0, 5, 10);
  P(lathe([[.166, .98], [.162, 1.05], [.178, 1.18], [.190, 1.29], [.178, 1.39], [.112, 1.455], [.092, 1.49], [.112, 1.56], [.096, 1.56]], 18, 1.16, .74), 0, 0, 11); P(lathe([[.236, .44], [.243, .435], [.222, .62], [.192, .84], [.166, 1.0]], 20, 1.1, .84), 10, 0, 11); P(lathe([[.170, .985], [.176, 1.0], [.176, 1.035], [.168, 1.045]], 18, 1.16, .76), 0, 5, 11); P(box(.05, .035, .012, 0, 1.017, .134), 0, 10, 11);
  P(lathe([[.300, .74], [.308, .735], [.285, .92], [.248, 1.12], [.205, 1.31], [.135, 1.44], [.085, 1.49], [.098, 1.55], [.08, 1.55]], 20, 1.12, .8), 0, 0, 12); P(lathe([[.301, .775], [.306, .78], [.299, .81], [.294, .81]], 20, 1.12, .8), 0, 4, 12);
  // tête
  P(ball(.105, 0, 1.655, -.004, .87, 1.10, 1.0, 18, 14), 9, 2); P(ball(.078, 0, 1.585, .022, .86, .78, .92, 14, 10), 9, 2); P(new THREE.ConeGeometry(.0165, .05, 7).scale(1, 1, 1.2).rotateX(-.28).translate(0, 1.632, .108), 9, 2); P(ball(.0135, 0, 1.612, .112, 1.25, .8, 1, 7, 5), 9, 2);
  for (const s of [-1, 1]) { P(ball(.0155, s * .036, 1.655, .0855, 1.15, .72, .8, 9, 6), 9, 8); P(ball(.0082, s * .036, 1.655, .0955, 1, 1, .6, 7, 5), 9, 5); P(box(.036, .0065, .012, s * .037, 1.679, .096), 9, 3); P(ball(.024, s * .092, 1.638, -.004, .4, 1.15, .75, 7, 6), 9, 2); }
  P(ball(.021, 0, 1.578, .091, 1.15, .28, .5, 9, 5), 9, 9);
  // coiffures
  const cap = (th, y = 1.668, r = .113, ph = 0, pl = Math.PI * 2) => new THREE.SphereGeometry(r, 18, 10, ph, pl, 0, th).scale(.92, 1.07, 1.04).rotateX(-.38).translate(0, y, -.012);
  P(cap(1.66), 9, 3, 0); P(cap(1.6), 9, 3, 1); P(ball(.048, 0, 1.755, -.075, 1, 1, 1, 10, 8), 9, 3, 1); P(cap(1.62), 9, 3, 2); P(lathe([[.112, 1.66], [.122, 1.56], [.132, 1.44], [.118, 1.33], [.10, 1.32]], 14, .95, .8).clone().translate(0, 0, -.045), 9, 3, 2);
  P(ball(.1, 0, 1.735, -.02, .17, .85, 1.12, 10, 9), 9, 3, 3); P(new THREE.SphereGeometry(.137, 18, 12, Math.PI * .86, Math.PI * 1.28).scale(.95, 1.12, 1.06).translate(0, 1.655, -.006), 9, 0, 4); P(new THREE.TorusGeometry(.111, .012, 6, 20).scale(.93, 1.17, 1).translate(0, 1.652, .040), 9, 0, 4); P(cap(1.2), 9, 3, 4);
  P(box(.012, .022, .06, .094, 1.685, -.01), 9, 4, 5); P(box(.014, .05, .035, .092, 1.655, -.045), 9, 10, 5);
  // visage : visière, masque
  P(new THREE.CylinderGeometry(.106, .103, .030, 16, 1, true, -1.25, 2.5).scale(.94, 1, 1.02).translate(0, 1.656, .006), 9, 4, 30); P(new THREE.SphereGeometry(.088, 14, 8, 0, Math.PI, 1.1, 1.2).scale(.92, .88, .98).translate(0, 1.60, .024), 9, 5, 31); for (const s of [-1, 1]) P(new THREE.CylinderGeometry(.017, .017, .02, 10).rotateX(1.35).rotateY(s * .5).translate(s * .045, 1.578, .1), 9, 10, 31);
  // bagages
  P(box(.25, .34, .12, 0, 1.22, -.195), 0, 5, 20); P(box(.21, .12, .05, 0, 1.12, -.27), 0, 5, 20); P(box(.17, .016, .01, 0, 1.30, -.258), 0, 4, 20); for (const s of [-1, 1]) P(box(.032, .32, .012, s * .10, 1.27, .131), 0, 5, 20); P(box(.09, .22, .27, .235, .87, -.01), 0, 5, 21); P(box(.03, .62, .012, .02, 1.20, .137).rotateZ(-.0), 0, 5, 21);
  for (const s of [-1, 1]) {
    const L = s < 0 ? 0 : 1; // jambes
    P(lathe([[.001, .955], [.07, .94], [.083, .87], [.074, .70], [.058, .53], [.056, .47], [.001, .44]], 12, 1, 1.04, s * .088), 1 + L, 1); P(lathe([[.001, .54], [.054, .52], [.057, .42], [.055, .34], [.044, .20], [.046, .13]], 12, 1, 1.05, s * .088), 3 + L, 1);
    P(lathe([[.047, .23], [.056, .22], [.055, .10], [.052, .05]], 12, 1, 1.1, s * .088), 3 + L, 5); P(ball(.056, s * .088, .055, .048, .95, .85, 1.95, 12, 8), 3 + L, 5); P(box(.105, .028, .235, s * .088, .014, .040), 3 + L, 11);
    // bras
    P(lathe([[.001, 1.468], [.045, 1.455], [.064, 1.41], [.058, 1.30], [.049, 1.15], [.001, 1.105]], 12, 1, 1, s * .222), 5 + L, 0); P(lathe([[.001, 1.18], [.048, 1.15], [.048, 1.08], [.042, .965], [.047, .95], [.044, .935], [.001, .93]], 12, 1, 1, s * .222), 7 + L, 0); P(lathe([[.049, .975], [.051, .97], [.051, .955], [.049, .95]], 12, 1, 1, s * .222), 7 + L, 4, 11);
    P(ball(.036, s * .222, .895, .004, .62, 1.05, 1, 9, 7), 7 + L, 2); P(ball(.03, s * .222, .845, .010, .55, 1.15, .95, 8, 6), 7 + L, 2); P(ball(.013, s * .208, .885, .036, .9, 2, .9, 6, 5), 7 + L, 2);
  }
  { const g = new THREE.SphereGeometry(1.05, 16, 4, 0, Math.PI * 2, 0, .54).translate(0, -.80, 0); P(g.translate(.13, 2.2, .10), 0, 6, 90); P(manche([.222, 1.19, .345], [.13, 2.435, .10], .007), 0, 10, 90); /* de la main levée au centre de la toile */ for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P(box(.012, .012, .52, 0, 0, .27).rotateX(.27).rotateY(a).translate(.13, 2.435, .10), 0, 10, 90); } }
  return mergeGeometries(G);
}
export const BODY_VS = /* glsl */`
 vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
 float pick(float s,float g){if(s<0.)return g<.5?4.:g<1.5?1.:g<2.5?0.:2.;float r=h11(s*3.31+g*17.7);return g<.5?floor(r*6.):g<1.5?(r<uCold*.62?1.:floor(r*3.)):g<2.5?floor(r*4.):floor(r*4.4);}
 void joint(inout vec3 p,inout vec3 n,float y,float a){p.y-=y;p=rx(p,a);p.y+=y;n=rx(n,a);}
 // pose : 0 marche, 1 parapluie, 2 assis, 3 parle, 4 danse
 void pose(inout vec3 p,inout vec3 n,float k,float ph,float m,float w,float s){
  bool sit=w>1.5&&w<2.5,talk=w>2.5&&w<3.5,dan=w>3.5&&w<4.5;float fl=w>4.5?w-5.:0.;float L=mod(k,2.)<.5?3.14159:0.,f=ph+L,t=uT*(.8+h11(s)*.5)+s*7.;
  if(k<.5||k>8.5){if(k>8.5&&k<9.5)joint(p,n,1.52,.05*sin(t*.7)+(sit?.16:0.)+(m>1.05?-.05:0.));if(k>9.5){float d=max(0.,.98-p.y);if(sit){p.z+=d*.75;p.y+=d*.55;}else p.z+=-d*.30*m+d*sin(ph*2.)*.09*m;}
   p.x+=sin(ph)*.008*m;if(m>1.05)joint(p,n,.9,.14*(m-1.)*3.);}
  else if(k<4.5){float th=sit?-1.45:sin(f)*.52*m,kn=sit?1.45:max(0.,-cos(f))*1.05*m+.05;if(dan){th=-.18-.12*sin(uT*6.6+L);kn=.36+.24*sin(uT*6.6+L);}if(fl>0.){th=-fl*(.25+.35*step(1.,L));kn=fl*(.3+.6*step(1.,L));}if(k>2.5)joint(p,n,.50,kn);joint(p,n,.92,th);}
  else{float a=-sin(f)*.45*m,e=-.18-.42*m*m;if(sit){a=-.55-.1*sin(t);e=-1.15-.25*max(0.,sin(t*1.7+L));}if(talk){a=-.15-.25*max(0.,sin(t*1.9+L));e=-.75-.7*max(0.,sin(t*1.9+L+.4));}if(dan){a=-1.1-.7*sin(uT*6.6+L);e=-1.3;}
   if(w>.5&&w<1.5&&(k==6.||k==8.)){a=-.35;e=-1.75;}if(fl>0.){a=-fl*(2.5-1.7*step(1.,L));e=-fl*.7;}if(k>6.5)joint(p,n,1.13,e);joint(p,n,1.41,a);}
  if(sit)p.y-=.40;p.y+=abs(cos(ph))*.030*m;if(dan)p.y+=.035*sin(uT*13.2)-.05;}
`;

