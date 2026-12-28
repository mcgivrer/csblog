// Basse-Lumière — GPS : itinéraire piéton sur le réseau des trottoirs et passages, transports, consignes. Sans rendu ni DOM.
import { usage, segFerme } from './quartiers.js';
import { ARMES, B as BR, CH, DEPARTS, LATV, RUBANS, armeDe, autour, avance, sur } from './voies.js';
import { sortieDuPort } from './spaceport.js';
import { ZA } from './ville.js';
import { N, P, H, PLAZA, nodeX, DX, DZ, segId, LANES } from './sim.js';
const A = 1, Z = 2 * N, W = Z + 1, id = (u, v) => v * W + u, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), M = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
export const WALK = 2.7, CROSS = 11; // vitesse de marche (m/s) ; attente moyenne à un passage, en mètres équivalents
const clampN = v => Math.max(A, Math.min(Z, v));

// Points d'entrée sur le réseau depuis une position quelconque : [u, v, distance]
function access(p, door) {
  if (door) return door.nodes.map(([u, v]) => [clampN(u), clampN(v), Math.abs(nodeX(u) - p.x) + Math.abs(nodeX(v) - p.z) + (u !== clampN(u) || v !== clampN(v) ? 2 * H + CROSS : 0)]);
  let u = A, v = A; while (u < Z - 1 && nodeX(u + 1) <= p.x) u++; while (v < Z - 1 && nodeX(v + 1) <= p.z) v++;
  const E = [[u, v, u + 1, v], [u, v + 1, u + 1, v + 1], [u, v, u, v + 1], [u + 1, v, u + 1, v + 1]].map(e => { const hz = e[1] === e[3], d = hz ? Math.abs(p.z - nodeX(e[1])) : Math.abs(p.x - nodeX(e[0])); return { e, d }; }).sort((a, b) => a.d - b.d);
  const block = u & 1 && v & 1, plaza = block && (u >> 1 === PLAZA[0] && v >> 1 === PLAZA[1] || ['parc', 'friche'].includes(usage(u >> 1, v >> 1))), pt = (a, b) => [a, b, Math.hypot(nodeX(a) - p.x, nodeX(b) - p.z)];
  const ox = p.x < nodeX(A) ? A : p.x > nodeX(Z) ? Z : 0, oz = p.z < nodeX(A) ? A : p.z > nodeX(Z) ? Z : 0; if (ox && oz) return [pt(ox, oz)]; if (ox) return [pt(ox, v), pt(ox, v + 1)]; if (oz) return [pt(u, oz), pt(u + 1, oz)]; // boulevard extérieur
  if (E[0].d < 3 || block && !plaza) { const [a, b, c, d] = E[0].e; return [pt(a, b), pt(c, d)]; }
  return [pt(u, v), pt(u + 1, v), pt(u, v + 1), pt(u + 1, v + 1)];
}
export function route(from, door, fromDoor) { // renvoie { pts: [[x, z]…], cum, len }
  const quitte = sortieDuPort(from.x, from.z, door); if (quitte?.fini) return droit(quitte.pts); if (quitte) { const r = route(quitte.porte, door, quitte.porte); return droit([...quitte.pts, ...r.pts]); }
  const end = access(door, door), same = fromDoor ? fromDoor.bx === door.bx && fromDoor.bz === door.bz && fromDoor.side === door.side : null, start = access(from, fromDoor);
  const key = a => a.map(q => q[0] + ',' + q[1]).sort().join(' '); let pts;
  if (same || !fromDoor && start.length === 2 && key(start) === key(end) && !door.suite) pts = [[from.x, from.z], [door.x, door.z]];
  else {
    const cost = new Float64Array(W * W).fill(1e9), prev = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W), goal = new Map(end.map(([u, v, d]) => [id(u, v), d])); for (const [u, v, d] of start) cost[id(u, v)] = d;
    let best = -1, bc = 1e9; for (;;) { let k = -1, m = bc; for (let q = 0; q < cost.length; q++) if (!done[q] && cost[q] < m) { m = cost[q]; k = q; } if (k < 0) break; done[k] = 1; if (goal.has(k) && cost[k] + goal.get(k) < bc) { bc = cost[k] + goal.get(k); best = k; }
      const u = k % W, v = k / W | 0; for (const [a, b] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) { if (a < A || b < A || a > Z || b > Z) continue; const cross = a !== u ? !(Math.min(a, u) & 1) : !(Math.min(b, v) & 1), turn = prev[k] >= 0 && (prev[k] % W === u) !== (a === u) ? .6 : 0, c = cost[k] + Math.abs(nodeX(a) - nodeX(u)) + Math.abs(nodeX(b) - nodeX(v)) + (cross ? CROSS : 0) + turn, j = id(a, b); if (c < cost[j]) { cost[j] = c; prev[j] = k; } } }
    pts = [...(door.suite || []), [door.x, door.z]]; { const u = best % W, v = best / W | 0, q = door.nodes.find(q => clampN(q[0]) === u && clampN(q[1]) === v); if (q && (q[0] !== u || q[1] !== v)) pts.push([nodeX(q[0]), nodeX(q[1])]); } /* de l'autre côté de la rue de ceinture */ for (let k = best; k >= 0; k = prev[k]) pts.push([nodeX(k % W), nodeX(k / W | 0)]); pts.push(...(fromDoor?.suite ? (([u, v]) => { const q = fromDoor.nodes.find(q => clampN(q[0]) === u && clampN(q[1]) === v); return q && (q[0] !== u || q[1] !== v) ? [[nodeX(q[0]), nodeX(q[1])]] : []; })((k => [k % W, k / W | 0])(pts0(prev, best))) : []), [from.x, from.z]); pts.reverse();
  }
  return droit(pts);
}
const pts0 = (prev, k) => { while (prev[k] >= 0) k = prev[k]; return k; }; // premier nœud du trajet
function droit(pts) { // retire les points alignés ou confondus
  const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = o[o.length - 1], b = pts[i], c = pts[i + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .3 && c) continue; if (c && Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < .05 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) continue; o.push(b); }
  const cum = [0]; for (let i = 1; i < o.length; i++) cum.push(cum[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); return { pts: o, cum, len: cum[cum.length - 1] };
}
export function transit(city, from, door) { // meilleure liaison directe, tram ou bus ; temps en secondes simulées
  const S = city.stations; let best = null; city.lines.forEach(L => L.stops.forEach(s => { const w1 = M(from, S[s.st].door); L.stops.forEach(e => { if (e.st === s.st) return; const w2 = M(door, S[e.st].door), ride = (e.s - s.s + L.len) % L.len, time = (w1 + w2) * 1.12 / WALK + (L.bus ? ride / 6 + 90 : ride / 13 + 35); if (!best || time < best.time) best = { time, line: L.name, bus: !!L.bus, from: s.st, to: e.st, w1, w2 }; }); })); return best;
}
const haute = (r, i) => r.pts[i][2] || 0; export const hauteur = (r, s) => { if (!r.haut) return 0; let i = 1; while (i < r.pts.length - 1 && r.cum[i] < s) i++; const t = Math.max(0, Math.min(1, (s - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1e-6))); return haute(r, i - 1) + (haute(r, i) - haute(r, i - 1)) * t; };
export function locate(r, p) { // projection sur l'itinéraire : { s, off } ; sur une voie rapide, la hauteur départage les tracés qui se croisent
  let s = 0, off = 1e9; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = r.cum[i] - r.cum[i - 1] || 1e-6, t = Math.max(0, Math.min(1, ((p.x - a[0]) * (b[0] - a[0]) + (p.z - a[1]) * (b[1] - a[1])) / l / l)), d = Math.hypot(a[0] + (b[0] - a[0]) * t - p.x, a[1] + (b[1] - a[1]) * t - p.z) + (r.haut ? Math.abs(haute(r, i - 1) + (haute(r, i) - haute(r, i - 1)) * t - (p.y || 0)) * 2.5 : 0); if (d < off - .01) { off = d; s = r.cum[i - 1] + t * l; } } return { s, off };
}
export function at(r, s) { let i = 1; while (i < r.pts.length - 1 && r.cum[i] < s) i++; const a = r.pts[i - 1], b = r.pts[i], l = r.cum[i] - r.cum[i - 1] || 1e-6, t = Math.max(0, Math.min(1, (s - r.cum[i - 1]) / l)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1]), i]; }
export function smooth(r, s, R = r.road ? 6 : 1.7) { // position et cap avec virages arrondis
  const q = at(r, s), i = q[3]; for (const k of [i - 1, i]) { if (k < 1 || k > r.pts.length - 2) continue; const m = Math.min(R, (r.cum[k] - r.cum[k - 1]) / 2, (r.cum[k + 1] - r.cum[k]) / 2), d = s - r.cum[k]; if (Math.abs(d) > m) continue; const a = at(r, r.cum[k] - m), b = at(r, r.cum[k] + m), c = r.pts[k], t = (d + m) / (2 * m), u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], Math.atan2(2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), 2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1]))]; } return q;
}
export function advice(r, s) { // prochaine consigne
  const m = d => d < 12 ? Math.round(d) : Math.round(d / 5) * 5; let nt = null; for (const n of r.notes || []) if (n.s > s + 1) { nt = n; break; } const dit = n => ({ t: n.s - s < 9 ? n.t : `Dans ${m(n.s - s)} m, ${n.t[0].toLowerCase() + n.t.slice(1)}`, dir: n.dir });
  for (let k = 1; k < r.pts.length - 1; k++) { if (r.cum[k] < s + 1 || r.pts[k][2] !== undefined) continue; if (nt && nt.s < r.cum[k]) return dit(nt); const a = r.pts[k - 1], b = r.pts[k], c = r.pts[k + 1], x = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), y = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]), g = Math.atan2(x, y); if (Math.abs(g) < .5) continue; const w = Math.abs(g) > 2.4 ? 'demi-tour' : g > 0 ? 'à droite' : 'à gauche', d = r.cum[k] - s; return { t: d < 7 ? (w === 'demi-tour' ? 'Faites demi-tour' : 'Tournez ' + w) : `Dans ${m(d)} m, ${w}`, dir: g }; }
  if (nt) return dit(nt);
  return { t: `Tout droit, arrivée dans ${m(Math.max(0, r.len - s))} m`, dir: 0 };
}

