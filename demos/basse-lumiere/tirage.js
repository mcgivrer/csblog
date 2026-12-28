// Basse-Lumière — tirage des photos. La scène figée est rendue de nombreuses fois avec d'infimes décalages de l'objectif, et la moyenne donne des contours lisses
// et un vrai flou d'optique : hors de la mise au point, les lumières s'ouvrent en disques. Les suites viennent de la capture commune de STT (shared/capture.js) ; ici la
// moyenne se fait sur la carte graphique et avant l'étalonnage : halo, grain et bandes ne sont calculés qu'une fois, sur l'image finie.
import * as THREE from 'three';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Une vue est nette partout ; entre deux points de l'objectif, il reste un vide que comble un petit flou réglé par la profondeur (uR : part du disque à combler)
const NET = `uniform sampler2D tC;uniform highp sampler2D tD;uniform vec2 uPx;uniform float uPr,uLo,uF,uK,uR,uX,uA,uM;uniform int uN;varying vec2 vUv;
vec3 col(vec2 u){vec3 c=textureLod(tC,u,0.).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);return clamp(c,0.,40.);}
vec3 doux(vec2 u){vec3 c=textureLod(tC,u,uM).rgb;return any(isnan(c))||any(isinf(c))?col(u):min(c,vec3(40.));}
float prof(vec2 u){float z=texture2D(tD,u).r;return uPr*uLo/(uLo-z*(uLo-uPr));}
float cercle(float d){return min(uX,uK*uR*abs(1.-uF/d));}
void main(){vec3 c=col(vUv);if(uN>0){float d0=prof(vUv),r0=cercle(d0),t=1.,m=min(uX,uK*uR*1.6),a=uA+6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=1;i<=48;i++){if(i>uN)break;float r=sqrt(float(i)/float(uN))*m;a+=2.3999632;vec2 q=vUv+vec2(cos(a),sin(a))*r*uPx;float d=prof(q),s=cercle(d);if(d>d0)s=min(s,r0*2.);c+=mix(c/t,doux(q),smoothstep(r-.6,r+.6,s));t+=1.;}c/=t;}
 gl_FragColor=vec4(c,1.);}`;
const MOY = 'uniform sampler2D tS;varying vec2 vUv;void main(){vec4 s=texture2D(tS,vUv);gl_FragColor=vec4(s.rgb/max(s.a,1.),1.);}';
const LIT = `uniform highp sampler2D tD;uniform float uPr,uLo;void main(){float d=uLo;for(int i=0;i<3;i++)for(int j=0;j<3;j++){float z=texelFetch(tD,ivec2(3+i,3+j),0).r;d=min(d,uPr*uLo/(uLo-z*(uLo-uPr)));}gl_FragColor=vec4(d,d,d,1.);}`;

export function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
// Vue i : décalage sous le pixel, et point du disque de l'objectif. Suite sans nombre fixé d'avance : la moyenne est juste à tout moment
export function echantillon(i) { const u = (.5 + (i + 1) * .7548776662) % 1, v = (.5 + (i + 1) * .5698402910) % 1 * 6.2831853, r = Math.sqrt(u); return { px: [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5], obj: [Math.cos(v) * r, Math.sin(v) * r] }; }

