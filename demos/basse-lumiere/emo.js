// Basse-Lumière — les émoticônes des habitants. Deux façons de dire un état réel de la simulation (etats.js) :
// un hologramme projeté par le bracelet, pour huit personnes au plus à moins de quinze mètres ; une étiquette sur la personne que l'on regarde.
import * as THREE from 'three';
import { mat, inst, mesh, ROT } from './world.js';
import { ETATS } from './etats.js';

// Un dessin par état, au trait, dans un carré de 24
const D = { malade: 'M0-9V9M-9 0H9M-4-9h8M-4 9h8M-9-4v8M9-4v8', retard: 'M9.5 0a9.5 9.5 0 1 1-19 0a9.5 9.5 0 1 1 19 0M0-5.5V0L4 2.6', faim: 'M-10 0H10C9.5 5.5 6 9 0 9S-9.5 5.5-10 0M-4-3.5c-2-2 2-3.5 0-6M2-3.5c-2-2 2-3.5 0-6M5.5-3L10-9.5', soif: 'M0-10C4.5-4 7-.8 7 3A7 7 0 0 1-7 3C-7-.8-4.5-4 0-10M-3 3.5A3.2 3.2 0 0 0 0 6.6', fatigue: 'M-9-8h7L-9 1h7M2-3.5H8L2 4H8M6 6.5h4L6 10.5h4', entretien: 'M-9.5-4.5h19V8.5h-19zM-4-4.5v-3.5h8v3.5M-9.5 1h19M0 .2V2.6', ami: 'M0 9C-14-1-8-12 0-5 8-12 14-1 0 9z', argent: 'M8.5 0a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M3-3.2C1-5.6-3.6-4.4-3.6 0S1 5.6 3 3.2M-10 10L10-10', froid: 'M0-10.5V10.5M-9.1-5.25L9.1 5.25M-9.1 5.25L9.1-5.25M-2.8-8.6L0-5.8 2.8-8.6M-2.8 8.6L0 5.8 2.8 8.6', panne: 'M2.5-10L-6 1.5H-.5L-2.5 10 6-1.8H.6z', joie: 'M9.5 0a9.5 9.5 0 1 1-19 0a9.5 9.5 0 1 1 19 0M-3.6-3.4v1.4M3.6-3.4v1.4M-4.8 2.4C-3 6 3 6 4.8 2.4' };
const rvb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), MAX = 8, /* huit à la fois */ PRES = 15, LOIN = 17, W = .50, H = .74;

