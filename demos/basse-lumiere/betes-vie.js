// Basse-Lumière — la vie des animaux : comment ils avancent, s'arrêtent, se reposent et regardent. Calcul pur, commun à la ville (animaux.js) et à la campagne (troupeaux.js).
// Un animal avance toujours dans le sens de son corps et tourne en marchant : il ne glisse jamais de côté. Ses pattes suivent la distance vraiment parcourue.
import { allure } from './betes-os.js';
const { sin, cos, abs, min, max, hypot, atan2, PI, exp, floor } = Math, TAU = PI * 2;
export const cl = (v, a, b) => v < a ? a : v > b ? b : v, h1 = v => { v = sin(v * 12.9898) * 43758.5453; return v - floor(v); }, ecart = (a, b) => ((b - a + PI) % TAU + TAU) % TAU - PI;

// Vitesse au pas et en fuite (m/s), souplesse du virage (rad/s)
export const VITE = { chien: [1.2, 5.2, 4], chat: [.8, 5.4, 5], rat: [.9, 3, 7], pigeon: [.38, .8, 6], canard: [.32, .9, 1.6], lumia: [.35, 1.1, 1], quadros: [.5, 1.9, 1.8], hautcol: [.8, 4.2, 2.4], nouk: [.45, 1.7, 3], vitrelin: [.035, .05, .5],
  vache: [.95, 4.2, 1.1], cheval: [1.4, 9, 1.4], mouton: [.85, 4.4, 2], chevre: [.95, 5, 2.4], toufar: [.8, 2.6, .8], arpenteur: [.8, 1.1, .16], brouteciel: [0, 0, 0] };
// Ce qu'il fait à l'arrêt : [chances le jour, la nuit, durée de, à, gestes]
export const GESTES = {
  chien: [[3, 1, 4, 11, { as: 1 }], [3, 1, 2, 5, { br: 1 }], [2, 1, 2, 5, { alerte: 1 }], [1.5, 4, 15, 40, { co: 1 }]], chat: [[3, 3, 5, 14, { as: 1 }], [3, 1, 20, 60, { co: 1, dort: 1 }], [1, 2, 2, 5, { alerte: 1 }], [1, 1, 2, 4, { br: 1 }]],
  rat: [[3, 3, 1, 3, { br: 1 }], [2, 2, 1, 2, { alerte: 1 }]], pigeon: [[5, 0, .6, 1.8, { br: 1 }], [3, 5, .5, 2.5, {}]], canard: [[4, 1, 3, 9, {}], [2, 0, 2, 4, { br: 1 }]], lumia: [[1, 1, 3, 8, {}]], vitrelin: [[1, 1, 3, 12, {}]], nouk: [[3, 3, 2, 6, {}], [2, 1, 3, 6, { alerte: 1 }]],
  quadros: [[4, 1, 5, 12, { br: 1 }], [2, 6, 15, 40, { co: 1, dort: 1 }], [2, 1, 3, 7, { alerte: 1 }]], hautcol: [[4, 1, 4, 10, { br: 1 }], [1.6, 0, 5, 9, { roue: 1 }], [2.5, 3, 3, 8, { alerte: .6 }]],
  vache: [[7, 1, 10, 32, { br: 1 }], [2.2, 5, 40, 120, { co: 1, rumine: 1 }], [1.5, 1, 5, 13, { rumine: 1 }], [0, 3, 40, 90, { co: 1, dort: 1 }]], cheval: [[7, 2, 9, 30, { br: 1 }], [2, 4, 8, 20, {}], [1, .5, 2, 5, { alerte: 1 }], [.3, 1, 30, 60, { co: 1 }]],
  mouton: [[7, 1, 6, 22, { br: 1 }], [2, 5, 30, 90, { co: 1, rumine: 1 }], [1.2, .4, 2, 6, { alerte: 1 }], [0, 3, 40, 90, { co: 1, dort: 1 }]], chevre: [[6, 1, 5, 18, { br: 1 }], [1.6, 5, 25, 70, { co: 1, rumine: 1 }], [2, .6, 3, 8, { alerte: 1 }], [0, 3, 40, 90, { co: 1, dort: 1 }]],
  toufar: [[6, 1, 12, 36, { br: 1 }], [2.5, 6, 50, 130, { co: 1, dort: 1 }], [1.5, 1, 6, 14, {}]], arpenteur: [[1, 1, 4, 9, {}]], brouteciel: [[1, 1, 9, 20, {}]],
};
const RYTHME = { br: 2.4, co: 1.1, as: 1.8, dort: .5, alerte: 4, peur: 4, joie: 3, roue: 1.3, rumine: 2, nage: 3 }, VIF = { pigeon: 4, rat: 3, canard: 1.6, chien: 1.5, chat: 1.5 }, CANAUX = Object.keys(RYTHME);
export const espece = k => k.startsWith('chien') ? 'chien' : k;

