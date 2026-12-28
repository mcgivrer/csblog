// Basse-Lumière — carrefours : deux véhicules ne passent pas l'un à travers l'autre. Chaque trajectoire balaie une surface ; quand deux surfaces se recoupent, l'un des deux attend que l'autre ait dégagé.
// Méthodes ajoutées à Sim, sans rendu. Contrôle : node tests/mesures/contacts.mjs
import { DX, DZ, LANES, N, NSEG, SEGL, axles } from './sim.js';
export const LARGE = [.95, 1.15, 1.03, .4, 1.25], LONG = [4.7, 8.1, 5.5, 2.3, 12.1], PAS = .7, AVANT = 30, APRES = 13, BOUT = .25, COTE = .06, abs = Math.abs;
const tl = t => t === 1 ? 12.5 : t === 3 ? 23 : 20, W = [1.2, 3.6, 1.8, 0, 4.2]; // longueur du virage ; les longs prennent large à droite (comme voiePos)
// Poses successives d'un véhicule qui entre par la direction 0 et sort par t (0 tout droit, 1 à droite, 3 à gauche), carrefour à l'origine : [x, z, cap], tous les PAS mètres
function trace(e, t, l0, l1, kind) {
  const d = (e + t) % 4, T = tl(t), ax = -DX[e] * 12 - DZ[e] * l0, az = -DZ[e] * 12 + DX[e] * l0, sx = DX[d] * 8 - DZ[d] * l1, sz = DZ[d] * 8 + DX[d] * l1, q = t ? 1 : .5, L = (sx - ax) * DX[e] + (sz - az) * DZ[e], w = t === 1 ? W[kind] : 0, cx = ax + DX[e] * L * q + (DX[e] - DX[d]) * w, cz = az + DZ[e] * L * q + (DZ[e] - DZ[d]) * w, O = [], ess = axles(kind, 0)?.[2] || 1.2; let rx, rz;
  for (let p = -T - AVANT; p <= APRES; p += PAS) { let x, z; if (p < -T) { x = ax + DX[e] * (p + T); z = az + DZ[e] * (p + T); } else if (p >= 0) { x = sx + DX[d] * p; z = sz + DZ[d] * p; } else { const u = 1 + p / T, i = 1 - u; x = i * i * ax + 2 * i * u * cx + u * u * sx; z = i * i * az + 2 * i * u * cz + u * u * sz; }
    if (rx === undefined) { rx = x - DX[e] * ess; rz = z - DZ[e] * ess; } else { const gx = x - rx, gz = z - rz, g = Math.hypot(gx, gz) || 1; rx = x - gx / g * ess; rz = z - gz / g * ess; } O.push([x, z, Math.atan2(x - rx, z - rz)]); }
  return O;
}
function touche(a, b, ka, kb) { // rectangles orientés, avec une marge ; sur le côté, moins que l'écart entre deux files
  const dx = b[0] - a[0], dz = b[1] - a[1], A = LONG[ka] / 2 + BOUT, B = LONG[kb] / 2 + BOUT, wa = LARGE[ka] + COTE, wb = LARGE[kb] + COTE; if (dx * dx + dz * dz > (A + B + 1) ** 2) return false;
  for (const h of [a[2], b[2]]) { const s = Math.sin(h), c = Math.cos(h), da = abs(Math.cos(a[2] - h)), sa = abs(Math.sin(a[2] - h)), db = abs(Math.cos(b[2] - h)), sb = abs(Math.sin(b[2] - h)); if (abs(dx * s + dz * c) > da * A + sa * wa + db * B + sb * wb || abs(dx * c - dz * s) > sa * A + da * wa + sb * B + db * wb) return false; } return true;
}
export const biais = q => q.h === undefined ? 0 : abs(Math.sin(q.h) * DZ[q.seg & 3] - Math.cos(q.h) * DX[q.seg & 3]) * LONG[q.kind] * .42; // place prise en plus par un véhicule de biais dans sa file
const T = new Map(), CONF = new Map(), OU = new WeakMap(); // OU : véhicules par carrefour, hors de la partie enregistrée
// Un mouvement tient dans un nombre : virage, type, file d'arrivée et file de sortie (au cinquième de mètre). La direction d'arrivée se met à part, le carrefour étant le même vu des quatre côtés
const q5 = v => Math.max(0, Math.min(63, Math.round(v * 5) + 8)), code = (t, l0, l1, kind) => ((t * 8 + kind) * 64 + q5(l0)) * 64 + q5(l1);
const lit = (r, m) => { const c = r * 131072 + m; let q = T.get(c); if (!q) T.set(c, q = trace(r, m >> 15, ((m >> 6 & 63) - 8) / 5, ((m & 63) - 8) / 5, m >> 12 & 7)); return q; };
// Pour chaque rang j de l'autre, jusqu'où k peut avancer : [tant que l'autre n'a pas fini ce qui lui reste à parcourir, là où l'autre se trouve en ce moment même]
function conflit(a, r, b) { // a, b : mouvements ; r : direction d'arrivée de b vue de a
  const c = (a * 4 + r) * 131072 + b; let q = CONF.get(c); if (q) return q; const A = lit(0, a), B = lit(r, b), ka = a >> 12 & 7, kb = b >> 12 & 7;
  q = [new Int16Array(B.length + 1).fill(9999), new Int16Array(B.length + 1).fill(9999)]; for (let j = B.length - 1; j >= 0; j--) { for (let i = 0; i < A.length; i++) if (touche(A[i], B[j], ka, kb)) { q[1][j] = i; break; } q[0][j] = Math.min(q[0][j + 1], q[1][j]); } CONF.set(c, q); return q;
}
const rang = (p, t) => (p + tl(t) + AVANT) / PAS;
export const CROISEMENTS = {
  // À chaque pas : qui est dans quel carrefour, y compris ceux qui y entrent et ceux qui finissent d'en sortir
  carrefours() {
    let M = OU.get(this); if (M) M.clear(); else OU.set(this, M = new Map()); const met = (J, k, e, t, l0, l1, p, av) => { if (t === 2) return; const o = { k, e, t, m: code(t, l0, l1, k.kind), j: Math.max(0, rang(p, t)) | 0, av }, L = M.get(J); L ? L.push(o) : M.set(J, [o]); };
    for (const k of this.cars) { if (k.ph || k.susp || k.x === undefined || k.seg >= NSEG) continue; const d = k.seg & 3;
      if (k.go && k.p > 0 && !k.vq && k.gd !== undefined) { const t = (k.gd - d + 4) % 4; met((k.seg >> 2) + DX[d] + DZ[d] * (N + 1), k, d, t, k.lat, LANES[k.nl], k.p - SEGL + .4 - tl(t), true); continue; }
      if (k.from === undefined || k.from < 0 || k.p >= 9 || k.vq && k.p >= 0) { if (k.jt) k.jt = k.jw = 0; continue; } k.jt ||= this.t; const e = k.from & 3; met(k.seg >> 2, k, e, (d - e + 4) % 4, k.lat0, k.p > 0 ? k.lat : LANES[k.lane], k.p, false); }
  },
  // Place devant k avant la première surface occupée. d : direction de sortie, l1 : file de sortie, pour celui qui n'est pas encore engagé
  croise(k, J, d, l1, br) { // br : au pied d'une bretelle, [direction d'arrivée, distance qui reste jusqu'à la ligne]
    const L = OU.get(this)?.get(J); if (!L || k.jw > 30) return 200; const dedans = k.p < 0, e = br ? br[0] : (dedans ? k.from : k.seg) & 3, t = (d - e + 4) % 4; if (t === 2) return 200; const ik = rang(br ? -br[1] - tl(t) : dedans ? k.p : k.p - SEGL + .4 - tl(t), t); if (ik < 0) return 200; const ma = code(t, br ? LANES[k.lane] : dedans ? k.lat0 : k.lat, LANES[l1], k.kind); let g = 200;
    for (const u of L) { const o = u.k; if (o === k || dedans && u.av || o.lane === k.lane && o.seg === k.seg && dedans !== u.av) continue; const las = k.jw > 7 || o.jw > 7, r = (u.e - e + 4) % 4, q = conflit(ma, r, u.m)[las ? 1 : 0], lim = q[Math.min(q.length - 1, u.j)]; if (lim > 9000 || ik >= lim) continue; // déjà passé, ou déjà dedans ; après 7 s d'attente, on se faufile, sans jamais entrer dans celui qui est là
      if ((dedans || u.av) && !las) { const R = conflit(u.m, (4 - r) % 4, ma)[0], li = R[Math.min(R.length - 1, Math.max(0, ik | 0))]; if (u.j < li && this.avantLui(k, o, t, u.t)) continue; }
      g = Math.min(g, (lim - ik) * PAS - .5); }
    return g;
  },
  avantLui(k, o, t, to) { if (!!k.urg !== !!o.urg) return !!k.urg; if ((t === 3) !== (to === 3)) return t !== 3; return k.jt && o.jt && k.jt !== o.jt ? k.jt < o.jt : k.id < o.id; }, // qui passe quand les deux le pourraient : les secours, puis celui qui ne tourne pas à gauche, puis le premier engagé
};
