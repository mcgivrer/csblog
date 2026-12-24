// Basse-Lumière — ciel : diffusion atmosphérique (Rayleigh, Mie, ozone), nuages volumétriques, soleil et ombres, lune, étoiles.
// Le ciel est peint par tranches dans une texture panoramique que tous les matériaux lisent (reflets, brume, lumière ambiante).
import * as THREE from 'three';
import { sunDir, moon, foliage, RAD, YEAR } from './climate.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const V = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), F = v => ({ value: v });
export const S = { // uniformes partagés avec world.js
  uSky: F(null), uSunDir: V(0, -1, 0), uSunCol: V(), uShM: F(null), uShV: F(new THREE.Matrix4()), uShP: F(0), uLamp: F(1), uJour: F(0), uFlash: F(0), uSnow: F(0), uSnowF: F(0), uIce: F(0), uNoel: F(0), uSeason: F(new THREE.Vector4(1, 0, 0, 0)), uWind: F(new THREE.Vector2(1.5, 0)), uCold: F(0), uSkyB: V(),
};
// Bruit 3D périodique : R = nuage (fbm), G = cellules de Worley pour effilocher les bords
function noise3() {
  const n = 64, d = new Uint8Array(n * n * n * 2), H = (x, y, z, p, s) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; z = ((z % p) + p) % p; let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(z + 1, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const val = (x, y, z, p, s) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), L = (u, v, t) => u + (v - u) * t; return L(L(L(H(i, j, k, p, s), H(i + 1, j, k, p, s), a), L(H(i, j + 1, k, p, s), H(i + 1, j + 1, k, p, s), a), b), L(L(H(i, j, k + 1, p, s), H(i + 1, j, k + 1, p, s), a), L(H(i, j + 1, k + 1, p, s), H(i + 1, j + 1, k + 1, p, s), a), b), c); };
  const wor = (x, y, z, p) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const X = i + a, Y = j + b, Z = k + c, dx = X + H(X, Y, Z, p, 5) - x, dy = Y + H(X, Y, Z, p, 6) - y, dz = Z + H(X, Y, Z, p, 7) - z, q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) { const u = x / n, v = y / n, w = z / n; let f = 0, a = .5; for (let k = 0, p = 4; k < 4; k++, p *= 2, a *= .5) f += a * val(u * p, v * p, w * p, p, k); const g = wor(u * 5, v * 5, w * 5, 5); d[o] = cl((f / .9375 * .72 + g * .42 - .08) * 255, 0, 255); d[o + 1] = cl((g * .65 + wor(u * 11, v * 11, w * 11, 11) * .35) * 255, 0, 255); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const BAKE = /* glsl */`precision highp sampler3D;uniform sampler3D uN;uniform vec3 uSun,uMoonD,uAmbC;uniform float uHaze,uCover,uStorm,uCirrus,uGlow,uMoonL,uTime,uFogA;uniform vec2 uOff;varying vec2 vUv;
const float R=6371.,RT=6471.;const vec3 bR=vec3(5.8e-3,13.5e-3,33.1e-3),bO=vec3(.65e-3,1.881e-3,.085e-3);
float top(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
vec3 rho(float h){return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
vec3 trans(vec3 p,vec3 d){float b=dot(p,d),c=dot(p,p)-R*R,sh=1.;if(b<0.){float m=sqrt(max(dot(p,p)-b*b,0.))-R;sh=smoothstep(-9.,3.,m);}if(sh<=0.)return vec3(0.);float t=top(p,d,RT)/6.;vec3 o=vec3(0.);for(int i=0;i<6;i++)o+=rho(max(0.,length(p+d*t*(float(i)+.5))-R))*t;return exp(-(bR*o.x+4.4e-3*uHaze*o.y+bO*o.z))*sh;}
vec3 scat(vec3 d){vec3 p0=vec3(0.,R+.08,0.);float tm=top(p0,d,RT),mu=dot(d,uSun),pR=.0597*(1.+mu*mu),g=.78,pM=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)),tp=0.;vec3 od=vec3(0.),L=vec3(0.);
 for(int i=0;i<16;i++){float f=(float(i)+1.)/16.,t=tm*f*f,dt=t-tp;vec3 p=p0+d*(tp+dt*.5);tp=t;vec3 r=rho(max(0.,length(p)-R));od+=r*dt;vec3 T=exp(-(bR*od.x+4.4e-3*uHaze*od.y+bO*od.z)),Ts=trans(p,uSun);L+=dt*T*(Ts*(bR*r.x*pR+4e-3*uHaze*r.y*pM)+(Ts*.7+.3*trans(p0+vec3(0.,6.,0.),uSun))*(bR*r.x+4e-3*uHaze*r.y)*.030);}L*=15.;return L/(1.+.55*dot(L,vec3(.3,.5,.2)));}
float hb,ht;
float dens(vec3 p,float hf){vec3 q=vec3(p.xz+uOff,p.y*1.4).xzy*.075;float n=texture(uN,q).r*.72+texture(uN,q*.31+.37).r*.42-.07,w=texture(uN,q*4.3+vec3(0.,uTime*.0006,0.)).g,sh=smoothstep(0.,mix(.10,.05,uCover),hf)*smoothstep(1.,mix(.25,.70,max(uCover,uStorm)),hf),th=mix(.80,.17,pow(uCover,.85));float x=(n-th)/(.98-th)*sh;x-=w*mix(.34,.12,uCover)*(1.-hf*.5);return clamp(x*2.2,0.,1.);}
vec4 clouds(vec3 d,vec3 back){if(uCover<.03||d.y<.012)return vec4(0.,0.,0.,1.);hb=1.05-.35*uStorm;ht=hb+mix(.75,3.1,max(uStorm,smoothstep(.5,.2,abs(uCover-.45))*.35));float y=R*d.y,a=sqrt(y*y+2.*R*hb)-y,b=sqrt(y*y+2.*R*ht)-y;b=min(b,a+14.);if(a>85.)return vec4(0.,0.,0.,1.);
 float mu=dot(d,uSun),ph=mix(.0796*(1.-.49)/pow(1.49-1.4*mu,1.5),.0796*(1.-.04)/pow(1.04+.4*mu,1.5),.45)*12.57;vec3 sc=trans(vec3(0.,R+1.8,0.),uSun)*3.4,mc=vec3(.55,.68,1.)*uMoonL*max(0.,uMoonD.y)*.055;vec3 ld=uSun.y>-.06?normalize(uSun+vec3(0.,.04,0.)):uMoonD;float T=1.,st=(b-a)/30.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 C=vec3(0.);
 for(int i=0;i<30;i++){float t=a+(float(i)+j)*st;vec3 p=d*t;float h=p.y+dot(p.xz,p.xz)/(2.*R),hf=(h-hb)/(ht-hb);if(hf<0.||hf>1.)continue;float x=dens(vec3(p.x,h,p.z),hf);if(x<=.004)continue;float od=0.;for(int k=1;k<=5;k++){float s=.055*float(k*k)*.6+.04;vec3 q=p+ld*s;float hq=q.y+dot(q.xz,q.xz)/(2.*R),f=(hq-hb)/(ht-hb);if(f>1.||f<0.)break;od+=dens(vec3(q.x,hq,q.z),f)*.11*float(k);}
  float be=exp(-od*7.5)*.75+exp(-od*1.7)*.25,pw=1.-exp(-x*9.);vec3 li=(sc*be*ph*mix(1.,pw,.5)+mc*(be*.8+.2)+uAmbC*(.42+.75*hf)*mix(1.,.42,uStorm)+mix(vec3(.95,.40,.20),vec3(.25,.62,.66),.5+.5*sin(p.x*.12+p.z*.07))*uGlow*.055*pow(1.-hf,2.));float dt=exp(-x*st*11.);C+=T*(1.-dt)*li;T*=dt;if(T<.01)break;}
 float ae=exp(-a*mix(.030,.055,uFogA));return vec4(mix(back*(1.-T),C,ae),mix(1.,T,smoothstep(85.,45.,a)*mix(.35,1.,ae)));}
void main(){float az=(vUv.x-.5)*6.2831853,y=vUv.y*vUv.y,r=sqrt(max(0.,1.-y*y));vec3 d=vec3(cos(az)*r,y,sin(az)*r);
 vec3 c=scat(vec3(d.x,max(y,.004),d.z)/1.);c+=vec3(.0016,.0026,.0048)+vec3(.010,.016,.030)*uMoonL*max(0.,uMoonD.y)*(1.+2.*pow(max(dot(d,uMoonD),0.),24.));
 float side=.5+.5*dot(d.xz/max(r,1e-3),normalize(vec2(.7,-.7)));vec3 gl=mix(vec3(.016,.050,.056),vec3(.118,.042,.034),side);c+=gl*uGlow*1.55*exp(-y*mix(7.,3.8,max(uFogA,uCover*.6)));
 if(uCirrus>.01&&y>.03){vec2 p=d.xz/(y+.06)*.9+uOff*.05;float n=texture(uN,vec3(p*vec2(.10,.32),.2)).r*.6+texture(uN,vec3(p*vec2(.26,.9),.7)).r*.4;float a=smoothstep(.46,.85,n)*uCirrus*.55*smoothstep(.03,.2,y);vec3 cc=trans(vec3(0.,R+9.,0.),uSun)*1.25*(.6+.9*pow(max(dot(d,uSun),0.),6.))+uAmbC*.5+vec3(.02,.025,.035)*uMoonL;c=mix(c,cc,a);}
 vec4 k=clouds(d,c);c=c*k.a+k.rgb;c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*1.05,uFogA*.8);gl_FragColor=vec4(c,k.a*(1.-uFogA));}`;

export function makeSky(ren) {
  let W = self.SKYRES || 2048, Hh = W / 4; const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.wrapS = THREE.RepeatWrapping; S.uSky.value = rt.texture;
  const u = { uN: F(noise3()), uSun: S.uSunDir, uMoonD: V(0, 1, 0), uAmbC: V(), uHaze: F(1.6), uCover: F(.5), uStorm: F(0), uCirrus: F(.4), uGlow: F(1), uMoonL: F(.5), uTime: F(0), uFogA: F(0), uOff: F(new THREE.Vector2()) };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BAKE, depthTest: false, depthWrite: false })), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const SL = 12; let sl = 0; rt.scissorTest = true;
  // voûte : lit la texture, ajoute soleil, lune et étoiles, masqués par les nuages
  const du = { uSky: S.uSky, uFlash: S.uFlash, uSunDir: S.uSunDir, uDisc: V(), uMoonD: u.uMoonD, uMoonP: F(0), uMoonL: u.uMoonL, uStar: F(1), uCel: F(new THREE.Matrix3()), uTime: u.uTime, uMoonE: V() };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: du, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `uniform sampler2D uSky;uniform vec3 uSunDir,uDisc,uMoonD,uMoonE;uniform float uFlash,uMoonP,uMoonL,uStar,uTime;uniform mat3 uCel;varying vec3 vD;
   float h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
   vec3 stars(vec3 d,float s,float k){vec3 q=d*s,c=floor(q);float r=h3(c);vec3 o=vec3(h3(c+7.),h3(c+13.),h3(c+19.))*.6+.2;float m=smoothstep(.20,.03,length(fract(q)-o))*step(k,r),b=pow(fract(r*977.),6.)*3.+.35;return mix(vec3(1.,.78,.6),vec3(.7,.82,1.),fract(r*313.))*m*b*(.8+.2*sin(uTime*(2.+5.*fract(r*71.))+r*90.));}
   void main(){vec3 d=normalize(vD);vec4 t=textureLod(uSky,vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(max(d.y,0.))),0.);vec3 c=t.rgb;float a=t.a,hz=smoothstep(0.,.18,d.y);
    float sd=dot(d,uSunDir);c+=uDisc*(smoothstep(.99992,.99997,sd)*26.+pow(max(sd,0.),1800.)*1.2+pow(max(sd,0.),90.)*.05)*a*smoothstep(-.01,.005,d.y);
    float md=dot(d,uMoonD);vec3 mo=vec3(0.);float mk=0.;if(md>.9998){vec3 x=normalize(uMoonE-uMoonD*dot(uMoonE,uMoonD)),y=cross(uMoonD,x);vec2 p=vec2(dot(d,x),dot(d,y))/.0135;float r2=dot(p,p);if(r2<1.){mk=smoothstep(1.,.93,r2);vec3 n=vec3(p,sqrt(1.-r2));float an=uMoonP*6.2831853;vec3 l=vec3(sin(an),0.,-cos(an));float lt=smoothstep(-.04,.22,dot(n,l));float al=.55+.45*smoothstep(.30,.62,n3(n*2.6+4.))-.16*n3(n*9.)+.06*n3(n*30.);mo=vec3(1.,.95,.86)*al*(lt*1.5+.012);}}
    if(uStar>.01&&d.y>0.){vec3 e=uCel*d;vec3 s=(stars(e,190.,.986)*.9+stars(e,95.,.988)*1.5+stars(e,330.,.975)*.35);float b=exp(-pow(dot(e,normalize(vec3(.35,.45,.82)))*3.4,2.)),nb=n3(e*5.)*.6+n3(e*13.)*.4;s+=vec3(.55,.62,.85)*b*smoothstep(.25,.8,nb)*.045+vec3(.9,.7,.55)*b*b*smoothstep(.45,.9,n3(e*9.+3.))*.02;c+=s*uStar*hz*a*a*(1.-mk);}
    c=mix(c,c+mo*a,mk*smoothstep(0.,.03,d.y));c+=vec3(1.,.95,.85)*uMoonL*pow(max(md,0.),900.)*.10*a*uStar;c+=vec3(.50,.58,.95)*uFlash*(.10+.9*(1.-a)*(.4+.6*n3(d*5.+uTime)));gl_FragColor=vec4(c,1.);}` })); dome.frustumCulled = false; dome.renderOrder = -5;
  // ombres portées du soleil
  let SH = 2048; const X = 150, srt = new THREE.WebGLRenderTarget(SH, SH, { depthTexture: new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType) }), white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; S.uShM.value = white; const sc = new THREE.OrthographicCamera(-X, X, X, -X, 1, 1300), bias = new THREE.Vector3(), q = new THREE.Vector3(), qx = new THREE.Vector3(), qy = new THREE.Vector3();
  const st = { day: 0, night: 1, elev: 0, exposure: 1.3 }; let off = new THREE.Vector2(), fl = 0, nextF = 4, off2 = 0;
  return {
    dome, st, force: false,
    quality(ciel, ombre) { ciel = self.SKYRES || ciel; if (ciel !== W) { W = ciel; Hh = W / 4; rt.setSize(W, Hh); sl = 0; this.force = true; } if (ombre !== SH) { SH = ombre; if (SH) srt.setSize(SH, SH); S.uShM.value = white; } },
    // w : état climatique interpolé ; hour : heure solaire ; lit : part des îlots éclairés
    update(dt, w, hour, lit, hx) {
      const s = sunDir(w.lat, w.doy, hour), m = moon(w.lat, w.doy, hour), y = s[1], D = S.uSunDir.value.set(...s).normalize(); st.elev = Math.asin(cl(y, -1, 1)) / RAD; st.day = ss(-.10, .16, y); st.night = 1 - ss(-.17, -.02, y); const blk = ss(.42, .88, w.cover), fogA = cl(w.fog * 1.1 + w.rain * .22 + w.snow * .45, 0, 1);
      const am = 1 / (Math.max(y, 0) + .15 * Math.pow(Math.max(3.9 + Math.asin(cl(y, -1, 1)) / RAD, .5), -1.25)), on = ss(-.012, .03, y), hz = .9 + 1.0 * w.wet + 2 * w.fog, T = [.05, .105, .24].map(t => Math.exp(-(t + .022 * hz) * am)); const I = 5.2 * on * (1 - .97 * blk) * (1 - .9 * w.fog); S.uSunCol.value.set(T[0] * I, T[1] * I, T[2] * I); du.uDisc.value.set(T[0], T[1], T[2]).multiplyScalar(on);
      u.uMoonD.value.set(...m.dir).normalize(); u.uMoonL.value = m.light; du.uMoonP.value = m.phase; du.uMoonE.value.set(...sunDir(w.lat, w.doy, hour + .01)).sub(q.set(...s)).normalize(); du.uStar.value = st.night * (.5 + .9 * (1 - lit)) * .9;
      // repère céleste : axe des pôles à la latitude du lieu, rotation sidérale
      const f = w.lat * RAD, a = (hour / 24 + w.doy / YEAR) * Math.PI * 2, px = qx.set(0, Math.sin(f), -Math.cos(f)), ex = qy.set(1, 0, 0), ny = q.crossVectors(px, ex), c = Math.cos(a), z = Math.sin(a); du.uCel.value.set(c * ex.x + z * ny.x, c * ex.y + z * ny.y, c * ex.z + z * ny.z, -z * ex.x + c * ny.x, -z * ex.y + c * ny.y, -z * ex.z + c * ny.z, px.x, px.y, px.z);
      const lo = ss(0, .35, y), g = .42 * w.cover; u.uAmbC.value.set((.30 + .18 * (1 - lo)) * (1 - g) + .40 * g, (.40 - .05 * (1 - lo)) * (1 - g) + .43 * g, (.58 - .06 * (1 - lo)) * (1 - g) + .47 * g).multiplyScalar(1.25 * st.day * (1 - .30 * w.cover)); u.uHaze.value = hz; u.uCover.value = cl(w.cover * 1.04, 0, 1); u.uStorm.value = cl(w.storm * .9 + w.rain * .35 + w.snow * .2, 0, 1); u.uCirrus.value = .25 + .5 * ss(.1, .5, w.cover) * (1 - blk); u.uFogA.value = fogA; u.uGlow.value = (.25 + .75 * lit) * (1 - .97 * ss(-.12, .05, y)); u.uTime.value += dt;
      const sp = (.010 + .0035 * w.wind) * dt * Math.min(hx, 30), wa = 2.2 + Math.sin(w.doy * .9) * 1.2; off.x += Math.cos(wa) * sp; off.y += Math.sin(wa) * sp; u.uOff.value.copy(off); S.uWind.value.set(Math.cos(wa), Math.sin(wa)).multiplyScalar(-w.wind);
      S.uLamp.value = cl(1 - ss(-.05, .09, y) + .8 * blk * ss(.35, .0, y) + .7 * w.fog, 0, 1) || 0; S.uJour.value = st.day * (1 - .16 * blk - .10 * w.storm - .12 * w.fog); S.uSnow.value = ss(.05, 6, w.depth); S.uSnowF.value = w.snow; S.uIce.value = w.ice; S.uCold.value = ss(12, 0, w.T); S.uSeason.value.set(...foliage(w.lat, w.doy)); S.uSkyB.value.copy(S.uSunCol.value).multiplyScalar(.045);
      st.exposure = 1.32 - .30 * st.day * (1 - .30 * blk) + .10 * st.day * w.fog; st.fog = .0030 - .0019 * st.day + (.0020 - .0009 * st.day) * w.cover + .0026 * w.rain + .0080 * w.snow + .024 * w.fog + .002 * st.night;
      if (w.storm > .3) { nextF -= dt * w.storm; if (nextF < 0) { nextF = 3 + Math.random() * 9; fl = 1; st.strike = .25 + Math.random() * .75; } } fl = Math.max(0, fl - dt * 2.6); S.uFlash.value = fl > 0 ? fl * (.55 + .45 * Math.sin(fl * 34)) * 1.3 : 0;
    },
    bake() { // une tranche par image, ou tout le ciel si demandé
      const pr = ren.getRenderTarget(), ac = ren.autoClear, n = this.force ? SL : 1; ren.autoClear = false; for (let k = 0; k < n; k++) { rt.scissor.set(Math.floor(sl * W / SL), 0, Math.ceil(W / SL) + 1, Hh); ren.setRenderTarget(rt); ren.render(qs, qc); sl = (sl + 1) % SL; } this.force = false; ren.autoClear = ac; ren.setRenderTarget(pr);
    },
    shadows(scene, cam, hide) {
      const I = S.uSunCol.value; if (!SH || I.x + I.y < .01) return; const D = S.uSunDir.value, c = q.copy(cam.position); cam.getWorldDirection(qx); c.x += qx.x * 70; c.z += qx.z * 70; c.y = 0; sc.up.set(0, 1, 0); sc.position.copy(D).multiplyScalar(620).add(c); sc.lookAt(c); sc.updateMatrixWorld(); const px = 2 * X / SH; bias.copy(c).applyMatrix4(sc.matrixWorldInverse); const ox = bias.x - Math.round(bias.x / px) * px, oy = bias.y - Math.round(bias.y / px) * px; qx.setFromMatrixColumn(sc.matrixWorld, 0); qy.setFromMatrixColumn(sc.matrixWorld, 1);
      // calage sur la grille de texels dans un repère fixe, pour éviter le scintillement
      const gx = c.dot(qx), gy = c.dot(qy); c.addScaledVector(qx, Math.round(gx / px) * px - gx).addScaledVector(qy, Math.round(gy / px) * px - gy); sc.position.copy(D).multiplyScalar(620).add(c); sc.lookAt(c); sc.updateMatrixWorld(); S.uShV.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
      const v = hide.map(o => o.visible); hide.forEach(o => o.visible = false); S.uShM.value = white; S.uShP.value = 1; const pr = ren.getRenderTarget(); ren.setRenderTarget(srt); ren.clear(); ren.render(scene, sc); ren.setRenderTarget(pr); S.uShP.value = 0; S.uShM.value = srt.depthTexture; hide.forEach((o, i) => o.visible = v[i]);
    },
  };
}