// Itinéraire routier : sens de circulation, virages à droite préférés ; O = décalage de la file suivie
const O = 2.93, okS = (i, j, d) => { if (segFerme(i, j, d)) return false; const a = i + DX[d], b = j + DZ[d]; return i >= 0 && i <= N && j >= 0 && j <= N && a >= 0 && a <= N && b >= 0 && b <= N; };
const HW = .5, decrit = (R, de) => R.vers.arme !== undefined ? { t: `Sortie ${R.vers.arme + 1}, ${ARMES[R.vers.arme].n}`, dir: .6 } : de ? { t: `Prenez la rocade, ${R.de.file ? 'voie de droite' : 'tout droit'}`, dir: R.de.file ? .8 : 0 } : { t: R.vers.c > 1 ? 'Prenez la traversée' : R.T.z[R.T.z.length - 1] < (ZA || N * P / 2) ? 'Prenez la rocade nord' : 'Prenez la rocade sud', dir: .6 }; // sur voie rapide, un mètre compte pour moitié
export function driveRoute(p, h, door) {
  const da = door.p + 8, T = door.seg, S = (N + 1) ** 2 * 4, NB = BR.length, cost = new Float64Array(S + NB).fill(1e9), prev = new Int32Array(S + NB).fill(-1), done = new Uint8Array(S + NB), of = s => [(s >> 2) % (N + 1), (s >> 2) / (N + 1) | 0, s & 3]; let direct = null, sur_ = null;
  const hors = Math.max(-p.x, p.x - N * P, -p.z, p.z - N * P) > 9; if ((p.y || 0) > .9 || hors) { let m = 1e9; autour(p.x, p.z, (Q, s, lat, y, dx, dz) => { const e = Math.abs(y - (p.y || 0)) * 3 + Math.max(0, Math.abs(lat) - Q.d) + (Q.r > 1 && dx * Math.sin(h) + dz * Math.cos(h) < 0 ? 6 : 0) + (Q.r > 1 ? .5 : 0); if (e < m && e < 6) { m = e; sur_ = Q.r > 1 ? { b: Q.r - 2, s } : lat > 0 ? { c: Q.r * 2, s, lat: Math.min(6, Math.max(2.4, lat)) } : { c: Q.r * 2 + 1, s: Q.T.len - s, lat: Math.min(6, Math.max(2.4, -lat)) }; } }); }
  const suite = (c, s, f) => { for (const d of DEPARTS[c]) { const l = avance(c, s, d.de.s); if (l > -.5) f(d, Math.max(0, l)); } };
  if (sur_) { if (sur_.b !== undefined) cost[S + sur_.b] = (BR[sur_.b].T.len - sur_.s) * HW; else suite(sur_.c, sur_.s, (d, l) => { cost[S + d.k] = (l + d.T.len) * HW; }); }
  else { const cx = Math.max(0, Math.min(N, Math.round(p.x / P))), cz = Math.max(0, Math.min(N, Math.round(p.z / P))), ex = Math.abs(p.x - cx * P), ez = Math.abs(p.z - cz * P), vert = Math.abs(ex - ez) < 4 ? Math.abs(Math.cos(h)) > .7 : ex < ez, d = vert ? (Math.cos(h) >= 0 ? 1 : 3) : Math.sin(h) >= 0 ? 0 : 2;
    const mk = d => { const c = (vert ? p.z : p.x) / P, k = Math.max(0, Math.min(N, d < 2 ? Math.floor(c) : Math.ceil(c))), i = vert ? cx : k, j = vert ? k : cz; return okS(i, j, d) ? { s: segId(i, j, d), a: (p.x - i * P) * DX[d] + (p.z - j * P) * DZ[d], d } : null; };
    for (const [q, x] of [[mk(d), 0], [mk((d + 2) % 4), 45]]) if (q) { if (q.s === T && q.a < da - 3) { if (!direct || x + da - q.a < direct.c) direct = { c: x + da - q.a, q }; } if (P - q.a + x < cost[q.s]) cost[q.s] = P - q.a + x; } }
  let end = -1, bc = direct ? direct.c : 1e9, via = -1; const carrefour = (k, a, b, e) => { for (let f = 0; f < 4; f++) { if ((f + 2) % 4 === e) continue; const c = cost[k] + (f === e ? 4 : f === (e + 1) % 4 ? 9 : 16); if (!okS(a, b, f)) { const m = armeDe(a, b, f); if (m >= 0) for (const r of [m * 4, m * 4 + 2]) { const v = c + 12 + BR[r].T.len * HW; if (v < cost[S + r]) { cost[S + r] = v; prev[S + r] = k; } } continue; } const n = segId(a, b, f); if (n === T && c + da < bc) { bc = c + da; end = n; via = k; } if (c + P < cost[n]) { cost[n] = c + P; prev[n] = k; } } };
  for (;;) { let k = -1, m = bc; for (let q = 0; q < S + NB; q++) if (!done[q] && cost[q] < m) { m = cost[q]; k = q; } if (k < 0) break; done[k] = 1; if (k < S) { const [i, j, e] = of(k); carrefour(k, i + DX[e], j + DZ[e], e); } else { const R = BR[k - S]; if (R.vers.arme !== undefined) { const a = ARMES[R.vers.arme]; carrefour(k, a.i, a.j, (a.d + 2) % 4); } else suite(R.vers.c, R.vers.s, (d, l) => { const v = cost[k] + (l + d.T.len) * HW; if (v < cost[S + d.k]) { cost[S + d.k] = v; prev[S + d.k] = k; } }); } }
  const L = end < 0 ? [direct ? direct.q.s : T] : [T]; if (end >= 0) for (let k = via; k >= 0; k = prev[k]) L.push(k); L.reverse(); const r = d => [-DZ[d], DX[d]], pts = [[p.x, p.z]], notes = [], haut = L.some(k => k >= S), note = (R, de) => { notes.push({ pt: pts[pts.length - 1], ...decrit(R, de) }); }; if (sur_) pts[0].push(p.y || 0);
  // tracé sur une voie rapide, tous les 8 à 14 m, avec la hauteur du tablier
  const pose = (T, s, lat) => { const q = sur(T, s, lat); pts.push([q[0], q[2], q[1]]); }, bretelle = (R, s0) => { for (let s = s0; s < R.T.len - 3; s += 8) pose(R.T, s, 0); }, voie = (c, s, l, a, b) => { for (let q = 6; q < l - 2; q += 14) { const t = Math.max(0, Math.min(1, (q - l + 150) / 90)), u = l > 170 ? Math.min(1, q / 60) : 1, m = l > 170 ? a + (LATV[1] - a) * u : a; pose(CH[c], s + q, m + (b - m) * t); } };
  if (!sur_) { const s0 = of(L[0]), sa = (p.x - s0[0] * P) * DX[s0[2]] + (p.z - s0[1] * P) * DZ[s0[2]] + 9, la = L.length === 1 ? da : P - 9; if (sa < la) { const q = r(s0[2]); pts.push([s0[0] * P + DX[s0[2]] * sa + q[0] * O, s0[1] * P + DZ[s0[2]] * sa + q[1] * O]); } }
  else if (sur_.b !== undefined) bretelle(BR[L[0] - S], sur_.s + 8); else { const R = BR[L[0] - S]; voie(sur_.c, sur_.s, avance(sur_.c, sur_.s, R.de.s), sur_.lat, LATV[R.de.file]); note(R); bretelle(R, 2); }
  for (let k = 1; k < L.length; k++) { const b = L[k], a = L[k - 1]; if (b >= S) { const R = BR[b - S]; if (a < S) { const e = a & 3, m = ARMES[R.de.arme]; if (e !== m.d) { const u = r(e), v = r(m.d); pts.push([m.i * P + (u[0] + v[0]) * O, m.j * P + (u[1] + v[1]) * O]); } bretelle(R, 3); notes.push({ pt: pts[pts.length - Math.ceil((R.T.len - 6) / 8)] || pts[pts.length - 1], ...decrit(R, true) }); } else { const q = BR[a - S]; voie(q.vers.c, q.vers.s, avance(q.vers.c, q.vers.s, R.de.s), LATV[q.vers.file], LATV[R.de.file]); note(R); bretelle(R, 2); } continue; }
    const e = a >= S ? (ARMES[BR[a - S].vers.arme].d + 2) % 4 : a & 3, [i, j, f] = of(b); if (e === f) continue; const u = r(e), v = r(f); pts.push([i * P + (u[0] + v[0]) * O, j * P + (u[1] + v[1]) * O]); }
  const [i, j, e] = of(T), u = r(e); pts.push([i * P + DX[e] * (da - 9) + u[0] * O, j * P + DZ[e] * (da - 9) + u[1] * O], [i * P + DX[e] * da + u[0] * LANES[1], j * P + DZ[e] * da + u[1] * LANES[1]]);
  const o = [pts[0]]; for (let k = 1; k < pts.length; k++) { const a = o[o.length - 1], b = pts[k], c = pts[k + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1 && c) continue; if (c && b[2] === undefined && Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < .05 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) continue; o.push(b); }
  const cum = [0]; for (let k = 1; k < o.length; k++) cum.push(cum[k - 1] + Math.hypot(o[k][0] - o[k - 1][0], o[k][1] - o[k - 1][1])); return { pts: o, cum, len: cum[cum.length - 1], road: true, haut, notes: notes.map(n => ({ s: cum[Math.max(0, o.indexOf(n.pt))], t: n.t, dir: n.dir })).filter(n => n.s > 0).sort((a, b) => a.s - b.s) };
}
