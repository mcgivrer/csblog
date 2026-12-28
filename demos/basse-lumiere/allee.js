// Basse-Lumière — à bord, à pied : où le coursier peut marcher dans une caisse de tram ou dans un bus, les sièges à sa portée, les portes, et la place de la caméra derrière lui.
// Repère de la caisse : x vers la gauche, z vers l'avant, y depuis les rails ou la chaussée. Aucun rendu : testé dans Node (tests/allee.mjs).
import { BUS, CLOISON, DEVANT, PAR_CAISSE, PORTES_BUS, PORTES_RAME, RAME, SEUIL, SOL_BUS, SOL_RAME, VOISINE } from './places.js';
const abs = Math.abs, cl = (v, a, b) => Math.max(a, Math.min(b, v)), tour = a => a - Math.round(a / 6.283185) * 6.283185;
export const sol = tram => tram ? SOL_RAME : SOL_BUS, ALLURE = 1.7; // hauteur du plancher ; vitesse de marche à bord
// Obstacles : [x0, x1, z0, z1, marge], la marge valant à défaut le demi-corps
const M = { tram: .20, bus: .15 }, B2 = (a, b, c, d, m) => [[a, b, c, d, m], [-b, -a, c, d, m]];
const MUR = { tram: [1.17, -4.52, 4.52], bus: [1.21, -5.84, 5.28] }; // parois, fond, avant (au bus : la planche de bord)
const FIXE = {
  tram: [-2.6, 1].flatMap(z => [...B2(.70, 1.2, z - 1.15, z + 1.15), ...B2(.68, .72, z + 1.18, z + 1.22, .12)]),
  bus: [...[3.4, -3].flatMap(z => B2(.715, 1.25, z - .65, z + .65)), [.285, 1.25, -1.54, 2.24], [.285, 1.25, -5.64, -4.32], [-1.25, -.285, .92, 2.24], [.065, 1.25, 4.12, 6]], // passages de roues, rangées de sièges, cabine du conducteur ; le modèle dessiné n'a pas de barres
};
const TETE = [...FIXE.tram, ...B2(.42, 1.25, CLOISON - .03, CLOISON + .03, .16), [-1.25, 1.25, 4.02, 4.6]]; // caisse de tête : cloison et pupitre
export const axe = (tram, z) => tram || z < 3.9 ? 0 : -.17; // milieu de l'allée
// gens : places occupées de la caisse ; au tram, les genoux de ceux qui sont assis avancent dans l'allée
export function obstacles(tram, tete, gens = []) { const O = tram ? tete ? TETE : FIXE.tram : FIXE.bus; if (!tram) return O; const o = []; for (const s of gens) { const q = s < SEUIL && RAME[s % PAR_CAISSE]; if (q && q[2]) o.push(q[0] > 0 ? [.50, 1.2, q[1] - .24, q[1] + .24, .14] : [-1.2, -.50, q[1] - .24, q[1] + .24, .14]); } return o.length ? [...O, ...o] : O; }
export function libre(tram, x, z, O) { const k = tram ? 'tram' : 'bus', r = M[k], [w, a, b] = MUR[k]; if (abs(x) > w - r + 1e-6 || z < a + r - 1e-6 || z > b - r + 1e-6) return false; for (const o of O) { const m = o[4] ?? r; if (x > o[0] - m + 1e-6 && x < o[1] + m - 1e-6 && z > o[2] - m + 1e-6 && z < o[3] + m - 1e-6) return false; } return true; }
// Avance de (dx, dz) en glissant le long de ce qui gêne ; si une rangée barre la route, il se remet de lui-même dans l'allée. Renvoie la distance parcourue
export function avance(q, tram, O, dx, dz) {
  const k = tram ? 'tram' : 'bus', r = M[k], [w, a, b] = MUR[k], x0 = q.x, z0 = q.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .04)); dx /= n; dz /= n;
  for (let i = 0; i < n; i++) {
    if (!libre(tram, q.x, q.z, O)) { degage(q, tram, O, .05); continue; }
    if (dx) { let x = cl(q.x + dx, r - w, w - r); for (const o of O) { const m = o[4] ?? r; if (q.z > o[2] - m + 1e-6 && q.z < o[3] + m - 1e-6 && x > o[0] - m && x < o[1] + m) x = dx > 0 ? Math.min(x, o[0] - m) : Math.max(x, o[1] + m); } q.x = dx > 0 ? Math.max(q.x, x) : Math.min(q.x, x); }
    if (dz) { const but = q.z + dz; let z = cl(but, a + r, b - r); for (const o of O) { const m = o[4] ?? r; if (q.x > o[0] - m + 1e-6 && q.x < o[1] + m - 1e-6 && z > o[2] - m && z < o[3] + m) z = dz > 0 ? Math.min(z, o[2] - m) : Math.max(z, o[3] + m); } q.z = dz > 0 ? Math.max(q.z, z) : Math.min(q.z, z);
      if (abs(q.z - but) > abs(dz) * .5) { const c = axe(tram, but), e = c - q.x; if (abs(e) > .01 && libre(tram, c, cl(but, a + r, b - r), O) && but > a + r && but < b - r) { const v = Math.sign(e) * Math.min(abs(e), abs(dz) * .8); if (libre(tram, q.x + v, q.z, O)) q.x += v; } } }
  } return Math.hypot(q.x - x0, q.z - z0);
}
// Quelqu'un vient de s'asseoir contre lui, ou il sort d'une rangée : il est ramené au point libre le plus proche
export function degage(q, tram, O, pas = .03) { if (libre(tram, q.x, q.z, O)) return true; let m = 1e9, p = null; for (let i = 0; i < 24; i++) for (let r = .04; r < 1.3; r += .04) { const x = q.x + Math.sin(i / 24 * 6.2832) * r, z = q.z + Math.cos(i / 24 * 6.2832) * r; if (r < m && libre(tram, x, z, O)) { m = r; p = [x, z]; break; } } if (!p) return false; const k = Math.min(1, pas / m); q.x += (p[0] - q.x) * k; q.z += (p[1] - q.z) * k; return false; }
export const place = (tram, s) => { const [x, z, a, h] = tram ? RAME[s % PAR_CAISSE] : BUS[s]; const [fx, fz] = DEVANT(tram, x, z, h); return { x, z, h, assis: a, fx, fz }; }; // f : debout devant lui
// Siège libre à portée de main, de préférence devant soi. gens : places occupées de la caisse ; cap : regard, dans le repère de la caisse
export function siegePres(tram, c, q, cap, gens) {
  const pris = new Set(gens), L = tram ? RAME : BUS; let b = -1, bd = 1e9; for (let i = 0; i < L.length; i++) { const [x, z, a] = L[i], s = tram ? c * PAR_CAISSE + i : i; if (!a || pris.has(s) || !tram && (i % 2 === 0) === pris.has(VOISINE(0, i))) continue; /* bus : la fenêtre si la paire est libre, l'allée si quelqu'un est à la fenêtre ; on n'enjambe personne */ const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d > (tram ? 1.12 : 1.05) || abs(dz) > .7) continue; const v = d - .45 * Math.cos(tour(Math.atan2(dx, dz) - cap)); if (v < bd) { bd = v; b = s; } } return b;
}
// Points à suivre jusque devant un siège (a = 1), ou pour revenir de là dans l'allée (a = 0)
export function versSiege(tram, s, q, a = 1) { const p = place(tram, s), x = tram ? Math.sign(p.x) * .30 : axe(tram, p.z); return a ? [...(abs(q.z - p.fz) > .25 && abs(q.x - x) > .2 ? [[x, q.z]] : []), [x, p.fz], [p.fx, p.fz]] : [[x, p.fz]]; }
// --- Portes. Une porte : { c caisse, z }. Celle du conducteur, à l'avant de la rame, n'est pas pour les voyageurs
export const portes = (tram, c) => tram ? c ? PORTES_RAME : [PORTES_RAME[1]] : PORTES_BUS, portePres = (tram, c, z) => portes(tram, c).reduce((b, v) => abs(v - z) < abs(b - z) ? v : b);
export const entree = (tram, cote, z) => [[-cote * 1.85, z], [-cote * 1.3, z], [-cote * .62, z], [tram ? -cote * .25 : axe(0, z) * .5 - .2, z]]; // cote : 1 si le quai est à droite (x < 0)
export const sortie = (tram, cote, q, z) => { const x = axe(tram, q.z); return [...(abs(q.x - x) > .22 && abs(q.z - z) > .3 ? [[x, q.z]] : []), ...(abs(q.z - z) > .3 ? [[axe(tram, z), z]] : []), [-cote * .62, z], [-cote * 1.3, z], [-cote * 2.0, z]]; };
// Suit une liste de points ; renvoie la distance parcourue, 0 une fois au bout
export function suit(q, P, d) { let f = 0; while (P.length && d > 1e-6) { const dx = P[0][0] - q.x, dz = P[0][1] - q.z, l = Math.hypot(dx, dz), m = Math.min(l, d); if (l > 1e-4) { q.x += dx / l * m; q.z += dz / l * m; q.va = Math.atan2(dx, dz); } f += m; d -= m; if (l - m < 1e-3) P.shift(); } return f; }
// --- Caméra derrière lui : elle reste entre les parois, sous le plafond et les barres, hors des sièges et des gens
const HAUT = x => 2.36 - .30 * cl(1 - (abs(abs(x) - .42) - .10) / .10, 0, 1); // les mains courantes pendent à 2,24
export const E = { b: 0, d: 0, cle: '' };
export function camera({ tram, tete, q, haut, cap, pit, recul, gens = [], dt = 1, cle = '' }) { // gens : [x, z, sommet du crâne] ; cap : regard, repère de la caisse
  if (cle !== E.cle) { E.cle = cle; E.b = 0; E.d = 0; dt = 1; } const w = tram ? 1.03 : 1.07, [za, zb] = tram ? [-4.38, 4.38] : [-5.7, 5.1], bas = sol(tram) + .45, H = [q.x, haut, q.z];
  const pose = b => { const a = cap + b, c = Math.cos(pit), ox = -Math.sin(a), oz = -Math.cos(a), ep = .26; let r = null, br = 0; for (let k = recul; k > .3; k -= .1) {
    let x = cl(H[0] + ox * c * k - Math.cos(a) * ep, -w, w), z = cl(H[2] + oz * c * k + Math.sin(a) * ep, za, zb); if (tete) { const la = z > CLOISON, ici = H[2] > CLOISON; if (la !== ici && abs(H[0] + (x - H[0]) * (CLOISON - H[2]) / (z - H[2])) > .26 || abs(z - CLOISON) < .2 && abs(x) > .26) z = ici ? Math.max(z, CLOISON + .2) : Math.min(z, CLOISON - .2); }
    const y = cl(haut + .16 + Math.sin(pit) * k, bas, HAUT(x)); if (gens.some(g => y < g[2] + .14 && Math.hypot(g[0] - x, g[1] - z) < .42)) continue; if (y < 1.62 && !vide(tram, x, z, y)) continue;
    const d = Math.hypot(x - H[0], z - H[2]), v = Math.min(d, 1.9) - (gens.some(g => entre(H, x, z, g)) ? .5 : 0); if (v > br) { br = v; r = [x, y, z]; } if (v > recul * .8 || v > 1.7) break; } return r && { r, v: br }; };
  let m = null, mb = 0, mv = -1e9; for (const b of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6]) { const p = pose(b); if (!p) continue; const v = Math.min(1.35, p.v) * 1.3 - abs(b) * .55 - .30 * abs(b - E.b); if (v > mv) { mv = v; m = p; mb = b; } }
  E.b += (mb - E.b) * Math.min(1, dt * 3.5); const p = (abs(mb - E.b) > .02 ? pose(E.b) : m) || m; if (!p) return null; const a = cap + E.b; let [x, y, z] = p.r; const D = Math.hypot(x - H[0], z - H[2]); E.d = E.d && D > E.d ? Math.min(D, E.d + dt * 1.6) : D; if (E.d < D - .02) { const k = E.d / D, X = H[0] + (x - H[0]) * k, Z = H[2] + (z - H[2]) * k; if (!gens.some(g => Math.hypot(g[0] - X, g[1] - Z) < .42 && y < g[2] + .14)) { x = X; z = Z; } else E.d = D; }
  return { p: [x, y, z], v: [H[0] + Math.sin(a) * 1.6, haut + .02 - Math.sin(pit) * 1.6, H[2] + Math.cos(a) * 1.6], d: Math.hypot(x - H[0], z - H[2]) };
}
const vide = (tram, x, z, y) => !(tram ? FIXE.tram : FIXE.bus).some(o => o[1] - o[0] > .1 && x > o[0] - .14 && x < o[1] + .14 && z > o[2] - .14 && z < o[3] + .14), entre = (H, x, z, g) => { const dx = x - H[0], dz = z - H[2], l = Math.hypot(dx, dz) || 1, u = ((g[0] - H[0]) * dx + (g[1] - H[2]) * dz) / l, v = abs((g[0] - H[0]) * dz - (g[1] - H[2]) * dx) / l; return g[2] > 1.95 && u > .25 && u < l && v < .24; }; // quelqu'un debout, entre l'objectif et lui
// Appareil photo à bord : l'objectif peut-il se trouver là ? Il va partout entre les parois, au-dessus des sièges et hors des gens. gens : [x, z, sommet du crâne]
export const objectif = (tram, tete, x, y, z, gens) => abs(x) < (tram ? 1.04 : 1.08) && (tram ? abs(z) < 4.38 : z > -5.7 && z < 5.1) && y > sol(tram) + .14 && y < HAUT(x) + .02 && !(tete && (z > 3.86 && y < 1.32 || abs(z - CLOISON) < .16 && abs(x) > .28)) && !(tram ? FIXE.tram : FIXE.bus).some(o => (o[1] - o[0] < .1 || y < (tram ? 1.52 : 1.66)) && x > o[0] - .12 && x < o[1] + .12 && z > o[2] - .12 && z < o[3] + .12) && !gens.some(g => y < g[2] + .10 && Math.hypot(g[0] - x, g[1] - z) < .36);
