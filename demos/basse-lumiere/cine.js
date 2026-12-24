// Basse-Lumière — sortie de l'image. Deux chemins : « Standard » (halo et tonalité de three.js) ou « Cinéma »
// (direction photo de STT : douze ambiances). Les réglages d'image s'appliquent aux deux.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PHOTO_HOTE } from './hote-photo.js';
import './cyber/photo.js';

const LOOKS = self.__PHOTO.LOOKS, PERIOD = 24; // secondes entre deux ambiances en mode automatique
export const LOOK_KEYS = ['imax', 'nolan35', 'kubrick', 'denis', 'kodak', 'technicolor', 'nb', 'sepia', 'super8', 'crt', 'vhs', 'nuit'];
export const lookInfo = k => ({ label: LOOKS[k].label, fmt: LOOKS[k].letter ? LOOKS[k].letter.toFixed(2).replace('.', ',') + ':1' : 'plein cadre' });
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// un pixel invalide serait étalé par le halo sur tout l'écran : neutralisé ici ; exposition et teinte se règlent en lumière de scène
const GUARD = `uniform sampler2D tDiffuse;uniform float uE,uH;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);c=clamp(c,0.,60.);
 if(uH!=0.){float s=sin(uH),k=cos(uH);vec3 a=vec3(.57735);c=max(c*k+cross(a,c)*s+a*dot(a,c)*(1.-k),0.);}gl_FragColor=vec4(c*uE,1.);}`;

export function makeCine(ren, scene, cam, S, env) { // S : réglages ; env() → { day, rain, wind, flash, lens, cab, speed } ; cab : dans l'habitacle, où les bandes cacheraient le tableau de bord
  const gu = () => ({ tDiffuse: { value: null }, uE: { value: 1 }, uH: { value: 0 } });
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(ren, rt), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .62, .7, .7);
  const guard = new ShaderPass({ uniforms: gu(), vertexShader: VS, fragmentShader: GUARD }), con = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uC: { value: 1 } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse;uniform float uC;varying vec2 vUv;void main(){gl_FragColor=vec4(clamp((texture2D(tDiffuse,vUv).rgb-.4)*uC+.4,0.,1.),1.);}' });
  for (const p of [new RenderPass(scene, cam), guard, bloom, new OutputPass(), con]) comp.addPass(p); con.enabled = false;
  // --- chemin cinéma
  let PH = null, g2 = null, now = 'neutre', clock = 0, bag = [], flip = 0; const qs = new THREE.Scene(), qc = new THREE.Camera(), gm = new THREE.ShaderMaterial({ uniforms: gu(), vertexShader: VS, fragmentShader: GUARD, depthTest: false, depthWrite: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm); quad.frustumCulled = false; qs.add(quad);
  const META = { seq: 0, shot: 0, type: 'survol', fade: 0, focus: 1e20, near: null, star: { ndc: [0, 0], onScreen: false, vis: 0, rad: 0 }, lights: 1 }, derived = new Map(), WX = { lens: 0, sheet: 0, flash: 0, slant: 0, dropSlant: 0, speed: 0 };
  const world = { render(r, c, target) { r.setRenderTarget(target); r.render(scene, c); if (!g2 || g2.width !== target.width || g2.height !== target.height) { g2?.dispose(); g2 = new THREE.WebGLRenderTarget(target.width, target.height, { type: THREE.HalfFloatType, depthBuffer: false }); } gm.uniforms.tDiffuse.value = target.texture; r.setRenderTarget(g2); r.render(qs, qc); return g2.texture; } };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function look(k, day) { // ambiance du module, avec ce que la ville et le joueur règlent en plus
    const L = LOOKS[k]; let D = derived.get(k); if (!D) { D = Object.create(L); D.grade = { ...L.grade }; D.iris = 0; derived.set(k, D); } const b = S.halo / 100 * (1 - .6 * day);
    D.bloom = L.bloom * b; D.halation = L.halation * b; D.grade.contrast = L.grade.contrast * S.contraste / 100; D.weave = calm ? 0 : L.weave || 0; D.flicker = calm ? 0 : L.flicker || 0; return D;
  }
  const next = () => { if (!bag.length) bag = LOOK_KEYS.filter(k => k !== now && !['crt', 'vhs', 'nuit', 'super8'].includes(k)).sort(() => Math.random() - .5); return bag.pop(); }; // l'automatique évite les ambiances qui gênent le jeu
  return {
    comp, bloom, get look() { return now; }, get passes() { return PH ? PH.passes : 0; },
    size(w, h, pr) { comp.setPixelRatio(pr); comp.setSize(w, h); },
    msaa(n) { for (const t of [comp.renderTarget1, comp.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } if (PHOTO_HOTE.msaa !== n) { PHOTO_HOTE.msaa = n; flip = 1; } },
    choose() { clock = 0; const k = S.look === 'auto' ? next() : S.look; if (k === now) return; if (now === 'neutre' || k === 'neutre' || !PH) { now = k; if (k !== 'neutre') { PH ??= self.__PHOTO.create(ren, { seed: '2077', crtChance: 0, look: k, msaa: PHOTO_HOTE.msaa > 0 }); PH.quality.dof = false; PH.setLook(k); PH.state.barF = undefined; if (k === 'crt') PH.forceCRT(1.6); } } else { now = k; if (k === 'crt') PH.cutTo(k, 'crt'); else PH.cutTo(k, 'fade'); } },
    render(dt) {
      const e = env(), hue = S.teinte * Math.PI / 180, lum = S.lumiere / 100; if (S.look === 'auto' && (clock += dt) > PERIOD) this.choose();
      if (now === 'neutre') { guard.uniforms.uE.value = lum; guard.uniforms.uH.value = hue; bloom.enabled = S.halo > 0; bloom.strength = (.62 - .34 * e.day) * S.halo / 100; con.uniforms.uC.value = S.contraste / 100; con.enabled = S.contraste !== 100; comp.render(dt); return; }
      gm.uniforms.uE.value = lum * ren.toneMappingExposure; gm.uniforms.uH.value = hue; PH.grainScale = S.grain / 100; PH.setLetterbox(S.bandes && !e.cab ? undefined : null); PH.quality.flare = S.trainees; PH.quality.msaa = flip ? !(PHOTO_HOTE.msaa > 0) : PHOTO_HOTE.msaa > 0; flip = 0; META.lights = 1 - .85 * e.day;
      const L = S.gouttes ? e.lens : 0; WX.lens = L * e.rain; WX.sheet = L * e.rain * .55; WX.flash = e.flash; WX.slant = Math.min(.5, e.wind * .03); WX.speed = e.speed; PH.setWeather(WX);
      const st = PH.state; if (st.look) st.look = look(st.lookName, e.day); else { PH.update(META, 0); st.look = look(st.lookName, e.day); } PH.render(world, cam, META, dt);
    },
  };
}
