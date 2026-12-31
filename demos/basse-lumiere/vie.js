// Basse-Lumière — besoins et travail : soif et eau courante, provisions du foyer et courses, recherche d'emploi, embauches et départs. Méthodes ajoutées à Sim, sans rendu.
import { SPM } from './sim.js';
import { PARC } from './quartiers.js';
import { METIERS } from './services.js';
export const BUT = { BOIRE: 1, COURSES: 2, ENTRETIEN: 3, SOIGNE: 4, MALADE: 5, VOYAGE: 6, CAMPAGNE: 7 }; // pourquoi on est là, quand l'activité ne suffit pas à le dire
const IN = 0, H = 120, PU = 2.4, SAC = 16; // une heure de jeu en secondes simulées, prix d'un repas à cuisiner, repas que l'on peut porter
export const VIE = {
  initVie() {
    const n = this.pop, B = this.city.B, R = this.R, F = () => new Float32Array(n), U = () => new Uint8Array(n);
    Object.assign(this, { soif: F(), rdv: F(), but: U(), panier: U(), cand: U(), foy: new Int32Array(n).fill(-1) }); for (let c = 0; c < n; c++) { this.soif[c] = R() * .5; this.rdv[c] = this.t + R() * 20 * H; }
    // Foyers : un ou deux adultes, puis les enfants de l'immeuble répartis entre eux
    const par = new Map(); for (let c = 0; c < n; c++) { const l = par.get(this.home[c]); l ? l.push(c) : par.set(this.home[c], [c]); }
    const T = []; for (const L of par.values()) { const A = L.filter(c => this.age[c] >= 18), E = L.filter(c => this.age[c] < 18), G = []; for (let i = 0; i < A.length;) { const k = R() < .42 ? 1 : 2; G.push(A.slice(i, i + k)); i += k; } if (!G.length) G.push([]); const D = G.filter(g => g.length > 1); for (const e of E) (D.length ? D : G)[R() * (D.length || G.length) | 0].push(e); T.push(...G.filter(g => g.length)); }
    this.nf = T.length; this.fn = Uint8Array.from(T, g => g.length); this.prov = Float32Array.from(T, g => g.length * (2 + R() * 7)); this.eau = Float32Array.from(T, g => g.length * (R() * 2 | 0)); this.fqui = new Int32Array(T.length).fill(-1); this.fqt = new Float32Array(T.length); this.fcmd = new Uint8Array(T.length); T.forEach((g, f) => g.forEach(c => { this.foy[c] = f; }));
    for (const b of B) { b.cap0 = b.cap || 0; b.cm = null; } this.offres = []; this.vj = { bu: 0, robinet: 0, courses: 0, livre: 0, cv: 0, emb: 0, dep: 0 }; this.vh = null; this.res = { cap: n * .10, v: n * .075, coupe: 0, conso: 0, prod: 0 };
  },
  // --- Boire
  robinet(b) { return (this.pow[b.block] || b.h < 26) && !(this.res.coupe && [4, 2, 3, 1].indexOf(b.zone) >= 0 && [4, 2, 3, 1].indexOf(b.zone) < this.res.coupe); }, // les tours ont besoin de courant pour monter l'eau
  boit(c, b) {
    if (this.soif[c] < .3) return false; const paie = p => { if (this.money[c] < p) return false; this.money[c] -= p; return true; };
    if (b.type === PARC) { if (b.sub === 'noel' ? !paie(3) : this.sky.T < -2) return false; } else if (this.robinet(b)) this.vj.robinet++; // eau du robinet, ou carafe sur la table
    else if (b.type === 2 && !b.sub || b.type === 3) { if (!(b.stock >= 1) || !paie(3)) return false; b.stock -= .3; }
    else if (b.id === this.home[c] && this.eau[this.foy[c]] >= 1) this.eau[this.foy[c]]--; else return false;
    this.soif[c] = 0; this.vj.bu++; return true;
  },
  vaBoire(c, b) { // rien à boire ici : le bar le plus proche, sinon une épicerie
    const s = this.near(3, b.door.x, b.door.z, q => !q.sub && q.stock > 1 && q.id !== b.id) || this.near(2, b.door.x, b.door.z, q => (!q.sub || q.sub === 'epicerie') && q.stock > 1 && q.id !== b.id); if (!s || this.money[c] < 4) return false; this.go(c, s.id, 4, BUT.BOIRE); return true;
  },
  // --- Provisions du foyer
  courses(c, b, h) {
    const f = this.foy[c], n = this.fn[f], sec = this.res.coupe && !this.robinet(this.city.B[this.home[c]]) && this.eau[f] < n; if (f < 0 || this.age[c] < 16 || this.fcmd[f] || !(this.prov[f] < 2.4 * n || sec) || this.money[c] < 9 || h < 7.2 || h > 21.6 || this.onShift(c, 1.2)) return false;
    if (this.fqui[f] >= 0 && this.fqui[f] !== c && this.t - this.fqt[f] < 5 * H) return false; // quelqu'un du foyer s'en charge déjà
    if (b.id === this.home[c] && !sec && this.money[c] > 30 && this.R() < (this.cls[c] === 2 ? .5 : this.age[c] > 70 ? .4 : .14)) { (b.cm ||= []).push(f); b.cmT ??= this.t; this.fcmd[f] = 1; this.fqui[f] = c; return false; } // livraison à domicile
    const s = this.near(2, b.door.x, b.door.z, q => q.sub === 'epicerie' && q.stock > 25); if (!s) return false; this.fqui[f] = c; this.fqt[f] = this.t; this.go(c, s.id, 4, BUT.COURSES); return true;
  },
  livreFoyers(b) { // un van de l'entrepôt apporte les commandes de l'immeuble
    let n = 0; for (const f of b.cm || []) { const q = 9 * this.fn[f], c = this.fqui[f]; this.prov[f] += q; this.fcmd[f] = 0; this.fqui[f] = -1; if (c >= 0) this.money[c] = Math.max(0, this.money[c] - q * PU * 1.1); n += q; this.vj.livre++; } b.cm = null; b.cmT = undefined; return n;
  },
  arriveBut(c, b, u) { // vrai si l'arrivée est entièrement traitée ici
    const R = this.R, fin = (a, m) => { this.act[c] = a; this.until[c] = this.t + m * SPM * (.7 + R() * .6); return true; };
    if (u === BUT.COURSES) { const f = this.foy[c], n = this.fn[f], p = PU * b.price / 9, q = Math.max(0, Math.min(SAC, Math.ceil(9 * n - this.prov[f]), Math.floor((this.money[c] - 3) / p), Math.floor(b.stock))); if (b.sub !== 'epicerie') return false; if (!q) this.fqui[f] = -1; else { this.money[c] -= q * p; b.stock -= q; b.vendu = (b.vendu || 0) + q; this.panier[c] = q; if (b.fe) this.achatFerme(c, b, f); this.vj.courses++; if (this.res.coupe) this.eau[f] += 4 * n; } this.soif[c] = 0; return fin(4, 13); }
    if (u === BUT.ENTRETIEN) { this.vj.cv++; return fin(1, 32); }
    if (u === BUT.BOIRE) { if (b.stock >= 1 && this.money[c] >= 4) { this.money[c] -= 4; b.stock -= .3; this.soif[c] = 0; this.vj.bu++; this.fun[c] = Math.min(1, this.fun[c] + .08); } return fin(4, 28); }
    if (u === BUT.CAMPAGNE) return fin(1, 30); if (u === BUT.VOYAGE) return this.arriveVoyage(c, b); return false;
  },
  // --- Travail
  horaire(b) { const q = this.R(), r = this.R(); if (b.sub === 'hopital' || b.sub === 'caserne') return [6, 14, 22][q * 3 | 0] + r * .4 - .2; return b.type === 1 ? 7.5 + r * 2.5 : b.type === 3 ? (q < .8 ? 15.5 + r * 3 : 8 + r * 2) : q < .5 ? 5.5 + r * 3 : q < .82 ? 13 + r * 2.5 : 21 + r * 2; }, // jour, soir, nuit
  metier(c, b) { const L = METIERS[b.fil] || METIERS[b.sub]; return L ? L[c % L.length] : null; },
  cherche(c, b, h) {
    if (this.work[c] >= 0 || this.age[c] < 18 || this.age[c] >= 66 || this.cp?.G.get(c)?.j || h < 8 || h > 17 || this.t < this.rdv[c] || !this.offres.length) return false; let r = null, bd = 1e9;
    for (let q = 0; q < 5; q++) { const o = this.city.B[this.offres[this.R() * this.offres.length | 0]], d = Math.abs(o.door.x - b.door.x) + Math.abs(o.door.z - b.door.z); if (o.jobs < o.cap && this.ouvert(o) && d < bd) { bd = d; r = o; } } if (!r) return false;
    this.rdv[c] = this.t + (9 + this.R() * 22) * H; this.go(c, r.id, 1, BUT.ENTRETIEN); return true;
  },
  repond(c, b) { // fin de l'entretien
    const R = this.R; if (this.work[c] >= 0) return; if (b.jobs < b.cap && R() < Math.min(.9, .36 + .13 * this.cand[c] + (this.cls[c] > 0 && b.type === 1 ? .15 : 0))) { this.work[c] = b.id; b.jobs++; this.shift[c] = this.horaire(b); this.cand[c] = 0; this.vj.emb++; this.fun[c] = Math.min(1, this.fun[c] + .35); if (this.follow === c) this.emit('news', { m: `${this.name(c)} est embauché : ${b.name}`, good: 1 }); } else { this.cand[c] = Math.min(250, this.cand[c] + 1); this.fun[c] *= .85; }
  },
  quitte(c) { const b = this.city.B[this.work[c]]; if (b) b.jobs--; this.work[c] = -1; this.cand[c] = 0; this.rdv[c] = this.t + (4 + this.R() * 26) * H; this.vj.dep++; },
  effectifs() { // une fois par jour : départs volontaires, puis chaque employeur ajuste ses postes à son activité
    const B = this.city.B, R = this.R; for (const b of B) { if (!b.cap0) continue; let k = 1; if (b.type === 4 && b.fil !== 'eau') k = b.stock < 500 ? 1.03 : b.stock > 2600 ? .97 : 1; else if (b.type === 2) k = (b.vendu || 0) > (b.vendu0 || 0) * 1.1 ? 1.03 : (b.vendu || 0) < (b.vendu0 || 0) * .8 ? .98 : 1; if (b.vendu !== undefined) { b.vendu0 = b.vendu; b.vendu = 0; } b.cap = Math.round(Math.max(b.cap0 * .85, Math.min(b.cap0 * 1.15, b.cap * k))); }
    for (let c = 0; c < this.pop; c++) { const w = this.work[c]; if (w < 0 || this.age[c] < 18 || B[w].sub === 'ecole' || B[w].sub === 'noel') continue; const b = B[w], h = B[this.home[c]], d = Math.abs(b.door.x - h.door.x) + Math.abs(b.door.z - h.door.z), trop = b.jobs > b.cap && R() < .25; if (this.st[c] >= 7) continue; if (trop || R() < .0035 + (d > 700 ? .004 : 0) + (this.fun[c] < .15 ? .006 : 0)) this.quitte(c); }
    this.vh = this.vj; this.vj = { bu: 0, robinet: 0, courses: 0, livre: 0, cv: 0, emb: 0, dep: 0 };
  },
  // --- Ce que dit la fiche d'un habitant
  dire(c) {
    if (this.berger(c)) return this.direBerger(c); if (this.cp?.G.has(c)) { const q = this.direCampagne(c); if (q) return q; }
    const u = this.but[c], s = this.st[c], B = this.city.B, w = this.work[c], b = B[Math.max(0, s ? this.dest[c] : this.loc[c])], sac = this.panier[c];
    if (u === BUT.VOYAGE || s === 8) return this.direVoyage(c); if (s === 7) return { now: `En intervention, ${B[w]?.name || 'les secours'}`, say: B[w]?.sub === 'caserne' ? 'Reculez, s\'il vous plaît.' : 'Laissez-nous passer.' };
    if (sac && s) return { now: `Rapporte ses courses à la maison (${sac} repas)`, say: 'Le frigo était vide.' };
    if (u === BUT.COURSES) return s ? { now: `En route pour ${b.name}, faire les courses`, say: 'Il n\'y a plus rien à la maison.' } : { now: `Fait ses courses (${b.name})`, say: 'Encore des algues en promotion.' };
    if (u === BUT.ENTRETIEN) return s ? { now: `En route pour un entretien d'embauche, ${b.name}`, say: 'Souhaitez-moi bonne chance.' } : { now: `Passe un entretien d'embauche (${b.name})`, say: 'Je peux commencer ce soir.' };
    if (u === BUT.BOIRE) return s ? { now: `Va boire quelque chose, ${b.name}`, say: 'J\'ai la gorge sèche.' } : { now: `Boit un verre (${b.name})`, say: 'Ça va déjà mieux.' };
    if (u === BUT.SOIGNE) return { now: `En soins (${b.name})`, say: 'On me garde en observation.' };
    if (u === BUT.MALADE) return { now: `Se sent mal, attend l'ambulance (${b.name})`, say: 'Appelez quelqu\'un…' };
    if (this.soif[c] > .8) return { say: 'J\'ai la gorge sèche.' }; if (w < 0 && this.cand[c] > 0 && this.age[c] < 66 && c % 3 === 0) return { say: `${this.cand[c] > 1 ? this.cand[c] + ' entretiens' : 'Un entretien'}, toujours rien.` }; return {};
  },
  foyerDe(c) { const f = this.foy[c]; return f < 0 ? null : { n: this.fn[f], j: this.prov[f] / this.fn[f] / 2, cmd: this.fcmd[f] }; }, // jours de provisions, à deux repas par jour
  // --- Une fois par minute de jeu
  stepVie() {
    const B = this.city.B, n = this.pop, r = this.res, h = this.hour(); this.offres = []; for (const b of B) if (b.cap && b.jobs < b.cap && b.type !== 5 && !b.al) this.offres.push(b.id);
    r.conso = n * .10 / 1440 * (h < 6 ? .35 : h < 9 ? 1.7 : h < 18 ? 1 : h < 23 ? 1.35 : .6) * (1 + .03 * Math.max(0, this.sky.T - 22)); r.v = Math.max(0, Math.min(r.cap, r.v + r.prod - r.conso)); const p = r.v / r.cap, k = p < .01 ? 4 : p < .03 ? 3 : p < .05 ? 2 : p < .08 ? 1 : r.coupe && p < .2 ? r.coupe : 0;
    if (k !== r.coupe) { if (k > r.coupe) this.emit('news', { m: `Réservoirs presque vides : l'eau est coupée ${k > 1 ? 'dans ' + k + ' quartiers' : 'au Bas-Port'}` }); else if (!k) this.emit('news', { m: 'L\'eau est rétablie dans toute la ville', good: 1 }); r.coupe = k; }
    for (const b of B) b.lits = 0; for (let c = 0; c < n; c++) if (this.but[c] === BUT.SOIGNE && this.st[c] === IN) B[this.loc[c]].lits++;
  },
  bilanVie() { let soif = 0, act = 0, cho = 0, vides = 0; for (let c = 0; c < this.pop; c++) { if (this.soif[c] > .75) soif++; if (this.age[c] >= 18 && this.age[c] < 66) { act++; if (this.work[c] < 0) cho++; } } for (let f = 0; f < this.nf; f++) if (this.prov[f] < 1) vides++; const B = this.city.B; return { soif, act, cho: cho - (this.el?.G.size || 0) - (this.cp ? [...this.cp.G].reduce((a, [c, p]) => a + (p.j && this.work[c] < 0), 0) : 0), vides, nf: this.nf, prov: this.prov.reduce((a, v) => a + v, 0) / this.pop, offres: this.offres.reduce((a, i) => a + B[i].cap - B[i].jobs, 0), eau: this.res.v / this.res.cap, coupe: this.res.coupe, conso: this.res.conso * 1440, prod: this.res.prod * 1440, j: this.vj, h: this.vh }; },
};
