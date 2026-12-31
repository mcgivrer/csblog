// Basse-Lumière — la zone de fret dans la simulation : l'horaire des cycles, la tour qui partage le ciel avec les passagers, les camions et la citerne pris dans le trafic, et ce que contient chaque conteneur. Méthodes ajoutées à Sim, sans rendu.
// Le travail des engins est écrit dans fret-cycle.js. Ici, on lui donne ce qu'il attend : une autorisation, ou un camion arrivé au quai.
import { E, REF } from './ville.js';
import { LANES, LEN, axles } from './sim.js';
import { PLAN, VOL, VILLES, CARGO, port, dureeVa, dureeRoule, hasard } from './spaceport.js';
import { cycle, chemin } from './fret-cycle.js';
import { FZ0, FZC } from './fret.js';
import { V0, ROLES, AVANCE, aPied, montee } from './fret-equipe.js';
const { abs, min, max, hypot, atan2, sqrt, floor, round, PI } = Math, SPM = 2, AV = 3.36, AR = 2.5, QUAI = { camion: 1.28, citerne: 2.55 };
export { FZ0 }; export const HEURES = [420, 800], TARD = 950, AVCAM = 150, CUVES = 48; // débuts de cycle, en minutes du jour : un cycle dure six à sept heures, la zone se repose la nuit ; aucun ne commence après TARD, le Toucan vole de jour ; le premier camion part AVCAM secondes avant ; tonnes d'hydrogène que tiennent les quatre cuves
// Ce que transporte chaque armateur : contenu, qui en a besoin, ce que cela apporte, poids en tonnes. Les textes sont des phrases entières, pour les quatre langues
const usine = (...f) => b => b.type === 4 && f.includes(b.fil), boutique = (...s) => b => b.type === 2 && s.includes(b.sub);
export const CONTENU = [
  [['Colis des particuliers', usine('log'), 'stock', 420, 7], ['Médicaments et pansements', b => b.sub === 'hopital' || b.sub === 'clinic', 'stock', 90, 4], ['Meubles à monter', usine('log'), 'stock', 300, 9]],
  [['Pièces de moteurs de navettes', usine('meca'), 'raw', 520, 14], ['Outillage', usine('meca'), 'raw', 460, 12]],
  [['Rouleaux de tissu', usine('textile'), 'raw', 520, 11], ['Vêtements d\'hiver', boutique('mode'), 'stock', 140, 5]],
  [['Puces et circuits', usine('elec'), 'raw', 520, 6], ['Écrans et câbles', usine('elec'), 'raw', 480, 8]],
  [['Légumes des serres orbitales', boutique('epicerie'), 'stock', 460, 9], ['Semences et bouillons de culture', usine('alim'), 'raw', 560, 10]],
  [['Minerai de fer', usine('meca', 'recyc'), 'raw', 600, 22], ['Lingots d\'aluminium', usine('meca'), 'raw', 560, 20]],
  [['Farine et céréales', usine('alim'), 'raw', 640, 18], ['Riz et légumes secs', boutique('epicerie'), 'stock', 440, 15]],
  [['Poutrelles d\'acier', usine('meca'), 'raw', 560, 24], ['Ferraille triée', usine('recyc'), 'raw', 640, 21]]];
