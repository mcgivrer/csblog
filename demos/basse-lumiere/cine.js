// Basse-Lumière — sortie de l'image. Deux chemins : « Standard » (halo et tonalité de three.js) ou « Cinéma »
// (direction photo de STT : douze ambiances). Les réglages d'image s'appliquent aux deux.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PHOTO_HOTE } from './hote-photo.js';
import { PHOTO } from './moteur/photo/photo.js';

const LOOKS = PHOTO.LOOKS, PERIOD = 24; // secondes entre deux ambiances en mode automatique
export const LOOK_KEYS = ['imax', 'nolan35', 'kubrick', 'denis', 'kodak', 'technicolor', 'nb', 'sepia', 'super8', 'crt', 'vhs', 'nuit'];
export const lookInfo = k => ({ label: LOOKS[k].label, fmt: LOOKS[k].letter ? LOOKS[k].letter.toFixed(2).replace('.', ',') + ':1' : 'plein cadre' });
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// un pixel invalide serait étalé par le halo sur tout l'écran : neutralisé ici ; exposition et teinte se règlent en lumière de scène
const GUARD = `uniform sampler2D tDiffuse;uniform float uE,uH;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);c=clamp(c,0.,60.);
 if(uH!=0.){float s=sin(uH),k=cos(uH);vec3 a=vec3(.57735);c=max(c*k+cross(a,c)*s+a*dot(a,c)*(1.-k),0.);}gl_FragColor=vec4(c*uE,1.);}`;

