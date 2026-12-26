// Basse-Lumière — halls d'entrée : la façade est ouverte devant chaque porte, un petit hall éclairé se trouve derrière, et deux vantaux coulissent quand quelqu'un passe.
import * as THREE from 'three';
import { boxes, mat, inst, mesh, FS_BOITE } from './world.js';
import { PARC } from './quartiers.js';
import { HALL, facade } from './passages.js';
const N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // vers la rue, selon le côté de la porte
export const TEINTE = [[1, .55, .2], [.15, .8, 1], [1, .7, .15], [1, .1, .45], [.3, 1, .5]];
// Repère d'une porte : u le long de la façade, d vers l'intérieur
export function repere(b) { const s = b.door.side, [nx, nz] = N4[s], hz = s < 2, f = facade(b), X = b.door.x - nx * f, Z = b.door.z - nz * f; return { hz, nx, nz, X, Z, at: (u, d) => [X + (hz ? u : 0) - nx * d, Z + (hz ? 0 : u) - nz * d], bord: (hz ? b.w / 2 - Math.abs(b.door.x - b.x) : b.d / 2 - Math.abs(b.door.z - b.z)) }; }

export function makeHalls(city) {
  const L = [], V = [], l2 = HALL.l / 2, H = HALL.h, par = new Map();
  for (const b of city.B) {
    if (b.type === PARC) continue; const r = repere(b), c = TEINTE[b.type] || TEINTE[0], hl = Math.min(HALL.larg / 2, r.bord - .08), D = HALL.prof, put = (u, y, d, wu, h, wd, ...k) => { const [x, z] = r.at(u, d); L.push([x, y, z, r.hz ? wu : wd, h, r.hz ? wd : wu, ...k]); };
    const mur = b.maison ? [.40, .34, .26, .34] : b.type === 1 ? [.22, .27, .30, .40] : b.type === 4 ? [.24, .23, .21, .28] : [.34, .28, .21, .36], sol = b.type === 1 ? [.12, .14, .16, .12] : [.19, .14, .10, .12];
    for (const s of [-1, 1]) { put(s * (l2 + .17), 0, -.02, .34, 2.75, .29, .03, .035, .04, 0); put(s * (l2 + .015), .04, -.17, .03, H - .04, .02, ...c, 1.1); put(s * (hl + .03), 0, D / 2 + .05, .06, 2.62, D - .02, ...mur); } // montants, filets lumineux, côtés
    put(0, H, -.02, HALL.l + .68, .40, .29, .03, .035, .04, 0); put(0, 0, D / 2 + .05, hl * 2, .03, D - .02, ...sol); put(0, 0, .04, HALL.l, .03, .10, ...sol); put(0, 2.60, D / 2 + .05, hl * 2 + .1, .05, D - .02, .16, .16, .16, .1); put(0, 2.57, D * .5, Math.min(1.7, hl * 1.2), .03, .5, 1, .88, .70, 1.5); put(0, 0, D + .03, hl * 2 + .1, 2.62, .06, ...mur); // linteau, sol, plafond, plafonnier, fond
    put(-hl * .42, .03, D - .02, 1.05, 2.12, .05, .10, .11, .12, .1); put(-hl * .42, .03, D - .05, .02, 2.10, .02, ...c, .9); put(-hl * .42 + .74, 1.05, D - .02, .10, .16, .03, ...c, 1.3); if (hl > 1.3) for (let i = 0; i < 6; i++) put(hl * .30 + (i % 3) * .30, .95 + (i / 3 | 0) * .26, D - .03, .27, .22, .05, .17, .175, .18, .16); put(0, .005, -.45, 1.7, .025, .7, .05, .052, .055, 0); // portes palières, boîtes aux lettres, seuil
    par.set(b.id, { b, r, k: V.length, o: 0, v: 0 }); for (const s of [-1, 1]) V.push([b, r, s, c]);
  }
  for (const b of city.B) if (b.sub === 'ecole') { const q = { x: b.x + 3.5 }, z = b.z + b.d / 2; L.push([q.x, 0, z + .04, 3.0, 2.5, .12, .012, .014, .017, 0], [q.x, 2.5, z + .10, 3.3, .26, .26, .10, .11, .12, 0], [q.x, 2.42, z + .16, 2.8, .05, .05, ...TEINTE[1], 1.2]); for (const s of [-1, 1]) L.push([q.x + s * 1.56, 0, z + .10, .16, 2.6, .24, .10, .11, .12, 0]); } // porte de la cour
  const n = V.length, A = new Float32Array(n * 4), S = new Float32Array(n * 3), C = new Float32Array(n * 4), pose = (i, o) => { const [, r, s] = V[i], [x, z] = r.at(s * (l2 / 2 + o * (l2 - .06)), .05); A[i * 4] = x; A[i * 4 + 2] = z; };
  V.forEach(([, r, , c], i) => { A[i * 4 + 1] = .03; pose(i, 0); S.set([r.hz ? l2 - .01 : .045, H - .04, r.hz ? .045 : l2 - .01], i * 3); C.set([c[0] * .42, c[1] * .42, c[2] * .42, 1], i * 4); });
  const g = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), { aP: [4, A, true], aS: [3, S], aC: [4, C] }, n);
  const vantaux = mesh(g, mat('attribute vec4 aP,aC;attribute vec3 aS;varying vec3 vW,vN,vP;varying vec4 vC;void main(){vP=position;vW=position*aS+aP.xyz;vN=normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', FS_BOITE(true).replace('varying vec4 vC;', 'varying vec4 vC;varying vec3 vP;').replace('float e=vC.a;', 'float e=vC.a,cy=abs(vP.y-.5),cx=max(abs(vP.x),abs(vP.z));if(cy>.468||cx>.47&&abs(vP.y-.5)<2.)e*=.12;else e*=.62+.38*smoothstep(.0,.9,vP.y);')));
  const fixe = boxes(L), cellule = new Map(), cle = (x, z) => (x >> 4) + ',' + (z >> 4); for (const q of par.values()) { const [x, z] = q.r.at(0, 0); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = cle(x + i * 16, z + j * 16); cellule.has(k) || cellule.set(k, []); cellule.get(k).push(q); } }
  let actives = new Set();
  return { o: [fixe, vantaux], fixe, vantaux, par,
    // gens : itérable de [x, z] ; seules les portes à moins de 90 m de la caméra bougent. Renvoie celles qui viennent de s'ouvrir
    frame(dt, gens, cx, cz) {
      const vues = new Set(), ouvre = []; for (const [x, z] of gens) { if (Math.abs(x - cx) > 90 || Math.abs(z - cz) > 90) continue; const L_ = cellule.get(cle(x, z)); if (!L_) continue; for (const q of L_) { const r = q.r, u = r.hz ? x - r.X : z - r.Z, d = -((x - r.X) * r.nx + (z - r.Z) * r.nz); if (Math.abs(u) < 1.0 && d > -1.05 && d < 1.0) vues.add(q); } }
      for (const q of vues) { if (!q.v && q.o < .05) ouvre.push(q); q.v = .7; actives.add(q); } let ch = false; for (const q of actives) { q.v = Math.max(0, q.v - dt); const o = Math.max(0, Math.min(1, q.o + (q.v > 0 ? dt : -dt) * 2.4)); if (o !== q.o) { q.o = o; const e = o * o * (3 - 2 * o); pose(q.k, e); pose(q.k + 1, e); ch = true; } if (!q.o && !q.v) actives.delete(q); } if (ch) g.attributes.aP.needsUpdate = true; return ouvre;
    } };
}
