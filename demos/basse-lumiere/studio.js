// Basse-Lumière — le studio du garage : un sol poli, deux rampes de lumière au plafond, un fond sombre. Il remplit les uniformes que la ville règle d'habitude (world.js) :
// les véhicules et les personnages y gardent donc leurs propres nuanceurs.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mat, mesh, U } from './world.js';
import { miroir } from './champ.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
// Le fond, vu dans la direction d : nuit bleue, une lueur ambre d'un côté, cyan de l'autre, et des nervures de lumière au loin. fin : 0 dans les reflets et l'ambiance, 1 à l'œil
const FOND = `vec3 fond(vec3 d,float fin){float az=atan(d.x,d.z),y=max(d.y,0.),h=exp(-y*y*26.);vec3 c=mix(vec3(.016,.024,.042),vec3(.004,.006,.012),smoothstep(0.,.55,y));c+=vec3(.060,.030,.010)*h*pow(.5+.5*cos(az-2.3),3.)+vec3(.006,.040,.050)*h*pow(.5+.5*cos(az+1.1),3.);
 if(fin>0.){float k=az*24./6.2831853,e=abs(fract(k)-.5)/24.*6.2831853,w=min(fwidth(az)*.7,.004)+.0012;c+=(floor(mod(k,6.))<1.?vec3(.55,.26,.06):vec3(.05,.24,.28))*smoothstep(w*2.,w*.4,e)*smoothstep(-.02,.0,d.y)*smoothstep(.30,.06,y)*.35*fin;}return c;}`;
const PLAFOND = 3.7, RAMPE = [2.0, 4.6]; // hauteur des rampes ; écart au milieu et demi-longueur

