// Basse-Lumière — factions : territoires, trésor, patrouilles, accrochages. Aucun rendu : tourne avec la simulation.
import { N, P, SPM } from './sim.js';
import { VILLE } from './ville.js';
import { POIDS } from './degats.js';
export const FACTIONS = [
  { n: 'Garde de la Couronne', s: 'La Garde', c: '#6fd6ff', rgb: [.30, .78, 1], zone: 0, d: 'L\'armée privée des tours. Elle tient l\'ordre, et l\'ordre lui appartient.' },
  { n: 'Maison Iris', s: 'Iris', c: '#ff5f9e', rgb: [1, .22, .52], zone: 1, d: 'Les clubs, la nuit, les dettes. Tout s\'achète, surtout le silence.' },
  { n: 'Ruche libre', s: 'La Ruche', c: '#8ff07a', rgb: [.42, .95, .34], zone: 2, d: 'Milice de quartier, née un hiver de délestage. Elle nourrit avant de recruter.' },
  { n: 'Syndicat des Forges', s: 'Les Forges', c: '#ff9a3c', rgb: [1, .50, .12], zone: 3, d: 'Ouvriers en armes. Quand ils s\'arrêtent, la ville s\'arrête.' },
  { n: 'Quai Noir', s: 'Le Quai', c: '#b48cff', rgb: [.58, .38, 1], zone: 4, d: 'Contrebandiers du port. Ce qui n\'existe pas passe par eux.' },
];
// Blindés et militaires : numéros réservés à partir de 5 000 000 = modèle x 1 000 000 + faction x 100 000 + série
export const MIL0 = 5e6, MIL = [
  { n: 'LTV-JEEP 220', dit: 'une LTV-JEEP 220', kind: 0, ax: [1, 1.34, 1.3], cost: 30 }, { n: 'VAB-C 6×6', dit: 'un VAB-C 6×6', kind: 1, ax: [1, 1.76, 1.34], cost: 60 }, { n: 'APC-T 880', dit: 'un APC-T 880', kind: 1, ax: [1, 1.77, 1.41], cost: 110 }, { n: 'Char MBT-104', dit: 'un char MBT-104', kind: 1, ax: [1, .01, .01], cost: 220 }, { n: 'Drone X-9', dit: 'un drone X-9', kind: 5, ax: null, cost: 260 },
];
export const milId = (m, f, q) => MIL0 + m * 1e6 + f * 1e5 + q % 1e5, milOf = id => id >= MIL0 && id < MIL0 + 5e6 ? { m: Math.floor((id - MIL0) / 1e6), f: Math.floor((id - MIL0) / 1e5) % 10 } : null;