// n : un entier propre à l'animal ; toutes ses habitudes en viennent
export function neuf(k, n, x, z, o = {}) { const s = h1(n * 1.37 + .1), q = { k, f: espece(k), n, s, robe: floor(h1(n * 2.71) * 8), taille: .92 + .16 * h1(n * 3.3), eq: k === 'rat' ? 0 : 1, x, y: 0, z, h: h1(n * 5.3) * TAU, ph: h1(n * 7.7), v: 0, ty: 0, tp: 0, rx: 0, ry: 0, tr: 0, G: null, tg: 0, i: 0, but: null, bloc: 0, roue: k === 'hautcol' ? .22 : 0 }; for (const c of CANAUX) q[c] ??= 0; q.temps = s * 90; return Object.assign(q, o); }
export const sort = q => h1(q.n * 3.17 + ++q.i * 1.618); // le tirage suivant de cet animal

// Fait un geste (ou plusieurs) en douceur ; {} : debout, au calme
export function gestes(q, G, dt) { const v = VIF[q.f] || 1; for (const c of CANAUX) { const b = c === 'roue' && q.f === 'hautcol' ? G.roue ?? .22 : G[c] || 0; if (q[c] !== b) { q[c] += (b - q[c]) * (1 - exp(-dt * RYTHME[c] * v)); if (abs(q[c] - b) < .004) q[c] = b; } } }
// Le regard : un point du monde, ou au hasard des bruits
export function regarde(q, dt, p = null, haut = .5) { let a, b; if (p) { const e = ecart(q.h, atan2(p[0] - q.x, p[2] - q.z)); a = abs(e) < 1.9 ? cl(e, -1.15, 1.15) : 0; b = cl(atan2(p[1] - q.y - haut, hypot(p[0] - q.x, p[2] - q.z) + .2), -.4, .7) * (abs(e) < 1.9 ? 1 : 0); } else { q.tr -= dt; if (q.tr < 0) { q.tr = 1.2 + 4 * sort(q); q.rx = (sort(q) - .5) * 1.7; q.ry = (sort(q) - .45) * .4; } a = q.rx; b = q.ry; } const k = 1 - exp(-dt * 3.2); q.ty += (a - q.ty) * k; q.tp += (b - q.tp) * k; }
// À l'arrêt : il choisit une occupation, la tient, puis une autre. Rend vrai quand elle est finie
export function repos(q, dt, nuit = false) { ralentit(q, dt); let fini = false; q.tg -= dt; if (!q.G || q.tg < 0) { fini = !!q.G; const L = GESTES[q.f], c = nuit ? 1 : 0; let s = 0; for (const g of L) s += g[c]; s *= sort(q); let g = L[0]; for (const e of L) if (e[c] && (s -= e[c]) <= 0) { g = e; break; } q.G = g[4]; q.tg = g[2] + (g[3] - g[2]) * sort(q); } gestes(q, q.G, dt); return fini; }
export const ralentit = (q, dt) => { if (q.v) { const a = VITE[q.f][0] * 2.4 * dt; q.v = q.v > a ? q.v - a : 0; marche(q, dt); } };
let ESP = null; export const especes = E => { ESP = E; };
function marche(q, dt) { const E = ESP?.[q.k]; q.x += sin(q.h) * q.v * dt; q.z += cos(q.h) * q.v * dt; if (E) { const T = q.taille, [L] = allure(E, q.v / T); q.ph = (q.ph + q.v * dt / (L * T)) % 1; } }

// Va vers (x, z) : v, la vitesse voulue ; arrive : à quelle distance il ralentit (0 : il ne s'arrête pas). Rend la distance qui reste
export function avance(q, x, z, v, dt, { arrive = .5, vif = 1, freine = 1 } = {}) {
  gestes(q, { peur: q.effroi ? 1 : 0, alerte: v > VITE[q.f][0] * 1.6 ? .6 : 0, nage: q.eau ? 1 : 0, joie: q.gai || 0 }, dt); const dx = x - q.x, dz = z - q.z, d = hypot(dx, dz), e = d > .02 ? ecart(q.h, atan2(dx, dz)) : 0, leve = 1 - cl((max(q.co, q.as) - .12) * 3, 0, 1); // il se relève d'abord
  const vt = v * leve * freine * max(.10, cos(min(abs(e), 1.5))) * (arrive ? cl(d / arrive, .16, 1) : 1), a = VITE[q.f][0] * 2.2 * vif * (vt > VITE[q.f][0] * 1.3 ? 2.2 : 1); q.v += cl(vt - q.v, -a * 1.6 * dt, a * dt); if (leve > .5) q.h += cl(e, -1, 1) * min(1, VITE[q.f][2] * vif * dt * (.45 + min(1, q.v / VITE[q.f][0])) / max(.3, min(1, abs(e))));
  if (q.h > PI) q.h -= TAU; else if (q.h < -PI) q.h += TAU; const k = 1 - exp(-dt * 3); q.ty += (cl(e * .8, -.8, .8) - q.ty) * k; q.tp += (0 - q.tp) * k; marche(q, dt); return d;
}
