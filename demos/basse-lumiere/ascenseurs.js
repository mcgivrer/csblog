// Basse-Lumière — ascenseurs des stations : une cage vitrée par quai, sur le trottoir. On entre côté immeubles, on sort côté quai.
// À côté, une tour d'escalier fermée, où passe le gros de la foule. Les cabines sont conduites par la simulation (passages.js) : habitants et joueur prennent les mêmes.
// Repère local : u le long de la rue, v en travers (v > 0 côté immeubles). La cabine et les portes sont des boîtes instanciées, déplacées à la main.
import * as THREE from 'three';
import { boxes, mat, inst, mesh } from './world.js';
import { TOUR } from './passages.js';
const LAT = 3.1, R = .95, HC = 2.45; // écart quai → cage, demi-côté, hauteur de cabine

export function makeAscenseurs(city) {
  const L = [], S = [], M = [], G = []; // cages ; boîtes fixes ; boîtes mobiles ; verre
  city.lines.forEach((l, li) => { if (!l.bus) l.stops.forEach((o, j) => { const p = o.pf, y1 = p.y; L.push({ k: L.length, l: li, j, st: o.st, hz: p.hz, q: p.q, x: p.x + (p.hz ? 0 : p.q * LAT), z: p.z + (p.hz ? p.q * LAT : 0), px: p.x, pz: p.z, y1, cy: 0, vers: 0, bas: 0, haut: 0, ouvre: 0, pause: 5 + (li * 7 + j * 11) % 30, t: 0 }); }); });
  const at = (a, u, v) => a.hz ? [a.x + u, a.z + v * a.q] : [a.x + v * a.q, a.z + u], B = (T, a, u, y, v, wu, h, wv, ...c) => { const [x, z] = at(a, u, v); return T.push([x, y, z, a.hz ? wu : wv, h, a.hz ? wv : wu, ...c]) - 1; };
  const acier = [.12, .125, .135, 0], ambre = [1, .55, .12, 1.5], cyan = [.1, .9, 1, 1.3];
  for (const a of L) { const H = a.y1 + HC + .35;
    for (const u of [-R, R]) for (const v of [-R, R]) B(S, a, u, 0, v, .12, H, .12, ...acier); B(S, a, 0, H, 0, R * 2 + .3, .16, R * 2 + .3, ...acier); B(S, a, 0, H + .02, 0, R * 2 + .34, .06, R * 2 + .34, ...cyan); // montants et toit
    for (let y = a.y1 - 3; y > 2.8; y -= 3) for (const s of [-1, 1]) { B(S, a, s * R, y, 0, .08, .08, R * 2, ...acier); B(S, a, 0, y, s * R, R * 2, .08, .08, ...acier); } // ceintures
    B(S, a, 0, HC, R + .02, R * 2 + .1, .34, .14, ...acier); B(S, a, 0, HC + .10, R + .10, 1.2, .12, .02, ...ambre); B(S, a, 0, a.y1 + HC, -R - .02, R * 2 + .1, .34, .14, ...acier); B(S, a, 0, a.y1 + HC + .10, -R - .10, 1.2, .12, .02, ...ambre); // linteaux et bandeaux lumineux
    B(S, a, 0, 0, R + .35, 1.5, .02, .6, .45, .33, .05, 0); B(S, a, 0, a.y1 - .32, -R - .34, 1.7, .32, .66, .16, .165, .17, 0); B(S, a, .78, 1.0, R + .10, .12, .22, .05, ...cyan); B(S, a, -.78, a.y1 + .95, -R - .10, .12, .22, .05, ...cyan); // seuils, passerelle, boutons
    a.cab = [B(M, a, 0, 0, 0, R * 2 - .16, .06, R * 2 - .16, .09, .092, .10, 0), B(M, a, 0, HC - .10, 0, R * 2 - .16, .08, R * 2 - .16, .13, .13, .135, 0), B(M, a, 0, HC - .12, 0, 1.1, .02, 1.1, 1, .92, .78, 1.7), B(M, a, -R + .14, .95, 0, .04, .05, 1.4, .5, .5, .52, 0), B(M, a, R - .14, .95, 0, .04, .05, 1.4, .5, .5, .52, 0), B(M, a, R - .12, 1.15, .45, .03, .42, .16, ...cyan)]; a.cab0 = a.cab.map(i => M[i][1]);
    { // tour d'escalier : parois pleines, une porte côté immeubles en bas, une autre côté quai en haut
      const { u0, um, u1, up } = TOUR, um0 = (u0 + um) / 2, uo = (um + u1) / 2, lp = um - u0, lo = u1 - um, uc = (u0 + u1) / 2, l = u1 - u0, tole = [.115, .122, .135, 0], ht = 2.30, T = (u, y, v, wu, h, wv, ...c) => B(S, a, u, y, v, wu, h, wv, ...c);
      for (const u of [u0, u1]) T(u, 0, 0, .08, H, R * 2, ...tole); T(uc, 0, 0, l + .06, .5, R * 2 + .02, .07, .073, .08, 0); for (let y = 3; y < H - 1; y += 3) { T(u0 - .03, y, 0, .06, .10, R * 2 + .06, ...acier); for (const v of [-R, R]) T(um0, y, v * 1.045, lp, .10, .05, ...acier); } for (let y = .9; y < H - 1.2; y += .75) T(u0 - .045, y, ((y / .75 | 0) % 6 - 2.5) * .13, .03, .56, .30, 1, .74, .44, 1.15); T(uc, H, 0, l + .3, .16, R * 2 + .3, ...acier); T(uc, H + .02, 0, l + .34, .06, R * 2 + .34, ...ambre);
      for (const n of [0, 1]) { const v = n ? -R : R, y = n ? a.y1 : 0, s = n ? -1 : 1; T(um0, 0, v, lp, H, .08, ...tole); if (y) T(uo, 0, v, lo, y - .02, .08, ...tole); T(uo, y + ht, v, lo, H - y - ht, .08, ...tole); for (const e of [um + .03, u1 - .05]) T(e, y, v + s * .06, .07, ht, .07, ...acier); T(uo, y + ht - .02, v + s * .08, lo, .06, .05, ...ambre); T(uo, y + ht + .16, v + s * .07, .74, .30, .05, .02, .022, .025, 0); for (let k = 0; k < 4; k++) T(uo - .24 + k * .15, y + ht + .20 + k * .055, v + s * .105, .15, .035, .02, ...ambre); } // enseigne : quatre marches
      T(uc, 0, 0, l - .1, .03, R * 2 - .1, .15, .14, .12, .10); T(uc, a.y1 - .06, .1, l - .1, .06, R * 2 - .3, .15, .14, .12, .10); T(uc, a.y1 + 2.45, 0, l - .1, .04, R * 2 - .1, .2, .2, .2, .05); for (const y of [2.5, a.y1 + 2.40]) T(up, y, 0, .8, .03, .5, 1, .86, .66, 1.6); T(uc, 2.55, 0, l - .1, .05, R * 2 - .1, .12, .12, .12, .1); // sol, palier, plafonds
      for (let k = 0; k < 6; k++) T(um + .15 + k * .17, .02 + k * .19, -.55, .17, .19, .62, .2, .19, .17, .14); for (let y = 3.4; y < a.y1 - 1; y += 1.5) for (const v of [-R, R]) T(uc + (Math.round(y / 1.5) % 2 ? .35 : -.35), y, v * 1.05, 1.3, .07, .03, ...cyan); // premières marches ; jours lumineux des volées
      T(up, 0, R + .35, 1.1, .02, .6, .45, .33, .05, 0); T(up, a.y1 - .32, -R - .34, 1.2, .32, .66, .16, .165, .17, 0); }
    const verre = (u, y, v, wu, h, wv) => B(G, a, u, y, v, wu, h, wv); for (const s of [-1, 1]) verre(s * R, .02, 0, .03, H - .04, R * 2 - .12); verre(0, .02, -R, R * 2 - .12, a.y1 - .3, .03); verre(0, HC + .34, R, R * 2 - .12, H - HC - .36, .03);
    a.portes = [0, 1].map(n => [-1, 1].map(s => { const v = n ? -R : R, y = n ? a.y1 : 0; return { s, v, y, g: verre(s * .42, y + .03, v, .82, HC - .05, .035), m: [B(M, a, s * .82, y, v, .05, HC, .06, ...acier), B(M, a, s * .02, y, v, .05, HC, .06, .3, .31, .33, 0), B(M, a, s * .42, y + 1.0, v, .8, .05, .06, .3, .31, .33, 0)] }; }));
  }
  const fixe = boxes(S), mob = boxes(M); mob.userData.fixe = false; const PM = mob.geometry.attributes.aP; PM.setUsage(THREE.DynamicDrawUsage);
  const PG = new Float32Array(G.length * 3), SG = new Float32Array(G.length * 3); G.forEach((q, i) => { PG.set(q.slice(0, 3), i * 3); SG.set(q.slice(3, 6), i * 3); });
  const gg = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), { aP: [3, PG, true], aS: [3, SG] }, G.length), glace = mesh(gg, mat('attribute vec3 aP,aS;varying vec3 vW,vN;void main(){vW=position*aS+aP;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    'varying vec3 vW,vN;void main(){vec3 v=vW-cameraPosition,n=normalize(vN);float D=length(v);v/=D;float f=pow(1.-abs(dot(n,v)),3.);if(D>110.){gl_FragColor=vec4(fogged(textureLod(uSky,skuv(normalize(vec3(v.x,abs(v.y)+.12,v.z))),4.).rgb*.7,vW),.30);return;}gl_FragColor=vec4(fogged(ville(reflect(v,n),vW)+vec3(.01,.016,.02),vW),.13+.6*f);}', { transparent: true, depthWrite: false })); glace.layers.set(1); glace.renderOrder = 2;
  const maj = a => { a.cab.forEach((i, n) => PM.array[i * 3 + 1] = a.cab0[n] + a.cy); a.portes.forEach((P, n) => { const o = n ? a.haut : a.bas, e = o * o * (3 - 2 * o) * .80; for (const q of P) { const pose = (T, i, u) => { const [x, z] = at(a, u, q.v); T[i * 3] = x; T[i * 3 + 2] = z; }; pose(PG, q.g, q.s * (.42 + e)); [.82, .02, .42].forEach((u, m) => pose(PM.array, q.m[m], q.s * (u + e * (m ? 1 : .98)))); } }); PM.needsUpdate = gg.attributes.aP.needsUpdate = true; };
  L.forEach(maj);
  const loc = (a, x, z) => a.hz ? [x - a.x, (z - a.z) * a.q] : [z - a.z, (x - a.x) * a.q];
  return { L, o: [fixe, mob, glace], loc, at, rayon: R,
    niveau: a => a.cy < .02 ? 0 : a.cy > a.y1 - .02 ? 1 : -1, porte: (a, n) => n ? a.haut : a.bas,
    pres(x, z, n, d = 2.4) { let b = null, m = d; for (const a of L) { const [u, v] = loc(a, x, z), w = Math.hypot(u, n ? v + R : v - R); if (w < m) { m = w; b = a; } } return b; }, // cage dont la porte du niveau n est la plus proche
    // Suit la simulation : q0 et q1, deux instantanés [cage, hauteur, porte basse, porte haute, niveau visé] ; al : où l'on en est entre les deux. Renvoie les événements sonores
    suit(q0, q1, al, moi) {
      const ev = []; for (let i = 0; i < q1.length; i += 5) { const a = L[q1[i]]; if (!a) continue; let j = q0.length && q0[i] === q1[i] ? i : -1; if (j < 0) for (let k = 0; k < q0.length; k += 5) if (q0[k] === q1[i]) j = k; const f = n => j < 0 ? q1[i + n] : q0[j + n] + (q1[i + n] - q0[j + n]) * al, y0 = a.cy, b0 = a.bas, h0 = a.haut, av = y0 + b0 * 9 + h0 * 90; a.cy = f(1); a.bas = f(2); a.haut = f(3); a.vers = q1[i + 4]; if (a.cy + a.bas * 9 + a.haut * 90 === av) continue; maj(a);
        if (Math.hypot(a.x - moi.x, a.z - moi.z) < 26) { const n = y => y < .02 ? 0 : y > a.y1 - .02 ? 1 : -1; if (n(a.cy) >= 0 && n(y0) < 0) ev.push(['arrive', a]); for (const [p, q] of [[b0, a.bas], [h0, a.haut]]) if (p <= 0 && q > 0 || p >= 1 && q < 1) ev.push(['porte', a]); } } return ev;
    } };
}
