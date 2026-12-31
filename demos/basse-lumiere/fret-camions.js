// Basse-Lumière — les deux véhicules de la ville qui vont chercher le fret : le porte-conteneur (le C-TRUCK 980, plateau nu) et le camion-citerne Scarabée N2. Construits pour la flotte (fleet.js) : avant vers −x, y vers le haut ; ils ont donc les phares, l'équipage et les niveaux de détail de toutes les voitures.
import * as THREE from 'three';
import { PLANCHES } from './autos.js';
import { engin } from './fret-engins.js';
import { CODES } from './atelier.js';
import { NOMS_FRET, PLATEAU } from './fret.js';
const NOIR = '#23272b', F = '#3a4046';
export const CAMIONS_FRET = {
  boxe(s) { // le camion de la ville, sans son conteneur fixe
    PLANCHES.camion(s, 5.9, -4.42, true); const b = new THREE.Box3(); s.g.updateMatrixWorld(true); for (const o of [...s.g.children]) if (o.name !== 'roue' && !o.name.startsWith('equipage') && b.setFromObject(o).min.x > -1.82 && b.max.y > 1.10) s.g.remove(o);
    const { y, z } = PLATEAU; for (const e of [-1, 1]) s.box(6.04, .16, .18, 'caisse', z, y - .10, e * 1.06, null, NOIR); for (let q = 0; q < (s.hi ? 6 : 2); q++) s.box(.16, .14, 1.98, 'caisse', z - 2.95 + q * (s.hi ? 1.18 : 5.9), y - .10, 0, null, F); s.box(.06, .72, 2.2, 'caisse', -1.80, y + .33, 0, null, '#4a5058'); s.box(.20, .10, 2.3, 'caisse', 4.18, .92, 0, null, F); if (!s.hi) return;
    for (const e of [-1, 1]) { for (const t of [-1, 1]) s.box(.20, .05, .20, 'caisse', z + t * 2.93, y - .025, e * 1.11, null, '#d8a21a'); s.box(5.4, .07, .012, 'caisse', z, y - .09, e * 1.154, null, '#dfe3e5'); for (let q = 0; q < 6; q++) s.box(.40, .072, .014, 'caisse', z - 2.35 + q * .94, y - .09, e * 1.155, null, '#b7342a'); }
  },
  scarabee(s) { // la forme vient de l'atelier du fret : nez vers -z ; ici le nez est vers -x
    const E = engin('scarabee', { niveau: s.hi ? 0 : 1 }), { TOLE, METAL, NOIR: NO, VITRE, LISERE, PHARE, FEU, PATIN, ECRAN, GYRO } = CODES, M = { [VITRE]: 'vitrage', [PHARE]: 'phare', [FEU]: 'feu', [PATIN]: 'pneu', [LISERE]: 'led', [ECRAN]: 'led', [GYRO]: 'gyro' }, c = new THREE.Color();
    const pose = (g, dans, o = [0, 0, 0]) => { const L = new Map(); for (let i = 0; i < g.m.length; i += 3) { const m = M[g.m[i]] || 'caisse', k = m === 'vitrage' || m === 'phare' || m === 'feu' || m === 'pneu' || m === 'gyro' ? m : m + [0, 1, 2].map(a => Math.round(g.c[i * 3 + a] * 32)).join(','); let q = L.get(k); if (!q) { c.setRGB(g.c[i * 3], g.c[i * 3 + 1], g.c[i * 3 + 2], THREE.SRGBColorSpace); L.set(k, q = { m, c: '#' + c.getHexString(), p: [], n: [] }); } for (let j = i; j < i + 3; j++) { q.p.push(g.p[j * 3 + 2], g.p[j * 3 + 1], -g.p[j * 3]); q.n.push(g.n[j * 3 + 2], g.n[j * 3 + 1], -g.n[j * 3]); } } for (const q of L.values()) { const x = s.tri(q.p, q.m, q.m === 'caisse' || q.m === 'led' ? q.c : null, q.n); if (dans) { s.g.remove(x); dans.add(x); } } };
    for (const g of E.groupes) pose(g); for (const r of E.meta.roues) { const q = new THREE.Group(); q.name = 'roue'; q.position.set(r.z, r.y, -r.x); if (r.cote < 0) q.rotation.y = Math.PI; pose(E.roue, q); s.g.add(q); }
    if (s.hi) for (const p of E.meta.places) s.bord(p.role === 'conducteur' ? 9 : 4, p.p[2], p.p[1], -p.p[0], { lean: -.06, conduit: p.role === 'conducteur', livree: '#3a4a5a' });
  },
};
export const MODELES_FRET = own => ['boxe', 'scarabee'].map((k, i) => ({ kind: 1, n: NOMS_FRET[i], part: 0, paint: 3, f: h => own(k, h) }));