const CY = new WeakMap(), VOIES = new Map(); // le cycle calculé ne s'enregistre pas avec la partie : on le refait
// Le trajet d'un véhicule de la ville dans la zone, de la voie de la rue de ceinture à la même voie. z : hauteur de son arrêt au quai
function voie(R, genre, zq) {
  const P = R.fret.plan, cle = R.cote + ',' + R.axe + genre + zq; let q = VOIES.get(cle); if (q) return q; const V = P.voies[genre], xe = V[1][0], xs = V[V.length - 2][0], rue = V[0][1], K = chemin([[xe - 8, rue], [xe, rue, 7.5], ...V.slice(2, -2), [xs, rue, 7.5], [xs + 8, rue]]), xq = genre === 'camion' ? P.quaiCamion : P.quaiCiterne;
  let quai = 0, d = 1e9, sortie = 0, garde = 0; for (let s = 0; s < K.L; s += .05) { const [x, z] = K.sur(s), e = hypot(x - xq, z - zq); if (e < d) { d = e; quai = s; } if (abs(x - xs) < .1 && z > -14.5) sortie = s; if (abs(x - xe) < .1 && z < 172) garde = s; } VOIES.set(cle, q = { K, quai, sortie, garde }); return q;
}
export const SIM_FRET = {
  repereFret() { return this.portB ? port(this.city.seed) : null; },
  initFret() { // nouvelle ville, ou partie enregistrée avant la zone de fret
    const R = this.repereFret(); if (!R) return; if (this.rots?.some(r => r.s >= CARGO)) this.rots = this.rots.filter(r => r.s < CARGO); this.fz = { n: 0, on: 0, t0: 0, ev: {}, lots: {}, cam: [], k: 0, h2: 30, j: this.jourFret(), id: 0, av: 0, fait: [] };
    const F = this.fz, m = this.t / SPM; F.k = floor(m / 1440) * HEURES.length; while (this.debutFret(F.k) < this.t - 300) F.k++; F.lots.P = this.lotFret(R, 'P'); // le cycle en cours commence tout de suite s'il vient de sonner
  },
  jourFret: () => ({ boites: 0, tonnes: 0, livres: 0, h2: 0 }),
  debutFret: k => (floor(k / HEURES.length) * 1440 + HEURES[k % HEURES.length]) * SPM,
  // Un conteneur : armateur, contenu, ville d'origine, destinataire. On choisit celui à qui cela manque le plus
  lotFret(R, id) {
    const s = this.city.seed, n = this.fz.n, h = k => hasard(s, n, id.charCodeAt(0), k), pris = new Set(Object.values(this.fz.lots).map(l => l.b)), B = this.city.B; for (let e = 0; e < 12; e++) { const a = h(e) * CONTENU.length | 0, C = CONTENU[a], q = h(e + 40) * C.length | 0, [, ok, champ, u, kg] = C[q], L = B.filter(b => ok(b) && !b.al && !pris.has(b.id)); if (!L.length) continue; const b = L.reduce((p, q) => q[champ] < p[champ] ? q : p); return { a, q, v: h(e + 80) * VILLES.length | 0, b: b.id, kg: round(kg * (.75 + .5 * h(e + 120)) * 10) / 10 }; }
    const b = B.find(b => b.type === 4) || this.portB; return { a: 0, q: 0, v: 0, b: b.id, kg: 7 };
  },
  cycleFret() { const F = this.fz, R = this.repereFret(), cle = JSON.stringify(F.ev); let q = CY.get(this); if (!q || q.cle !== cle || q.n !== F.n) CY.set(this, q = { cle, n: F.n, c: cycle({ miroir: R.fret.miroir, ev: F.ev }) }); return q.c; },
  // --- La tour : une seule navette de fret en l'air, et jamais trop près d'un vol de passagers qui passe au même moment
  cielFret(s, d) {
    if (!this.calme()) return false; const X = PLAN.postes[s].x, t = this.t; for (const r of this.rots) { if (r.ph > 5 || abs((r.s < 4 ? PLAN.h1.x : PLAN.postes[r.s].x) - X) > 28) continue; if (r.ph === 1 || r.ph === 5) return false; const va = r.ha * SPM + r.ra - dureeVa(r.s) - t; if (!r.ph && va < d + 4 && va > -400) return false; const fin = r.s < 4 ? r.ph === 4 ? r.t0 + dureeRoule(r.s) - t : r.ph === 3 || r.ph === 2 ? this.departDe(r) + dureeRoule(r.s) - t : 1e9 : r.ph === 3 ? this.departDe(r) - t : 1e9; if (fin < d + 4) return false; } return true;
  },
  fretEnVol(s) { // un vol de passagers va passer : une navette de fret est-elle en l'air tout près ?
    const F = this.fz; if (!F?.on) return false; const t = this.t - F.t0, x = s < 4 ? PLAN.h1.x : PLAN.postes[s].x; return ['toucan', 'heron', 'petrel'].some((n, i) => { if (abs(PLAN.postes[CARGO + i].x - x) > 28) return false; const a = F.ev['va-' + n], b = F.ev['part-' + n]; return a !== undefined && t < a + VOL.pose || b !== undefined && t < b + VOL.monte; });
  },
  // --- À chaque pas
  stepFret(dt) {
    if (!this.portB || this.t < (this.fzT || 0)) return; this.fzT = this.t + .4; if (!this.fz) this.initFret(); const F = this.fz, R = this.repereFret(); if (!F || !R?.fret?.entre) return; const t = this.t, jour = floor(t / SPM / 1440 - .25); if (F.jo !== jour) { F.jo = jour; F.j = this.jourFret(); } this.camionsFret();
    const d = this.debutFret(F.k); if (!F.av && t > d - AVCAM && t < d + 90 * SPM && t / SPM % 1440 < TARD && this.calme() && (!F.on || F.ev['part-petrel'] !== undefined)) { F.av = 1; this.envoieFret(1); return; } // le premier camion du cycle suivant
    if (!F.on) { if (t < d) return; if (t / SPM % 1440 > TARD || t > d + 150 * SPM) { F.k++; F.av = 0; return; } if (t < d + 150 && !this.equipeFret() || !this.calme()) return; F.k++; F.n++; F.on = 1; F.t0 = t; F.ev = { debut: 0 }; for (const id of 'ABCD') { delete F.lots[id]; F.lots[id] = this.lotFret(R, id); } if (!F.av) this.envoieFret(1); this.envoieFret(0); F.av = 0; F.cam.forEach(q => q.av = 0); return; }
    const c = this.cycleFret(), u = t - F.t0; for (const [k, a] of Object.entries(c.attente)) { const m = /^(va|part)-(toucan|heron|petrel)$/.exec(k); if (!m || u < a) continue; const s = CARGO + ['toucan', 'heron', 'petrel'].indexOf(m[2]), va = m[1] === 'va'; if (!this.cielFret(s, va ? VOL.pose : 45)) continue; F.ev[k] = u; if (k === 'va-toucan') this.envoieFret(1); if (k === 'part-toucan') this.envoieFret(1); if (k === 'part-heron') this.envoieFret(1); if (k === 'part-petrel') { const q = min(CUVES - F.h2, 12); F.h2 += q; F.j.h2 += q; } if (va && m[2] !== 'petrel') for (const id of m[2] === 'toucan' ? 'A' : 'BCD') { F.j.boites++; F.j.tonnes += F.lots[id].kg; } return; }
    if (u > c.fini + 2 && !F.cam.some(q => q.e !== 'livre' && !q.av)) { F.on = 0; F.fait = []; F.lots = { P: F.lots.C }; F.ev = {}; }
  },
  // --- L'équipe : ils viennent à pied avant le cycle, montent à leur poste, et rentrent quand leur engin a fini
  tachesFret() { const F = this.fz, R = this.portB && this.repereFret(); if (!F || !R?.fret?.entre) return []; const P = R.fret.plan, veut = F.on || this.t > this.debutFret(F.k) - AVANCE, c = F.on ? this.cycleFret() : null; if (!veut) return []; return ROLES.map((r, i) => ({ k: 'F' + r, P: aPied(P, V0 + i), h: 0, v: V0 + i, r })).filter(q => !c || !(c.finis.get(q.r) < this.t - F.t0 - 3)); },
  auPosteFret(v) { const F = this.fz, r = ROLES[v - V0]; if (!F?.on || v - V0 > 2) return true; const c = this.cycleFret(), u = this.t - F.t0, p = c.pistes.find(p => p.id === r), a = p.M[0]?.a ?? 1e9, T = montee(this.repereFret().fret.plan, v).T; return u < Math.min(a, p.debut ?? 1e9) - T - 2 || c.finis.get(r) < u - 2; }, // l'engin est-il rangé, à l'arrêt pour assez longtemps ?
  equipeFret() { const P = this.repereFret().fret.plan; return [0, 1, 2].every(i => [...this.pis.values()].some(q => q.v === V0 + i && q.tm && this.t - q.tm > montee(P, V0 + i).T)); },
  camionGene(ou, m) { for (const k of this.cars) if (k.fz) { const R = this.repereFret(), [x, z] = R.local(k.x, k.z), [p0, p1] = ou(0); if (abs(x - p0) > 26 || abs(z - p1) > 26) continue; const [x1, z1] = R.local(k.x + Math.sin(k.h), k.z + Math.cos(k.h)), fx = x1 - x, fz = z1 - z; for (let s = 0; s < 4; s += .4) { const [a, b] = ou(s), d = k.v * s, rx = a - x - fx * d, rz = b - z - fz * d; if (abs(rx * fx + rz * fz) < LEN[1] / 2 + 1 + m && abs(rx * fz - rz * fx) < 1.7 + m) return true; } } return false; }, // un camion sera-t-il là où je serai ?
  // --- Les véhicules de la ville : ils partent d'un entrepôt, roulent dans le trafic et entrent par la rue de ceinture
  envoieFret(boite) {
    const F = this.fz, B = this.city.B, D = this.portB.door, L = B.filter(b => b.type === 4 && b.gar?.seg !== undefined && !b.al).sort((p, q) => abs(p.door.x - D.x) + abs(p.door.z - D.z) + (p.fil === 'log' ? 0 : 300) - abs(q.door.x - D.x) - abs(q.door.z - D.z) - (q.fil === 'log' ? 0 : 300)), b = L[F.id % min(3, L.length)]; if (!b) return; const id = (boite ? FZ0 : FZC) + F.id++ % 9e4; F.cam.push({ id, c: boite, e: 'garage', g: b.id, t: this.t, av: F.av });
  },
  camionsFret() {
    const F = this.fz, R = this.repereFret().fret; for (const q of F.cam) { const k = q.e === 'garage' ? null : this.cars.find(k => k.id === q.id);
      if (q.e === 'garage') { const b = this.city.B[q.g], c = this.out(b, -1, { ...R.entre, g: this.portB, fz: 1 }, 1, q.id); if (c) { c.base = b; c.job = { k: 'fret', c: q.c }; c.tour = []; q.e = 'va'; } else if (this.t - q.t > 120) { const L = this.city.B.filter(b => b.type === 4 && b.gar?.seg !== undefined); q.g = L[this.R() * L.length | 0].id; q.t = this.t; } }
      else if (!k) { q.fini = 1; if (q.e === 'va' || q.e === 'zone' && !q.lot) this.envoieFret(q.c); } } // pris ou détruit avant d'avoir chargé : un autre part
    if (F.cam.some(q => q.fini)) F.cam = F.cam.filter(q => !q.fini);
  },
  // Il quitte la voie : à partir d'ici il suit la route de la zone
  fretEntre(k) { const q = this.fz.cam.find(q => q.id === k.id); k.fz = { s: max(0, k.p - k.to.p), g: k.job.c ? 'camion' : 'citerne', e: 0, i: 0 }; k.ph = null; k.wait = 0; if (q) q.e = 'zone'; },
  fretVoie(k) { const R = this.repereFret(), P = R.fret.plan, sg = P.miroir ? -1 : 1, z = k.fz.g === 'camion' ? (k.fz.i % 2 ? 226 : 219.5) + sg * QUAI.camion : P.zr + sg * QUAI.citerne; return voie(R, k.fz.g, z); },
  fretStep(k, dt) {
    const f = k.fz, F = this.fz, R = this.repereFret(), len = LEN[1], camion = f.g === 'camion'; if (!f.i && camion && k.fz.s > 60) { const L = new Set(F.fait); for (const o of this.cars) if (o !== k && o.fz?.i) L.add(o.fz.i); f.i = [1, 2, 3, 4].find(i => !L.has(i)); } // le premier entré charge le premier conteneur ; celui du cycle suivant attend son tour sur la route
    const W = this.fretVoie(k), K = W.K, s = f.s, [px, pz] = K.sur(s); let but = f.e === 0 ? camion && !f.i ? s > 60 ? max(s, 70) : 1e9 : W.quai : f.e === 1 ? s : f.e < 3 ? W.sortie : 1e9, vm = pz > 176 ? 4.6 : pz > 160 ? 3.6 : pz > -18 ? 8 : 4; for (let d = 0; d < 9; d += 1.5) { const c = abs(K.k(s + d)); if (c) vm = min(vm, sqrt(1.5 / c + d * 2.2)); } let gap = but - s;
    // les autres véhicules de la zone : celui qui est devant, ou qui arrivera le premier au bout, passe d'abord
    for (const o of this.cars) if (o !== k && o.fz) { const V = this.fretVoie(o), avant = o.fz.g === f.g ? o.fz.s > s : s < W.garde && o.fz.s < V.garde ? o.fz.s > s : V.K.L - o.fz.s < K.L - s; if (!avant) continue; if (o.fz.g === f.g) { gap = min(gap, o.fz.s - s - len - 2.2); continue; } const dx = o.x, dz = o.z, [ox, oz] = R.local(dx, dz); if (hypot(ox - px, oz - pz) > 34) continue; for (let d = 2; d < 26; d += 1.5) { const [x, z] = K.sur(s + d); if (hypot(x - ox, z - oz) < 5.4) { gap = min(gap, d - 7); break; } } }
    if (abs(k.x - this.me.x) + abs(k.z - this.me.z) < 190) { const sn = Math.sin(k.h), cs = Math.cos(k.h), voit = (x, z, c) => { const rx = x - k.x, rz = z - k.z, a = rx * sn + rz * cs, l = abs(rx * cs - rz * sn); if (a > len / 2 - .4 && a < len / 2 + 11 && l < 1.9) { gap = min(gap, a - len / 2 - 1.6); if (a < len / 2 + 2.5) k.wait += dt; } else if (c >= 0 && abs(a) < len / 2 + 1 && l < 2.1) this.halt[c] = this.t + .4; }; for (const c of this.walkers) if (!(this.leg[c] === 5 && this.rt?.get(c)?.y > 2)) voit(this.x[c], this.z[c], c); if (this.me.on) voit(this.me.x, this.me.z, -1); for (const o of this.obs) voit(o[0], o[1], -1); }
    k.v = max(0, min(k.v + 1.5 * dt, vm, sqrt(2 * 1.3 * max(0, gap)))); if (gap < .02) k.v = 0; else if (gap < .5) k.v = min(k.v, max(.12, gap * 1.2)); const ds = min(k.v * dt, max(0, gap)); f.s += ds; k.odo += ds; this.fretPose(k, K, ds);
    if (!f.off && f.s > 17 && f.e < 3) { const l = this.lane(k), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); f.off = 1; } // l'arrière a quitté la rue
    if (f.e === 0 && but < 1e8 && (f.i || !camion) && but - f.s < .03) { f.e = 1; k.v = 0; f.t = this.t; const u = this.t - F.t0; if (F.on) F.ev[camion ? 'camion-' + f.i : 'citerne'] = u + (camion ? 1 : .5); }
    if (f.e === 1) { k.v = 0; const nom = camion ? 'camion-' + f.i : 'citerne'; if (!F.on) { if (!F.av) { f.e = 2; this.fretRentre(k); } return; } if (F.ev[nom] === undefined) { F.ev[nom] = this.t - F.t0 + (camion ? 1 : .5); return; } const c = this.cycleFret(), J = c.J[camion ? 'camion-charge-' + f.i : 'citerne-pleine']; if (J === undefined || this.t - F.t0 < J + 1.2) return; f.e = 2; this.fretCharge(k, c); }
    if (f.e === 2 && W.sortie - f.s < .06) { // au bord de la rue : il attend un trou dans la circulation
      const { seg, p } = R.fret.sort, l = this.seg[seg * 2 + 1], i = this.slot(l, p, len, 4, 2.5), q = l[i]; if (i < 0 || this.mord(seg, p, len) || q && p - q.p < len + q.v * 1.7 + 2) return; k.seg = seg; k.lane = 1; k.lat = LANES[1]; k.p = p; k.from = -1; k.go = false; k.skip = false; l.splice(i, 0, k); f.e = 3; f.off = 0; }
    if (f.e === 3 && f.s >= K.L - .01) { k.fz = undefined; k.wait = 0; const l = axles(1, k.id)[2]; k.rx = k.x - Math.sin(k.h) * l; k.rz = k.z - Math.cos(k.h) * l; }
  },
  fretPose(k, K, ds) { // l'avant et l'arrière suivent tous les deux la route
    const R = this.repereFret(), s = k.fz.s, A = K.sur(s + AV), B = K.sur(s - AR), l = hypot(A[0] - B[0], A[1] - B[1]) || 1, fx = (A[0] - B[0]) / l, fz = (A[1] - B[1]) / l, [x, z] = R.monde(B[0] + fx * AR, B[1] + fz * AR), [x1, z1] = R.monde(B[0] + fx * (AR + 1), B[1] + fz * (AR + 1)), h0 = k.h; k.h = atan2(x1 - x, z1 - z); k.x = x; k.z = z; k.y = 0; if (ds > 1e-4 && h0 !== undefined) { let d = k.h - h0; d -= round(d / 2 / PI) * 2 * PI; const st = max(-.7, min(.7, -Math.atan((AV + AR) * d / ds))); k.sa += (st - (k.sa || 0)) * min(1, ds * .9); }
  },
  fretCharge(k, c) { // chargé : il connaît maintenant son destinataire
    const F = this.fz, q = F.cam.find(q => q.id === k.id), f = k.fz, id = f.g === 'camion' ? 'PABD'[f.i - 1] : null, lot = id && F.lots[id]; if (lot) { F.fait.push(f.i); const b = c.boites.find(b => b.id === id), m = b.ev.at(-1).L, cap = atan2(-m[2], m[0]), R = this.repereFret(), d = cap + R.cap + PI - k.h; k.bx = { a: lot.a, r: round(d / PI) & 1, lot }; const B = this.city.B[lot.b], [, , champ, u] = CONTENU[lot.a][lot.q]; k.job = { door: B.door, b: B, n: u * max(.7, this.pop / REF), k: champ, fret: 1, lot }; }
    else { const L = this.city.B.filter(b => (b.sub === 'hopital' || b.sub === 'caserne' || b === this.depot) && !b.al), B = L[F.n % L.length] || this.depot, n = min(F.h2, 3.2 + 1.6 * this.R()); F.h2 -= n; k.job = { door: B.door, b: B, n: round(n * 10) / 10, k: 'h2', fret: 1 }; } k.tour = [{ door: this.dock(k.base, 1), g: k.base, k: 'home' }]; k.to = k.job.door; if (q) { q.e = 'livre'; q.lot = lot ? 1 : 2; }
  },
  fretRentre(k) { const q = this.fz.cam.find(q => q.id === k.id); k.tour = []; k.job = { door: this.dock(k.base, 1), g: k.base, k: 'home' }; k.to = k.job.door; if (q) { q.e = 'livre'; q.lot = 1; } }, // cycle annulé, par l'orage ou par le retard : il repart à vide
  livreFret(j) { if (j.k === 'h2') j.b.h2 = (j.b.h2 || 0) + j.n; else if (this.fz) this.fz.j.livres++; }, // le conteneur vidé rentre avec le camion
  secoursH2(base) { const F = this.fz; if (!F || !this.powOut || F.h2 < .2) return 0; F.h2 -= .05; return base * .07; }, // pendant une avarie du réseau, les piles à hydrogène du port aident la ville
  // --- Ce que la page reçoit, et les fiches
  etatFret(pres) { const F = this.fz; if (!F) return undefined; const nom = l => l && { a: l.a, q: l.q, v: l.v, b: this.city.B[l.b].name, kg: l.kg }, ch = []; for (const k of this.cars) if (k.bx) ch.push(k.id, k.bx.a, k.bx.r); ch.push(...F.pris || []); return { on: F.on, t0: F.t0, n: F.n, ev: F.on ? F.ev : null, fait: F.fait || [], ch, h2: F.h2, lots: pres ? Object.fromEntries(Object.entries(F.lots).map(([k, l]) => [k, nom(l)])) : Object.fromEntries(Object.entries(F.lots).map(([k, l]) => [k, { a: l.a }])), j: F.j, suite: this.debutFret(F.k) }; },
  ficheFret() { // pour le panneau du port : le cycle en cours ou le prochain
    const F = this.fz; if (!F || !this.repereFret()?.fret?.entre) return null; const t = this.t - F.t0, B = this.city.B, dit = (n, a, id, lots) => { const va = F.ev['va-' + id], p = F.ev['part-' + id]; return { n, a, e: !F.on || va === undefined ? 0 : t < va + VOL.pose ? 1 : p === undefined ? 2 : 3, lots: F.on ? lots.map(k => { const l = F.lots[k]; return { a: l.a, q: CONTENU[l.a][l.q][0], v: l.v, b: B[l.b].name, kg: l.kg }; }) : [] }; };
    return { on: F.on, h: (F.on ? this.debutFret(F.k - 1) : this.debutFret(F.k)) / SPM, orage: !this.calme(), L: [dit('Toucan', 'F1', 'toucan', ['A']), dit('Héron', 'F2', 'heron', ['B', 'C', 'D']), dit('Pétrel', 'C1', 'petrel', [])], h2: round(F.h2), n: F.j.livres };
  },
  quiFret(k) {
    const j = k.job, base = k.base?.name || '', c = k.id >= FZC, T = o => ({ id: k.id, t: c ? 'Camion-citerne' : 'Porte-conteneur', d: '', from: base, ...o }); if (k.fz && k.fz.e < 2) return T(k.fz.e ? { w: c ? 'Fait le plein d\'hydrogène au port' : 'Attend son conteneur sous le portique' } : { w: c ? 'Va faire le plein d\'hydrogène au spaceport' : 'Va chercher un conteneur au spaceport' }); if (j?.k === 'fret') return T({ w: c ? 'Va faire le plein d\'hydrogène au spaceport' : 'Va chercher un conteneur au spaceport' });
    if (j?.fret) return T(c ? { w: `Livre de l'hydrogène à ${j.b.name}`, d: `${j.n} t d'hydrogène liquide` } : { w: `Livre un conteneur à ${j.b.name}`, d: `${CONTENU[j.lot.a][j.lot.q][0]}. Provenance : ${VILLES[j.lot.v]}.` }); return T({ w: c ? 'Rentre au dépôt avec la cuve vide' : 'Rentre au dépôt avec le conteneur vide' });
  },
  portDemenage(n) { // partie enregistrée quand le port était un peu plus loin, avant la route des camions : on le met à jour, chacun est rentré chez lui
    const b = this.portB, B = this.city.B; if (abs(n.x - b.x) + abs(n.z - b.z) < .1) return false; for (const k of ['x', 'z', 'w', 'd', 'block', 'zone', 'name', 'sides', 'door', 'fd', 'gar']) b[k] = n[k]; for (let c = 0; c < this.pop; c++) { const marche = this.st[c] === 1 && this.rt?.has(c) && (this.dest[c] === b.id || this.loc[c] === b.id); if (this.st[c] !== 8 && !marche) continue; if (this.st[c] === 8 && !this.abs.has(c) && !this.rots.some(r => r.px.some(q => q.c === c))) continue; if (marche) { this.rt.delete(c); this.walkers = this.walkers.filter(q => q !== c); } this.st[c] = 0; this.loc[c] = this.home[c]; this.dest[c] = -1; this.but[c] = 0; this.act[c] = 1; this.last[c] = this.t; this.until[c] = this.t + 60 + this.R() * 60; B[this.home[c]].occ++; }
    this.initPort(); this.fz = undefined; return true;
  },
};
