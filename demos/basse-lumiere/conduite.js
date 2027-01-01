// Basse-Lumière — conduire le véhicule choisi dans une autre page. L'éditeur de véhicules de STT envoie un modèle du parc, des couleurs et un équipage (commande.js) ;
// la ville le pose dans une rue et rend la main au jeu : portières, vitres, usure, sons, réglages de conduite, clavier, manette, doigt, photo et vidéo sont ceux du jeu. Mode d'emploi : docs/moteur.md
import { lisVehicule, embarque, debarque, teinte } from './commande.js';
import { INVITES } from './invites.js';
import { MODELS, teint, pickModel } from './fleet.js';
import { MIL, milId } from './factions.js';
import { SOS0 } from './secours-sim.js';
import { NOMS_MACHINES } from './engins-agricoles.js';
import { NOMS_FRET, FZ0, FZC } from './fret.js';
import { makeCar, discs, speedOf } from './drive.js';
import { ferme } from './quartiers.js';
import { SPM } from './sim.js';
import { N, P, PLACE } from './ville.js';

// profils : freinage, adhérence, braquage, accélération, part de la météo ; ils s'ajoutent aux réglages du modèle (drive.js)
export const PROFILS = { realiste: [1, 1, 1, 1, 1], assistee: [1.25, 1.15, 1.05, 1.1, .5], arcade: [1.6, 1.45, 1.15, 1.25, .25] };
export const reglages = (s, profil) => { const P = PROFILS[profil] || PROFILS.assistee; return { br: s.br * P[0], mu: s.mu * P[1], sm: s.sm * P[2], acc: s.acc * P[3], meteo: P[4] }; };
// Le numéro du véhicule dit au jeu ce qu'il est : essieux, gyrophares, tourelle, terrain. On en prend un que la simulation n'utilise pas ; n change d'une fois à l'autre
const SECOURS = ['Ambulance', 'Engin de pompiers', 'Unité de secours'], CHAMPS = [n => 13e6 + 4900 + n, n => 13e6 + 9900 + n, n => 1301e4 + 4900 + n, n => 1302e4 + 9900 + n, n => 124e5 + 9e4 + n, n => 1305e4 + 4900 + n, n => 1301e4 + 9900 + n], CIVIL = 787000;
export function numero(m, n = 0) {
  const s = SECOURS.indexOf(m.n), a = MIL.findIndex(q => q.n === m.n), c = NOMS_MACHINES.indexOf(m.n), f = NOMS_FRET.indexOf(m.n); if (s >= 0) return SOS0 + s * 1e5 + 99900 + n; if (a >= 0) return milId(a, 0, 99900 + n); if (c >= 0) return CHAMPS[c](n); if (f >= 0) return [FZ0, FZC][f] + 99900 + n;
  for (let i = CIVIL, k = MODELS.findIndex(q => q.n === m.n); ; i++) if (!INVITES.has(i) && pickModel(m.kind, i) === k && !n--) return i;
}
/** Où poser le véhicule : au milieu d'un tronçon, dans la file de droite, tourné vers la grande place. libre(x, z, h) dit s'il y a de la place. */
export function depart({ N, P, place, ferme, libre, file = 4.25 }) { // file : écart à l'axe de la rue ; les gros véhicules serrent moins les voitures garées
  const L = [], [ox, oz] = place.map(v => (v + .5) * P), F = file;
  for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) for (const v of [0, 1]) if (!ferme(v, v ? i : j, v ? j : i)) for (const s of [1, -1]) { const a = i * P, m = (j + .5) * P, q = v ? { x: a - s * F, z: m, h: s > 0 ? 0 : Math.PI } : { x: m, z: a + s * F, h: s * Math.PI / 2 }, dx = ox - q.x, dz = oz - q.z, d = Math.hypot(dx, dz), face = (dx * Math.sin(q.h) + dz * Math.cos(q.h)) / d; L.push([d + (1 - face) * 60 + (d < P ? 90 : 0), q]); }
  L.sort((a, b) => a[0] - b[0]); return (L.find(([, q]) => libre(q.x, q.z, q.h)) || L[0])[1];
}