export function makeCine(ren, scene, cam, S0, env) { // S0 : réglages ; env() → { day, rain, wind, flash, lens, cab, speed } ; cab : dans l'habitacle, où les bandes cacheraient le tableau de bord
  let S = S0, tirage = null; // le mode photo pose ses propres réglages (regle), et sa moyenne de vues à la place de la scène (tirage)
  const gu = () => ({ tDiffuse: { value: null }, uE: { value: 1 }, uH: { value: 0 } });
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(ren, rt), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .62, .7, .7);
  // Le halo d'avant three r181 : depuis, la gaussienne est plus large, et la force n'est plus élevée au carré par le mélange (d'où le carré, plus bas). Mêmes poids qu'alors (écart K, coupée à K), lus deux par deux entre les texels : même image, deux fois moins de lectures.
  bloom.separableBlurMaterials.forEach((m, n) => { const K = 3 + 2 * n, g = i => Math.exp(-.5 * i * i / (K * K)), o = [], w = []; let s = 1; for (let i = 1; i < K; i += 2) { const a = g(i), b = g(i + 1); o.push(i + b / (a + b)); w.push(a + b); s += 2 * (a + b); } m.defines.KERNEL_PAIRS = o.length; m.uniforms.gaussianOffsets.value = o; m.uniforms.gaussianWeights.value = w.map(v => v / s); m.uniforms.centerWeight.value = 1 / s; });
  const guard = new ShaderPass({ uniforms: gu(), vertexShader: VS, fragmentShader: GUARD }), con = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uC: { value: 1 }, uV: { value: 0 }, uG: { value: 0 }, uB: { value: 0 }, uA: { value: 1 } }, vertexShader: VS, fragmentShader: `uniform sampler2D tDiffuse;uniform float uC,uV,uG,uB,uA;varying vec2 vUv;
 float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){vec3 c=clamp((texture2D(tDiffuse,vUv).rgb-.4)*uC+.4,0.,1.);if(uV>0.)c=mix(c,vec3(.012,.020,.027),uV*.62*clamp((length((vUv-vec2(.5,.55))/vec2(.7071,.7778))-.55)/.45,0.,1.));
 if(uG>0.){vec2 g=vUv*vec2(uA,1.)*900.,i=floor(g),f=fract(g);f=f*f*(3.-2.*f);float a=mix(mix(hz(i),hz(i+vec2(1.,0.)),f.x),mix(hz(i+vec2(0.,1.)),hz(i+1.),f.x),f.y)+hz(i*1.7+31.)*.5-.75,l=dot(c,vec3(.3,.6,.1));c=clamp(c+a*uG*.16*(.35+sqrt(l))*(1.-.75*l),0.,1.);}
 if(min(vUv.y,1.-vUv.y)<uB)c=vec3(0.);gl_FragColor=vec4(c,1.);}` });
  const rendu = new RenderPass(scene, cam), copie = { enabled: false, needsSwap: false, renderToScreen: false, setSize() { }, dispose() { }, render(r, w, lu) { gm.uniforms.tDiffuse.value = tirage; gm.uniforms.uE.value = 1; gm.uniforms.uH.value = 0; r.setRenderTarget(lu); r.render(qs, qc); } };
  for (const p of [rendu, copie, guard, bloom, new OutputPass(), con]) comp.addPass(p); con.enabled = false;
  // --- chemin cinéma
  let PH = null, g2 = null, now = 'neutre', clock = 0, bag = [], flip = 0; const qs = new THREE.Scene(), qc = new THREE.Camera(), gm = new THREE.ShaderMaterial({ uniforms: gu(), vertexShader: VS, fragmentShader: GUARD, depthTest: false, depthWrite: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm); quad.frustumCulled = false; qs.add(quad);
  const META = { seq: 0, shot: 0, type: 'survol', fade: 0, focus: 1e20, near: null, star: { ndc: [0, 0], onScreen: false, vis: 0, rad: 0 }, lights: 1 }, derived = new Map(), WX = { lens: 0, sheet: 0, flash: 0, slant: 0, dropSlant: 0, speed: 0 };
  const world = { render(r, c, target) { if (!tirage) { r.setRenderTarget(target); r.render(scene, c); } if (!g2 || g2.width !== target.width || g2.height !== target.height) { g2?.dispose(); g2 = new THREE.WebGLRenderTarget(target.width, target.height, { type: THREE.HalfFloatType, depthBuffer: false }); } gm.uniforms.tDiffuse.value = tirage || target.texture; r.setRenderTarget(g2); r.render(qs, qc); return g2.texture; } };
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
    // Mode photo. regle(o) : réglages posés par-dessus ceux du jeu, ou rien pour les rendre ; pose(k) : ambiance k tout de suite, sans fondu ; tirage : l'image à étalonner
    regle(o) { S = o ? Object.assign(Object.create(S0), o) : S0; }, set tirage(t) { tirage = t || null; rendu.enabled = !tirage; copie.enabled = !!tirage; },
    pose(k) { if (k === now) return; now = k; if (k === 'neutre') return; PH ??= PHOTO.create(ren, { poussieres: 'libres', seed: '2077', crtChance: 0, look: k, msaa: PHOTO_HOTE.msaa > 0 }); PH.quality.dof = false; PH.cutTo(k, 'cut'); },
    choose() { clock = 0; const k = S.look === 'auto' ? next() : S.look; if (k === now) return; if (now === 'neutre' || k === 'neutre' || !PH) { now = k; if (k !== 'neutre') { PH ??= PHOTO.create(ren, { poussieres: 'libres', seed: '2077', crtChance: 0, look: k, msaa: PHOTO_HOTE.msaa > 0 }); PH.quality.dof = false; PH.setLook(k); PH.state.barF = undefined; if (k === 'crt') PH.forceCRT(1.6); } } else { now = k; if (k === 'crt') PH.cutTo(k, 'crt'); else PH.cutTo(k, 'fade'); } },
    render(dt) {
      const e = env(), hue = S.teinte * Math.PI / 180, lum = S.lumiere / 100; if (S.look === 'auto' && (clock += dt) > PERIOD) this.choose();
      if (now === 'neutre') { guard.uniforms.uE.value = lum; guard.uniforms.uH.value = hue; bloom.enabled = S.halo > 0; bloom.strength = ((.62 - .34 * e.day) * S.halo / 100) ** 2; con.uniforms.uC.value = S.contraste / 100; con.enabled = S.contraste !== 100 || !!S.photo; { const q = S.photo, u = con.uniforms; u.uV.value = q ? 1 : 0; u.uG.value = q ? S.grain / 100 : 0; u.uB.value = q?.bande || 0; u.uA.value = cam.aspect; } const seuil = bloom.threshold; bloom.threshold = seuil * Math.max(1, lum); /* pousser la lumière n'élargit pas le halo */ comp.render(dt); bloom.threshold = seuil; return; }
      gm.uniforms.uE.value = lum * ren.toneMappingExposure; gm.uniforms.uH.value = hue; PH.grainScale = S.grain / 100; PH.setLetterbox(S.bandes && !e.cab ? S.barres : null); PH.quality.flare = S.trainees; PH.quality.msaa = flip ? !(PHOTO_HOTE.msaa > 0) : PHOTO_HOTE.msaa > 0; flip = 0; META.lights = 1 - .85 * e.day;
      const L = S.gouttes ? e.lens : 0; WX.lens = L * e.rain; WX.sheet = L * e.rain * .55; WX.flash = e.flash; WX.slant = Math.min(.5, e.wind * .03); WX.speed = e.speed; PH.setWeather(WX);
      const st = PH.state; if (st.look) st.look = look(st.lookName, e.day); else { PH.update(META, 0); st.look = look(st.lookName, e.day); } PH.render(world, cam, META, dt);
    },
  };
}
