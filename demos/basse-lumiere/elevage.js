// Basse-Lumière — élevage : fermes autour de la ville, bergers pris parmi les habitants, bêtes, lait, laine, foin, et le drone qui porte la récolte aux usines. Méthodes ajoutées à Sim, sans rendu.
// Les fermes viennent du pays (fermes.js), par le message « fermes » de la page. Sans lui, this.el n'existe pas et rien de ce qui suit n'a lieu.
// Chaque litre et chaque kilo est suivi (this.el.tot) : produit = livré + en réserve + en vol + perdu.
import { N, P, SPM } from './sim.js';
import { E } from './ville.js';
import { port } from './spaceport.js';
import { LOIN } from './spaceport-sim.js';
import { sommet } from './ciel.js';
import { daylight, lambda } from './climate.js';
import { PARC } from './quartiers.js';
import { FD0, LEVEE, aireFerme, usinesFerme } from './drones.js';
const { hypot: hyp, abs, max: ma, min: mi, PI, round, floor } = Math, cl = (v, a, b) => ma(a, mi(b, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// Par jour et par bête : litres en deux traites, kilos de foin quand elle ne broute pas ; kilos d'une toison ; minutes d'une traite et d'une tonte
export const BETES = { vache: { lait: 24, foin: 14, tr: 3 }, chevre: { lait: 3, foin: 2, tr: 2 }, mouton: { lait: .8, foin: 1.8, tr: 1, laine: 4, to: 14 }, brouteciel: { lait: 16, foin: 9, tr: 4 }, toufar: { laine: 9, foin: 11, to: 40 }, cheval: { foin: 10 } };
const AUTRE = { foin: 6 }, sp = k => BETES[k] || AUTRE, JOUR = 2880, H = 120; // un jour et une heure de jeu, en secondes simulées
export const MENE = 120, POUSSE = 12; // le trajet entre l'étable et le pré, en secondes ; jours de jeu que met une toison à pousser
const PAIE = [90, 140, 320], PRIX = { lait: 1.2, laine: 40, foin: .15 }, SOUTE = { lait: 320, laine: 90, foin: 320 }, COUPEE = .04; // salaire par condition ; prix au litre et au kilo ; ce que le drone emporte ; laine qui reste après la tonte
const vide = () => ({ lait: 0, laine: 0, vL: 0, vW: 0, n: 0, pL: 0, pW: 0, foin: 0, achat: 0, mange: 0, tonte: 0, btl: 0, frm: 0, bon: 0, ven: 0, paie: 0, foyer: 0 });
const signe = q => q.id + ':' + q.betes.map(b => b.join('x')).join('+');
export const ELEVAGE = {
  // --- Les fermes que la page a trouvées dans le pays. Mêmes numéros, mêmes bêtes : la ferme garde son état ; sinon elle repart de zéro
  fermes(L) {
    L = (Array.isArray(L) ? L : []).filter(q => q && q.pad?.length === 3 && q.betes?.some(b => b[1] > 0)); const V = new Map((this.el?.F || []).map(f => [f.sig, f])); if (!L.length && !this.el) return;
    const X = this.el ||= { F: [], G: new Map(), drn: [], j: vide(), h: null, tot: { lait: 0, laine: 0, vL: 0, vW: 0, pL: 0, pW: 0 }, dit: {}, U: null }, neuf = []; X.F = L.map(q => { const f = V.get(signe(q)); if (!f) { const n = this.nouvelleFerme(q); neuf.push(n); return n; } V.delete(f.sig); const m = hyp(f.pad[0] - q.pad[0], f.pad[2] - q.pad[2]) + abs(f.pad[1] - q.pad[1]) > .5; Object.assign(f, { nom: q.nom, x: q.x, z: q.z, y: q.y, pad: [...q.pad] }); if (m) this.surAire(f); return f; });
    for (const f of V.values()) { for (const c of f.g) this.relache(c); this.jette(f.d); X.tot.pL += f.lait; X.tot.pW += f.balles; } if (!X.F.length) { delete this.el; return; } X.drn = X.F.map(f => f.d); for (const f of neuf) this.recrute(f);
  },
  nouvelleFerme(q) {
    const R = this.R, K = q.betes.flatMap(([k, n]) => Array(ma(0, n | 0)).fill(k)), n = K.length, S = this.saisonFerme(), h = this.hour(), t = this.t, plein = h > 18 ? (h - 18) / 11.5 : h < 8.5 ? (h + 6) / 11.5 : (h - 7) / 11.5, rude = K.every(k => k === 'toufar');
    const f = { id: q.id, sig: signe(q), nom: q.nom, x: q.x, z: q.z, y: q.y, pad: [...q.pad], k: K, laine: Float32Array.from(K, k => sp(k).laine ? S.belle ? .1 + R() * .8 : .55 + R() * .45 : 0), pis: Float32Array.from(K, k => sp(k).lait ? cl(plein, 0, 1) : 0), faim: Float32Array.from(K, () => .1 + R() * .2), lj: K.reduce((a, k) => a + (sp(k).lait || 0), 0), ration: K.reduce((a, k) => a + sp(k).foin, 0), froid: rude ? -32 : -12, prof: rude ? 38 : 12,
      dehors: 0, t: t - 1e4, vu: t, jr: this.jourFerme(), tr: h >= 19 ? 3 : h >= 8.5 ? 1 : 0, nr: h >= 17 ? 7 : h >= 12.4 ? 3 : h >= 8 ? 1 : 0, i: -1, ts: 0, mp: 0, tn: 0, mal: -1e9, ab: 0, tond: -1, nt: -1e9, re: 0, lait: 0, balles: 0, foin: 0, ca: 0, ng: cl(Math.ceil(n / 12), 1, 3), g: [], a: [], q: [], d: null };
    f.ca = f.ng * 90 * 20; f.foin = this.grange(f, S) * S.reste; if (this.sortir(f, S, h) && !this.abri(f)) f.dehors = 1; f.d = { id: FD0 + (q.id | 0), k: 4, b: -1, d: -1, s: 'base', t: 1e12, x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, w: null, i: 0, fin: -1, c: -1, a: 0, ch: 0, q: 0, tp: 0, ts: 0, pr: t + 60 + R() * 200 }; this.surAire(f); return f;
  },
  surAire(f) { const d = f.d; if (d.s !== 'base') this.jette(d); Object.assign(d, { s: 'base', t: 1e12, w: null, a: 0, ts: 0, b: -1, x: f.pad[0], y: f.pad[1] + LEVEE, z: f.pad[2], vx: 0, vy: 0, vz: 0 }); },
  jette(d) { const X = this.el; if (d.ch === 1) { X.tot.pL += d.q; X.j.pL += d.q; } if (d.ch === 2) { X.tot.pW += d.q; X.j.pW += d.q; } d.ch = d.q = 0; }, // chargement perdu
  jourFerme() { return floor((this.t / SPM - 240) / 1440); }, // la journée d'une ferme commence à 4 h
  // La saison vue de la ferme. l : angle de l'année, 0 au printemps ; L, C : lever et coucher ; belle : on tond ; reste : part de la grange encore pleine
  saisonFerme() {
    const W = this.sky, d = daylight(W.lat, W.doy), eq = abs(W.lat) < 12, l = ((lambda(W.doy) + (W.lat < 0 ? PI : 0)) % (2 * PI) + 2 * PI) % (2 * PI), { m, s, amp } = W.mean(), r = ma(1, W.rate || 0), u = ((l / PI - 1.05) % 2 + 2) % 2;
    return { L: cl(12 - d / 2, 5, 8.5), C: cl(12 + d / 2, 16, 21.5), herbe: ss(1, 9, m + s * amp) * (1 - mi(1, W.depth / 6)), belle: eq || l < PI, prin: eq || l < PI / 2, foins: eq || l > .35 * PI && l < 1.05 * PI, jh: ma(6, eq ? 0 : 150 / r), jf: eq ? 20 : 128 / r, reste: eq ? .6 : u > 1.3 ? .15 + .85 * (u - 1.3) / .7 : 1 - .85 * u / 1.3 };
  },
  grange(f, S) { return f.ration * S.jh; }, // de quoi tenir l'hiver
  abri(f) { const W = this.sky; return W.storm > .35 ? 1 : W.snow > .45 && W.wind > 8 || W.depth > f.prof ? 2 : W.T < f.froid ? 3 : 0; }, // orage, neige, grand froid
  sortir: (f, S, h) => h >= ma(S.L + .3, 6.4) && h < S.C - 3.4,
  // --- Bergers : de vrais habitants sans emploi. Ils vivent à la ferme (LOIN), gardent leur chambre en ville et n'ont plus d'autre règle que celles-ci
  berger(c) { return this.el?.G.get(c); },
  recrute(f) {
    if (f.g.length >= f.ng) return; const B = this.city.B, G = this.el.G, L = [], M = []; for (let c = 0; c < this.pop; c++) { const w = B[this.work[c]]; if (w && (w.sub && w.type !== 2 || w.type < 2 || w.type > 4 || this.act[c] === 2 || this.cls[c]) || this.age[c] < 18 || this.age[c] >= 60 || this.st[c] || B[this.loc[c]].type === PARC || this.but[c] || this.vs[c] >= 0 || this.panier[c] || this.cls[c] > 1 || c === this.follow || c === this.hold || this.room === this.loc[c] || this.voy.has(c) || this.abs.has(c) || G.has(c) || this.forains?.some(q => q[0] === c) || !this.ouvert(B[this.home[c]])) continue; (w ? M : L).push(c); }
    while (f.g.length < f.ng && (L.length || M.length)) { const K = L.length ? L : M, c = K.splice(this.R() * K.length | 0, 1)[0], F = this.foy[c]; if (this.work[c] >= 0) this.quitte(c); /* un village où tout le monde travaille : quelqu'un change de métier */ this.tick(c); B[this.loc[c]].occ--; this.loc[c] = this.home[c]; if (F >= 0 && this.fqui[F] === c && !this.fcmd[F]) this.fqui[F] = -1; this.st[c] = LOIN; this.dest[c] = this.home[c]; this.gate[c] = this.cross[c] = -1; this.cand[c] = 0; this.act[c] = 1; this.next[c] = 1; G.set(c, f); f.g.push(c); f.a.push(0); f.q.push('repos'); }
  },
  relache(c) { this.el.G.delete(c); const B = this.city.B, i = this.ouvert(B[this.home[c]]) ? this.home[c] : this.refuge(c, this.home[c]), b = B[i]; this.st[c] = 0; this.loc[c] = b.id; this.dest[c] = -1; this.act[c] = 1; this.last[c] = this.t; this.until[c] = this.t + 30; b.occ++; }, // la ferme n'existe plus : il rentre chez lui
  compteBergers(cnt) { const G = this.el.G; for (const c of G.keys()) { cnt[4 + LOIN]--; cnt[this.act[c]]++; } return G.size; },
  vitBerger(c, q, dm) { const h = dm / 60, dort = q === 'dort'; this.act[c] = dort ? 0 : q === 'repos' || q === 'repas' ? 1 : 2; this.last[c] = this.t; this.energy[c] = cl(this.energy[c] + h * (dort ? .14 : -.04), .1, 1); this.fun[c] += ((q === 'garde' ? .8 : .6) - this.fun[c]) * mi(1, h * .2); this.hunger[c] = mi(1, this.hunger[c] + h * (dort ? .04 : .09)); this.soif[c] = mi(.4, this.soif[c] + h * .1); if (this.hunger[c] > .4 && !dort) { this.hunger[c] = .05; this.soif[c] = 0; this.meals[c]++; this.berger(c).ca -= 3; } }, // nourri par la ferme
  // Qui fait quoi : les tâches du moment, de la plus pressée à la moins pressée, distribuées aux bergers à tour de rôle
  taches_(f, S, h) {
    const n = f.g.length, la = this.t - f.t >= MENE, midi = h > 12.2 && h < 13.2, T = [], W = this.sky; if (!la) { const q = [2, f.dehors ? 'mene' : 'ramene']; T.push(q); if (n > 1 && f.k.length > 24) T.push(q); } if (f.i >= 0) T.push([1, 'trait'], [1, 'trait']); if (this.t < f.tn) T.push([5, 'foin']); if (f.d.s === 'base' && f.d.ch && f.d.tp > this.t) T.push([5, 'charge']);
    const fo = S.foins && W.rain < .05 && W.wet < .6 && W.T > 10 && h >= 10 && h < 18 && !midi && f.foin < this.grange(f, S);
    if (f.dehors && la) { if (f.tond >= 0 && !midi && this.tondable(f, f.tond, S, h)) T.push([4, 'tond']); if (n > 1) { T.push([3, 'garde']); if (fo) T.push([5, 'foins']); else if (!midi && (h < 11 || h > 14 && h < 17)) T.push([5, 'soins']); if (!midi) T.push([3, 'garde']); } else T.push(midi ? [0, 'repas'] : fo && h % 2 < 1 ? [5, 'foins'] : [3, 'garde']); }
    else if (la && f.i < 0 && h > 7 && h < S.C - 1.5) T.push([5, 'soins']);
    const j = f.jr + (h > 12.7 ? 1 : 0); for (let r = 0; r < n; r++) { const i = ((r + j) % n + n) % n, q = T[r] || [0, midi ? 'repas' : h < 5.8 || h >= 21.5 ? 'dort' : 'repos']; f.a[i] = q[0]; f.q[i] = q[1]; }
  },
  tondable(f, i, S, h) { const k = f.k[i], W = this.sky; return (k === 'toufar' ? S.prin && W.T > -5 : S.belle && W.T > 8) && h >= 9 && h < mi(17.5, S.C - 1.6) && W.rain < .12; },
  // --- Une fois par minute de jeu
  minuteElevage() {
    const X = this.el, S = this.saisonFerme(), h = this.hour(), t = this.t, W = this.sky; let rentre = 0;
    for (const f of X.F) { const dm = mi(30, (t - f.vu) / SPM), n = f.k.length, mal = this.abri(f), jr = this.jourFerme(); let la = t - f.t >= MENE; f.vu = t; if (jr !== f.jr) { f.jr = jr; f.tr = f.nr = 0; } if (f.g.length < f.ng && t > f.re) { f.re = t + 2 * H; this.recrute(f); } if (mal) { f.mal = t; f.ab = mal; } else if (t - f.mal > 30 * SPM) f.ab = 0;
      // au pré, à l'étable
      if (f.dehors) { if (la && (mal || h >= S.C - 1.4 || h < S.L - .5)) { f.dehors = 0; f.t = t; if (mal) rentre = mal; } }
      else if (la && !f.ab && f.tr & 1 && f.i < 0 && f.g.length && this.sortir(f, S, h)) { f.dehors = 1; f.t = t; } la = t - f.t >= MENE;
      // les bêtes : elles donnent, poussent, broutent
      const pre = f.dehors && t - f.t > MENE / 2; for (let i = 0; i < n; i++) { const k = f.k[i], b = sp(k), m = f.faim[i]; if (b.lait) f.pis[i] = mi(1, f.pis[i] + dm / 690 * (1 - .7 * m)); if (b.laine && i !== f.tond) f.laine[i] = mi(1, f.laine[i] + dm / 1440 / POUSSE * (1 - .5 * m)); f.faim[i] = cl(m + dm / 60 * (1 / 15 - (pre ? .32 * ma(S.herbe, k === 'toufar' ? .5 : k === 'chevre' ? .25 : 0) : 0)), 0, 1); }
      // foin : à l'étable, matin, midi et soir, si l'herbe ne suffit pas
      const rep = h < 4 ? 0 : h < 10 ? 1 : h < 15.5 ? 2 : 4; if (!f.dehors && la && rep && !(f.nr & rep) && h >= [0, 6.8, 12.4, 0, 16.2][rep] && f.g.length && (rep > 1 || S.herbe < .5 || mal)) { f.nr |= rep; this.nourrit(f); }
      this.taches_(f, S, h); this.traite(f, h, la, dm); this.tonte(f, S, h, dm); if (f.q.includes('foins')) { const q = mi(this.grange(f, S) - f.foin, dm / 60 * this.grange(f, S) * .8 / (S.jf * 5)); if (q > 0) { f.foin += q; X.j.foin += q; } }
      f.g.forEach((c, i) => this.vitBerger(c, f.q[i], dm)); this.collecte(f, S, h); }
    if (h > 6 && h < 21) this.tourneeFerme(); if (rentre && !(t - X.dit.abri < 1.5 * JOUR)) { X.dit.abri = t; this.emit('news', { m: ['', 'Orage : les troupeaux rentrent à l\'étable', 'Neige : les troupeaux rentrent à l\'étable', 'Grand froid : les troupeaux rentrent à l\'étable'][rentre] }); }
  },
  traite(f, h, la, dm) { // vers 6 h, puis au retour du pré : une bête après l'autre
    const X = this.el; if (f.i < 0) { if (f.dehors || !la) return; if (!(f.tr & 1)) { if (h < 6) return; f.ts = 1; } else if (!(f.tr & 2) && h >= 16.5) f.ts = 2; else return; if (!f.lj || !f.g.length || f.ts === 1 && h > 11) { f.tr |= f.ts; return; } f.i = 0; f.mp = 0; return; }
    f.mp += dm * f.a.filter(a => a === 1).length; const cuve = ma(120, 3 * f.lj); for (; f.i < f.k.length; f.i++) { const b = sp(f.k[f.i]); if (!b.lait) continue; if (f.mp < b.tr) return; f.mp -= b.tr; const q = f.pis[f.i] * b.lait / 2, g = mi(q, cuve - f.lait); f.pis[f.i] = 0; f.lait += g; X.tot.lait += q; X.j.lait += q; if (q > g) { X.tot.pL += q - g; X.j.pL += q - g; } } f.i = -1; f.tr |= f.ts; }, // cuve pleine : le reste est perdu
  nourrit(f) { let q = 0; f.k.forEach((k, i) => { q += f.faim[i] * sp(k).foin / 1.6; }); const g = mi(q, f.foin); if (q < .01) return; f.foin -= g; this.el.j.mange += g; for (let i = 0; i < f.faim.length; i++) f.faim[i] *= 1 - g / q; if (g > 1) f.tn = this.t + 15 * SPM; },
  tonte(f, S, h, dm) { // une bête à la fois ; la toison part en balles
    const X = this.el, L = f.laine; if (f.tond < 0) { if (!f.dehors || !f.g.length) return; const i = L.findIndex((v, i) => v >= .95 && this.tondable(f, i, S, h)); if (i < 0) return; f.tond = i; if (this.t - f.nt > 8 * JOUR) this.emit('news', { m: `Tonte à la ${f.nom} : la laine partira aux usines`, good: 1 }); f.nt = this.t; return; }
    if (!f.a.includes(4)) return; const i = f.tond, b = sp(f.k[i]), a = L[i]; L[i] = ma(COUPEE, a - dm / b.to); const q = (a - L[i]) * b.laine; f.balles += q; X.tot.laine += q; X.j.laine += q; if (L[i] <= COUPEE + 1e-4) { f.tond = -1; X.j.tonte++; }
  },
  jourElevage() { // au loyer : la paie, dont une part va au foyer ; elle remplace l'allocation que reçoivent les autres sans-emploi
    const X = this.el; for (const f of X.F) for (const c of f.g) { const p = PAIE[this.cls[c]], F = this.foyerPres(c).filter(i => this.age[i] >= 18 && !X.G.has(i)); f.ca -= p; X.j.paie += p; this.money[c] = ma(0, this.money[c] - 62) + p; if (F.length) { const i = F.reduce((a, b) => this.money[b] < this.money[a] ? b : a), q = round(p * .3); this.money[c] -= q; this.money[i] += q; X.j.foyer += q; } } X.h = X.j; X.j = vide();
  },
  // --- Collecte : de l'aire de la ferme au toit d'une usine, par la campagne puis par les couloirs des drones
  collecte(f, S, h) {
    const d = f.d, t = this.t; if (d.s !== 'base' || t < d.pr) return; if (d.ch) { if (t >= d.tp && this.calme() && !this.depart(f)) d.pr = t + 40 * SPM; return; } if (h < 6.9 || h > 20 || !this.calme() || !f.g.length) return;
    const Q = mi(SOUTE.lait, ma(40, .3 * f.lj)), manque = f.foin < 2 * f.ration, k = f.lait >= Q && f.i < 0 ? 1 : f.balles >= SOUTE.laine || f.balles >= 8 && f.tond < 0 ? 2 : manque && f.foin < f.ration ? 3 : 0; if (!k) return;
    if (!this.usineFerme(k === 2 ? 'laine' : 'lait', f)) { d.pr = t + 2 * H; return; } if (k === 1) { d.q = mi(SOUTE.lait, f.lait); f.lait -= d.q; } else if (k === 2) { d.q = mi(SOUTE.laine, f.balles); f.balles -= d.q; } else { this.depart(f); return; } d.ch = k; d.tp = t + 8 * SPM; // huit minutes de chargement
  },
  usines_(quoi) { const U = this.el.U ||= (u => ({ lait: u.lait.map(b => b.id), laine: u.laine.map(b => b.id) }))(usinesFerme(this.city.B)); return U[quoi].map(i => this.city.B[i]); },
  usineFerme(quoi, f) { let r = null, bd = 1e9; for (const b of this.usines_(quoi)) { if (b.type !== 4 || !this.ouvert(b)) continue; const d = hyp(b.x - f.x, b.z - f.z) + mi(4000, b.raw) * .15; if (d < bd) { bd = d; r = b; } } return r; }, // la plus proche, ou celle qui manque de matières
  entree(px, pz, b) { // par quel bout de rue entrer en ville : le chemin le plus court qui ne coupe pas les couloirs du spaceport
    const R = this.portB && port(this.city.seed), coupe = (x, z) => { if (!R) return false; for (let k = 0; k <= 30; k++) { const [u, v] = R.local(px + (x - px) * k / 30, pz + (z - pz) * k / 30); if (v > 8 && v < 1700 && u > -40 && u < 240) return true; } return false; }, L = [];
    for (let s = 0; s < 4; s++) { if ([pz > -14, pz < E + 14, px > -14, px < E + 14][s]) continue; for (let i = 0; i <= N; i++) { const [x, z] = s < 2 ? [i * P, s ? E + 14 : -14] : [s > 2 ? E + 14 : -14, i * P]; L.push([hyp(x - px, z - pz) + abs(x - b.x) + abs(z - b.z), x, z, s]); } }
    L.sort((a, b) => a[0] - b[0]); return L.find(q => !coupe(q[1], q[2])) || L[0];
  },
  depart(f) {
    const d = f.d, k = d.ch, b = this.usineFerme(k === 2 ? 'laine' : 'lait', f); if (!b) return false; const [px, py, pz] = f.pad, e = this.entree(px, pz, b); if (!e) return false; const [, ex, ez, s] = e, A = s < 2 ? { side: 2, x: ex, z: ez } : { side: 0, x: ex, z: ez }, [x, z, y] = aireFerme(b), haut = sommet(b) - 3, alt = 22 + this.R() * 3.4, HT = ma(py, f.haut || 0, 0) + 44, l = hyp(ex - px, ez - pz) || 1, ux = (px - ex) / l, uz = (pz - ez) / l;
    const go = this.couloir([ex, ez, 0], A, [x, z, haut], b.door, alt, false, 1).slice(2), re = this.couloir([x, z, haut], b.door, [ex, ez, 0], A, alt, false, 1).slice(0, -3), q = mi(l * .6, (HT - alt) * 3.8 + 25), r = mi(l * .4, (HT - py - 20) * 3.8 + 20); go[go.length - 1][2] = y + LEVEE; // haut au-dessus des champs et des arbres, il descend à l'entrée des rues et à l'aplomb de la ferme
    d.w = [[px, pz, HT, 1], [ex + ux * q, ez + uz * q, HT, 0], ...go]; d.fin = d.w.length - 1; d.w.push(...re, [ex + ux * q, ez + uz * q, HT, 0], [px - ux * r, pz - uz * r, HT, 0], [px, pz, py + LEVEE + 20, 1], [px, pz, py + LEVEE, 1]); d.i = 0; d.a = 0; d.ts = 0; d.b = d.d = b.id; d.s = 'vol'; d.x = px; d.y = py + LEVEE; d.z = pz; d.vx = d.vy = d.vz = 0; return true;
  },
  decharge(f) {
    const X = this.el, d = f.d, b = this.city.B[d.d]; if (b.type !== 4 || !this.ouvert(b)) return; const M = b.fm ||= { lait: 0, laine: 0, btl: 0, frm: 0, bon: 0 }; if (d.ch === 1) { b.raw += d.q; M.lait += d.q; f.ca += d.q * PRIX.lait; X.tot.vL += d.q; X.j.vL += d.q; X.j.n++; } if (d.ch === 2) { b.raw += d.q; if (b.fil === 'textile') M.laine += d.q; f.ca += d.q * PRIX.laine; X.tot.vW += d.q; X.j.vW += d.q; X.j.n++; } d.ch = d.q = 0; // usine fermée ou en ruine : il rapporte son chargement
    if (b.fil === 'alim' && f.foin < 2 * f.ration && b.raw > 200) { d.ch = 3; d.q = mi(SOUTE.foin, 5 * f.ration - f.foin); b.raw -= d.q * .4; f.ca -= d.q * PRIX.foin; X.j.achat += d.q; } // la grange se vide : il rapporte du foin
  },
  rendu(f) { const d = f.d, X = this.el; if (d.ch === 3) f.foin += d.q; if (d.ch === 1) { const g = mi(d.q, ma(120, 3 * f.lj) - f.lait); f.lait += g; d.q -= g; this.jette(d); } if (d.ch === 2) f.balles += d.q; d.ch = d.q = 0; d.pr = this.t + 40; d.t = 1e12; d.b = d.d = -1; },
  stepCollecte(dt) {
    const X = this.el, D = X.drn, t = this.t; if (!D.some(d => d.s !== 'base' || d.t < 1e11)) return; const L = this.drn, n = this.dr; this.drn = D; this.stepDrones(dt); this.drn = L; this.dr = n; const vers = (a, b, m) => a + cl(b - a, -m, m);
    for (const f of X.F) { const d = f.d;
      if (d.s === 'vol' && d.a > t + 1e5) { const [x, z, y] = aireFerme(this.city.B[d.d]); d.ts ||= t; d.x = vers(d.x, x, .5 * dt); d.z = vers(d.z, z, .5 * dt); d.y = vers(d.y, y + LEVEE, .8 * dt); if (d.ts > 0 && t - d.ts > 9) { this.decharge(f); d.ts = -t; } if (d.ts < 0 && t + d.ts > 6) { d.a = 0; d.ts = 0; } } // posé sur le toit : il décharge, puis repart
      else if (d.s === 'base' && d.t < 1e11) { d.t = 1e10; d.x = vers(d.x, f.pad[0], .5 * dt); d.z = vers(d.z, f.pad[2], .5 * dt); d.y = vers(d.y, f.pad[1] + LEVEE, .8 * dt); if (abs(d.x - f.pad[0]) + abs(d.z - f.pad[2]) + abs(d.y - f.pad[1] - LEVEE) < 1e-6) this.rendu(f); }
      else if (d.s === 'epave' && t > d.t) { const loin = (x, z) => abs(x - this.me.x) + abs(z - this.me.z) > 900; if (loin(d.x, d.z) && loin(f.pad[0], f.pad[2])) { f.ca -= 800; this.surAire(f); d.pr = t + JOUR / 2; } } } // la ferme en rachète un, loin des regards
  },
  perteFerme(d) { const f = this.el.F.find(f => f.d === d), l = hyp(f.pad[0] - d.x, f.pad[2] - d.z), v = ma(0, hyp(ma(-d.x, d.x - E, 0), ma(-d.z, d.z - E, 0))); d.sol = f.pad[1] * v / (v + l || 1); this.emit('news', { m: `Le drone de la ${f.nom} est abattu${d.ch ? ', son chargement est perdu' : ''}` }); this.jette(d); }, // sol : hauteur du terrain estimée entre la ville et la ferme
  codeFerme(d) { return 1 + 32 + (d.ch << 6) + (d.s === 'base' || d.s !== 'vol' || d.a > this.t + 1e5 && d.ts ? 8 : 0) + (d.s === 'chute' || d.s === 'epave' ? 256 : 0); }, // 32 : drone de ferme ; 64 et 128 : lait, laine, foin ; 8 : rotors arrêtés ; 256 : tombé
  // --- Aux usines et dans les boutiques. b.fm : lait et laine de ferme en attente dans l'usine, puis ce qui en est sorti ; b.fe : ce qu'un magasin en a en rayon
  transforme(b, m) { // m : matière que l'usine vient de travailler ; la matière de ferme passe d'abord
    const M = b.fm, j = this.el?.j, l = mi(M.lait, m), w = mi(M.laine, m); if (l > 0) { M.lait -= l; M.btl += l * .7; M.frm += l * .1; if (j) { j.btl += l * .7; j.frm += l * .1; } } if (w > 0) { M.laine -= w; M.bon += w; if (j) j.bon += w; } }, // sept litres sur dix en bouteilles, le reste en tommes de trois litres ; un bonnet par kilo, le surplus part dans les autres pièces
  chargeFerme(f, j, n) { const M = f.fm, o = {}, met = (k, q, max) => { const v = mi(max, Math.ceil(floor(M[q]) / n)); if (v > 0) { M[q] -= v; o[k] = v; } }; if (j.b.sub === 'epicerie') { met('lait', 'btl', 40); met('fromage', 'frm', 12); } if (j.b.sub === 'mode') met('bonnetlaine', 'bon', 12); if (Object.keys(o).length) j.fe = o; },
  tourneeFerme() { // le lait frais n'attend pas le prochain camion : un van part dès qu'une épicerie n'en a plus ; de même pour les bonnets
    for (const [q, sub, k, max, lot] of [['lait', 'epicerie', 'btl', 40, 12], ['laine', 'mode', 'bon', 10, 3]]) for (const f of this.usines_(q)) { const M = f.fm; if (!M || M[k] < lot * 2 || f.al || f.type !== 4) continue; const cle = k === 'btl' ? 'lait' : 'bonnetlaine', S = this.city.B.filter(b => b.sub === sub && !b.due && this.ouvert(b) && this.pow[b.block] && !((b.fe?.[cle] || 0) >= lot)).sort((a, b) => abs(a.x - f.x) + abs(a.z - f.z) - abs(b.x - f.x) - abs(b.z - f.z)).slice(0, 3); if (!S.length) continue;
      const J = S.map(b => ({ door: b.door, b, n: 0, k: 'stock' })); if (!this.tour(2, f, [...J, { g: f, k: 'home' }])) continue; J.forEach((j, i) => { this.chargeFerme(f, j, J.length - i); j.n = Object.values(j.fe || {}).reduce((a, v) => a + v, 0); f.stock = ma(0, f.stock - j.n); }); }
  },
  recoitFerme(b, o) { b.fe ||= {}; for (const k in o) b.fe[k] = (b.fe[k] || 0) + o[k]; const X = this.el, q = o.bonnetlaine ? 'bon' : 'lait'; if (X && !X.dit[q]) { X.dit[q] = 1; this.emit('news', { m: o.bonnetlaine ? `Bonnets en laine de ferme : les premiers sont chez ${b.name}` : `Lait et fromage de ferme : les premiers sont chez ${b.name}`, good: 1 }); } },
  achatFerme(c, b, f) { const p = (k, n, cr, r) => { n = mi(n, floor(b.fe[k] || 0)); if (n < 1 || this.money[c] < cr * n + 5) return; b.fe[k] -= n; b.stock = ma(0, b.stock - n); this.money[c] -= cr * n; if (this.el) this.el.j.ven += n; if (r) this.prov[f] += r * n; }; if (b.sub === 'epicerie') { if (c % 4) p('lait', 1 + c % 2, 3, .4); if (c % 5 === 0) p('fromage', 1, 9, 2); } else if (this.sky.T < 9 && c % 3 === 0) p('bonnetlaine', 1, 18, 0); }, // un client fait ses courses : du lait souvent, une tomme parfois, un bonnet s'il fait froid
  // --- Ce qu'on en dit
  ficheBerger(c, o) { const f = this.berger(c); return f ? { ...o, job: `berger à la ${f.nom}`, home: f.nom, hasJob: true, shift: 6, foyer: null, cand: -1, ferme: f.nom } : o; },
  direBerger(c) {
    const f = this.berger(c), q = f.q[f.g.indexOf(c)], tou = f.tond >= 0 && f.k[f.tond] === 'toufar', D = { dort: ['Dort', 'La traite est à six heures. Laissez-moi dormir.'], repos: ['Se repose', 'Cinq minutes assis, c\'est déjà bien.'], repas: ['Mange un morceau', 'Du pain, une tomme, et du vent. Que demander de plus ?'], trait: ['Trait les bêtes', 'Doucement, elles n\'aiment pas les inconnus.'], mene: ['Mène le troupeau au pré', 'Restez sur le côté, elles connaissent le chemin.'], ramene: ['Ramène le troupeau à l\'étable', f.ab === 1 ? 'L\'orage les affole. On rentre.' : 'On rentre avant la nuit, toujours.'], garde: ['Garde le troupeau au pré', ['D\'ici, on voit toute la ville. C\'est assez près.', 'Elles broutent, je compte. Ça occupe.', 'Ici, la pluie n\'a pas le goût du métal.'][c % 3]], tond: [tou ? 'Tond un toufar' : 'Tond un mouton', tou ? 'Attention aux bois, il n\'aime pas la tondeuse.' : 'Une toison par bête, et on recommence.'], foins: ['Rentre les foins', 'Tant qu\'il fait sec, on rentre le foin.'], soins: ['Soigne les bêtes', 'Une bête à soigner, et je suis à vous.'], foin: ['Donne du foin aux bêtes', 'Le foin de l\'été, c\'est l\'hiver qu\'on l\'apprécie.'], charge: ['Charge le drone de collecte', 'Le lait n\'attend pas, le drone non plus.'] }[q];
    return { now: `${D[0]} (${f.nom})`, say: D[1] };
  },
  quiFerme(id) {
    const f = this.el?.F.find(f => f.d.id === id), d = f?.d; if (!d) return null; const o = { id, t: 'Drone de collecte', from: f.nom, d: '' }, n = round(d.q), q = ['', `${n} L de lait`, `${n} kg de laine`, `${n} kg de foin`][d.ch], b = this.city.B[d.d]; if (d.s === 'chute' || d.s === 'epave') return { ...o, w: 'Tombé en route', d: 'Son chargement est perdu.' };
    const quoi = ['', 'Il deviendra des bouteilles et des tommes.', b?.fil === 'log' ? 'Pas de filature en ville : la laine part à l\'export.' : 'Elle deviendra des bonnets et des lainages.', 'La grange se vide, la ferme a dû en acheter.'][d.ch]; if (d.s === 'base') return { ...o, w: d.ch ? `Chargement : ${q}` : `Posé à la ${f.nom}`, d: d.ch ? '' : 'Il attend la prochaine récolte.' }; return { ...o, w: d.ch === 3 ? `Rapporte ${q} à la ${f.nom}` : d.ch ? `Porte ${q} chez ${b.name}` : d.i > d.fin || d.ts ? `Rentre à la ${f.nom}` : `Va chercher du foin chez ${b.name}`, d: quoi };
  },
  // --- Ce que la page reçoit, une fois par seconde
  etatFermes() {
    const X = this.el, r = v => round(v), J = j => Object.fromEntries(Object.entries(j).map(([k, v]) => [k, r(v)])), h = this.hour(); return { f: X.F.map(f => ({ id: f.id, dehors: f.dehors, t: f.t, lait: r(f.lait), foin: r(f.foin), laine: Array.from(f.laine, v => r(v * 100) / 100), bergers: [...f.g], actes: [...f.a] })), j: { ...J(X.j), rL: r(X.F.reduce((a, f) => a + f.lait, 0)), rW: r(X.F.reduce((a, f) => a + f.balles, 0)), rF: r(X.F.reduce((a, f) => a + f.foin, 0)), abri: X.F.reduce((a, f) => a || !f.dehors && h > 7 && h < 18 && f.ab, 0) || 0, hier: X.h ? J(X.h) : null } };
  },
};