/** Le lien avec le jeu. bl : ce que game.js montre de lui ; dit : le message vers la page qui accueille. */
export function makeConduite(bl, dit) {
  let c = null, v = null, s0 = null, B = null, rang, profil = 'assistee', T = 0, vu = '', tour = 0;
  const libre = (s, id, devant = 9) => (x, z, h) => { // devant : la place laissée devant et derrière ; les voitures garées le long de la file ne gênent pas
     if (bl.W.port.dans(x, z)) return false; const D = discs({ x, z, h, kind: 0, s: { ...s, hl: s.hl + (devant ? 2.5 : 0) } }); if (D.some(([a, b, r]) => bl.around(a, b).some(o => o[4] > .45 && a > o[0] - r && a < o[1] + r && b > o[2] - r && b < o[3] + r))) return false; for (const [q] of bl.vehicles()) { const a = q.x - x, b = q.z - z, sn = Math.sin(h), cs = Math.cos(h); if (q.id !== id && Math.abs(a * cs - b * sn) < s.hw + 1.35 && Math.abs(a * sn + b * cs) < s.hl + 2.6 + devant) return false; } return true; };
  const large = () => (B.max.x - B.min.x) / 2, file = () => large() > 2 ? 1.6 : large() > 1.2 ? 3.1 : 4.25, pose = q => { Object.assign(c, { x: q.x, z: q.z, h: q.h, vx: 0, vz: 0, vy: 0, w: 0, st: 0, roll: 0, pitch: 0, pi: 0, voie: null }); c.y = Math.max(0, bl.pays.sol(q.x, q.z) || 0); };
  const S = {
    get voiture() { return c; }, get enRoute() { return !!c && bl.me.mode !== 'title'; },
    /** Prend le volant du véhicule demandé. Il repart d'où il était s'il y a la place, sinon d'une rue proche de la grande place. */
    prends(o) {
      const n = lisVehicule(o); if (!n) return false; const avant = c && { x: c.x, z: c.z, h: c.h }; S.retire(); v = n; tour ^= 1; const id = numero(v.m, tour); let r;
      if (v.imposee) r = bl.W.fleet[v.rang]; else { const q = bl.W.invite(teint(v.rang, v), rang); rang = q.k; r = q.r; bl.modele(rang); INVITES.set(id, { k: rang, n: v.m.n }); } // un modèle repeint s'ajoute à la flotte, sous son nom ; une livrée imposée est déjà dans le parc
      B = r.boite; c = makeCar({ id, kind: v.m.kind, x: 0, z: 0, h: 0 }, v.m.n); s0 = { ...c.s }; Object.assign(c.s, reglages(s0, profil)); c.s.teinte = teinte(v.neon || '#58e6ff', v.neon ? 1 : .4); /* sans néon choisi, une lueur discrète sous la caisse */ c.ok = true;
      const g = { ...c.s, hw: Math.max(c.s.hw, large()), hl: Math.max(c.s.hl, (B.max.z - B.min.z) / 2) }, L = libre(g, id), ici = avant && libre(g, id, 0)(avant.x, avant.z, avant.h) ? avant : null; pose(ici || depart({ N, P, place: PLACE, ferme, libre: L, file: file() }));
      if (bl.W.gens) embarque(bl.W.gens, bl.bord, id, v.equipage, v.m.kind === 4 ? 1 : r.places.length, true);
      if (bl.me.mode === 'title') { bl.libre(true); bl.commence(); } else S.pied(); Object.assign(bl.me, { x: c.x, z: c.z, y: 0, snap: true }); bl.board(c); return true;
    },
    get taille() { return B && { l: B.max.z - B.min.z, w: B.max.x - B.min.x }; },
    /** À pied dans la rue, d'où que l'on vienne : bus, tram, immeuble, quai. */
    pied() { const me = bl.me; if (bl.ride) { bl.secours(bl.ride); bl.leaveCar(1); } bl.portes.coupe(); me.plat = me.asc = null; me.in = false; me.y = 0; me.toit = undefined; if (me.mode === 'train' || me.mode === 'taxi') bl.send({ k: 'off' }); me.mode = 'walk'; },
    retire() { if (!c) return; if (bl.ride === c) { bl.secours(c); bl.leaveCar(1); } const i = bl.parked.indexOf(c); if (i >= 0) bl.parked.splice(i, 1); INVITES.delete(c.id); c = null; },
    profil(p) { if (!Object.hasOwn(PROFILS, p)) return; profil = p; if (c) Object.assign(c.s, reglages(s0, p)); },
    /** Fin : la ville redevient un décor, et l'on redevient le coursier. */
    rends() { if (bl.me.mode === 'title') return; S.pied(); S.retire(); if (bl.W.gens) debarque(bl.W.gens, bl.bord); bl.me.mode = 'title'; },
    /** Remet sur la route : la place la plus proche du départ. */
    remets() { if (!c) return; if (bl.ride !== c) { S.pied(); const i = bl.parked.indexOf(c); if (i >= 0) bl.parked.splice(i, 1); } Object.assign(c, { hp: 1, zf: 0, zr: 0, zg: 0, zd: 0, warned: 0, feu: 0 }); pose(depart({ N, P, place: PLACE, ferme, libre: libre(c.s, c.id), file: file() })); if (bl.ride !== c) bl.board(c); bl.yaw = c.h; },
    /** Quelques fois par seconde : où l'on en est, pour la page qui accueille. */
    frame(now) { if (now - T < 150) return; T = now; const m = { mode: bl.me.mode, h: Math.round((bl.H ?? bl.al / SPM / 60 % 24) * 60) / 60, vit: bl.ride ? Math.round(Math.abs(speedOf(bl.ride)) * 36) / 10 : 0, auVolant: !!c && bl.ride === c, etat: c ? Math.round((c.hp ?? 1) * 100) / 100 : 0, photo: !!bl.photo?.on, film: !!bl.photo?.filme }, s = JSON.stringify(m); if (s !== vu) { vu = s; dit('route', m); } },
  };
  return S;
}
