// Basse-Lumière — conduire le véhicule d'une autre page. L'éditeur de véhicules de STT envoie des réglages (type, variantes, couleurs, équipage), jamais de géométrie ;
// la ville construit le modèle elle-même, l'ajoute à sa flotte et rend la main au jeu : clavier, manette, doigt, sons, photo et vidéo sont ceux du jeu. Mode d'emploi : docs/moteur.md
import { VARIANTS, DEFAULTS, DEFAULT_CREW } from './cyber/vehicles.js';
import { INVITES, INV0 } from './invites.js';
import { modeleInvite, articule, ATTELAGE } from './fleet.js';
import { makeCar, discs, speedOf } from './drive.js';
import { ferme } from './quartiers.js';
import { SPM } from './sim.js';
import { N, P, PLACE } from './ville.js';

// type : [type du jeu, nom affiché, hauteur des yeux, premier numéro]
const TYPES = { voiture: [0, 'Coupé urbain', 1.0], camion: [1, 'Porteur cargo', 2.35], moto: [3, 'Deux-roues', 1.5], bus: [4, 'Bus de ville', 1.95] };
// tenue de route : braquage (rad), adhérence et freinage (g), masse (t), vitesse de pointe (m/s), accélération (m/s²), marche arrière (m/s). Valeurs de la démo « Véhicules cyber » de STT
const ROUTE = {
  voiture: { Fastback: [.62, .95, 1, 1.5, 58, 8.5, 8], Berline: [.60, .90, .97, 1.75, 52, 7, 8], 'Pick-up': [.57, .80, .90, 2.25, 46, 6, 7] },
  moto: { Roadster: [.55, 1, .95, .29, 64, 9.5, 2.5], Speeder: [.45, 1.05, 1, .30, 72, 11, 2.5], Trail: [.66, .88, .85, .28, 50, 8.5, 2.5] },
  camion: { Court: [.72, .62, .72, 7.5, 30, 3.6, 5], Standard: [.68, .56, .67, 11, 28, 3, 5], Long: [.64, .50, .62, 15, 26, 2.5, 4] },
  bus: { 'Standard 12 m': [.76, .42, .58, 13.5, 24, 2.3, 4], 'Articulé 18 m': [.76, .40, .55, 19, 22, 1.9, 3.5] },
};
// profils : freinage, adhérence, braquage, accélération, part de la météo
export const PROFILS = { realiste: [1, 1, 1, 1, 1], assistee: [1.25, 1.15, 1.05, 1.1, .5], arcade: [1.6, 1.45, 1.15, 1.25, .25] };
const CLE = { voiture: 'forme', moto: 'forme', camion: 'longueur', bus: Object.keys(VARIANTS.bus)[0] }, couleur = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d, membre = (v, d) => Number.isInteger(v) && v >= 0 && v < 12 ? v : d;

/** Ce que l'autre page demande, vérifié : tout ce qui n'est pas connu reprend sa valeur d'origine. */
export function lisVehicule(o) {
  if (!o || typeof o !== 'object' || !Object.hasOwn(TYPES, o.type)) return null; const t = o.type, V = VARIANTS[t], opts = { ...DEFAULTS[t] }, c = o.couleurs || {};
  for (const k in V) if (V[k].includes(o.opts?.[k])) opts[k] = o.opts[k];
  return { type: t, kind: TYPES[t][0], nom: typeof o.nom === 'string' && o.nom.trim() ? o.nom.trim().slice(0, 40) : TYPES[t][1], opts, couleurs: { body: couleur(c.body, '#7d8896'), neon: couleur(c.neon, '#22e0d6'), trim: couleur(c.trim, '#3c434c') }, conducteur: membre(o.conducteur, DEFAULT_CREW[t]), passager: membre(o.passager, null), livree: couleur(o.livree, '#2a3442') };
}
/** Les réglages de conduite du véhicule, à poser sur ceux du jeu. d : { l, w, essieux : [z…] } mesurés sur le modèle, avant vers +z. */
export function reglages(v, d, profil = 'assistee') {
  const [sm, mu, br, tonnes, vm, acc, rv] = ROUTE[v.type][v.opts[CLE[v.type]]], P = PROFILS[profil] || PROFILS.assistee, n = v.type === 'camion' ? parseInt(v.opts.essieux, 10) - 2 || 0 : 0, clos = v.type === 'moto' && v.opts.habitacle === VARIANTS.moto.habitacle[1] ? 1 : 0;
  const E = [...d.essieux].sort((a, b) => b - a), av = E[0] ?? d.l * .3, ar = E.length > 1 ? E.slice(1).reduce((a, b) => a + b, 0) / (E.length - 1) : -d.l * .3;
  return { variante: v.opts[CLE[v.type]], acc: acc * P[3], vm, br: (br + .03 * n) * 9.81 * P[0], mu: (mu + .02 * n - .05 * clos) * P[1], sm: sm * P[2], rv, tonnes: tonnes + 1.8 * n + .07 * clos, meteo: P[4], hw: d.w / 2, hl: d.l / 2, long: d.l, wb: Math.max(1.2, av - ar), lr: Math.max(.3, -ar), cy: TYPES[v.type][2] };
}
// Le néon sous la caisse, au sol (world.js, fleet) : sa couleur voyage dans un seul nombre, cinq bits par teinte
export const teinte = neon => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(neon.slice(i, i + 2), 16) / 255) ** 2.2), m = 31 / Math.max(r, g, b, .02); return 1e4 + Math.round(r * m) * 1024 + Math.round(g * m) * 32 + Math.round(b * m) + .5; };
/** Où poser le véhicule : au milieu d'un tronçon, dans la file de droite, tourné vers la grande place. libre(x, z, h) dit s'il y a de la place. */
export function depart({ N, P, place, ferme, libre, file = 4.25 }) { // file : écart à l'axe de la rue ; les gros véhicules serrent moins les voitures garées
  const L = [], [ox, oz] = place.map(v => (v + .5) * P), F = file;
  for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) for (const v of [0, 1]) if (!ferme(v, v ? i : j, v ? j : i)) for (const s of [1, -1]) { const a = i * P, m = (j + .5) * P, q = v ? { x: a - s * F, z: m, h: s > 0 ? 0 : Math.PI } : { x: m, z: a + s * F, h: s * Math.PI / 2 }, dx = ox - q.x, dz = oz - q.z, d = Math.hypot(dx, dz), face = (dx * Math.sin(q.h) + dz * Math.cos(q.h)) / d; L.push([d + (1 - face) * 60 + (d < P ? 90 : 0), q]); }
  L.sort((a, b) => a[0] - b[0]); return (L.find(([, q]) => libre(q.x, q.z, q.h)) || L[0])[1];
}