export class Factions {
  constructor(city, R) {
    this.city = city; this.R = R; const n = N * N; this.inf = new Float32Array(n * 5); this.gold = FACTIONS.map(() => 260); this.out = FACTIONS.map(() => 0); this.lost = FACTIONS.map(() => 0); this.q = 1; this.cd = new Map();
    // quartier général : le plus grand immeuble non résidentiel du fief
    this.hq = FACTIONS.map((_, f) => { const pref = [1, 3, 2, 4, 4][f], L = city.B.filter(b => b.zone === f && b.type !== 0 && !b.sub); return (L.filter(b => b.type === pref).sort((a, b) => b.vol - a.vol)[0] || L.sort((a, b) => b.vol - a.vol)[0]).id; });
    for (let b = 0; b < n; b++) { const x = b % N, z = b / N | 0; let s = 0; for (let f = 0; f < 5; f++) { const h = city.B[this.hq[f]], d = Math.hypot(h.door.bx - x, h.door.bz - z), v = (city.zone[b] === f ? 1 : .12) + .5 * Math.exp(-d * .5); this.inf[b * 5 + f] = v * v; s += v * v; } for (let f = 0; f < 5; f++) this.inf[b * 5 + f] /= s; }
    this.rel = FACTIONS.map((_, a) => FACTIONS.map((_, b) => a === b ? 1 : a === 0 || b === 0 ? -.45 : -.15 + (R() - .5) * .5)); for (let a = 0; a < 5; a++) for (let b = 0; b < a; b++) this.rel[a][b] = this.rel[b][a];
  }
  owner(b) { let k = 0; for (let f = 1; f < 5; f++) if (this.inf[b * 5 + f] > this.inf[b * 5 + k]) k = f; return k; }
  add(b, f, v) { const o = b * 5; if (b < 0 || b >= N * N) return; this.inf[o + f] = Math.max(.01, this.inf[o + f] + v); let s = 0; for (let k = 0; k < 5; k++) s += this.inf[o + k]; for (let k = 0; k < 5; k++) this.inf[o + k] /= s; }
  land() { const c = [0, 0, 0, 0, 0]; for (let b = 0; b < N * N; b++) c[this.owner(b)]++; return c; }
  step(sim) { // toutes les deux secondes simulées
    const R = this.R, land = this.land(), B = this.city.B, n = N * N; this.count = land;
    for (let f = 0; f < 5; f++) this.gold[f] = Math.min(900, this.gold[f] + .10 + land[f] * .022);
    this.hq.forEach((id, f) => this.add(B[id].block, f, .05)); // un quartier général ne tombe pas
    // l'influence se propage de proche en proche ; les coupures et la faim affaiblissent la Garde
    for (let q = 0; q < 10; q++) { const b = R() * n | 0, x = b % N, z = b / N | 0, [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][R() * 4 | 0], X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N) this.add(b, this.owner(Z * N + X), .006); const home = this.city.zone[b]; this.add(b, home, .0035); if (!sim.pow[b]) { this.add(b, 0, -.012); this.add(b, home || 2, .01); } }
    const mine = [[], [], [], [], []]; for (const k of sim.cars) if (k.fac !== undefined && !k.susp) mine[k.fac].push(k); this.out = mine.map(l => l.length);
    for (let f = 0; f < 5; f++) { const cap = Math.ceil((2 + Math.min(5, land[f] / 7 | 0)) * VILLE.blindes); if (mine[f].length < cap && R() < VILLE.patrouilles) this.patrol(sim, f); }
    // accrochages entre patrouilles hostiles
    const all = mine.flat(); for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j]; if (a.fac === b.fac || a.x === undefined || b.x === undefined || this.rel[a.fac][b.fac] > -.2) continue; if (Math.hypot(a.x - b.x, a.z - b.z) > 24) continue; const key = Math.min(a.id, b.id) + '/' + Math.max(a.id, b.id); if (this.cd.get(key) > sim.t) continue; this.cd.set(key, sim.t + 240); if (this.cd.size > 300) this.cd.clear(); this.clash(sim, a, b); }
  }
  patrol(sim, f) {
    const R = this.R, Q = this.city.B[this.hq[f]], H = Q.door, g = this.gold[f], r = R(), m = f === 0 && g > 260 && r < .22 || g > 520 && r < .15 ? 3 : g > 160 && r < .42 ? 2 : g > 90 && r < .66 ? 1 : 0; if (g < MIL[m].cost + 20) return;
    const L = this.city.B.filter(b => { const i = b.block * 5; return this.inf[i + f] > .22 && b.door !== H; }); if (L.length < 3) return; const pts = []; for (let q = 0; q < 3; q++) pts.push(L[R() * L.length | 0]); if (m < 3 && R() < .25 && sim.livraison(f, m, pts)) { this.gold[f] -= MIL[m].cost * .35; return; } const k = sim.out(Q, -1, pts[0].door, MIL[m].kind, milId(m, f, this.q)); if (!k) return;
    this.q++; k.mil = m; k.fac = f; k.base = Q; const J = [...pts.map(b => ({ door: b.door, k: 'pat', bl: b.block })), { door: sim.dock(Q, k.kind), k: 'home' }]; k.job = J[0]; k.tour = J.slice(1); this.gold[f] -= MIL[m].cost * .35;
  }
  clash(sim, a, b) {
    const w = [1, 1.3, 2.4, 4], A = w[a.mil] * (.5 + this.R()), B = w[b.mil] * (.5 + this.R()), W = A >= B ? a : b, L = W === a ? b : a, bl = Math.min(N - 1, Math.max(0, Math.floor(L.z / P))) * N + Math.min(N - 1, Math.max(0, Math.floor(L.x / P))), kill = Math.max(A, B) > Math.min(A, B) * 1.9; this.add(bl, W.fac, .30); this.add(bl, L.fac, -.16); this.rel[a.fac][b.fac] = this.rel[b.fac][a.fac] = Math.max(-1, this.rel[a.fac][b.fac] - .03);
    // les coups manqués finissent dans les façades : un à trois impacts derrière la cible, selon l'arme
    const ti = []; for (const [S, Q] of [[W, L], [L, W]]) if (S.mil > 0 || this.R() < .3) for (let q = 0; q < (S.mil === 3 ? 1 : 2); q++) { const d = Math.hypot(Q.x - S.x, Q.z - S.z) || 1, a = Math.atan2(Q.x - S.x, Q.z - S.z) + (this.R() - .5) * .5, m = sim.mur(S.x, S.z, Math.sin(a), Math.cos(a)); if (!m) continue; const y = Math.min(m.b.h - 1, 2 + this.R() * 9), p = POIDS[S.mil] * (S.mil === 3 ? .45 : 1.4); if (sim.tirer(m.b.id, m.x, y, m.z, m.n, p)) ti.push([m.x, y, m.z, p, S.x, S.z]); }
    sim.emit('clash', { ti, x: L.x, z: L.z, h: L.h, id: L.id, kind: L.kind, kill, f: W.fac, x2: W.x, z2: W.z }); if (kill) sim.emit('news', { m: `Accrochage : ${FACTIONS[W.fac].s} ${kill ? 'détruit' : 'fait reculer'} ${MIL[L.mil].dit} de ${FACTIONS[L.fac].s}` }); if (kill) { this.lost[L.fac]++; const y = L.y || 0; sim.scrap(L); if (y < 3) sim.epave(L.x, L.z, 'un blindé en feu', true); } else { if (!L.ph) { L.to = sim.dock(this.city.B[this.hq[L.fac]], L.kind); L.tour = []; L.job = { door: L.to, k: 'home' }; } }
  }
  state() { const own = new Uint8Array(N * N), str = new Uint8Array(N * N); for (let b = 0; b < N * N; b++) { own[b] = this.owner(b); str[b] = Math.round(this.inf[b * 5 + own[b]] * 100); } return { own, str, land: this.count || this.land(), out: this.out, gold: this.gold.map(Math.round), lost: this.lost, hq: this.hq, rel: this.rel }; }
}
