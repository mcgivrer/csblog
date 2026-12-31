// Basse-Lumière — dégâts des immeubles : structure, incendie, évacuation, effondrement et ce qui s'ensuit pour les habitants. Aucun rendu.
// Ces méthodes s'ajoutent à la simulation : l'état est porté par chaque immeuble (dm structure entamée 0..1, fi incendie 0..1, al évacué,
// im impacts, ru date de l'effondrement) et part donc avec la partie enregistrée.
import { PARC } from './quartiers.js';
export const RUINE = 5, POIDS = [.06, .1, .22, 1, .5]; // part d'un obus de char, par modèle militaire : jeep, transport, 8×8, char, canonnière
const IN = 0, WALK = 1, CAR = 4, DOWN = 6;
export const solidite = b => Math.max(2.4, Math.cbrt(b.vol0 ?? b.vol) / 5.2); // obus de char nécessaires : environ 3 pour une maison, 13 pour une tour
const dist = (a, b) => Math.abs(a.door.x - b.door.x) + Math.abs(a.door.z - b.door.z);
export const DEGATS = {
  ouvert(b) { return b.type !== RUINE && !b.al; },
  tirer(id, x, y, z, n, p, by) { // un projectile touche la façade n (0 nord, 1 sud, 2 ouest, 3 est) ; by : le joueur a tiré
    const b = this.city.B[id]; if (!b || b.type === RUINE || b.type === PARC) return null; b.dm = (b.dm || 0) + p / solidite(b); (b.im ||= []).push([x, y, z, n, p]); if (b.im.length > 24) b.im.shift();
    if (b.dm <= .3 && !(b.fi > 0) && !b.al && this.R() < (by ? p >= .2 : p * .15) && this.iv.reduce((a, i) => a + (i.k === 'feu'), 0) < (by ? 6 : 3)) this.embrase(b, 'des tirs', [x, y, z, n]); // un obus allume un début d'incendie
    if (b.dm > .3) b.nat = false; if (b.dm > .3) b.fi = Math.max(b.fi || 0, Math.min(1, (b.dm - .3) * 1.5)); if (b.dm > .45 && !b.al) { b.al = true; this.emit('news', { m: `${b.name} en feu : évacuation` }); } return b;
  },
  mur(x, z, dx, dz, max = 60) { // premier immeuble sur la trajectoire
    const B = this.city.B; for (let q = 3; q < max; q += 1) { const X = x + dx * q, Z = z + dz * q; for (const b of B) if (b.type !== PARC && Math.abs(X - b.x) < b.w / 2 && Math.abs(Z - b.z) < b.d / 2) { const e = [Z - (b.z - b.d / 2), b.z + b.d / 2 - Z, X - (b.x - b.w / 2), b.x + b.w / 2 - X], n = e.indexOf(Math.min(...e)); return { b, n, x: n === 2 ? b.x - b.w / 2 : n === 3 ? b.x + b.w / 2 : X, z: n === 0 ? b.z - b.d / 2 : n === 1 ? b.z + b.d / 2 : Z }; } } return null;
  },
  refuge(c, not) { // où aller quand l'immeuble visé est fermé
    const B = this.city.B, ok = i => i >= 0 && i !== not && this.ouvert(B[i]); if (ok(this.home[c])) return this.home[c]; const f = this.home[this.friend[c]]; if (ok(f)) return f;
    let r = null, bd = 1e9; const o = B[not] || B[this.loc[c]]; for (const b of B) if (b.type === 0 && !b.al && b.id !== not) { const d = dist(b, o) * (.7 + (c * 7919 % 97) / 97); if (d < bd) { bd = d; r = b; } } return r ? r.id : this.home[c];
  },
  incendies() { // toutes les deux secondes simulées
    for (const b of this.city.B) {
      if (b.type === RUINE) { if (b.fi > 0) b.fi = Math.max(0, b.fi - (1 + 2 * this.rain) / 900); continue; } if (!(b.dm > 0)) continue;
      if (b.fi > .05 && !b.nat && !b.al && !this.iv.some(i => i.k === 'feu' && i.b === b.id) || b.al && b.fi > 0 && !this.iv.some(i => i.k === 'feu' && i.b === b.id)) this.alerte({ k: 'feu', b: b.id, cause: 'des tirs' });
      if (b.nat) { // feu ordinaire : il gagne tant que personne ne l'arrose
        b.fi = Math.max(0, Math.min(1, b.fi + (b.eau ? -b.eau : .0052 * (1 - .4 * this.rain)))); b.dm = Math.min(.7, b.dm + b.fi * .0008); if (b.fi > .28 && !b.al) { b.al = true; this.emit('news', { m: `${b.name} : évacuation, le feu gagne` }); } if (!b.fi) { b.nat = false; b.fo = null; } else { if (b.al && b.occ > 0) this.vider(b); continue; } }
      if (b.dm >= 1) { this.effondrer(b); continue; }
      if (b.dm >= .75) { b.fi = Math.min(1, (b.fi || 0) + .1); b.dm += .024; b.al = true; } // la structure cède : le feu fait le reste en une vingtaine de secondes
      else if (b.fi > 0) b.fi = Math.max(0, b.fi - .005 * (1 + 2 * this.rain) - (b.eau || 0)); else { b.fi = 0; b.fo = null; if (b.al) { b.al = false; this.emit('news', { m: `${b.name} : feu éteint, les occupants reviennent`, good: 1 }); } b.dm = Math.max(0, b.dm - 1 / 2880); if (!b.dm) b.im = []; } // chantier : deux jours pour une réparation complète
      if (b.al && b.occ > 0) this.vider(b);
    }
  },
  vider(b) { let n = 8 + (b.occ >> 3); for (let c = 0; c < this.pop && n > 0; c++) if (this.st[c] === IN && this.loc[c] === b.id && this.but[c] !== 5) { n--; this.go(c, this.refuge(c, b.id), 1); } },
  remplacer(b, L, ok) { let r = null, bd = 1e9; for (const q of L) if (q !== b && this.ouvert(q) && ok(q)) { const d = dist(q, b); if (d < bd) { bd = d; r = q; } } return r; },
  effondrer(b) {
    const B = this.city.B, id = b.id, was = b.type, sub = b.sub, dedans = [], nom = b.name; for (let c = 0; c < this.pop; c++) if (this.st[c] === IN && this.loc[c] === id) dedans.push(c);
    b.vol0 = b.vol; b.h0 = b.h; b.type = RUINE; b.ru = this.t; b.dm = 1; b.fi = 1; b.al = false; delete b.sub; b.h = Math.min(4.5, 1.6 + b.h * .035); b.vol = 0; b.stock = b.raw = b.trash = 0; b.due = b.dueRaw = b.dueT = false; b.name = 'Ruines de ' + nom.replace(/^Ruines de /, '');
    // les services et les quartiers généraux déménagent ; une salle de spectacle est perdue
    if (['clinic', 'post', 'cab', 'hopital', 'caserne'].includes(sub)) { const r = this.remplacer(b, B, q => q.type === 1 && !q.sub && !this.fac.hq.includes(q.id)); if (r) { r.sub = sub; r.nom0 ??= r.name; r.name = nom; r.chg = true; } }
    const by = s => B.filter(q => q.sub === s); this.clinics = by('clinic'); this.posts = by('post'); this.cabs = by('cab'); this.hopitaux = by('hopital'); this.casernes = by('caserne'); const autre = q => q.type !== 0 && q.type !== PARC && !q.sub; this.gates = this.gates.map(g => g === b ? this.remplacer(b, B, autre) || g : g); if (this.depot === b) this.depot = this.remplacer(b, B, q => q.type === 4) || b;
    this.fac.hq = this.fac.hq.map((q, f) => { if (q !== id) return q; const r = this.remplacer(b, B, q => autre(q) && q.zone === f) || this.remplacer(b, B, autre); return r ? r.id : q; });
    // logements, emplois, véhicules au garage
    const H = B.filter(q => q.type === 0 && !q.al), W = B.filter(q => q.type && q.type !== RUINE && q.type !== PARC && q.sub !== 'ecole' && !q.al), EC = B.filter(q => q.sub === 'ecole' && !q.al); let reloges = 0; const ensemble = new Map(); // un foyer est relogé au même endroit
    for (let c = 0; c < this.pop; c++) {
      if (this.home[c] === id && H.length) { let r = ensemble.get(this.foy[c]) || null, bd = 1e9; for (let k = 0; k < 6 && !ensemble.has(this.foy[c]); k++) { const q = H[this.R() * H.length | 0], d = dist(q, b) + q.res * 2; if (d < bd) { bd = d; r = q; } } ensemble.set(this.foy[c], r); this.home[c] = r.id; r.res++; reloges++; this.fun[c] *= .4; }
      if (this.work[c] === id && this.age[c] < 18) { this.work[c] = EC.length ? EC[c % EC.length].id : -1; } else if (this.work[c] === id) { let r = -1; for (let k = 0; k < 6 && r < 0 && W.length; k++) { const q = W[this.R() * W.length | 0]; if (q.jobs < q.cap * 1.1 && (q.type === was || k > 3)) r = q.id; } this.work[c] = r; if (r >= 0) B[r].jobs++; }
      if (this.vb[c] === id) { if (this.vt[c] && this.vs[c] < 0 && this.st[c] === IN) this.vt[c] = 0; this.vb[c] = this.home[c]; }
    }
    b.res = b.jobs = 0; const file = this.gq.filter(q => q.b === b); this.gq = this.gq.filter(q => q.b !== b);
    for (const q of file) { if (q.jobs) { for (const j of q.jobs) if (j.b) { if (j.k === 'raw') j.b.dueRaw = false; else if (j.k === 'trash') j.b.dueT = false; else j.b.due = false; } } else { this.unspot({ to: q.sp }); this.vt[q.c] = 0; this.md[q.c] = 0; this.onFoot(q.c, b, B[this.dest[q.c]], dist(b, B[this.dest[q.c]]), 0); } }
    // ceux qui n'ont pas eu le temps de sortir
    let bl = 0; for (const c of dedans) if (bl < 9 && (c * 31 + id) % 3) { const a = c * 2.4, g = bl % 2 === 0, r = 1.5 + bl * .5; b.occ--; this.tick(c); this.dest[c] = this.refuge(c, id); this.next[c] = 1; this.trip[c] = this.t; this.gate[c] = -1; this.cross[c] = -1; this.md[c] = 0; this.st[c] = DOWN; this.x[c] = b.door.x + Math.cos(a) * r; this.z[c] = b.door.z + Math.sin(a) * r; this.ox[c] = this.oz[c] = 0; this.energy[c] *= g ? .2 : .6; this.downs.push({ c, x: this.x[c], z: this.z[c], g, t: this.t + (g ? 80 : 12 + bl) }); this.hurt++; bl++; } else this.go(c, this.refuge(c, id), 1);
    if (bl) this.samu(b.door.x, b.door.z);
    // les façades voisines sont touchées, sans réaction en chaîne ; la rue devant la porte reçoit les gravats
    for (const q of B) if (q !== b && q.block === b.block && q.type !== PARC && this.ouvert(q)) q.dm = Math.max(q.dm || 0, Math.min(.6, (q.dm || 0) + .14)); const r = this.boom(b.door.x, b.door.z, 7, false, 0); this.emit('chute', { b: id, r, bl, reloges, nom }); this.emit('news', { m: `Effondrement, ${nom} : ${reloges ? reloges + ' habitants à reloger, ' : ''}${bl ? bl + ' blessés' : 'aucun blessé'}` });
  },
  crash(id, v) { // un véhicule de la circulation est percuté violemment : il s'arrête, son conducteur descend ou tombe
    const k = this.cars.find(k => k.id === id); if (!k && this.cp) return this.cpCrash(id, v); if (!k || k.ph || k.susp) return null; const s = k.v, c = k.c, fac = k.fac; k.v = 0; const r = this.take(id); if (!r) { k.v = s; return null; } r.v = s; r.fac = fac; r.pol = !!k.pol || fac === 0; if (c >= 0 && v > 5 && this.st[c] === WALK) this.hit(c, r.x + Math.cos(r.h) * 1.9, r.z - Math.sin(r.h) * 1.9, v > 7 ? 8 : 4, 'auto'); if (v > 7 && !(r.y > 3)) this.epave(r.x, r.z, 'une collision'); return r; // 7 m/s encaissés : deux voitures qui se rencontrent à 50 km/h
  },
  bilan() { return this.city.B.filter(b => b.dm > 0 || b.chg).map(b => ({ i: b.id, d: b.dm || 0, f: b.fi || 0, a: b.al ? 1 : 0, r: b.type === RUINE ? b.ru : -1, n: b.name, s: b.sub, h: b.h, im: b.im || [], o: b.fo || null })); },
};