function planche() { // rouge : le trait net ; vert : le même, diffus. Quatre colonnes, trois lignes
  const c = document.createElement('canvas'), n = 128; c.width = 512; c.height = 384; const g = c.getContext('2d', { willReadFrequently: true }), L = [], tire = flou => { g.clearRect(0, 0, 512, 384); for (let i = 1; i < ETATS.length; i++) { const k = i - 1; g.save(); g.beginPath(); g.rect(k % 4 * n, (k >> 2) * n, n, n); g.clip(); g.translate((k % 4 + .5) * n, ((k >> 2) + .5) * n); g.scale(3.7, 3.7); g.lineWidth = flou ? 2.6 : 2.1; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; if (flou) { g.shadowColor = '#fff'; g.shadowBlur = 26; } g.stroke(new Path2D(D[ETATS[i][0]])); g.restore(); } return g.getImageData(0, 0, 512, 384).data; };
  const a = tire(false), b = tire(true), o = new Uint8Array(512 * 384 * 4); for (let i = 0; i < o.length; i += 4) { o[i] = a[i + 3]; o[i + 1] = b[i + 3]; o[i + 3] = 255; } const t = new THREE.DataTexture(o, 512, 384); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const dessin = (e, t = 18) => e ? `<svg width="${t}" height="${t}" viewBox="-12 -12 24 24" fill="none" stroke="${ETATS[e][2]}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${D[ETATS[e][0]]}"/></svg>` : '';

export function makeEmo(X) { // X : { scene, el, gens(), gensProches() → [id, x, y, z], cam, regarde() → id ou -1, bulle() → quelqu'un parle-t-il ?, send, S, calme }
  const aP = new Float32Array(MAX * 4), aQ = new Float32Array(MAX * 4), aC = new Float32Array(MAX * 3), geo = inst(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), { aP: [4, aP, true], aQ: [4, aQ, true], aC: [3, aC, true] }, 0), COUL = ETATS.map(e => e && rvb(e[2]));
  const o = mesh(geo, mat(`attribute vec4 aP,aQ;attribute vec3 aC;varying vec2 vU;varying vec3 vC,vW;varying vec4 vQ;void main(){vec3 r=cross(vec3(0.,1.,0.),cameraPosition-aP.xyz);r=normalize(r+vec3(1e-4,0.,0.));vU=vec2(position.x*${W},position.y*${H});vC=aC;vQ=aQ;vW=aP.xyz+(r*vU.x+vec3(0.,vU.y,0.))*aP.w;vec4 c=projectionMatrix*viewMatrix*vec4(vW,1.),d=projectionMatrix*viewMatrix*vec4(vW+normalize(cameraPosition-vW)*.42,1.);c.z=d.z/d.w*c.w;gl_Position=c;}`, // un peu en avant : son propre corps ne cache pas l'image, celui des autres si
    `uniform sampler2D uIc;varying vec2 vU;varying vec3 vC,vW;varying vec4 vQ;void main(){float w=vU.y,t=uT*vQ.w+vQ.z,f=vQ.x;
    float on=smoothstep(0.,.5,f),mo=smoothstep(.25,1.,f),hw=mix(.010,.135,clamp(w/.30,0.,1.)),b=abs(vU.x)/hw;
    float co=(1.-smoothstep(.72,1.02,b))*(1.-smoothstep(.02,.31,w))*smoothstep(0.,.02,w)*(.75+.25*sin(vU.x*230.+t*3.));
    float pt=exp(-dot(vec2(vU.x,w-.012),vec2(vU.x,w-.012))*5200.);
    float gl=step(.965,h11(floor(t*9.)))*(h11(floor(w*60.)+floor(t*24.))-.5)*.05;vec2 q=vec2((vU.x+gl)/.38+.5,(w-.29)/.38);float i=floor(vQ.y-.5);vec2 c=vec2(mod(i,4.),floor(i*.25));
    vec2 tx=vec2((c.x+clamp(q.x,.01,.99))*.25,(c.y+1.-clamp(q.y,.01,.99))/3.);vec2 s=texture2D(uIc,tx).rg*step(abs(q.x-.5),.5)*step(abs(q.y-.5),.5)*step(q.y,mo*1.3);
    float li=.80+.20*sin(w*520.-t*7.),tr=.93+.07*sin(t*23.),e=(s.r*1.55*li+s.g*.40)*mo*tr;vec3 k=mix(vC,vec3(1.),.30*s.r)*e+vC*(co*.42+pt*2.2)*on*tr;
    float a=clamp((s.g*.62+s.r*.4)*mo+co*.12*on,0.,.8)*mix(.55,1.,uDay);float pr=smoothstep(.9,2.1,length(vW-cameraPosition));k*=pr;a*=pr;gl_FragColor=vec4(k*mix(1.,1.45,uDay),a);}`,
    { uniforms: { uIc: { value: planche() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide })); o.visible = false; o.renderOrder = 6; X.scene.add(o);
  const etat = new Map(), holo = new Map(), bras = new Set(); let choixT = 0; const V = new THREE.Vector3(), E = X.el, tg = { c: -1, vu: -1, t0: 0, dem: 0, s: null, f: 0, dy: 62 };
  E.innerHTML = '<svg aria-hidden="true"><path/><circle r="3.5"/></svg><div><i></i><p><b></b><span></span></p></div>'; const [tr, pt] = E.querySelector('svg').children, bo = E.querySelector('div'), ic = E.querySelector('i'), T1 = E.querySelector('b'), T2 = E.querySelector('span');
  const api = { o, holo, etat, bras, tag: tg,
    etats(L) { etat.clear(); for (let i = 0; i < L.length; i += 2) etat.set(L[i], L[i + 1]); },
    dit(s) { if (!s || s.c !== tg.c) return; tg.s = s; ic.innerHTML = dessin(s.e, 22); ic.hidden = !s.e; bo.style.setProperty('--k', s.e ? ETATS[s.e][2] : 'var(--cy)'); T1.textContent = s.t; T2.textContent = s.d; T2.hidden = !s.d; tg.w = bo.offsetWidth; tg.h = bo.offsetHeight; },
    // chaque image, une fois les corps posés : les mains sont connues
    frame(now, dt, actif, decor) { // decor : la page de visite, bracelets seuls
      const G = X.gens(), P = new Map(), C = X.cam.position; if ((actif || decor) && X.S.emo > 1) for (const [id, x, y, z] of X.proches()) { const d = Math.hypot(x - C.x, z - C.z); if (d < LOIN + 4) P.set(id, [x, y, z, d]); }
      if (now - choixT > 220) { choixT = now; const L = [...P].filter(([id, p]) => etat.get(id) && p[3] < (holo.has(id) ? LOIN : PRES)).sort((a, b) => a[1][3] - (holo.has(a[0]) ? 2 : 0) - b[1][3] + (holo.has(b[0]) ? 2 : 0)), K = [], S = new Set(L.filter(([id]) => { const e = etat.get(id); K[e] = (K[e] || 0) + 1; return K[e] <= (e === 1 ? MAX : 3); }).slice(0, MAX).map(q => q[0])); /* trois fois le même signe au plus */ for (const id of S) if (!holo.has(id) && holo.size < MAX) { const p = P.get(id); holo.set(id, { e: etat.get(id), f: 0, r: null, y: .95, ph: id % 97, p }); bras.add(id); G?.mains.set(id, G.mains.get(id) || null); } for (const [id, h] of holo) h.ok = S.has(id); }
      let n = 0; for (const [id, h] of holo) {
        const p = P.get(id), e = etat.get(id) || 0; if (p) h.p = p; const but = h.ok && p && e === h.e ? 1 : 0; h.f = Math.max(0, Math.min(1, h.f + (but ? dt * 1.9 : -dt * 3.2))); if (!h.f && !but) { if (h.ok && p && e) h.e = e; else { holo.delete(id); bras.delete(id); G?.mains.delete(id); continue; } }
        const m = G?.mains.get(id), q = h.p, b = m && Math.hypot(m[0] - q[0], m[2] - q[2]) < 1.2 ? [m[0] - q[0], m[1] - q[1], m[2] - q[2]] : h.r || [.24, .92, 0], k = h.r ? Math.min(1, dt * 7) : 1; h.r = h.r ? h.r.map((v, i) => v + (b[i] - v) * (i === 1 ? k * .5 : k)) : b; // la main bouge en marchant, l'image la suit sans trembler
        aP.set([q[0] + h.r[0], q[1] + h.r[1] + .07, q[2] + h.r[2], 1], n * 4); aQ.set([h.f, h.e, h.ph, X.calme ? 0 : 1], n * 4); aC.set(COUL[h.e], n++ * 3); if (n === MAX) break;
      }
      geo.instanceCount = n; o.visible = n > 0; if (n) for (const k of ['aP', 'aQ', 'aC']) geo.attributes[k].needsUpdate = true;
      etiquette(now, dt, actif && X.S.emo > 0);
    } };
  function etiquette(now, dt, actif) {
    const c = actif ? X.regarde() : -1; if (c !== tg.vu) { tg.vu = c; tg.t0 = now; } if (c !== tg.c && now - tg.t0 > (c < 0 ? 350 : 180)) { tg.c = c; tg.s = null; tg.dem = 0; } if (tg.c >= 0 && now - tg.dem > 900) { tg.dem = now; X.send({ k: 'dit', c: tg.c }); }
    const q = tg.c >= 0 && tg.s && X.ou(tg.c); if (!q) { if (!E.hidden) E.hidden = true; tg.f = 0; return; } V.set(q[1], (q[3] || 0) + 1.28, q[2]); const d = V.distanceTo(X.cam.position); V.project(X.cam); if (V.z > 1 || d > 17 || Math.abs(V.x) > .92 || Math.abs(V.y) > .92) { E.hidden = true; return; }
    if (E.hidden) { E.hidden = false; tg.w = bo.offsetWidth; tg.h = bo.offsetHeight; } tg.f = Math.min(1, tg.f + dt * 5); const w = innerWidth, h = innerHeight, x = (V.x + 1) / 2 * w, y = (1 - V.y) / 2 * h, k = Math.max(.7, Math.min(1, w / 900)), g = x + 60 * k + tg.w > w - 12 ? -1 : 1, X1 = x + g * 26 * k, Y1 = Math.max(tg.h / 2 + 10, y - (tg.dy += ((X.bulle() ? -30 : 62) - tg.dy) * Math.min(1, dt * 6)) * k), Xb = X1 + g * 22 * k; // un trait part de l'épaule, monte, puis rejoint l'étiquette
    E.style.opacity = tg.f; tr.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${X1.toFixed(1)} ${Y1.toFixed(1)}H${Xb.toFixed(1)}`); pt.setAttribute('cx', x.toFixed(1)); pt.setAttribute('cy', y.toFixed(1)); bo.style.transform = `translate(${(g > 0 ? Xb : Xb - tg.w).toFixed(1)}px,${(Y1 - tg.h / 2).toFixed(1)}px)`;
  }
  return api;
}
