// Basse-Lumière — un modèle du parc en fichier GLB, pour un logiciel 3D : une pièce par matière, avant vers +z, en mètres. Le véhicule seul, sans personne à bord.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { convert } from './fleet.js';

const LUIT = /^(phare|feu|neon|ecran|led|gyro|girouette|propulseur|pub|eclairage_interieur|vitrage_eclaire)$/, METAL = /^(chassis|jante|disque|barre)$/, COULEUR = { phare: '#dff2ff', feu: '#ff2030', pneu: '#15171a', bardage: '#1a1d21', chassis: '#7b8087', gyro: '#3a7cff', propulseur: '#6fc8ff' };
export async function glb(m) {
  const { solid, glass, lots } = convert(m.f(true)), racine = new THREE.Group(), T = new Map(); racine.name = m.n;
  for (const l of lots) { const hex = COULEUR[l.m] || '#' + (l.c || new THREE.Color('#888888')).getHexString(), k = l.m + hex; let q = T.get(k); if (!q) T.set(k, q = { nom: l.m, hex, verre: l.v || /^(vitrage|visiere)$/.test(l.m), P: [], N: [] }); const g = l.v ? glass : solid, p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = l.d * 3; i < (l.d + l.n) * 3; i++) { q.P.push(p[i]); q.N.push(n[i]); } }
  for (const q of T.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.N, 3)); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: q.nom, color: q.verre ? '#0d1824' : q.hex, side: THREE.DoubleSide, roughness: q.verre ? .08 : q.nom === 'peinture' ? .34 : METAL.test(q.nom) ? .3 : .7, metalness: METAL.test(q.nom) ? .8 : q.nom === 'peinture' ? .25 : 0, ...(q.verre ? { transparent: true, opacity: .45 } : {}), ...(LUIT.test(q.nom) ? { emissive: q.hex, emissiveIntensity: 1 } : {}) })); o.name = q.nom; racine.add(o); }
  return new GLTFExporter().parseAsync(racine, { binary: true });
}
