// Basse-Lumière — cyber/photo.js est celui du dépôt STT, à une ligne près : le tirage des poussières (sépia, Super 8), qui se figeait en grille.
// Ce que la direction photo de STT (cyber/photo.js, script classique) attend de sa page : THREE global,
// une fabrique de cibles HDR et la fonction « radiance de scène → couleur d'affichage ». À importer avant elle.
import * as THREE from 'three';
self.THREE = THREE;
export const PHOTO_HOTE = { msaa: 4 };
self.__RENDER_OUT = { target: (ren, w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, ...o, ...(o.samples ? { samples: PHOTO_HOTE.msaa } : {}) }) };
// ACES et sRGB de three.js, écrits pour une passe qui rend dans une cible ; l'exposition est déjà appliquée (cine.js)
THREE.ShaderChunk.stt_display_pars = /* glsl */`
vec3 sttRRT(vec3 v){return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);}
vec3 sttSceneToDisplay(vec3 l){
 const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 vec3 c=clamp(O*sttRRT(I*(l/.6)),0.,1.);return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}`;
