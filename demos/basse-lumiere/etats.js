// Basse-Lumière — ce que ressent un habitant, lu dans ses besoins et ses rendez-vous. Rien n'est tiré au hasard : pas d'état marquant, pas de signe.
// etat(c) → 0 ou un rang de ETATS ; dit(c) → la phrase et sa raison, pour l'étiquette au regard.
import { SPM } from './sim.js';
import { BUT } from './vie.js';
export const ETATS = [null, // clé, titre, couleur
  ['malade', 'Se sent mal', '#ff4d5e'], ['retard', 'En retard', '#ffb454'], ['faim', 'Meurt de faim', '#ff8a4a'], ['soif', 'A la gorge sèche', '#5eead4'], ['fatigue', 'Dort debout', '#a99bff'], ['entretien', 'Entretien d\'embauche', '#8dff9e'], ['ami', 'Retrouve quelqu\'un', '#ff6fa3'], ['argent', 'Plus un crédit', '#ffd84d'], ['froid', 'Transi de froid', '#7cc0ff'], ['panne', 'Sans courant', '#ffe08a'], ['joie', 'De bonne humeur', '#ffc93d']];
export const E_ = Object.fromEntries(ETATS.map((e, i) => e && [e[0], i]).filter(Boolean)), GRACE = 45; // minutes de trajet que tout le monde s'accorde
const PLEIN = 7; // en intervention
export const HUMEURS = {
  retardDe(c) { const d = this.dest[c]; /* parti de chez lui : qui revient de déjeuner n'est pas en retard */ if (this.work[c] < 0 || d !== this.work[c] || this.loc[c] !== this.home[c] || this.next[c] !== 2 || !(this.st[c] >= 1 && this.st[c] <= 5)) return 0; const h = (this.hour() - this.shift[c] + 24) % 24; return h < 4 ? Math.max(0, Math.round(h * 60) - GRACE) : 0; },
  etat(c) {
    if (!(c >= 0 && c < this.pop) || this.st[c] === PLEIN) return 0; const s = this.st[c], u = this.but[c]; if (this.berger(c)) return this.money[c] < 9 ? E_.argent : this.energy[c] < .15 ? E_.fatigue : this.fun[c] > .94 ? E_.joie : 0; if (u === BUT.MALADE) return E_.malade; if (this.retardDe(c) >= 5) return E_.retard;
    if (this.hunger[c] > .75) return E_.faim; if (this.soif[c] > .8) return E_.soif; if (this.energy[c] < .15) return E_.fatigue; if (u === BUT.ENTRETIEN && s) return E_.entretien; const f = this.friend[c];
    if (s && this.next[c] === 4 && !u && this.st[f] === 0 && this.loc[f] === this.dest[c] && this.act[f] === 4) return E_.ami; if (this.age[c] >= 18 && this.money[c] < 9) return E_.argent;
    if (s === 2 && this.sky.T < 3) return E_.froid; if (s && this.next[c] < 2 && !this.pow[this.city.B[this.home[c]].block]) return E_.panne; if (this.fun[c] > .94 && this.age[c] >= 18) return E_.joie; return 0;
  },
  dit(c) { // { c, e, t, d } : l'état, puis ce que la personne est en train de faire
    if (!(c >= 0 && c < this.pop)) return null; this.tick(c); const e = this.etat(c), B = this.city.B, s = this.st[c], b = B[Math.max(0, s ? this.dest[c] : this.loc[c])], ou = b.maison && !s ? 'chez soi' : b.name, V = this.dire(c), va = ['rentre dormir', 'rentre à la maison', 'va au travail', `va manger, ${ou}`, `va se détendre, ${ou}`][this.next[c]], ici = ['se repose', 'est chez soi', 'travaille', 'mange', 'se détend'][this.act[c]];
    const m = x => x[0].toUpperCase() + x.slice(1), fait = V.now ? V.now : m(s ? this.age[c] < 18 && this.next[c] === 2 ? 'va en classe' : this.next[c] === 2 ? `prend son service, ${ou}` : va : this.act[c] === 2 ? `travaille, ${ou}` : ici), r = this.retardDe(c);
    const D = { retard: this.age[c] < 18 ? `Va en classe, ${ou}` : `Prend son service, ${ou}`, faim: this.money[c] < 9 ? 'Et plus un crédit pour manger' : fait, soif: fait, fatigue: fait, entretien: `Chez ${ou}, ${this.cand[c] > 1 ? this.cand[c] + 'e essai' : 'premier essai'}`, ami: `${this.name(this.friend[c])}, ${ou}`, argent: this.work[c] < 0 ? 'Cherche du travail' : 'La paie tarde', froid: `Attend dehors par ${Math.round(this.sky.T)} °C`, panne: `Rentre chez soi, ${B[this.home[c]].name}`, malade: 'Attend l\'ambulance', joie: fait };
    return { c, e, t: e === E_.retard ? `En retard de ${r > 90 ? Math.floor(r / 60) + ' h ' + String(r % 60).padStart(2, '0') : r + ' min'}` : e ? ETATS[e][1] : fait, d: e ? D[ETATS[e][0]] : '' };
  },
};