/** Le lien avec le jeu. bl : ce que game.js montre de lui ; dit : le message vers la page qui accueille. */
export function makeConduite(bl, dit) {
  let c = null, v = null, d = null, rang, rang2, profil = 'assistee', T = 0, vu = '';
  const libre = (s, id, devant = 9) => (x, z, h) => { // devant : la place laissée devant et derrière ; les voitures garées le long de la file ne gênent pas
     if (bl.W.port.dans(x, z)) return false; const D = discs({ x, z, h, kind: 0, s: { ...s, hl: s.hl + (devant ? 2.5 : 0) } }); if (D.some(([a, b, r]) => bl.around(a, b).some(o => o[4] > .45 && a > o[0] - r && a < o[1] + r && b > o[2] - r && b < o[3] + r))) return false; for (const [q] of bl.vehicles()) { const a = q.x - x, b = q.z - z, sn = Math.sin(h), cs = Math.cos(h); if (q.id !== id && Math.abs(a * cs - b * sn) < s.hw + 1.35 && Math.abs(a * sn + b * cs) < s.hl + 2.6 + devant) return false; } return true; };
  function mesure(r) { const b = r.boite, K = r.near.g.attributes.aK, E = new Set(); for (let i = 0; i < K.count; i++) if (K.getY(i) > .05) E.add(Math.round(K.getZ(i) * 20) / 20); return { l: b.max.z - b.min.z, w: (b.max.x - b.min.x) * .96, essieux: [...E] }; }
  const file = () => c.s.hw > 1.15 ? 3.1 : 4.25, pose = q => { Object.assign(c, { x: q.x, z: q.z, h: q.h, vx: 0, vz: 0, vy: 0, w: 0, st: 0, roll: 0, pitch: 0, pi: 0, voie: null }); c.y = Math.max(0, bl.pays.sol(q.x, q.z) || 0); c.suit?.(0, true); };
  // la caisse arrière d'un bus articulé suit son attelage sans glisser de côté, comme une remorque ; elle ne plie pas à plus de 52 degrés
  function attele(c, { id, avant, arriere, essieu, d }) {
    const R = c.remorque = { id, kind: 4, x: 0, y: 0, z: 0, h: 0, st: 0, odo: 0, brake: 0, pi: 0, vx: 0, vz: 0, s: { hw: d.w / 2, hl: d.l / 2, long: d.l, teinte: c.s.teinte } }; let X = null, Z;
    c.suit = (dt, net) => { const x = c.x - Math.sin(c.h) * avant, z = c.z - Math.cos(c.h) * avant; if (net || X === null) R.h = c.h; else { const dx = x - X, dz = z - Z; R.h += (dx * Math.cos(R.h) - dz * Math.sin(R.h)) / essieu; const e = (c.h - R.h + Math.PI * 9) % (Math.PI * 2) - Math.PI; if (Math.abs(e) > .9) R.h = c.h - Math.sign(e) * .9; } X = x; Z = z;
      R.x = x - Math.sin(R.h) * arriere; R.z = z - Math.cos(R.h) * arriere; R.y = c.y; R.pi = c.pi; R.brake = c.brake; R.odo = c.odo; for (const k of ['zg', 'zd', 'hp']) R[k] = c[k]; };
  }
  const S = {
    get voiture() { return c; }, get enRoute() { return !!c && bl.me.mode !== 'title'; },
    /** Prend le volant du véhicule demandé. Il repart d'où il était s'il y a la place, sinon d'une rue proche de la grande place. */
    prends(o) {
      const n = lisVehicule(o); if (!n) return false; const avant = c && { x: c.x, z: c.z, h: c.h }, vieux = c?.id; S.retire(); v = n; const A = articule(v), M = modeleInvite(v, A ? 0 : undefined), r = bl.W.invite(M, rang); rang = r.k; bl.modele(rang); d = mesure(r.r); const id = vieux === INV0 ? INV0 + 1 : INV0; INVITES.clear(); INVITES.set(id, { k: rang, n: v.nom });
      c = makeCar({ id, kind: v.kind, x: 0, z: 0, h: 0 }, v.nom); Object.assign(c.s, reglages(v, d, profil), { teinte: teinte(v.couleurs.neon) }); c.ok = true; let long = d.l;
      if (A) { const m = modeleInvite(v, 1), q = bl.W.invite(m, rang2), e = mesure(q.r), id2 = id + 10; rang2 = q.k; bl.modele(rang2); INVITES.set(id2, { k: rang2, n: v.nom }); long += e.l; attele(c, { id: id2, avant: ATTELAGE - M.milieu, arriere: m.milieu - ATTELAGE, essieu: m.milieu - ATTELAGE - e.essieux[0], d: e }); }
      c.s.recul = v.kind === 4 ? 8.5 + long / 2 : v.kind === 1 ? 7.2 + long * .6 : 0; const g = { ...c.s, hl: long / 2 + (A ? 3 : 0) }, L = libre(g, id), ici = avant && libre(g, id, 0)(avant.x, avant.z, avant.h) ? avant : null; pose(ici || depart({ N, P, place: PLACE, ferme, libre: L, file: file() }));
      if (bl.me.mode === 'title') { bl.libre(true); bl.commence(); } else S.pied(); Object.assign(bl.me, { x: c.x, z: c.z, y: 0, snap: true }); bl.board(c); return true;
    },
    /** À pied dans la rue, d'où que l'on vienne : bus, tram, immeuble, quai. */
    pied() { const me = bl.me; if (bl.ride) { bl.secours(bl.ride); bl.leaveCar(1); } bl.portes.coupe(); me.plat = me.asc = null; me.in = false; me.y = 0; me.toit = undefined; if (me.mode === 'train' || me.mode === 'taxi') bl.send({ k: 'off' }); me.mode = 'walk'; },
    retire() { if (!c) return; if (bl.ride === c) { bl.secours(c); bl.leaveCar(1); } const i = bl.parked.indexOf(c); if (i >= 0) bl.parked.splice(i, 1); c = null; },
    profil(p) { if (!Object.hasOwn(PROFILS, p)) return; profil = p; if (c) Object.assign(c.s, reglages(v, d, p)); },
    /** Fin : la ville redevient un décor. */
    rends() { if (bl.me.mode === 'title') return; S.pied(); S.retire(); bl.me.mode = 'title'; },
    /** Remet sur la route : la même place si elle est libre, sinon la plus proche du départ. */
    remets() { if (!c) return; if (bl.ride !== c) { S.pied(); const i = bl.parked.indexOf(c); if (i >= 0) bl.parked.splice(i, 1); } Object.assign(c, { hp: 1, zf: 0, zr: 0, zg: 0, zd: 0, warned: 0, feu: 0 }); pose(depart({ N, P, place: PLACE, ferme, libre: libre({ ...c.s, hl: c.s.hl + (c.remorque ? 6 : 0) }, c.id), file: file() })); if (bl.ride !== c) bl.board(c); bl.yaw = c.h; },
    /** Quelques fois par seconde : où l'on en est, pour la page qui accueille. */
    frame(now) { if (now - T < 150) return; T = now; const m = { mode: bl.me.mode, h: Math.round((bl.H ?? bl.al / SPM / 60 % 24) * 60) / 60, vit: bl.ride ? Math.round(Math.abs(speedOf(bl.ride)) * 36) / 10 : 0, auVolant: !!c && bl.ride === c, etat: c ? Math.round((c.hp ?? 1) * 100) / 100 : 0, photo: !!bl.photo?.on, film: !!bl.photo?.filme }, s = JSON.stringify(m); if (s !== vu) { vu = s; dit('route', m); } },
  };
  return S;
}
