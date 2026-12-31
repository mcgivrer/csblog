// Basse-Lumière — aperçu du coursier dans l'inventaire et les boutiques : le vrai personnage du jeu, seul, sous un éclairage de studio.
// Il est dessiné par la carte graphique du jeu dans une petite image, copiée aussitôt dans la fenêtre ; rien n'est chargé en plus.
import * as THREE from 'three';
import { U } from './world.js';

// Cadrages : hauteur visée, hauteur de la vue (en mètres), angle de départ (0 : de face)
export const CADRES = { plein: [.93, 1.94, .42], tete: [1.665, .52, .5], buste: [1.36, .92, .45], dos: [1.22, 1.12, 2.55], poignet: [.93, .50, 1.35], mains: [.90, .62, .55], taille: [1.12, .62, .45], pieds: [.16, .62, .75] };
const PLACE = { tete: 'tete', yeux: 'tete', cou: 'tete', haut: 'buste', mains: 'mains', poignet: 'poignet', taille: 'taille', pieds: 'pieds', sac: 'dos' };
export const cadre = (place, grand) => CADRES[grand ? place === 'sac' ? 'plein' : 'plein' : PLACE[place] || 'plein'];

export function makeApercu(ren, gens) {
  const P = gens.portrait(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 20), taille = new THREE.Vector2(); P.o.visible = true; sc.add(P.o);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Math.min(4, ren.capabilities.maxSamples || 0) }), ciel = new THREE.DataTexture(new Float32Array([.13, .155, .20, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); ciel.needsUpdate = true;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: rt.texture }, uS: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float uS;
    vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
    void main(){vec4 q=texture2D(t,v);vec3 c=aces(max(q.rgb,0.)*.92);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));vec2 e=v-.5;
     vec3 f=mix(vec3(.047,.078,.145),vec3(.098,.150,.262),smoothstep(.75,.05,length(e*vec2(1.,.8)-vec2(0.,.06))));f+=vec3(.05,.13,.12)*uS*smoothstep(1.,.1,length((v-vec2(.5,uS*.055))*vec2(2.1,14.)));gl_FragColor=vec4(mix(f,c,clamp(q.a,0.,1.)),1.);}` })), plan = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; plan.add(quad);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
  const STUDIO = { uIn: 1, uHo: 0, uInA: V3(-9, -9, -9), uInB: V3(9, 9, 9), uLp: [V4(1.9, 2.5, 2.6, 5), V4(-2.3, 1.7, -1.9, 4), V4(-2.2, 1.2, 2.2, 3), V4(1.6, 2.2, -2.2, 3)], uLc: [V3(2.05, 1.66, 1.30), V3(.40, .85, 1.10), V3(.50, .50, .56), V3(1.20, .74, .34)], uDay: 0, uRain: 0, uWet: 0, uFlash: 0, uSnow: 0, uSnowF: 0, uSky: ciel, uSkyB: V3(0, 0, 0), uSunCol: V3(0, 0, 0), uLamp: 0, uShP: 0 };
  const garde = {}, ici = V3(0, 0, 0), but = V3(0, 0, 0); let vu = null; // cadrage courant, qui glisse d'une partie du corps à l'autre
  ren.compileAsync(plan, oc).catch(() => { }); // le petit programme de la copie, compilé à côté
  return {
    get pret() { return true; }, coupe() { vu = null; },
    // cv : canevas 2D ; T : tenue ; a : angle ; C : cadrage ; w : tissu mouillé, de 0 à 1
    dessine(cv, T, a, t, C, w = 0, glisse = 1) {
      const L = cv.width, H = cv.height; if (L < 8 || H < 8) return false; ren.getDrawingBufferSize(taille); const k = Math.min(1, taille.x / L, taille.y / H), l = Math.floor(L * k), h = Math.floor(H * k); if (rt.width !== l || rt.height !== h) rt.setSize(l, h);
      if (!vu) vu = C.slice(0, 2); else for (let i = 0; i < 2; i++) vu[i] += (C[i] - vu[i]) * glisse; const larg = .84 * vu[1] / 1.94 + .05, haut = Math.max(vu[1], larg * h / l), f = cam.fov * Math.PI / 360, d = haut / 2 / Math.tan(f) + .1; // le corps entier tient aussi en largeur
      cam.aspect = l / h; cam.updateProjectionMatrix(); but.set(0, vu[0], .02); ici.set(0, vu[0] + .10 * d / 3, d); cam.position.copy(ici); cam.lookAt(but); cam.updateMatrixWorld(); P.pose(t, a, T, w);
      for (const n in STUDIO) { garde[n] = U[n].value; U[n].value = STUDIO[n]; } const g = { rt: ren.getRenderTarget(), ac: ren.autoClear, cc: ren.getClearColor(new THREE.Color()), ca: ren.getClearAlpha(), sh: ren.shadowMap.autoUpdate, tm: ren.toneMapping };
      try { ren.toneMapping = THREE.NoToneMapping; ren.autoClear = true; ren.setClearColor(0, 0); ren.setRenderTarget(rt); ren.render(sc, cam); quad.material.uniforms.uS.value = vu[1] > 1.6 ? 1 : 0; ren.setRenderTarget(null); const pr = ren.getPixelRatio(); ren.setViewport(0, 0, l / pr, h / pr); ren.setScissor(0, 0, l / pr, h / pr); ren.setScissorTest(true); ren.render(plan, oc); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(ren.domElement, 0, taille.y - h, l, h, 0, 0, L, H); }
      finally { ren.setScissorTest(false); ren.setViewport(0, 0, taille.x / ren.getPixelRatio(), taille.y / ren.getPixelRatio()); ren.setRenderTarget(g.rt); ren.setClearColor(g.cc, g.ca); ren.autoClear = g.ac; ren.toneMapping = g.tm; for (const n in STUDIO) U[n].value = garde[n]; }
      return true; } };
}
