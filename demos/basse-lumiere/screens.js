// Basse-Lumière — écrans des arrêts : passages en temps réel à gauche, publicités qui défilent à droite.
import * as THREE from 'three';
import { T as TR, tel, quand } from './langues.js';
import { mat, inst, mesh, boxes, ROT } from './world.js';
import { SPM, P } from './sim.js';

const SW = 512, SH = 384, SLOTS = 6, F = '"Saira Condensed","Arial Narrow",sans-serif';
import { VILLE } from './ville.js';
export const LINE = [...(VILLE.tram ? [['H', '#ffa040', 'Tram H'], ['I', '#ff5f8c', 'Tram I'], ['T', '#b69cff', 'Tram T']] : []), ...['#5fe0e2', '#8ff0a4', '#ffd36a', '#9fc4ff'].map((c, i) => [String(i + 1), c, 'Bus ' + (i + 1)]).slice(0, VILLE.bus.length)];

// Huit affiches originales, dessinées au canevas
function ads() {
  const c = document.createElement('canvas'), W = 256, H = 432; c.width = W * 8; c.height = H; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineCap = g.lineJoin = 'round';
  const D = [
    ['#7d1420', '#ffd9a0', 'Ramen Hibou', 'Ouvert quand vous ne dormez pas', () => { g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(128, 190, 84, 0, Math.PI); g.fill(); g.fillStyle = '#7d1420'; for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 32, 222, 17, 0, 7); g.fill(); } g.strokeStyle = '#ffd9a0'; g.lineWidth = 7; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(68 + k * 24, 178); g.bezierCurveTo(56 + k * 24, 140, 92 + k * 24, 120, 74 + k * 24, 82); g.stroke(); } }],
    ['#062b36', '#7ff3f2', 'Sato-Brandt', 'Un œil neuf dès 40 cr par mois', () => { g.strokeStyle = '#7ff3f2'; g.lineWidth = 8; g.beginPath(); g.moveTo(28, 168); g.quadraticCurveTo(128, 66, 228, 168); g.quadraticCurveTo(128, 270, 28, 168); g.stroke(); g.fillStyle = '#7ff3f2'; g.beginPath(); g.arc(128, 168, 40, 0, 7); g.fill(); g.fillStyle = '#062b36'; for (let k = 0; k < 8; k++) { g.save(); g.translate(128, 168); g.rotate(k * Math.PI / 4); g.fillRect(-3, 14, 6, 20); g.restore(); } g.beginPath(); g.arc(128, 168, 12, 0, 7); g.fill(); }],
    ['#f0b429', '#1d1503', 'Aérotaxi', 'Les bouchons, vus d\'en haut', () => { g.fillStyle = '#1d1503'; g.beginPath(); g.ellipse(128, 150, 74, 30, -.12, 0, 7); g.fill(); g.fillStyle = '#f0b429'; g.beginPath(); g.ellipse(148, 138, 32, 12, -.12, 0, 7); g.fill(); g.fillStyle = '#1d1503'; for (const s of [-1, 1]) g.fillRect(128 + s * 84 - 22, 142 - s * 10, 44, 13); for (let k = 0; k < 7; k++) g.fillRect(24 + k * 31, 286 - (k * 37 % 5) * 15, 23, 80); }],
    ['#3a1366', '#ff9ad5', 'Club Méduse', 'On ne ferme pas, on ondule', () => { g.fillStyle = '#ff9ad5'; g.beginPath(); g.arc(128, 142, 68, Math.PI, 0); g.quadraticCurveTo(128, 176, 60, 142); g.fill(); g.strokeStyle = '#ff9ad5'; g.lineWidth = 8; for (let k = 0; k < 5; k++) { const x = 76 + k * 26; g.beginPath(); g.moveTo(x, 164); g.bezierCurveTo(x - 24, 200, x + 24, 226, x, 266 + (k % 2) * 16); g.stroke(); } }],
    ['#dfe6e4', '#12323a', 'Cobalt Assurances', 'La pluie acide n\'est pas une fatalité', () => { g.fillStyle = '#1f6f86'; g.beginPath(); g.arc(128, 168, 92, Math.PI, 0); g.fill(); g.fillStyle = '#dfe6e4'; for (const x of [66, 128, 190]) { g.beginPath(); g.arc(x, 170, 31, Math.PI, 0); g.fill(); } g.strokeStyle = '#12323a'; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 86); g.lineTo(128, 252); g.arc(110, 252, 18, 0, Math.PI); g.stroke(); }],
    ['#14532d', '#d4ff6a', 'Protéine+', 'Goût grillon. Vraiment.', () => { g.fillStyle = '#d4ff6a'; g.fillRect(76, 84, 104, 186); g.beginPath(); g.ellipse(128, 84, 52, 15, 0, 0, 7); g.ellipse(128, 270, 52, 15, 0, 0, 7); g.fill(); g.fillStyle = '#14532d'; g.fillRect(76, 128, 104, 88); g.fillStyle = '#d4ff6a'; g.fillRect(118, 144, 20, 56); g.fillRect(100, 162, 56, 20); }],
    ['#0c1c44', '#cfd8ff', 'Orme Biotech', 'Dormez deux heures. Vivez les autres.', () => { g.fillStyle = '#cfd8ff'; g.beginPath(); g.arc(128, 170, 78, 0, 7); g.fill(); g.fillStyle = '#0c1c44'; g.beginPath(); g.arc(160, 148, 70, 0, 7); g.fill(); g.fillStyle = '#cfd8ff'; for (const [x, y, r] of [[176, 120, 6], [204, 178, 4], [156, 190, 4], [196, 226, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }],
    ['#e2542a', '#fff1df', 'Krill Grill', 'Le midi : 9 cr la barquette', () => { g.strokeStyle = '#fff1df'; g.lineWidth = 30; g.beginPath(); g.arc(128, 176, 62, -.5, 3.7); g.stroke(); g.strokeStyle = '#e2542a'; g.lineWidth = 5; for (let k = 0; k < 7; k++) { const a = .1 + k * .5; g.beginPath(); g.moveTo(128 + Math.cos(a) * 48, 176 + Math.sin(a) * 48); g.lineTo(128 + Math.cos(a) * 78, 176 + Math.sin(a) * 78); g.stroke(); } g.strokeStyle = '#fff1df'; g.lineWidth = 5; for (const q of [0, 14]) { g.beginPath(); g.moveTo(184, 142); g.quadraticCurveTo(210, 96, 172 - q, 66 + q); g.stroke(); } }],
  ];
  const wrap = (t, y, z, w, col) => { t = TR(t); g.fillStyle = col; do g.font = `${z > 30 ? 800 : 600} ${z--}px ${F}`; while (z > 30 && g.measureText(t).width > w); const L = []; let l = ''; for (const q of t.split(' ')) { if (l && g.measureText(tel(l + ' ' + q)).width > w) { L.push(l); l = tel(q); } else l = l ? l + ' ' + q : tel(q); } L.push(l); L.forEach((s, i) => g.fillText(s, 128, y + i * (z + 5))); };
  D.forEach(([bg, ink, name, line, draw], i) => { g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0); g.fillStyle = bg; g.fillRect(0, 0, W, H); draw(); if (i === 2) { g.fillStyle = bg; g.fillRect(0, 316, W, 116); } wrap(name, 348, 46, 232, ink); wrap(line, 380, 25, 226, ink); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeScreens(city) {
  const L = [], frames = [], add = (st, x, y, z, a, w) => { L.push([st, x, y, z, a, w, w / 1.933]); }, back = (x, y, z, hz, w, d) => frames.push([x, y - w / 3.866 - .05, z, hz ? w + .1 : d, w / 1.933 + .1, hz ? d : w + .1, .02, .022, .026, 0]);
  for (const s of city.stations) {
    const D = s.door, hz = D.side < 2, nx = D.side === 2 ? 1 : D.side === 3 ? -1 : 0, nz = D.side === 0 ? 1 : D.side === 1 ? -1 : 0, at = (o, f) => [D.x + (hz ? o : nx * f), D.z + (hz ? nz * f : o)], al = q => hz ? Math.atan2(q, 0) : Math.atan2(0, q), toRoad = Math.atan2(-nx, -nz), toWall = Math.atan2(nx, nz);
    if (s.bus) {
      let [x, z] = at(.85, 1.56); add(s.id, x, 1.87, z, toRoad, 2.2); [x, z] = at(.85, 1.61); back(x, 1.87, z, hz, 2.2, .07); // fond de l'abri
      for (const q of [-1, 1]) { [x, z] = at(2.9 + q * .06, -.72); add(s.id, x, 2.08, z, al(q), 1.5); } [x, z] = at(2.9, -.72); back(x, 2.08, z, !hz, 1.5, .10); // totem visible des deux côtés
      [x, z] = at(-2.22, .98); add(s.id, x, 1.87, z, al(-1), 1.3); [x, z] = at(-2.17, .98); back(x, 1.87, z, !hz, 1.3, .06);
    } else {
for (const l of city.lines) if (!l.bus) for (const o of l.stops) if (o.st === s.id) { const p = o.pf, X = p.x + (p.hz ? 0 : p.q * 3.1), Z = p.z + (p.hz ? p.q * 3.1 : 0); for (const q of [-1, 1]) { const f = d => p.hz ? [X + q * d, Z] : [X, Z + q * d]; let [x, z] = f(1.15); add(s.id, x, 1.72, z, p.hz ? Math.atan2(q, 0) : Math.atan2(0, q), 1.6); [x, z] = f(1.09); back(x, 1.72, z, !p.hz, 1.6, .06); } } // un écran sur chaque flanc des cages d'ascenseur
      const seen = new Set(); for (const l of city.lines) if (!l.bus) for (const o of l.stops) if (o.st === s.id && !seen.has(o.pf.q)) { seen.add(o.pf.q); const p = o.pf; for (const e of [-5.5, 5.5]) { const X = p.x + (p.hz ? e : 0), Z = p.z + (p.hz ? 0 : e); for (const q of [-1, 1]) add(s.id, X + (p.hz ? q * .06 : 0), p.y + 2.72, Z + (p.hz ? 0 : q * .06), p.hz ? Math.atan2(q, 0) : Math.atan2(0, q), 1.9); back(X, p.y + 2.72, Z, !p.hz, 1.9, .10); } }
    }
  }
  const n = L.length, A = new Float32Array(n * 4), S = new Float32Array(n * 4); L.forEach((q, i) => { A.set([q[1], q[2], q[3], q[4]], i * 4); S.set([q[5], q[6], -1, q[0]], i * 4); });
  const cv = document.createElement('canvas'); cv.width = SW * 2; cv.height = SH * 3; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
  const geo = inst(new THREE.PlaneGeometry(1, 1), { aP: [4, A], aS: [4, S, true] }, n), scr = mesh(geo, mat(`attribute vec4 aP,aS;varying vec2 vU;varying vec3 vW;flat varying vec2 vK;${ROT}void main(){vU=uv;vK=aS.zw;vW=ry(vec3(position.xy*aS.xy,0.),aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    `uniform sampler2D uBd,uAd;varying vec2 vU;varying vec3 vW;flat varying vec2 vK;
     vec3 ad(vec2 u,float s){float t=uT/5.5+s*.37,i=floor(t),f=smoothstep(.86,1.,fract(t)),y=u.y-f,k=mod(i+floor(s*3.7),8.);if(y<0.){y+=1.;k=mod(k+1.,8.);}vec2 q=vec2((k+clamp(u.x,.006,.994))/8.,clamp(y,.004,.996));return textureGrad(uAd,q,dFdx(u)*vec2(.125,1.),dFdy(u)*vec2(.125,1.)).rgb;}
     void main(){vec3 c;float s=vK.x,b=.690;vec2 gx=dFdx(vU),gy=dFdy(vU);if(s<-.5){float x=vU.x*3.2;c=ad(vec2(fract(x),vU.y),vK.y+floor(x)*1.7);}else if(vU.x<b){vec2 o=vec2(mod(s,2.),2.-floor(s/2.));vec2 k=vec2(1./(b*2.),1./3.);c=textureGrad(uBd,(vec2(clamp(vU.x/b,.004,.996),clamp(vU.y,.004,.996))+o)*vec2(.5,1./3.),gx*k,gy*k).rgb;}else c=ad(vec2((vU.x-b)/(1.-b),vU.y),vK.y);
     float on=pw(vW.xz);c*=mix(.95,2.1,uDay)*(.94+.06*sin(vU.y*900.)*smoothstep(8.,2.,length(vW-cameraPosition)));gl_FragColor=vec4(fogged(c*on+vec3(.004),vW),1.);}`, { uniforms: { uBd: { value: tex }, uAd: { value: ads() } } })); scr.layers.set(1); quand(() => { const u = scr.material.uniforms.uAd; u.value.dispose(); u.value = ads(); });
  const slot = new Array(SLOTS).fill(-1); let last = 0, lt = 0;
  function draw(k, st, rows, t) {
    const x = k % 2 * SW, y = (k >> 1) * SH, s = city.stations[st], hm = v => { const m = Math.floor(v / SPM) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }, fit = (txt, w, z, b = 700) => { do g.font = `${b} ${z--}px ${F}`; while (g.measureText(txt).width > w); };
    g.fillStyle = '#071014'; g.fillRect(x, y, SW, SH); g.fillStyle = '#12323a'; g.fillRect(x, y, SW, 74); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f3ece2'; fit(s.name.replace(', bus', ''), 318, 50, 800); g.fillText(s.name.replace(', bus', ''), x + 20, y + 40); g.textAlign = 'right'; g.fillStyle = '#ffa040'; g.font = `800 50px ${F}`; g.fillText(hm(t), x + SW - 18, y + 40);
    rows.slice(0, 4).forEach(([l, to, e, q], i) => { const Y = y + 74 + i * 77, [b, c] = LINE[l]; if (i % 2) { g.fillStyle = 'rgba(255,255,255,.055)'; g.fillRect(x, Y, SW, 77); } g.fillStyle = c; g.fillRect(x + 18, Y + 13, 52, 52); g.fillStyle = '#071014'; g.textAlign = 'center'; g.font = `800 46px ${F}`; g.fillText(b, x + 44, Y + 41); g.textAlign = 'left'; g.fillStyle = '#f3ece2'; const nm = city.stations[to].name.replace(', bus', ''); fit(nm, 236, 42); g.fillText(nm, x + 84, Y + 41); const m = Math.max(1, Math.round(e / SPM)), blink = q || e < 4; g.textAlign = 'right'; g.fillStyle = blink ? '#8ff0a4' : '#ffa040'; if (blink) { fit(q ? 'à quai' : 'à l\'approche', 166, 44, 800); g.fillText(q ? 'à quai' : 'à l\'approche', x + SW - 18, Y + 41); } else { g.font = `800 46px ${F}`; g.fillText(m + ' min', x + SW - 18, Y + 30); g.font = `600 25px ${F}`; g.fillStyle = '#a9b0b0'; g.fillText(hm(t + e), x + SW - 18, Y + 62); } });
    if (!rows.length) { g.fillStyle = '#a9b0b0'; g.font = `600 36px ${F}`; g.textAlign = 'left'; g.fillText('Aucun passage annoncé', x + 20, y + 130); }
  }
  return { o: [scr, boxes(frames)], tex, cv, slot, update(now, cx, cz, boards, simT) {
    if (!boards || now - last < 480) return; last = now; const near = city.stations.map(s => [s.id, Math.hypot(s.door.x - cx, s.door.z - cz)]).sort((a, b) => a[1] - b[1]).slice(0, SLOTS).map(q => q[0]); let ch = false;
    for (let k = 0; k < SLOTS; k++) if (!near.includes(slot[k])) { const st = near.find(q => !slot.includes(q)); slot[k] = st; ch = true; } if (ch) { L.forEach((q, i) => S[i * 4 + 2] = slot.indexOf(q[0])); geo.attributes.aS.needsUpdate = true; }
    if (ch || now - lt > 950) { lt = now; slot.forEach((st, k) => draw(k, st, boards.b[st].map(r => [r[0], r[1], r[3] ? 0 : Math.max(0, r[2] - (simT - boards.t)), r[3]]), simT)); tex.needsUpdate = true; }
  } };
}