export function studio(ren, scene) {
  Object.assign(U.uInA.value, { x: -60, y: -5, z: -60 }); Object.assign(U.uInB.value, { x: 60, y: 60, z: 60 });
  for (const [k, v] of Object.entries({ uIn: 1, uHo: 0, uDay: 0, uRain: 0, uWet: 0, uFlash: 0, uSnow: 0, uSnowF: 0, uIce: 0, uNoel: 0, uFog: 0, uLamp: .85, uJour: 0, uCold: 0 })) U[k].value = v; U.uSkyB.value.set(.012, .014, .020);
  U.uLp.value = [V4(2.6, 3.1, 4.2, 12), V4(-3.4, 2.2, 2.6, 9), V4(-2.6, 2.6, -4.0, 9), V4(3.6, 2.0, -1.8, 7)]; U.uLc.value = [V3(.86, .75, .64), V3(.33, .41, .49), V3(.26, .44, .52), V3(.52, .34, .19)]; // la clé, chaude, devant à gauche ; le reste débouche les ombres
  U.uSunDir.value.set(.42, .86, .30).normalize(); U.uSunCol.value.set(.50, .465, .42);
  // --- ce que les carrosseries reflètent : le fond et les rampes, dans le panorama que lisent tous les nuanceurs
  const rt = new THREE.WebGLRenderTarget(1024, 256, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.wrapS = THREE.RepeatWrapping;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;${FOND}
   void main(){float a=(u.x-.5)*6.2831853,y=u.y*u.y,r=sqrt(max(0.,1.-y*y));vec3 d=vec3(cos(a)*r,y,sin(a)*r),c=fond(d,0.)*1.5;if(y>.03){vec2 p=d.xz/y*${(PLAFOND - .9).toFixed(2)};float l=smoothstep(.36,.22,abs(abs(p.x)-${RAMPE[0].toFixed(1)}))*smoothstep(${(RAMPE[1] + .3).toFixed(1)},${RAMPE[1].toFixed(1)},abs(p.y));c+=vec3(2.7,2.6,2.45)*l+vec3(.20,.21,.225)*smoothstep(4.,1.,length(p*vec2(1.,.6)));}
    float f=smoothstep(.34,.30,abs(y-.36))*smoothstep(.36,.30,abs(mod(a-.95+3.1416,6.2832)-3.1416));c+=vec3(.62,.58,.52)*f;gl_FragColor=vec4(c,1.);}` })); /* une grande boîte à lumière devant, à gauche */ q.frustumCulled = false;
  { const s = new THREE.Scene(); s.add(q); const p = ren.getRenderTarget(); ren.setRenderTarget(rt); ren.render(s, new THREE.Camera()); ren.setRenderTarget(p); q.geometry.dispose(); q.material.dispose(); } U.uSky.value = rt.texture;
  // --- le sol : béton poli, plateau cerclé de lumière, reflet du véhicule
  const uPl = { value: 3 }, sol = miroir(new Reflector(new THREE.CircleGeometry(26, 96), { textureWidth: 1024, textureHeight: 1024, clipBias: .001, multisample: 0, shader: { uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: 'uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: '' } }));
  { const vs = sol.material.vertexShader, m = mat('', `uniform sampler2D tDiffuse;uniform float uPl;varying vec4 vR;varying vec3 vW;${FOND}
   void main(){vec2 p=vW.xz;float r=length(p),ds=length(vW-cameraPosition),w=fwidth(r)*.8+.002;vec3 v=normalize(vW-cameraPosition),up=vec3(0.,1.,0.);float n1=vn(p*1.3),n2=vn(p*7.),n3=vn(p*vec2(31.,29.));vec3 b=vec3(.040,.045,.054)*(.72+.34*n1+.16*n2+.08*n3);float ro=.35+.4*n1;
    vec2 j=abs(fract(p/2.4)-.5)*2.4;float jo=smoothstep(.010+w,.004,1.2-max(j.x,j.y))*step(uPl+.12,r);b*=1.-.55*jo;ro=mix(ro,1.,jo);
    float pl=smoothstep(uPl+w,uPl-w,r);b=mix(b,vec3(.030,.034,.042)*(.85+.25*n2),pl);float cr=smoothstep(.020+w,.012,abs(r-uPl)),gr=step(.5,fract(atan(p.x,p.y)*90./6.2831853))*smoothstep(.10+w,.10-w,abs(r-uPl+.22));b=mix(b,b*1.9,gr*.55);
    vec2 uv=vR.xy/vR.w+(vec2(vn(p*3.1),vn(p*3.1+40.))-.5)*.006;vec3 rf=vec3(0.);for(int k=0;k<6;k++){float o=(float(k)/5.-.3+(h21(gl_FragCoord.xy+float(k)*7.)-.5)*.10)*(.010+.040*ro);rf+=min(texture2D(tDiffuse,uv+vec2(0.,o)).rgb,vec3(2.));}rf/=6.;
    float fr=.055+.62*pow(1.-clamp(-v.y,0.,1.),3.);vec3 c=b*(amb(up)*1.5+lamps(vW)*.95)+rf*fr*(1.-.45*ro);c+=vec3(1.,.50,.12)*cr*.85+vec3(1.,.42,.08)*exp(-abs(r-uPl)*7.)*.030;
    vec3 d=normalize(vec3(p.x,.0001,p.y));gl_FragColor=vec4(mix(c,fond(d,0.),smoothstep(7.,21.,r)),1.);}`); m.uniforms.tDiffuse = sol.material.uniforms.tDiffuse; m.uniforms.textureMatrix = sol.material.uniforms.textureMatrix; m.uniforms.uPl = uPl; m.vertexShader = vs; sol.material.dispose(); sol.material = m; }
  sol.rotation.x = -Math.PI / 2; sol.renderOrder = -1; scene.add(sol);
  const dome = mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${FOND}void main(){gl_FragColor=vec4(fond(normalize(d),1.),1.);}` })); dome.renderOrder = -2; scene.add(dome);
  // --- les deux rampes, au-dessus du véhicule
  const rampes = [-1, 1].map(s => { const o = new THREE.Group(), tube = new THREE.Mesh(new THREE.BoxGeometry(.16, .05, RAMPE[1] * 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.35) })), dos = new THREE.Mesh(new THREE.BoxGeometry(.24, .07, RAMPE[1] * 2 + .1), new THREE.MeshBasicMaterial({ color: '#0a0d12' })); dos.position.y = .06; o.add(tube, dos); o.position.x = s * RAMPE[0]; scene.add(o); return o; });
  // --- l'ombre de la lumière du haut : la même carte que celle du soleil dans la rue
  const N = 1024, srt = new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }), blanc = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), oc = new THREE.OrthographicCamera(-7, 7, 7, -7, 1, 40); blanc.needsUpdate = true; U.uShM.value = blanc;
  return {
    taille(b) { uPl.value = Math.max(1.7, Math.hypot(b.max.z, b.max.x) + .45); for (const o of rampes) o.position.y = Math.max(PLAFOND, b.max.y + 1.1); const k = Math.max(3.2, Math.hypot(b.max.x - b.min.x, b.max.y, b.max.z - b.min.z) / 2 + .6); oc.left = oc.bottom = -k; oc.right = oc.top = k; oc.position.copy(U.uSunDir.value).multiplyScalar(20).add(V3(0, b.max.y / 2, (b.max.z + b.min.z) / 2)); oc.lookAt(0, b.max.y / 2, (b.max.z + b.min.z) / 2); oc.updateProjectionMatrix(); oc.updateMatrixWorld(); U.uShV.value.multiplyMatrices(oc.projectionMatrix, oc.matrixWorldInverse); },
    temps() { },
    ombre(sc, cache) { const L = [sol, dome, ...rampes, ...cache], v = L.map(o => o.visible); L.forEach(o => { o.visible = false; }); U.uShM.value = blanc; U.uShP.value = 1; const p = ren.getRenderTarget(); ren.setRenderTarget(srt); ren.clear(); ren.render(sc, oc); ren.setRenderTarget(p); U.uShP.value = 0; U.uShM.value = srt.depthTexture; L.forEach((o, i) => { o.visible = v[i]; }); },
  };
}