export function makeTirage(ren, scene, cam) {
  const F = v => ({ value: v }), qs = new THREE.Scene(), qc = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const mat = (fs, uniforms, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, ...o });
  const net = mat(NET, { tC: F(null), tD: F(null), uPx: F(new THREE.Vector2()), uPr: F(.1), uLo: F(2000), uF: F(2), uK: F(0), uR: F(1), uX: F(24), uA: F(0), uM: F(0), uN: F(0) }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), moy = mat(MOY, { tS: F(null) }), lit = mat(LIT, { tD: F(null), uPr: F(.1), uLo: F(2000) });
  const HD = { type: THREE.HalfFloatType, depthBuffer: false }, cible = (w, h, o) => new THREE.WebGLRenderTarget(w, h, o), prof = (w, h) => new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  let vue = null, som = null, fin = null, sonde = null, lu = null, W = 0, H = 0, n = 0; const px = new Float32Array(4), D = new THREE.Vector3(), O = new THREE.Vector3(), P = new THREE.Matrix4();
  const passe = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(qs, qc); };
  function jette() { for (const t of [vue, som, fin, sonde, lu]) { t?.depthTexture?.dispose(); t?.dispose(); } vue = som = fin = sonde = lu = null; W = H = 0; }
  return {
    get n() { return n; }, get image() { return fin?.texture; }, get taille() { return [W, H]; }, jette,
    dispose() { jette(); for (const m of [net, moy, lit]) m.dispose(); quad.geometry.dispose(); },
    dimensions(w, h) { if (w === W && h === H) return; jette(); W = w; H = h; vue = cible(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: Math.min(ren.capabilities.maxSamples, w * h > 4.2e6 ? 2 : 4), depthTexture: prof(w, h) }); som = cible(w, h, HD); fin = cible(w, h, HD); n = 0; },
    raz() { n = 0; },
    // Une vue de plus. o : { i (numéro, ou -1 : image de cadrage, d'un seul point), N vues prévues, foyer en mètres, rayon de l'objectif en mètres }
    ajoute(o) {
      const e = o.i < 0 ? { px: [0, 0], obj: [0, 0] } : echantillon(o.i), M = cam.projectionMatrix.elements, ty = 1 / M[5], tx = 1 / M[0], a = o.rayon * (1 - (o.i < 0 ? 0 : .5 / Math.sqrt(o.N))), u = e.obj[0] * a, v = e.obj[1] * a; O.copy(cam.position); P.copy(cam.projectionMatrix);
      // l'objectif glisse, le plan de mise au point ne bouge pas : projection décentrée, sans tourner la caméra
      if (u || v) { D.set(u, v, 0).applyQuaternion(cam.quaternion); cam.position.add(D); } M[8] -= u / (o.foyer * tx) + e.px[0] * 2 / W; M[9] -= v / (o.foyer * ty) + e.px[1] * 2 / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
      const ac = ren.autoClear; ren.autoClear = true; ren.setRenderTarget(vue); ren.render(scene, cam); cam.position.copy(O); cam.projectionMatrix.copy(P); cam.projectionMatrixInverse.copy(P).invert(); cam.updateMatrixWorld(true);
      const U = net.uniforms, K = o.rayon / (o.foyer * ty) * H / 2; U.tC.value = vue.texture; U.tD.value = vue.depthTexture; U.uPx.value.set(1 / W, 1 / H); U.uPr.value = cam.near; U.uLo.value = cam.far; U.uF.value = o.foyer; U.uK.value = K; U.uR.value = o.i < 0 ? 1 : 1.45 / Math.sqrt(o.N); U.uX.value = (o.i < 0 ? .030 : .022) * H; U.uA.value = (o.i + 1) * 1.9416; const re = K * U.uR.value; U.uN.value = re < .35 ? 0 : o.i < 0 ? 44 : re < 3 ? 12 : 24; U.uM.value = U.uN.value ? Math.max(0, Math.log2(Math.min(U.uX.value, re * 1.6) * 1.8 / Math.sqrt(U.uN.value))) : 0; // chaque prise lit une moyenne large comme l'écart entre deux prises : une petite lumière n'est plus touchée ou manquée au hasard
      const ca = ren.getClearAlpha(); ren.setClearAlpha(0); /* l'alpha compte les vues */ ren.autoClear = !n; passe(net, som); ren.setClearAlpha(ca); ren.autoClear = ac; ren.setRenderTarget(null); return ++n;
    },
    moyenne() { moy.uniforms.tS.value = som.texture; passe(moy, fin); ren.setRenderTarget(null); return fin.texture; },
    // Distance de ce que l'on voit en ce point de l'image (x et y de -1 à 1), le long de l'axe de visée. Rien si la carte ne répond pas
    profondeur(x, y) {
      const w = W || 1280, h = H || 720; if (!sonde) { sonde = cible(9, 9, { depthTexture: prof(9, 9) }); lu = cible(1, 1, { type: THREE.FloatType, depthBuffer: false }); }
      cam.setViewOffset(w, h, Math.round((x + 1) / 2 * w) - 4, Math.round((1 - y) / 2 * h) - 4, 9, 9); const ac = ren.autoClear; ren.autoClear = true; ren.setRenderTarget(sonde); ren.render(scene, cam); cam.clearViewOffset(); cam.updateProjectionMatrix();
      lit.uniforms.tD.value = sonde.depthTexture; lit.uniforms.uPr.value = cam.near; lit.uniforms.uLo.value = cam.far; passe(lit, lu); px.fill(0); ren.readRenderTargetPixels(lu, 0, 0, 1, 1, px); ren.setRenderTarget(null); ren.autoClear = ac; const d = px[0]; return d > .05 && d < cam.far * .98 ? d : 0;
    },
  };
}
