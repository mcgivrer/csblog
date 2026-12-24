// Véhicules cyber « néo low poly » : facettes biseautées, LED, jantes à rayons, habitacles creusés,
// bus de ville d'Infinity Network City, et l'équipage de Space Travel & Transport aux commandes.
// Quatre niveaux de détail (LOD0 vitrine → LOD3 lointain). Mètres, y vers le haut, avant vers −x, base à y = 0.
import * as THREE from 'three';
import { crew, buildCrewMember, genome, COMPANIES } from './personnages.js';

export const PALETTES = {
  body:   ['#7d8896', '#b3405f', '#37414f', '#d97a3d', '#4a5462', '#e3e0d8'],
  neon:   ['#22e0d6', '#ff2f7b', '#7c4dff', '#b6ff3a', '#ff9d29', '#3ea8ff'],
  trim:   ['#3c434c', '#5c6b80', '#8f7a48', '#23262a']
};

/** Lignes de bus d'Infinity Network City (couleurs de BUS_COL, destinations de BUS_DEST). */
export const BUS_LINES = [
  { n: 1, dest: 'Gare Centrale', hex: '#5eead4' },
  { n: 2, dest: 'Néo-Port', hex: '#ffb454' },
  { n: 3, dest: 'Aérodrome Sud', hex: '#b79af0' },
  { n: 4, dest: 'Quartier Lumia', hex: '#6ab7ff' },
  { n: 5, dest: 'Campus Orbita', hex: '#ff7a8a' }
];

// Variantes proposées par châssis
export const VARIANTS = {
  voiture: { forme: ['Fastback', 'Berline', 'Pick-up'] },
  camion:  { longueur: ['Court', 'Standard', 'Long'], essieux: ['1 essieu', '2 essieux', '3 essieux'] },
  moto:    { forme: ['Roadster', 'Speeder', 'Trail'], habitacle: ['Ouvert', 'Fermé'], casque: ['Visière opaque', 'Visière fumée'] },
  bus:     { modèle: ['Standard 12 m', 'Articulé 18 m'], ligne: ['L1', 'L2', 'L3', 'L4', 'L5'], affluence: ['Vide', 'Calme', 'Plein'] }
};

export const DEFAULTS = {
  voiture: { forme: 'Fastback' },
  camion:  { longueur: 'Standard', essieux: '2 essieux' },
  moto:    { forme: 'Roadster', habitacle: 'Ouvert', casque: 'Visière opaque' },
  bus:     { modèle: 'Standard 12 m', ligne: 'L2', affluence: 'Calme' }
};

/** Conducteur par défaut de chaque châssis (index dans l'équipage STT). */
export const DEFAULT_CREW = { voiture: 3, camion: 0, moto: 4, bus: 5 };

/** Niveaux de détail ; les distances sont celles conseillées pour Infinity Network City. */
export const LODS = [
  { nom: 'Vitrine', court: 'LOD0', usage: 'visualiseur, gros plans' },
  { nom: 'Proche', court: 'LOD1', usage: 'ville, jusqu\'à 25 m' },
  { nom: 'Moyen', court: 'LOD2', usage: 'ville, de 25 à 90 m' },
  { nom: 'Lointain', court: 'LOD3', usage: 'ville, au-delà de 90 m' }
];

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerpN = (a, b, t) => a + (b - a) * t;

/* Réglages du niveau de détail en cours (les constructeurs sont synchrones). */
let Q = quality(0);
function quality(lod) {
  const l = clamp(lod | 0, 0, 3);
  return {
    lod: l,
    bevel: l <= 1 ? 1 : 0,          // chanfreins
    seg: [30, 12, 10, 6][l],        // segments des roues
    spokes: l <= 1,                 // rayons, moyeu
    fine: l === 0,                  // disques, étriers, ailettes, poignées, nervures…
    detail: l <= 1,                 // rétros, bas de caisse, aileron, arceaux…
    hollow: l <= 1,                 // habitacle creusé, vitrage transparent
    crew: l === 0 ? 0 : l === 1 ? 1 : -1,
    simple: l === 3                 // silhouettes simplifiées
  };
}

function mats(c) {
  const phys = (name, o) => { const m = new THREE.MeshPhysicalMaterial({ flatShading: true, ...o }); m.name = name; return m; };
  const std = (name, o) => { const m = new THREE.MeshStandardMaterial({ flatShading: true, ...o }); m.name = name; return m; };
  const glow = (name, hex, k) => std(name, { color: hex, emissive: new THREE.Color(hex), emissiveIntensity: k, roughness: 0.3, metalness: 0 });
  const M = {
    paint: Q.lod <= 1
      ? phys('peinture', { color: c.body, roughness: 0.42, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3 })
      : std('peinture', { color: c.body, roughness: 0.42, metalness: 0.3 }),
    neon: glow('neon', c.neon, 2.6),
    screen: glow('ecran', c.neon, 0.9),
    head: glow('phare', '#eaf6ff', 3.4),
    tail: glow('feu', '#ff2448', 2.6),
    glass: Q.hollow
      ? phys('vitrage', { color: '#0d1824', roughness: 0.1, metalness: 0.15, specularIntensity: 0.45, envMapIntensity: 0.8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, flatShading: false })
      : std('vitrage', { color: '#0b121b', roughness: 0.12, metalness: 0.55 }),
    trim: std('chassis', { color: c.trim, roughness: 0.42, metalness: 0.55 }),
    clad: std('bardage', { color: '#15181d', roughness: 0.55, metalness: 0.2 }),
    rubber: std('pneu', { color: '#121316', roughness: 0.88, metalness: 0 }),
    rim: Q.lod <= 1 ? phys('jante', { color: '#a7b0ba', roughness: 0.26, metalness: 0.88 }) : std('jante', { color: '#a7b0ba', roughness: 0.3, metalness: 0.8 }),
    disc: std('disque', { color: '#565b62', roughness: 0.38, metalness: 0.7 }),
    cabin: std('habitacle', { color: '#1b1e24', roughness: 0.78, metalness: 0.05 }),
    trimIn: std('garniture', { color: '#2b3039', roughness: 0.7, metalness: 0.05 }),
    seat: std('sellerie', { color: '#2a2e36', roughness: 0.7, metalness: 0.05 })
  };
  return M;
}

/** Profil latéral (x = longueur, y = hauteur) extrudé sur `width` en z, arêtes chanfreinées ;
 *  `sculpt(x, y)` resserre la coupe autour de z = 0 (fuseau en plan, rentré de caisse). */
function slab(pts, width, mat, name, { z = 0, bevel = 0.035, sculpt = null, open = false } = {}) {
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const b = Math.min(bevel * Q.bevel, width * 0.3);
  const depth = Math.max(0.002, width - 2 * b);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, steps: 1, curveSegments: 4 });
  geo.translate(0, 0, -depth / 2 + z);
  if (sculpt) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * sculpt(p.getX(i), p.getY(i)));
  }
  if (open) dropDownFaces(geo);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}
/** Retire les faces tournées vers le bas (dessous d'un vitrage posé sur un habitacle ouvert). */
function dropDownFaces(geo) {
  const P = geo.attributes.position, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.y > -0.6) for (let k = 0; k < 3; k++) keep.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k));
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
}

function box(w, h, d, mat, name, pos, rot) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.name = name;
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}
function cyl(r1, r2, h, mat, name, pos, rot, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, Q.lod >= 2 ? Math.min(seg, 6) : seg), mat);
  m.name = name;
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

/** Contour d'une caisse : ligne de toit (de l'avant bas à l'arrière bas), puis plancher avec passages de roues. */
function outline(top, yb, arches, nudge = 0.08) {
  const pts = top.map(p => [p[0], p[1]]);
  const tail = top[top.length - 1], nose = top[0];
  pts.push([tail[0] - nudge, yb]);
  for (const a of [...arches].sort((p, q) => q.x - p.x)) {
    const s0 = Math.asin(clamp((yb - a.cy) / a.r, -1, 1));
    const a0 = s0, a1 = Math.PI - s0, n = [12, 12, 6, 3][Q.lod];
    for (let k = 0; k <= n; k++) { const t = a0 + (a1 - a0) * k / n; pts.push([a.x + a.r * Math.cos(t), a.cy + a.r * Math.sin(t)]); }
  }
  pts.push([nose[0] + nudge, yb]);
  return pts;
}
/** Découpe d'un polygone par un demi-plan (Sutherland–Hodgman). */
function clipPoly(pts, inside, cut) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push(cut(a, b));
  }
  return out;
}
const clipX = (pts, x0, keepAbove) => clipPoly(pts, p => keepAbove ? p[0] >= x0 : p[0] <= x0, (a, b) => [x0, a[1] + (x0 - a[0]) / (b[0] - a[0]) * (b[1] - a[1])]);
const clipY = (pts, y0, keepAbove) => clipPoly(pts, p => keepAbove ? p[1] >= y0 : p[1] <= y0, (a, b) => [a[0] + (y0 - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), y0]);
/** Caisse creusée autour de l'habitacle : avant plein (x ≤ xF), auvent au-dessus du plancher des pieds (xF → xA, y ≥ yC),
 *  arrière plein (x ≥ xB), soubassement (y ≤ yF) et deux portières d'épaisseur T, avec leurs contre-portes. */
function hollowBody(g, body, { xF, xA, xB = null, yF, yC, belt, W, T, sculpt, M }) {
  g.add(slab(clipX(body, xF, false), W, M.paint, 'caisse_avant', { bevel: 0.06, sculpt }));
  const cowl = clipY(clipX(clipX(body, xF, true), xA, false), yC, true);
  if (cowl.length > 2) g.add(slab(cowl, W, M.paint, 'auvent', { bevel: 0.03, sculpt }));
  if (xB != null) g.add(slab(clipX(body, xB, true), W, M.paint, 'caisse_arriere', { bevel: 0.06, sculpt }));
  const mid = xB != null ? clipX(clipX(body, xF, true), xB, false) : clipX(body, xF, true);
  g.add(slab(clipY(mid, yF, false), W, M.paint, 'soubassement', { bevel: 0.04, sculpt }));
  const wall = clipY(mid, yF, true);
  for (const sd of [1, -1]) {
    g.add(slab(wall, T, M.paint, sd > 0 ? 'portiere_gauche' : 'portiere_droite', { z: sd * (W / 2 - T / 2), bevel: 0.03, sculpt }));
    g.add(slab(clipX(clipY(wall, belt - 0.03, false), xA, true), 0.022, M.trimIn, 'contre_porte', { z: sd * (W / 2 - T - 0.012), bevel: 0.008, sculpt }));
  }
}

/** Profil simplifié (LOD3) : un point sur deux, extrémités gardées. */
const thin = (pts) => pts.filter((p, i) => i === 0 || i === pts.length - 1 || i % 2 === 0);

/* ───────── roues ───────── */

function wheel(R, width, x, y, z, M, { spokes = 5, hubless = false, side = Math.sign(z) || 1, caliper = true } = {}) {
  const g = new THREE.Group();
  g.name = 'roue';
  const w = width, ri = R * 0.7, seg = Q.seg;
  if (Q.lod >= 2) {                                    // moyen et lointain : pneu et flasque
    g.add(cyl(R, R, w, M.rubber, 'pneu', [0, 0, 0], [Math.PI / 2, 0, 0], seg));
    if (Q.lod === 2) g.add(cyl(ri, ri, w * 1.04, M.rim, 'jante', [0, 0, 0], [Math.PI / 2, 0, 0], seg));
    g.position.set(x, y, z);
    return g;
  }
  const prof = [[ri, -w / 2], [R * 0.93, -w / 2], [R, -w / 2 + w * 0.16], [R, w / 2 - w * 0.16], [R * 0.93, w / 2], [ri, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(prof, seg), M.rubber);
  tyre.name = 'pneu';
  tyre.rotation.x = Math.PI / 2;
  g.add(tyre);
  if (Q.fine) {
    const barrel = new THREE.Mesh(new THREE.LatheGeometry([[ri * 0.98, -w / 2 * 0.9], [ri * 0.98, w / 2 * 0.9]].map(p => new THREE.Vector2(p[0], p[1])), Math.round(seg * 0.8)), M.rim);
    barrel.name = 'jante';
    barrel.rotation.x = Math.PI / 2;
    barrel.material.side = THREE.DoubleSide;
    g.add(barrel);
  } else g.add(cyl(ri * 0.97, ri * 0.97, w * 0.6, M.disc, 'jante', [0, 0, -side * w * 0.12], [Math.PI / 2, 0, 0], seg));
  const face = side * w * 0.36;
  if (Q.fine) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(ri * 0.98, R * 0.035, 4, seg), M.rim);
    lip.name = 'jante'; lip.position.z = face;
    g.add(lip);
  }
  if (Q.fine) {
    g.add(cyl(ri * 0.72, ri * 0.72, w * 0.08, M.disc, 'disque', [0, 0, -side * w * 0.05], [Math.PI / 2, 0, 0], 20));
    if (caliper) g.add(box(ri * 0.34, ri * 0.4, w * 0.18, M.neon, 'etrier', [ri * 0.55, ri * 0.32, -side * w * 0.02], [0, 0, 0.6]));
  }
  if (!hubless) {
    for (let k = 0; k < spokes; k++) {
      const a = k / spokes * Math.PI * 2;
      for (const da of Q.fine ? [-0.11, 0.11] : [0]) {
        const sp = new THREE.Group();
        sp.rotation.z = a + da;
        sp.add(box(ri * 0.82, R * (Q.fine ? 0.07 : 0.12), w * 0.08, M.rim, 'rayon', [ri * 0.5, 0, face - side * w * 0.06], [0, -side * 0.14, 0]));
        g.add(sp);
      }
    }
    g.add(cyl(R * 0.17, R * 0.2, w * 0.16, M.rim, 'moyeu', [0, 0, face - side * w * 0.04], [Math.PI / 2, 0, 0], 12));
    if (Q.fine) g.add(cyl(R * 0.07, R * 0.07, w * 0.04, M.neon, 'cache_moyeu', [0, 0, face + side * w * 0.04], [Math.PI / 2, 0, 0], 12));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ri * 0.9, R * 0.022, Q.fine ? 4 : 3, Q.fine ? 36 : seg), M.neon);
  ring.name = 'anneau_neon'; ring.position.z = face + side * w * 0.01;
  g.add(ring);
  g.position.set(x, y, z);
  return g;
}

/* ───────── habitacle ───────── */

function seat(x, y, z, M, { recline = 0.3, w = 0.52, len = 0.5, back = 0.62, name = 'siege' } = {}) {
  const g = new THREE.Group();
  g.name = name;
  g.add(slab([[-len / 2, -0.05], [len / 2, -0.07], [len / 2 + 0.02, 0.06], [-len / 2 - 0.02, 0.08]], w, M.seat, 'assise', { bevel: 0.03 }));
  if (Q.fine) for (const sd of [1, -1]) g.add(slab([[-len / 2, 0.05], [len / 2 - 0.05, 0.05], [len / 2, 0.14], [-len / 2 + 0.05, 0.13]], 0.08, M.seat, 'bourrelet', { z: sd * (w / 2 - 0.03), bevel: 0.02 }));
  const b = new THREE.Group();
  b.position.set(len / 2 - 0.02, 0.04, 0);
  b.rotation.z = -recline;
  b.add(slab([[-0.05, 0], [0.07, 0], [0.06, back], [-0.04, back]], w * 0.92, M.seat, 'dossier', { bevel: 0.03 }));
  if (Q.fine) {
    b.add(slab([[-0.05, back + 0.03], [0.06, back + 0.03], [0.05, back + 0.2], [-0.04, back + 0.19]], w * 0.5, M.seat, 'appui_tete', { bevel: 0.025 }));
    b.add(box(0.012, back * 0.7, 0.03, M.neon, 'liseret_siege', [-0.052, back * 0.5, 0]));
  }
  g.add(b);
  g.position.set(x, y, z);
  return g;
}

/** Volant « yoke » face au conducteur ; renvoie aussi les points de prise et l'axe des mains. */
function yoke(c, tilt, M, r = 0.17, name = 'volant') {
  const g = new THREE.Group();
  g.name = name;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, Q.fine ? 6 : 4, Q.fine ? 24 : 12, Math.PI * 1.35), M.cabin);
  rim.name = 'jante_volant';
  rim.rotation.z = -Math.PI * 0.175 + Math.PI;
  g.add(rim);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, 0.035, 0.03), M.cabin); bar.name = 'branche'; bar.position.y = -0.01;
  g.add(bar);
  if (Q.fine) g.add(box(0.08, 0.05, 0.03, M.screen, 'ecran_volant', [0, -0.01, 0.012]));
  g.add(cyl(0.025, 0.03, 0.35, M.cabin, 'colonne', [0, 0, -0.17], [Math.PI / 2, 0, 0], 8));
  g.position.copy(c);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, -1), V3(-Math.sin(tilt), Math.cos(tilt), 0), V3(Math.cos(tilt), Math.sin(tilt), 0)));
  const up = V3(-Math.sin(tilt), Math.cos(tilt), 0);
  const grips = [V3(0, 0, r), V3(0, 0, -r)].map(v => v.add(c).addScaledVector(up, 0.02));
  return { g, grips, axis: up };
}

/** Membre d'équipage placé hanches en `hip` ; les cibles sont données dans le repère du véhicule. */
function seatCrew(index, livery, hip, P, detail = Math.max(0, Q.crew)) {
  const m = crew()[((index % 12) + 12) % 12];
  const rel = v => v.clone().sub(hip);
  const person = buildCrewMember(m, livery, {
    lean: P.lean, headPitch: P.headPitch || 0, elbowOut: P.elbowOut, kneeOut: P.kneeOut, footPitch: P.footPitch,
    hands: P.hands ? P.hands.map(rel) : null, grip: P.grip || null, feet: P.feet ? P.feet.map(rel) : null
  }, detail);
  person.position.copy(hip);
  return person;
}

/** Silhouette très légère d'un pilote de moto (moyen et lointain) : buste, casque, bras, jambes. */
function riderProxy(index, livery, hip, lean, bar, peg, M) {
  const m = crew()[((index % 12) + 12) % 12];
  const { L } = genome(m, livery);
  const cloth = new THREE.MeshStandardMaterial({ color: L.cloth, roughness: 0.7, flatShading: true }); cloth.name = 'uniforme';
  const helm = new THREE.MeshStandardMaterial({ color: '#0b0e13', roughness: 0.25, metalness: 0.5, flatShading: true }); helm.name = 'casque_coque';
  const g = new THREE.Group(); g.name = 'pilote';
  const sh = hip.clone().add(V3(-Math.sin(lean) * 0.48, Math.cos(lean) * 0.48, 0));
  const seg = (a, b, r, mat, name) => { const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.BoxGeometry(r, d.length(), r), mat);
    o.name = name; o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(o); };
  seg(hip, sh, 0.3, cloth, 'buste');
  const head = sh.clone().add(V3(-Math.sin(lean) * 0.16, 0.16, 0));
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), helm); h.name = 'casque'; h.position.copy(head); g.add(h);
  if (Q.lod === 2) for (const sd of [1, -1]) {
    seg(sh.clone().setZ(sd * 0.18), V3(bar[0], bar[1], sd * 0.28), 0.08, cloth, 'bras');
    const knee = V3((hip.x + peg[0]) / 2 - 0.25, (hip.y + peg[1]) / 2 + 0.12, sd * 0.2);
    seg(hip.clone().setZ(sd * 0.12), knee, 0.12, cloth, 'cuisse');
    seg(knee, V3(peg[0], peg[1] + 0.05, sd * 0.2), 0.1, cloth, 'tibia');
  }
  return g;
}

/* ───────── voiture ───────── */

const CAR_SHAPES = {
  Fastback: {
    W: 1.94, R: 0.35, wf: -1.42, wr: 1.38, yb: 0.27, belt: 0.88, cabB: 0.9,
    top: [[-2.3, 0.32], [-2.37, 0.5], [-2.24, 0.66], [-1.9, 0.75], [-1.0, 0.86], [-0.72, 0.885], [0.95, 0.93], [1.9, 0.9], [2.27, 0.84], [2.39, 0.68], [2.37, 0.42], [2.22, 0.3]],
    glass: [[-0.76, 0.87], [-0.12, 1.27], [0.3, 1.33], [0.85, 1.31], [1.5, 1.12], [2.12, 0.9], [2.05, 0.86]],
    roof: [[-0.1, 1.262], [0.3, 1.322], [0.85, 1.302], [1.02, 1.27], [0.85, 1.29], [0.3, 1.31], [-0.06, 1.25]],
    hip: [0.16, 0.46], lean: -0.34, wing: true, pod: false
  },
  Berline: {
    W: 1.96, R: 0.37, wf: -1.55, wr: 1.5, yb: 0.29, belt: 0.95, cabB: 1.04, bench: 0.78,
    top: [[-2.44, 0.34], [-2.5, 0.55], [-2.36, 0.72], [-2.0, 0.8], [-0.9, 0.93], [-0.78, 0.955], [1.6, 0.985], [2.34, 0.96], [2.5, 0.78], [2.48, 0.45], [2.32, 0.32]],
    glass: [[-0.82, 0.94], [-0.12, 1.43], [1.25, 1.45], [1.88, 1.12], [2.06, 0.98], [1.9, 0.95]],
    roof: [[-0.1, 1.42], [1.24, 1.44], [1.36, 1.4], [1.24, 1.425], [-0.06, 1.405]],
    hip: [0.02, 0.55], lean: -0.24, wing: false, pod: true
  },
  'Pick-up': {
    W: 2.02, R: 0.43, wf: -1.62, wr: 1.56, yb: 0.44, belt: 1.12, cabB: 0.5, bed: [0.66, 2.44],
    top: [[-2.5, 0.5], [-2.57, 0.8], [-2.42, 0.99], [-1.6, 1.08], [-1.02, 1.12], [0.56, 1.13], [0.6, 0.88], [2.42, 0.88], [2.46, 1.1], [2.56, 1.06], [2.6, 0.84], [2.56, 0.52], [2.4, 0.45]],
    glass: [[-1.04, 1.11], [-0.48, 1.66], [0.42, 1.68], [0.55, 1.12]],
    roof: [[-0.46, 1.655], [0.42, 1.675], [0.48, 1.62], [0.4, 1.66], [-0.42, 1.64]],
    hip: [-0.1, 0.8], lean: -0.16, wing: false, pod: false
  }
};

function buildCar(c, o, cr) {
  const S = CAR_SHAPES[o.forme] || CAR_SHAPES.Fastback;
  const M = mats(c), g = new THREE.Group();
  g.name = 'voiture_cyber';
  const W = S.W, R = S.R, nose = S.top[0][0] - 0.07, tail = S.top[S.top.length - 1][0] + 0.17;
  const x0 = S.top[1][0], x1 = S.top[S.top.length - 3][0];
  // fuseau : resserré à l'avant et à l'arrière, rentré au-dessus de la ceinture
  const sculpt = (x, y) => {
    const tN = clamp((x0 + 0.95 - x) / 0.95, 0, 1), tT = clamp((x - (x1 - 0.75)) / 0.75, 0, 1);
    let f = 1 - 0.12 * tN * tN - 0.08 * tT * tT;
    if (y > S.belt - 0.06) f *= 1 - 0.36 * clamp((y - S.belt + 0.06) / 0.6, 0, 1);
    return f;
  };
  const sideZ = (x, y) => W / 2 * sculpt(x, y);
  const gSculpt = (x, y) => sculpt(x, y) * (1 - 0.1 * clamp((y - S.belt) / 0.5, 0, 1));
  const glassZ = (x, y) => (W - 0.3) / 2 * gSculpt(x, y);
  const faceX = (y, rear) => {
    const T = rear ? [...S.top].reverse() : S.top;
    for (let i = 0; i < T.length - 1; i++) { const [xa, ya] = T[i], [xb, yb] = T[i + 1];
      if ((y - ya) * (y - yb) <= 0 && ya !== yb) return xa + (xb - xa) * (y - ya) / (yb - ya); }
    return T[0][0];
  };
  const arches = [{ x: S.wf, r: R + 0.075, cy: R }, { x: S.wr, r: R + 0.075, cy: R }];
  const top = Q.simple ? thin(S.top) : S.top;
  const body = outline(top, S.yb, arches);

  // caisse : pleine aux niveaux éloignés ; creusée autour de l'habitacle sinon
  const xA = S.glass[0][0] + 0.06, xB = S.cabB, yF = S.yb + 0.08, T = 0.075;
  const xF = Math.max(xA - 0.3, S.wf + R + 0.075 + 0.04);          // plancher des pieds, sous l'auvent
  if (Q.hollow) {
    hollowBody(g, body, { xF, xA, xB, yF, yC: S.belt - 0.18, belt: S.belt, W, T, sculpt, M });
    for (const sd of [1, -1]) if (Q.fine) {
      g.add(box(0.5, 0.05, 0.07, M.trimIn, 'accoudoir', [S.hip[0] - 0.1, S.hip[1] + 0.03, sd * (sideZ(0, S.hip[1]) - T - 0.05)]));
      g.add(box(0.9, 0.01, 0.01, M.neon, 'liseret_porte', [S.hip[0] - 0.15, S.belt - 0.08, sd * (sideZ(0, S.belt - 0.08) - T - 0.026)]));
    }
    g.add(box(xB - xF - 0.04, 0.02, W - 2 * T - 0.08, M.cabin, 'moquette', [(xF + xB) / 2, yF + 0.01, 0]));
    g.add(box(0.03, S.belt - yF - 0.04, W - 2 * T - 0.08, M.trimIn, 'cloison_arriere', [xB - 0.02, (yF + S.belt) / 2, 0]));
  } else {
    g.add(slab(body, W, M.paint, 'carrosserie', { bevel: 0.06, sculpt }));
  }
  const glassPts = Q.simple ? [S.glass[0], S.glass[1], S.glass[S.glass.length - 3] || S.glass[2], S.glass[S.glass.length - 2], S.glass[S.glass.length - 1]] : S.glass;
  g.add(slab(glassPts, W - 0.3, M.glass, 'verriere', { bevel: 0.05, sculpt: gSculpt, open: Q.hollow }));
  if (!Q.simple) g.add(slab(S.roof, W - 0.3, M.paint, 'pavillon', { bevel: 0.02, sculpt: (x, y) => gSculpt(x, y) * 1.01 }));

  if (Q.detail) {
    // pieds de pare-brise
    for (const sd of [1, -1]) {
      const a = S.glass[0], b = S.glass[1], zA = sd * (glassZ(a[0] + 0.04, a[1] + 0.02) + 0.005), zB = sd * (glassZ(b[0], b[1] - 0.02) + 0.005);
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, Math.hypot(b[0] - a[0], b[1] - a[1], zB - zA), 6), M.clad);
      pil.name = 'montant';
      pil.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (zA + zB) / 2);
      pil.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(b[0] - a[0], b[1] - a[1], zB - zA).normalize());
      g.add(pil);
    }
    for (const a of arches) for (const sd of [1, -1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(a.r + 0.005, 0.03, 4, 14, Math.PI * 1.0), M.clad);
      arc.name = 'passage_de_roue';
      arc.position.set(a.x, a.cy, sd * (sideZ(a.x, a.cy + a.r) - 0.02));
      g.add(arc);
    }
  }
  const skirtL = S.wr - S.wf - 2 * (R + 0.12);
  for (const sd of [1, -1]) {
    if (Q.detail) g.add(box(skirtL, 0.1, 0.06, M.clad, 'bas_de_caisse', [(S.wf + S.wr) / 2, S.yb + 0.04, sd * (sideZ(0, S.yb + 0.05) - 0.01)]));
    if (!Q.simple) g.add(box(skirtL - 0.1, 0.018, 0.03, M.neon, 'liseret_neon', [(S.wf + S.wr) / 2, S.yb - 0.01, sd * (sideZ(0, S.yb) - 0.02)]));
    if (!Q.simple) g.add(box(1.6, 0.012, 0.012, M.neon, 'ligne_de_caisse', [0.2, S.belt - 0.12, sd * (sideZ(0.2, S.belt - 0.12) + 0.004)]));
    if (Q.fine) g.add(box(0.22, 0.018, 0.012, M.trim, 'poignee', [0.42, S.belt - 0.05, sd * (sideZ(0.42, S.belt - 0.05) + 0.006)]));
    if (Q.detail) {
      const mx = S.glass[0][0] + 0.22, my = S.belt + 0.05, mz = sd * (sideZ(mx, my) + 0.02);
      g.add(box(0.05, 0.03, 0.12, M.clad, 'tige_retro', [mx, my, mz]));
      const cam = slab([[-0.07, -0.025], [0.06, -0.03], [0.08, 0.035], [-0.05, 0.04]], 0.07, M.paint, 'camera_retro', { z: mz + sd * 0.07, bevel: 0.012 });
      cam.position.set(mx, my + 0.02, 0);
      g.add(cam);
      if (Q.fine) g.add(box(0.012, 0.03, 0.05, M.neon, 'repetiteur', [mx - 0.08, my + 0.02, mz + sd * 0.07]));
    }
  }
  const ledY = S.top[2][1] - 0.05, ledX = faceX(ledY, false), fz = sideZ(ledX + 0.05, ledY) * 2;
  if (Q.detail) g.add(box(0.42, 0.05, sideZ(nose + 0.3, 0.4) * 1.8, M.clad, 'lame_avant', [faceX(0.36, false) + 0.17, S.yb + 0.03, 0]));
  g.add(box(0.06, 0.03, fz * 0.84, M.head, 'bandeau_led', [ledX + 0.01, ledY, 0]));
  if (!Q.simple) {
    g.add(box(0.05, 0.012, fz * 0.74, M.neon, 'liseret_avant', [faceX(ledY - 0.08, false) + 0.01, ledY - 0.08, 0]));
    for (const sd of [1, -1]) g.add(box(0.05, 0.1, 0.04, M.head, 'feu_de_jour', [faceX(ledY - 0.12, false) + 0.02, ledY - 0.12, sd * fz * 0.39], [0, 0, -0.25]));
  }
  if (Q.detail) {
    const rz = sideZ(tail - 0.1, 0.4) * 2;
    g.add(box(0.36, 0.09, rz * 0.86, M.clad, 'diffuseur', [faceX(0.36, true) - 0.15, S.yb + 0.04, 0]));
    if (Q.fine) for (let i = -2; i <= 2; i++) g.add(box(0.3, 0.1, 0.015, M.clad, 'ailette_diffuseur', [faceX(0.36, true) - 0.16, S.yb + 0.03, i * 0.2]));
  }
  const tailY = S.top[S.top.length - 3][1] - 0.06, tz = sideZ(faceX(tailY, true) - 0.05, tailY) * 2;
  g.add(box(0.05, 0.035, tz * 0.88, M.tail, 'barre_de_feux', [faceX(tailY, true) - 0.005, tailY, 0]));
  if (!Q.simple) g.add(box(0.05, 0.012, tz * 0.62, M.neon, 'liseret_arriere', [faceX(tailY - 0.08, true) - 0.005, tailY - 0.08, 0]));
  if (S.wing && !Q.simple) {
    if (Q.detail) for (const sd of [1, -1]) g.add(slab([[1.92, 0.88], [2.06, 0.88], [2.14, 1.06], [2.04, 1.06]], 0.04, M.clad, 'mat_aileron', { z: sd * 0.48, bevel: 0.008 }));
    g.add(slab([[1.86, 1.06], [2.3, 1.1], [2.34, 1.07], [1.92, 1.03]], 1.72, M.paint, 'aileron', { bevel: 0.012 }));
    g.add(box(0.012, 0.012, 1.6, M.neon, 'bord_aileron', [2.33, 1.085, 0]));
  }
  if (S.pod && Q.detail) {
    g.add(slab([[0.12, 1.43], [0.5, 1.44], [0.46, 1.52], [0.16, 1.51]], 0.42, M.clad, 'lidar', { bevel: 0.02 }));
    g.add(cyl(0.07, 0.07, 0.05, M.screen, 'capteur', [0.32, 1.54, 0], null, 12));
  }
  if (S.bed) {
    const [b0, b1] = S.bed, bw = W - 0.12;
    for (const sd of [1, -1]) g.add(slab([[b0, 0.86], [b1, 0.86], [b1, 1.11], [b0, 1.12]], 0.08, M.paint, 'ridelle', { z: sd * (bw / 2 - 0.04), bevel: 0.02 }));
    g.add(box(b1 - b0, 0.03, bw - 0.16, M.cabin, 'plancher_benne', [(b0 + b1) / 2, 0.875, 0]));
    if (Q.fine) for (let i = 1; i < 6; i++) g.add(box(0.04, 0.02, bw - 0.18, M.trim, 'rail_benne', [b0 + i * (b1 - b0) / 6, 0.9, 0]));
    if (Q.detail) {
      for (const sd of [1, -1]) g.add(box(0.06, 0.5, 0.06, M.trim, 'arceau', [0.72, 1.36, sd * (bw / 2 - 0.12)]));
      g.add(box(0.07, 0.06, bw - 0.18, M.trim, 'arceau', [0.72, 1.62, 0]));
      g.add(box(0.3, 0.03, 1.1, M.clad, 'support_rampe', [-0.3, 1.69, 0]));
    }
    if (!Q.simple) g.add(box(0.06, 0.05, 1.0, M.head, 'rampe_led', [-0.43, 1.72, 0]));
  }

  // habitacle et équipage : conducteur à gauche (+z), passager éventuel à droite
  if (Q.hollow) {
    const dx = S.glass[0][0], dy = S.belt;
    g.add(slab([[dx - 0.1, dy - 0.2], [dx + 0.02, dy + 0.02], [dx + 0.32, dy + 0.06], [dx + 0.42, dy - 0.12]], W - 0.42, M.cabin, 'planche_de_bord', { bevel: 0.03 }));
    g.add(box(0.012, 0.07, W - 0.62, M.screen, 'ecran_panoramique', [dx + 0.35, dy + 0.035, 0], [0, 0, -0.7]));
    g.add(box(0.7, 0.16, 0.2, M.cabin, 'console', [S.hip[0] - 0.25, S.hip[1] - 0.12, 0]));
    if (Q.fine) g.add(box(0.5, 0.012, 0.03, M.neon, 'liseret_console', [S.hip[0] - 0.25, S.hip[1] - 0.035, 0]));
    const hipZ = 0.42, seatY = S.hip[1] - 0.12;
    const hip = V3(S.hip[0], S.hip[1], hipZ);
    const tilt = 0.32 + (o.forme === 'Pick-up' ? 0.12 : 0);
    const yk = yoke(V3(hip.x - 0.52, hip.y + 0.3, hipZ), tilt, M);
    g.add(yk.g);
    for (const z of [hipZ, -hipZ]) g.add(seat(hip.x + 0.06, seatY, z, M, { recline: -S.lean - 0.05, name: z > 0 ? 'siege_conducteur' : 'siege_passager' }));
    if (S.bench) {                                     // banquette arrière de la berline
      g.add(slab([[S.bench - 0.24, yF + 0.2], [S.bench + 0.2, yF + 0.18], [S.bench + 0.22, yF + 0.3], [S.bench - 0.26, yF + 0.32]], W - 2 * T - 0.2, M.seat, 'banquette', { bevel: 0.03 }));
      g.add(slab([[S.bench + 0.12, yF + 0.3], [S.bench + 0.24, yF + 0.3], [S.bench + 0.29, S.belt + 0.12], [S.bench + 0.17, S.belt + 0.12]], W - 2 * T - 0.2, M.seat, 'dossier_banquette', { bevel: 0.03 }));
    }
    const feet = z => [V3(hip.x - 0.86, yF + 0.08, z + 0.1), V3(hip.x - 0.86, yF + 0.08, z - 0.1)];
    g.add(seatCrew(cr.driver, cr.livery, hip, { lean: S.lean, hands: yk.grips, grip: [yk.axis, yk.axis], feet: feet(hipZ), elbowOut: 0.45, footPitch: 0.25 }));
    if (cr.passenger != null) {
      const ph = V3(hip.x, hip.y, -hipZ);
      g.add(seatCrew(cr.passenger, cr.livery, ph, { lean: S.lean + 0.04, feet: feet(-hipZ), footPitch: 0.25, headPitch: 0.04 }));
    }
  }

  for (const [x, z] of [[S.wf, 1], [S.wf, -1], [S.wr, 1], [S.wr, -1]])
    g.add(wheel(R, 0.3, x, R, z * (sideZ(x, R) - 0.17), M, { spokes: o.forme === 'Pick-up' ? 6 : 5 }));
  return g;
}

/* ───────── camion ───────── */

const TRUCK_LEN = { Court: 3.5, Standard: 4.9, Long: 6.4 };

function buildTruck(c, o, cr) {
  const M = mats(c), g = new THREE.Group();
  g.name = 'camion_cyber';
  const W = 2.46, R = 0.52, fax = -3.0;
  const cargoLen = TRUCK_LEN[o.longueur] ?? TRUCK_LEN.Standard;
  const axles = Math.max(1, Math.min(3, parseInt(o.essieux, 10) || 2));
  const cabF = -3.98, cabB = -2.28, belt = 1.82, yF = 1.2, T = 0.09;
  const cargoF = -2.1, cargoB = cargoF + cargoLen, cargoMid = (cargoF + cargoB) / 2;
  const cabSculpt = (x, y) => {
    const t = clamp((cabF + 0.5 - x) / 0.5, 0, 1);
    let f = 1 - 0.07 * t * t;
    if (y > belt) f *= 1 - 0.1 * clamp((y - belt) / 1.1, 0, 1);
    return f;
  };
  const cabZ = (x, y) => W / 2 * cabSculpt(x, y);
  // cabine avancée : caisse basse (creusée autour de l'habitacle), vitrage tout autour, pavillon et déflecteur
  const cab = outline([[cabF + 0.08, 0.62], [cabF, 1.1], [cabF + 0.03, belt], [cabF + 0.12, belt + 0.06], [cabB, belt + 0.04], [cabB, 0.62]], 0.62, [{ x: fax, r: R + 0.08, cy: R }]);
  const xA = cabF + 0.5, xF = cabF + 0.16;
  if (Q.hollow) {
    hollowBody(g, cab, { xF, xA, yF, yC: 1.5, belt, W, T, sculpt: cabSculpt, M });
    if (Q.fine) for (const sd of [1, -1]) g.add(box(1.0, 0.012, 0.012, M.neon, 'liseret_porte', [-2.95, belt - 0.12, sd * (cabZ(-2.95, belt - 0.12) - T - 0.026)]));
    g.add(box(cabB - xF - 0.02, 0.03, W - 2 * T - 0.06, M.cabin, 'moquette', [(xF + cabB) / 2, yF + 0.015, 0]));
  } else {
    g.add(slab(cab, W, M.paint, 'cabine', { bevel: 0.07, sculpt: cabSculpt }));
  }
  g.add(slab([[cabF + 0.12, belt + 0.02], [cabF + 0.46, 2.72], [cabB - 0.02, 2.76], [cabB - 0.02, belt + 0.02]], W - 0.12, M.glass, 'vitrage_cabine', { bevel: 0.05, sculpt: cabSculpt, open: Q.hollow }));
  g.add(slab([[cabF + 0.4, 2.7], [cabF + 0.6, 2.86], [cabB, 2.9], [cabB, 2.7]], W - 0.1, M.paint, 'pavillon', { bevel: 0.06, sculpt: cabSculpt }));
  g.add(slab([[cabB - 0.34, Q.hollow ? yF : belt], [cabB, Q.hollow ? yF : belt], [cabB, 2.72], [cabB - 0.34, 2.72]], W - 0.06, M.paint, 'paroi_arriere', { bevel: 0.03, sculpt: cabSculpt }));
  if (Q.hollow) g.add(box(0.02, 2.66 - yF, W - 2 * T - 0.1, M.trimIn, 'garniture_arriere', [cabB - 0.35, (yF + 2.66) / 2, 0]));
  if (Q.detail) for (const sd of [1, -1]) {
    g.add(slab([[cabF + 0.1, belt + 0.02], [cabF + 0.2, belt + 0.02], [cabF + 0.56, 2.72], [cabF + 0.44, 2.72]], 0.07, M.clad, 'montant', { z: sd * (cabZ(cabF + 0.3, 2.2) - 0.06), bevel: 0.01 }));
    g.add(box(0.05, 0.86, 0.06, M.clad, 'montant_milieu', [-2.95, (belt + 2.72) / 2, sd * (cabZ(-2.95, 2.2) - 0.06)]));
  }
  g.add(slab([[cabB - 0.1, 2.88], [cabB + 0.3, 3.22], [cargoF, 3.24], [cargoF, 2.9], [cabB - 0.1, 2.86]], W - 0.2, M.paint, 'deflecteur', { bevel: 0.04 }));
  g.add(box(0.08, 0.05, W * 0.78, M.head, 'bandeau_led', [cabF + 0.0, 1.28, 0]));
  if (!Q.simple) {
    g.add(box(0.06, 0.014, W * 0.7, M.neon, 'liseret_avant', [cabF + 0.01, 1.18, 0]));
    g.add(box(0.06, 0.04, W * 0.6, M.head, 'feux_de_pavillon', [cabF + 0.58, 2.88, 0]));
  }
  if (Q.detail) {
    g.add(box(0.36, 0.36, W * 0.98, M.clad, 'bouclier', [cabF + 0.12, 0.62, 0]));
    if (Q.fine) for (let i = 0; i < 5; i++) g.add(box(0.03, 0.02, W * 0.7, M.trim, 'calandre', [cabF - 0.04, 0.88 + i * 0.05, 0]));
    for (const sd of [1, -1]) {
      const zs = sd * (cabZ(-3.2, 1) + 0.02);
      g.add(box(0.5, 0.04, 0.2, M.trim, 'marchepied', [-3.2, 0.58, zs - sd * 0.06]));
      g.add(box(0.5, 0.04, 0.16, M.trim, 'marchepied', [-3.2, 0.92, zs - sd * 0.08]));
      g.add(box(1.4, 0.016, 0.014, M.neon, 'ligne_de_cabine', [-3.1, belt - 0.08, sd * (cabZ(-3.1, belt - 0.08) + 0.004)]));
      g.add(box(0.06, 0.5, 0.06, M.clad, 'tige_retro', [cabF + 0.35, 2.15, sd * (W / 2 + 0.1)], [sd * 0.3, 0, 0]));
      const cam = slab([[-0.08, -0.16], [0.08, -0.16], [0.1, 0.16], [-0.06, 0.16]], 0.1, M.paint, 'camera_retro', { z: sd * (W / 2 + 0.2), bevel: 0.015 });
      cam.position.set(cabF + 0.32, 2.4, 0);
      g.add(cam);
    }
  }
  // châssis, réservoirs d'hydrogène
  g.add(box(cargoB - cabF + 0.1, 0.24, W * 0.62, M.trim, 'chassis_echelle', [(cargoB + cabF) / 2 + 0.1, 0.7, 0]));
  if (!Q.simple) for (const sd of [1, -1]) {
    g.add(cyl(0.24, 0.24, 1.1, M.rim, 'reservoir_h2', [-1.55, 0.72, sd * (W / 2 - 0.3)], [0, 0, Math.PI / 2], 14));
    if (Q.detail) for (const x of [-1.95, -1.15]) g.add(cyl(0.255, 0.255, 0.05, M.neon, 'cerclage', [x + 0.05, 0.72, sd * (W / 2 - 0.3)], [0, 0, Math.PI / 2], 14));
  }
  // caisse cargo : panneaux nervurés, liserés, portes arrière
  g.add(slab([[cargoF, 1.2], [cargoB, 1.2], [cargoB, 3.26], [cargoF, 3.26]], W, M.paint, 'module_cargo', { bevel: 0.05 }));
  const ribs = Math.round(cargoLen / 0.55);
  if (Q.detail) for (let i = 1; i < ribs; i++) for (const sd of [1, -1]) g.add(box(0.05, 1.96, 0.03, M.trim, 'nervure', [cargoF + i * cargoLen / ribs, 2.23, sd * (W / 2 + 0.005)]));
  for (const sd of [1, -1]) {
    g.add(box(cargoLen - 0.2, 0.05, 0.03, M.neon, 'liseret_cargo', [cargoMid, 2.08, sd * (W / 2 + 0.02)]));
    if (Q.detail) g.add(box(cargoLen - 0.2, 0.08, 0.03, M.trim, 'lisse_haute', [cargoMid, 3.16, sd * (W / 2 + 0.02)]));
    if (Q.detail) for (let i = 0; i < Math.max(2, Math.round(cargoLen / 1.2)); i++) g.add(box(0.06, 0.04, 0.03, M.tail, 'feu_de_gabarit', [cargoF + 0.3 + i * (cargoLen - 0.6) / Math.max(1, Math.round(cargoLen / 1.2) - 1), 1.28, sd * (W / 2 + 0.02)]));
  }
  if (!Q.simple) g.add(box(0.06, 1.9, W * 0.96, M.trim, 'porte_arriere', [cargoB + 0.03, 2.23, 0]));
  if (Q.fine) {
    g.add(box(0.03, 1.86, 0.02, M.clad, 'joint_portes', [cargoB + 0.065, 2.23, 0]));
    for (const sd of [1, -1]) for (const y of [1.56, 2.23, 2.9]) g.add(box(0.05, 0.08, 0.12, M.clad, 'charniere', [cargoB + 0.06, y, sd * (W / 2 - 0.04)]));
    for (const sd of [1, -1]) g.add(box(0.04, 0.9, 0.03, M.rim, 'cremone', [cargoB + 0.07, 2.17, sd * 0.25]));
  }
  g.add(box(0.05, 0.05, W * 0.86, M.tail, 'barre_de_feux', [cargoB + 0.07, 3.13, 0]));
  if (!Q.simple) for (const sd of [1, -1]) g.add(box(0.05, 0.12, W * 0.26, M.tail, 'feu_arriere', [cargoB + 0.07, 1.32, sd * W * 0.33]));
  if (Q.detail) {
    g.add(box(0.12, 0.12, W * 0.9, M.clad, 'barre_anti_encastrement', [cargoB - 0.05, 0.62, 0]));
    for (const sd of [1, -1]) g.add(box(0.02, 0.4, 0.5, M.clad, 'bavette', [cargoB - 0.35, 0.42, sd * (W / 2 - 0.22)]));
  }

  // train roulant : essieu avant, 1 à 3 essieux arrière groupés sous la caisse, jupes entre les deux
  const xs = [fax];
  const rearStart = cargoB - 0.75 - (axles - 1) * 1.2;
  for (let i = 0; i < axles; i++) xs.push(rearStart + i * 1.2);
  const skirt0 = -2.25, skirt1 = rearStart - R - 0.2;
  if (skirt1 - skirt0 > 0.4 && !Q.simple) for (const sd of [1, -1]) {
    g.add(box(skirt1 - skirt0, 0.62, 0.05, M.clad, 'jupe', [(skirt0 + skirt1) / 2, 0.86, sd * (W / 2 - 0.02)]));
    g.add(box(skirt1 - skirt0 - 0.1, 0.02, 0.03, M.neon, 'liseret_neon', [(skirt0 + skirt1) / 2, 0.56, sd * (W / 2 - 0.005)]));
  }
  for (const x of xs) {
    for (const sd of [1, -1]) g.add(wheel(R, x === xs[0] ? 0.38 : 0.46, x, R, sd * (W / 2 - 0.22), M, { spokes: 8 }));
    if (x !== xs[0] && Q.detail) for (const sd of [1, -1]) g.add(box(2 * R + 0.24, 0.05, 0.56, M.clad, 'garde_boue', [x, 2 * R + 0.1, sd * (W / 2 - 0.24)]));
  }

  // habitacle et équipage : conducteur à gauche, passager éventuel à droite
  if (Q.hollow) {
    const hipZ = 0.58, hip = V3(-3.0, 1.62, hipZ);
    g.add(slab([[cabF + 0.12, 1.4], [cabF + 0.16, 1.86], [cabF + 0.5, 1.94], [cabF + 0.62, 1.5]], W - 0.3, M.cabin, 'planche_de_bord', { bevel: 0.03 }));
    g.add(box(0.012, 0.09, W - 0.6, M.screen, 'ecran_panoramique', [cabF + 0.47, 1.97, 0], [0, 0, -0.9]));
    for (const z of [hipZ, -hipZ]) g.add(seat(hip.x + 0.08, hip.y - 0.13, z, M, { recline: 0.12, w: 0.56, name: z > 0 ? 'siege_conducteur' : 'siege_passager' }));
    if (Q.fine) g.add(box(0.5, 0.36, 0.42, M.cabin, 'console', [hip.x - 0.05, yF + 0.2, 0]));
    const yk = yoke(V3(hip.x - 0.5, hip.y + 0.34, hipZ), 0.95, M, 0.2);
    g.add(yk.g);
    const feet = z => [V3(hip.x - 0.74, hip.y - 0.34, z + 0.11), V3(hip.x - 0.74, hip.y - 0.34, z - 0.11)];
    g.add(seatCrew(cr.driver, cr.livery, hip, { lean: 0.02, hands: yk.grips, grip: [yk.axis, yk.axis], feet: feet(hipZ), elbowOut: 0.55, footPitch: 0.1 }));
    if (cr.passenger != null) {
      const ph = V3(hip.x, hip.y, -hipZ);
      g.add(seatCrew(cr.passenger, cr.livery, ph, { lean: -0.04, feet: feet(-hipZ), footPitch: 0.1, headPitch: 0.05 }));
    }
  }
  return g;
}

/* ───────── bus de ville (d'après le bus d'Infinity Network City) ─────────
   Plancher bas, grandes baies, girouettes à LED (numéro et destination), liseré à la couleur de la ligne,
   portes à droite, intérieur éclairé ; standard 12 m ou articulé 18 m (soufflet et plateau tournant). */

const BUS = { W: 2.55, R: 0.5, yb: 0.3, FL: 0.42, sill: 1.08, win: 2.62, roof: 2.98, T: 0.06 };

/** Girouette : texte à LED sur fond sombre (texture de canevas quand un document est disponible). */
function signMaterial(text, hex, w, h) {
  const m = new THREE.MeshStandardMaterial({ color: '#0a0d12', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.6, roughness: 0.4 });
  m.name = 'girouette';
  if (typeof document === 'undefined' || Q.lod >= 2) { m.emissive.set(hex); m.emissiveIntensity = 0.5; return m; }
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = Math.max(32, Math.round(512 * h / w));
  const x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
  x.font = `600 ${Math.round(cv.height * 0.62)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  x.textBaseline = 'middle';
  const [num, dest] = text;
  x.fillStyle = hex;
  x.fillText(num, cv.height * 0.3, cv.height * 0.54);
  if (dest) { x.fillStyle = '#ffd27a'; x.fillText(dest, cv.height * 1.6, cv.height * 0.54); }
  // trame de points des LED
  x.fillStyle = 'rgba(0,0,0,0.55)';
  for (let yy = 0; yy < cv.height; yy += 4) x.fillRect(0, yy, cv.width, 1);
  for (let xx = 0; xx < cv.width; xx += 4) x.fillRect(xx, 0, 1, cv.height);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  m.emissiveMap = t;
  m.map = t;
  return m;
}

function buildBus(c, o, cr) {
  const M = mats(c), g = new THREE.Group();
  const articule = (o.modèle || '').startsWith('Articulé');
  g.name = articule ? 'bus_articule' : 'bus_standard';
  const line = BUS_LINES[clamp((parseInt(String(o.ligne).replace(/\D/g, ''), 10) || 2) - 1, 0, 4)];
  const lineMat = new THREE.MeshStandardMaterial({ color: line.hex, emissive: new THREE.Color(line.hex), emissiveIntensity: 2.2, roughness: 0.3, flatShading: true });
  lineMat.name = 'ligne';
  const lit = new THREE.MeshStandardMaterial({ color: '#141a22', emissive: new THREE.Color('#ffe9c4'), emissiveIntensity: Q.lod >= 2 ? 0.16 : 1.4, roughness: 0.3, flatShading: true });
  lit.name = Q.lod >= 2 ? 'vitrage_eclaire' : 'eclairage_interieur';
  const pole = new THREE.MeshStandardMaterial({ color: line.hex, roughness: 0.35, metalness: 0.4, flatShading: true }); pole.name = 'barre_maintien';
  const { W, R, yb, FL, sill, win, roof, T } = BUS;
  const seats = [];                                  // places assises (x, z) pour les voyageurs

  // sections : [x0, x1, essieux, portes (côté droit, −z), avant ?, arrière ?]
  const sections = articule
    ? [[-9.0, 1.6, [-6.4, 0.0], [[-8.45, -7.25], [-3.5, -2.3]], true, false], [2.6, 9.0, [6.2], [[3.0, 4.2]], false, true]]
    : [[-6.0, 6.0, [-3.4, 3.0], [[-5.45, -4.25], [-0.6, 0.6], [3.9, 5.0]], true, true]];
  if (Q.simple) {
    // lointain : un volume par section, bandeau de baies éclairées, liseré, feux
    for (const [x0, x1, axles, , front, rear] of sections) {
      g.add(slab([[x0, yb], [x0 + (front ? 0.12 : 0), roof], [x1 - (rear ? 0.1 : 0), roof], [x1, yb]], W, M.paint, 'caisse', { bevel: 0 }));
      for (const sd of [1, -1]) {
        g.add(box(x1 - x0 - 0.5, win - sill - 0.1, 0.02, lit, 'baies', [(x0 + x1) / 2, (sill + win) / 2, sd * (W / 2 + 0.01)]));
        g.add(box(x1 - x0 - 0.2, 0.06, 0.02, lineMat, 'liseret_ligne', [(x0 + x1) / 2, sill - 0.05, sd * (W / 2 + 0.012)]));
      }
      if (front) { g.add(box(0.03, 1.4, W - 0.3, lit, 'pare_brise', [x0 + 0.02, 1.85, 0])); g.add(box(0.04, 0.06, W * 0.8, M.head, 'bandeau_led', [x0 - 0.01, 0.75, 0])); }
      if (rear) g.add(box(0.04, 0.08, W * 0.8, M.tail, 'barre_de_feux', [x1 + 0.01, 1.0, 0]));
      for (const a of axles) for (const sd of [1, -1]) g.add(wheel(R, 0.36, a, R, sd * (W / 2 - 0.2), M));
    }
    if (articule) g.add(box(1.0, roof - yb - 0.3, W - 0.2, M.clad, 'soufflet', [2.1, (roof + yb) / 2, 0]));
    return g;
  }

  for (const [x0, x1, axles, doors, front, rear] of sections) {
    const arches = axles.map(x => ({ x, r: R + 0.1, cy: R }));
    const fx0 = x0 + (front ? 0.12 : 0), fx1 = x1 - (rear ? 0.12 : 0);
    // flancs bas (peinture), coupés aux portes du côté droit
    const lower = outline([[fx0, yb], [fx0, sill], [fx1, sill], [fx1, yb]], yb, arches, 0);
    for (const sd of [1, -1]) {
      let spans = [[fx0, fx1]];
      if (sd < 0) { spans = []; let a = fx0; for (const [d0, d1] of doors) { spans.push([a, d0]); a = d1; } spans.push([a, fx1]); }
      for (const [a, b] of spans) if (b - a > 0.05)
        g.add(slab(clipX(clipX(lower, a, true), b, false), T, M.paint, 'flanc', { z: sd * (W / 2 - T / 2), bevel: 0.02 }));
      // baies vitrées continues et montants
      g.add(box(fx1 - fx0 - 0.04, win - sill, 0.025, Q.hollow ? M.glass : lit, 'baies', [(fx0 + fx1) / 2, (sill + win) / 2, sd * (W / 2 - 0.02)]));
      if (Q.detail) {
        const n = Math.max(2, Math.round((fx1 - fx0) / 1.45));
        for (let i = 0; i <= n; i++) g.add(box(0.07, win - sill, 0.04, M.clad, 'montant', [fx0 + 0.04 + i * (fx1 - fx0 - 0.08) / n, (sill + win) / 2, sd * (W / 2 - 0.005)]));
      }
      g.add(box(fx1 - fx0 - 0.1, 0.06, 0.02, lineMat, 'liseret_ligne', [(fx0 + fx1) / 2, sill - 0.04, sd * (W / 2 + 0.002)]));
      g.add(box(fx1 - fx0 - 0.1, 0.035, 0.02, lineMat, 'liseret_toit', [(fx0 + fx1) / 2, win + 0.05, sd * (W / 2 - 0.02)]));
    }
    // portes : vantaux vitrés sous la ligne de baie, cadre et contour lumineux
    for (const [d0, d1] of doors) {
      const z = -(W / 2 - 0.03);
      g.add(box(d1 - d0 - 0.04, sill - FL, 0.025, M.glass, 'porte', [(d0 + d1) / 2, (FL + sill) / 2, z]));
      if (Q.detail) {
        g.add(box(0.03, win - FL, 0.05, M.clad, 'cadre_porte', [(d0 + d1) / 2, (FL + win) / 2, z]));
        for (const x of [d0, d1]) g.add(box(0.025, win - FL, 0.03, lineMat, 'contour_porte', [x, (FL + win) / 2, z - 0.01]));
        g.add(box(d1 - d0, 0.025, 0.03, lineMat, 'contour_porte', [(d0 + d1) / 2, win - 0.02, z - 0.01]));
      }
    }
    // plancher bas, passages de roues intérieurs, toit
    g.add(box(fx1 - fx0, FL - yb, W - 2 * T, M.paint, 'soubassement', [(fx0 + fx1) / 2, (yb + FL) / 2, 0]));
    g.add(slab([[x0, win], [x0 + (front ? 0.3 : 0), roof], [x1 - (rear ? 0.25 : 0), roof], [x1, win]], W, M.paint, 'toit', { bevel: 0.1 }));
    if (Q.detail) {
      // toit : coffres de batteries et climatisation, pantographe de recharge sur la section avant
      for (const sd of [1, -1]) {
        g.add(slab([[x0 + 1.2, roof - 0.02], [x0 + 1.4, roof + 0.2], [x1 - 1.4, roof + 0.2], [x1 - 1.2, roof - 0.02]], 0.62, M.clad, 'coffre_batteries', { z: sd * 0.5, bevel: 0.04 }));
        g.add(box(x1 - x0 - 2.9, 0.02, 0.02, lineMat, 'liseret_coffre', [(x0 + x1) / 2, roof + 0.2, sd * 0.82]));
      }
      if (front && Q.fine) {
        const px = x0 + 3.4;
        for (const sd of [1, -1]) g.add(box(0.05, 0.05, 0.9, M.trim, 'pantographe', [px + 0.2 * sd, roof + 0.32, 0], [0, 0, sd * 0.7]));
        g.add(box(0.08, 0.04, 1.5, M.rim, 'archet', [px, roof + 0.47, 0]));
      }
    }
    // face avant : bouclier, bandeau LED, grand pare-brise, girouette
    if (front) {
      g.add(slab([[x0 + 0.02, yb], [x0, 0.55], [x0 + 0.04, 1.0], [x0 + 0.14, 1.0], [x0 + 0.14, yb]], W, M.paint, 'face_avant', { bevel: 0.05 }));
      g.add(slab([[x0 + 0.04, 1.0], [x0 + 0.12, win + 0.02], [x0 + 0.18, win + 0.02], [x0 + 0.12, 1.0]], W - 0.1, M.glass, 'pare_brise', { bevel: 0.02 }));
      g.add(box(0.04, 0.05, W * 0.84, M.head, 'bandeau_led', [x0 - 0.005, 0.72, 0]));
      g.add(box(0.03, 0.02, W * 0.9, lineMat, 'liseret_avant', [x0, 0.62, 0]));
      const sw = W * 0.82, sh = 0.26;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMaterial([String(line.n), line.dest], line.hex, sw, sh));
      sign.name = 'girouette_avant';
      sign.rotation.y = -Math.PI / 2;
      sign.position.set(x0 + 0.13, win + 0.17, 0);
      g.add(sign);
      g.add(box(0.06, sh + 0.06, sw + 0.06, M.clad, 'cadre_girouette', [x0 + 0.17, win + 0.17, 0]));
    }
    // face arrière : panneau, lunette, feux, girouette du numéro
    if (rear) {
      g.add(slab([[x1 - 0.14, yb], [x1 - 0.14, win], [x1 - 0.02, win], [x1, 1.0], [x1 - 0.02, yb]], W, M.paint, 'face_arriere', { bevel: 0.05 }));
      g.add(box(0.03, 0.8, W * 0.6, M.glass, 'lunette', [x1 - 0.005, 2.05, 0]));
      for (const sd of [1, -1]) g.add(box(0.04, 0.9, 0.12, M.tail, 'feu_arriere', [x1 + 0.005, 1.25, sd * (W / 2 - 0.12)]));
      g.add(box(0.04, 0.04, W * 0.7, M.tail, 'barre_de_feux', [x1 + 0.005, 0.85, 0]));
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), signMaterial([String(line.n), ''], line.hex, 0.5, 0.22));
      sign.name = 'girouette_arriere';
      sign.rotation.y = Math.PI / 2;
      sign.position.set(x1 + 0.012, 2.62, 0);
      g.add(sign);
    }
    for (const a of axles) for (const sd of [1, -1]) g.add(wheel(R, 0.36, a, R, sd * (W / 2 - 0.2), M, { spokes: 8 }));

    // intérieur : plafond, rampes lumineuses, passages de roues, sièges, barres de maintien
    if (Q.hollow) {
      g.add(box(fx1 - fx0 - 0.1, 0.03, W - 2 * T - 0.02, M.trimIn, 'plafond', [(fx0 + fx1) / 2, win - 0.04, 0]));
      for (const sd of [1, -1]) g.add(box(fx1 - fx0 - 0.4, 0.02, 0.12, lit, 'rampe_lumineuse', [(fx0 + fx1) / 2, win - 0.065, sd * 0.55]));
      g.add(box(fx1 - fx0 - 0.1, 0.012, W - 2 * T - 0.04, M.cabin, 'sol', [(fx0 + fx1) / 2, FL + 0.006, 0]));
      for (const a of axles) for (const sd of [1, -1]) g.add(box(2 * R + 0.3, 2 * R + 0.25 - FL, 0.5, M.cabin, 'passage_de_roue', [a, (2 * R + 0.25 + FL) / 2, sd * (W / 2 - T - 0.25)]));
      // places : par paires, en évitant passages de roues, portes et le poste de conduite
      const blocked = (x, sd) => axles.some(a => Math.abs(x - a) < R + 0.45) || (sd < 0 && doors.some(([d0, d1]) => x > d0 - 0.45 && x < d1 + 0.6))
        || (front && x < x0 + 1.9) || (rear && x > x1 - 0.5) || (sd < 0 && doors.length > 1 && x > doors[1][1] && x < doors[1][1] + 1.3);
      for (let x = fx0 + 0.6; x < fx1 - 0.3; x += 0.82) for (const sd of [1, -1]) {
        if (blocked(x, sd)) continue;
        for (const zz of [W / 2 - T - 0.26, W / 2 - T - 0.72]) {
          const z = sd * zz;
          g.add(box(0.44, 0.06, 0.42, M.seat, 'assise', [x - 0.02, FL + 0.42, z]));
          g.add(box(0.06, 0.5, 0.42, M.seat, 'dossier', [x + 0.2, FL + 0.7, z], [0, 0, -0.12]));
          if (Q.fine) g.add(box(0.012, 0.3, 0.3, lineMat, 'liseret_siege', [x + 0.235, FL + 0.72, z], [0, 0, -0.12]));
          g.add(box(0.3, 0.38, 0.08, M.cabin, 'pied_siege', [x, FL + 0.2, z]));
          seats.push([x, z]);
        }
      }
      if (Q.fine) {
        for (const [d0, d1] of doors) for (const x of [d0 - 0.1, d1 + 0.1]) g.add(cyl(0.02, 0.02, win - FL - 0.05, pole, 'barre_maintien', [x, (FL + win) / 2, -(W / 2 - T - 0.85)], null, 8));
        for (let x = fx0 + 2.2; x < fx1 - 1; x += 2.4) for (const sd of [1, -1]) g.add(cyl(0.02, 0.02, win - FL - 0.05, pole, 'barre_maintien', [x, (FL + win) / 2, sd * 0.3], null, 8));
        g.add(cyl(0.018, 0.018, fx1 - fx0 - 0.6, pole, 'main_courante', [(fx0 + fx1) / 2, win - 0.25, 0.3], [0, 0, Math.PI / 2], 8));
        g.add(cyl(0.018, 0.018, fx1 - fx0 - 0.6, pole, 'main_courante', [(fx0 + fx1) / 2, win - 0.25, -0.3], [0, 0, Math.PI / 2], 8));
      }
    }
  }
  // soufflet et plateau tournant de l'articulé
  if (articule) {
    const n = Q.lod === 0 ? 9 : 5, xa = 1.6, xb = 2.6;
    for (let i = 0; i < n; i++) {
      const x = xa + (i + 0.5) * (xb - xa) / n, k = i % 2 ? 1 : 0.94;
      g.add(box((xb - xa) / n * 0.8, 0.06, (W - 0.12) * k, M.clad, 'soufflet', [x, roof - 0.15, 0]));
      for (const sd of [1, -1]) g.add(box((xb - xa) / n * 0.8, roof - 0.15 - yb, 0.06, M.clad, 'soufflet', [x, (roof - 0.15 + yb) / 2, sd * (W / 2 - 0.06) * k]));
    }
    g.add(cyl(0.9, 0.9, 0.06, M.trim, 'plateau_tournant', [2.1, FL - 0.03, 0], null, 18));
  }

  // poste de conduite (avant gauche) et voyageurs : l'équipage STT
  if (Q.hollow) {
    const x0 = sections[0][0], hipZ = W / 2 - T - 0.5, hip = V3(x0 + 1.25, FL + 0.55, hipZ);
    g.add(slab([[x0 + 0.15, 0.9], [x0 + 0.2, 1.18], [x0 + 0.6, 1.24], [x0 + 0.72, 0.95]], W - 0.2, M.cabin, 'planche_de_bord', { bevel: 0.03 }));
    g.add(box(0.012, 0.08, 0.6, M.screen, 'ecran_conducteur', [x0 + 0.55, 1.27, hipZ], [0, 0, -0.8]));
    g.add(seat(hip.x + 0.08, hip.y - 0.13, hipZ, M, { recline: 0.12, w: 0.54, name: 'siege_conducteur' }));
    if (Q.detail) g.add(box(0.04, win - 1.0, 0.9, M.glass, 'cloison_conducteur', [hip.x + 0.55, (1.0 + win) / 2, hipZ - 0.2]));
    const yk = yoke(V3(hip.x - 0.48, hip.y + 0.28, hipZ), 1.05, M, 0.22);
    g.add(yk.g);
    g.add(seatCrew(cr.driver, cr.livery, hip, { lean: 0.02, hands: yk.grips, grip: [yk.axis, yk.axis], feet: [V3(hip.x - 0.72, FL + 0.08, hipZ + 0.11), V3(hip.x - 0.72, FL + 0.08, hipZ - 0.11)], elbowOut: 0.55, footPitch: 0.1 }));
    const want = { Vide: 0, Calme: 4, Plein: 11 }[o.affluence] ?? 4;
    const count = Math.min(want, Q.lod === 0 ? 11 : 2, seats.length);
    // répartition régulière dans le bus, membres tous différents du conducteur
    for (let k = 0; k < count; k++) {
      const [x, z] = seats[Math.floor((k + 0.5) * seats.length / count)];
      const idx = (cr.driver + 1 + k) % 12;
      g.add(seatCrew(idx, cr.livery, V3(x - 0.02, FL + 0.55, z), { lean: -0.06, feet: [V3(x - 0.5, FL + 0.08, z + 0.1), V3(x - 0.5, FL + 0.08, z - 0.1)], headPitch: 0.03, footPitch: 0.1 },
        k < 4 ? Math.max(0, Q.crew) : 1));
    }
  }
  return g;
}

/* ───────── moto ───────── */

const BIKE_SHAPES = {
  Roadster: {
    W: 0.34, fw: -1.35, rw: 1.2, fr: 0.36, rr: 0.4, hip: [0.25, 1.03], lean: 0.5, peg: [0.34, 0.58],
    coque: [[-1.5, 0.84], [-1.44, 1.0], [-1.16, 1.12], [-0.8, 1.15], [-0.2, 1.15], [0.02, 0.98], [0.55, 0.96], [0.95, 1.05], [1.34, 1.08],
      [1.32, 0.96], [0.75, 0.86], [0.3, 0.64], [-0.5, 0.58], [-0.9, 0.72], [-1.2, 0.8]],
    carenage: [[-1.46, 0.86], [-1.2, 1.08], [-0.7, 1.1], [-0.62, 0.74], [-1.1, 0.8]],
    bulle: [[-1.16, 1.1], [-1.02, 1.33], [-0.84, 1.29], [-0.82, 1.13]],
    bar: [-0.5, 1.21], forkTop: [-1.04, 1.04], spokes: 6
  },
  Speeder: {
    W: 0.36, fw: -1.75, rw: 1.45, fr: 0.34, rr: 0.4, hip: [0.34, 0.9], lean: 0.9, peg: [0.52, 0.46],
    coque: [[-2.02, 0.74], [-1.99, 0.85], [-1.5, 0.93], [-0.9, 0.99], [-0.15, 0.99], [0.08, 0.84], [0.7, 0.82], [1.2, 0.9], [1.68, 0.94],
      [1.66, 0.86], [1.05, 0.8], [0.5, 0.52], [-0.9, 0.48], [-1.3, 0.63], [-1.42, 0.73]],
    carenage: [[-1.98, 0.76], [-1.5, 0.9], [-0.95, 0.94], [-0.95, 0.62], [-1.38, 0.72]],
    bulle: [[-1.5, 0.91], [-1.36, 1.08], [-0.98, 1.06], [-0.9, 0.97]],
    bar: [-0.4, 1.03], forkTop: [-1.45, 0.92], hubless: true
  },
  Trail: {
    W: 0.32, fw: -1.3, rw: 1.15, fr: 0.48, rr: 0.46, hip: [0.26, 1.28], lean: 0.2, peg: [0.3, 0.72],
    coque: [[-1.24, 1.06], [-1.18, 1.22], [-0.9, 1.38], [-0.62, 1.41], [-0.15, 1.37], [0.05, 1.21], [0.6, 1.19], [1.0, 1.25], [1.36, 1.27],
      [1.34, 1.15], [0.85, 1.05], [0.3, 0.83], [-0.45, 0.81], [-0.85, 0.97], [-0.95, 1.03]],
    carenage: [[-1.2, 1.1], [-0.9, 1.34], [-0.55, 1.36], [-0.5, 1.0], [-0.92, 1.04]],
    bulle: [[-0.95, 1.38], [-0.86, 1.62], [-0.66, 1.6], [-0.62, 1.4]],
    bar: [-0.38, 1.53], forkTop: [-0.98, 1.4], spokes: 12, exhaust: true
  }
};

/** Bande en arc de cercle (garde-boue). */
function arcBand(cx, cy, r0, r1, a0, a1, n = 10) {
  const out = [], inn = [];
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; out.push([cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)]); inn.push([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)]); }
  return out.concat(inn.reverse());
}
/** Bande qui suit une polyligne ouverte, décalée vers l'intérieur de `w`. */
function strip(pts, w) {
  const n = pts.length, inner = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    inner.push([pts[i][0] + ty / l * w, pts[i][1] - tx / l * w]);
  }
  return pts.concat(inner.reverse());
}

/* ───────── casque intégral des pilotes de moto ─────────
   Coque laquée d'un seul tenant, queue profilée, arête dorsale, visière enveloppante,
   filets lumineux à la couleur des néons du véhicule. Il remplace la chevelure du membre d'équipage. */
const HAIR_PARTS = new Set(['cheveux', 'rideau', 'queue', 'chignon', 'natte', 'crete', 'oreille']);
function helmet(rider, M, visor) {
  const head = rider.getObjectByName('tete');
  if (!head) return;
  for (const o of [...head.children]) if (HAIR_PARTS.has(o.name)) head.remove(o);
  const skull = head.getObjectByName('visage');
  skull.geometry.computeBoundingBox();
  const bb = skull.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
  const rx = sz.x * 0.5 * 1.38, ry = sz.y * 0.5 * 1.26, rz = Math.max(sz.z * 0.5 * 1.46, 0.11);
  const cx = ctr.x + 0.006, cy = ctr.y + 0.016;
  // pas de 0,02 π (vitrine) ou 0,04 π (proche) : la fenêtre de visière tombe sur la grille
  const TH = Math.PI * 0.8, ROWS = Q.fine ? 40 : 10, COLS = Q.fine ? 100 : 25;
  const pt = (th, ph, off = 0) => {
    const u = V3(-Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    let x = u.x * rx, y = u.y * ry, z = u.z * rz;
    if (u.x > 0) x *= 1 + 0.42 * u.x * clamp(1 - Math.abs(u.y - 0.05) * 1.6, 0, 1);      // queue profilée
    y += 0.005 * Math.exp(-(u.z * u.z) / 0.03) * Math.max(0, u.y + 0.2);                   // arête dorsale, discrète
    if (u.x < 0) x *= 1 + 0.12 * Math.max(0, -u.y + 0.1);                                    // mentonnière avancée
    if (u.x < 0 && u.y < -0.25) z *= 1 - 0.18 * (-u.y - 0.25);                              // et effilée
    const n = V3(x / (rx * rx), y / (ry * ry), z / (rz * rz)).normalize();
    return V3(cx + x, cy + y, z).addScaledVector(n, off);
  };
  const visorCell = (i, j) => { const th = (j + 0.5) / ROWS * TH, ph = -Math.PI + (i + 0.5) / COLS * Math.PI * 2;
    return th > Math.PI * 0.38 && th < Math.PI * 0.62 && Math.abs(ph) < Math.PI * 0.42; };
  const grid = (pick, off) => {
    const pos = [], idx = [];
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) { const p = pt(j / ROWS * TH, -Math.PI + i / COLS * Math.PI * 2, off); pos.push(p.x, p.y, p.z); }
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (pick(i, j)) {
      const a = j * (COLS + 1) + i, b = a + 1, c = a + COLS + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const g = new THREE.Group();
  g.name = 'casque';
  const shellMat = new THREE.MeshPhysicalMaterial({ color: '#0b0e13', roughness: 0.24, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.1 });
  shellMat.name = 'casque_coque';
  const fume = visor === 'Visière fumée';
  const visMat = new THREE.MeshPhysicalMaterial({ color: fume ? '#0b1119' : '#06080b', roughness: 0.06, metalness: fume ? 0.2 : 0.9,
    transparent: fume, opacity: fume ? 0.5 : 1, depthWrite: !fume, side: THREE.DoubleSide, iridescence: 0.6, iridescenceIOR: 1.6 });
  visMat.name = 'visiere';
  const shell = new THREE.Mesh(grid((i, j) => !visorCell(i, j), 0), shellMat); shell.name = 'coque';
  const vis = new THREE.Mesh(grid(visorCell, 0.0025), visMat); vis.name = 'visiere';
  g.add(shell, vis);
  // filets lumineux : tour de visière, arête dorsale, deux traits latéraux jusqu'à la queue
  const line = (pts, r, name, closed = false) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * (Q.fine ? 4 : 2), r, Q.fine ? 5 : 3, closed), M.neon);
    m.name = name; g.add(m);
  };
  const A = Math.PI * 0.38, B = Math.PI * 0.62, F = Math.PI * 0.42, ring = [];
  for (let k = 0; k <= 12; k++) ring.push(pt(A, -F + 2 * F * k / 12, 0.004));
  for (let k = 1; k <= 5; k++) ring.push(pt(A + (B - A) * k / 6, F, 0.004));
  for (let k = 0; k <= 12; k++) ring.push(pt(B, F - 2 * F * k / 12, 0.004));
  for (let k = 1; k <= 5; k++) ring.push(pt(A + (B - A) * (6 - k) / 6, -F, 0.004));
  line(ring, 0.0028, 'filet_visiere', true);
  const crest = [];
  for (let k = 0; k <= 6; k++) crest.push(pt(Math.PI * 0.3 * (1 - k / 6) + 0.001, 0, 0.003));
  for (let k = 1; k <= 10; k++) crest.push(pt(Math.PI * 0.7 * k / 10, Math.PI, 0.003));
  line(crest, 0.003, 'filet_dorsal');
  for (const sd of [1, -1]) {
    const side = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10; side.push(pt(lerpN(Math.PI * 0.6, Math.PI * 0.5, t), sd * lerpN(Math.PI * 0.46, Math.PI * 0.94, t), 0.003)); }
    line(side, 0.0028, 'filet_lateral');
  }
  if (Q.fine) {
    const seal = [];
    for (let k = 0; k < 24; k++) seal.push(pt(TH - 0.01, -Math.PI + k / 24 * Math.PI * 2, -0.004));
    const sealM = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seal, true), 48, 0.009, 6, true), M.clad);
    sealM.name = 'joint_de_col'; g.add(sealM);
  }
  head.add(g);
}

function buildBike(c, o, cr) {
  const S = BIKE_SHAPES[o.forme] || BIKE_SHAPES.Roadster;
  const M = mats(c), g = new THREE.Group();
  g.name = 'moto_cyber';
  const W = S.W, closed = o.habitacle === 'Fermé';
  // coque d'un seul tenant, fuselée vers le nez et la queue
  const shell = (x) => { const tn = clamp((S.fw + 0.45 - x) / 0.5, 0, 1), tt = clamp((x - S.rw + 0.1) / 0.4, 0, 1); return 1 - 0.45 * tn * tn - 0.5 * tt * tt; };
  g.add(slab(Q.simple ? thin(S.coque) : S.coque, W, M.paint, 'coque', { bevel: 0.045, sculpt: (x) => shell(x) }));
  if (!Q.simple) g.add(slab(S.carenage, W + 0.07, M.paint, 'carenage', { bevel: 0.035, sculpt: (x) => shell(x) }));
  g.add(slab(S.bulle, W * 0.7, M.glass, 'bulle', { bevel: 0.02 }));
  const sx0 = S.hip[0] - 0.26, sx1 = S.hip[0] + 0.36, sy = S.hip[1] - 0.1;
  if (!Q.simple) g.add(slab([[sx0, sy - 0.05], [sx1, sy - 0.03], [sx1 + 0.05, sy + 0.04], [sx0 + 0.06, sy + 0.03]], W * 0.86, M.seat, 'selle', { bevel: 0.025 }));
  const by = S.coque[S.coque.length - 3][1];
  g.add(slab([[-0.46, by - 0.4], [0.28, by - 0.36], [0.32, by + 0.02], [-0.5, by + 0.02]], W - 0.04, M.trim, 'bloc_batterie', { bevel: 0.03 }));
  if (Q.fine) for (let i = 0; i < 4; i++) g.add(box(0.58, 0.012, W + 0.02, M.clad, 'ailette', [-0.08, by - 0.32 + i * 0.075, 0]));
  if (!Q.simple) g.add(box(0.6, 0.016, W + 0.04, M.neon, 'ailette_neon', [-0.08, by - 0.02, 0]));
  for (const sd of [1, -1]) g.add(box(1.3, 0.014, 0.014, M.neon, 'liseret_neon', [(S.coque[3][0] + S.coque[7][0]) / 2, (S.coque[3][1] + S.coque[6][1]) / 2 - 0.1, sd * (W / 2 + 0.006)]));

  // fourche (de l'axe de roue au té supérieur), rehausses jusqu'au guidon, garde-boue avant, bras oscillant
  const axle = V3(S.fw, S.fr, 0), ftop = V3(S.forkTop[0], S.forkTop[1], 0), fd = ftop.clone().sub(axle);
  const along = (t, z) => axle.clone().addScaledVector(fd, t).setZ(z);
  const rod = (a, b, r1, r2, mat, name) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), Q.lod >= 2 ? 4 : 10), mat);
    m.name = name; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m; };
  for (const sd of [1, -1]) {
    g.add(rod(along(0, sd * 0.11), along(Q.simple ? 1 : 0.5, sd * 0.11), 0.048, 0.05, M.trim, 'fourreau'));
    if (!Q.simple) g.add(rod(along(0.45, sd * 0.11), along(1, sd * 0.11), 0.036, 0.036, M.rim, 'tube_de_fourche'));
    if (!Q.simple) g.add(rod(along(1, sd * 0.11), V3(S.bar[0] - 0.04, S.bar[1] - 0.04, sd * 0.1), 0.024, 0.024, M.trim, 'rehausse'));
  }
  g.add(cyl(0.022, 0.022, 0.66, M.trim, 'guidon', [S.bar[0], S.bar[1], 0], [Math.PI / 2, 0, 0], 8));
  if (Q.detail) {
    for (const sd of [1, -1]) g.add(cyl(0.03, 0.03, 0.12, M.cabin, 'poignee', [S.bar[0], S.bar[1], sd * 0.28], [Math.PI / 2, 0, 0], 8));
    g.add(box(0.1, 0.04, 0.12, M.cabin, 'tableau_de_bord', [S.bar[0] - 0.1, S.bar[1] - 0.01, 0], [0, 0, 0.6]));
    g.add(box(0.012, 0.03, 0.1, M.screen, 'ecran_moto', [S.bar[0] - 0.07, S.bar[1] + 0.012, 0], [0, 0, 0.6]));
    g.add(slab(arcBand(S.fw, S.fr, S.fr + 0.04, S.fr + 0.08, Math.PI * 0.18, Math.PI * 0.82), 0.18, M.paint, 'garde_boue_avant', { bevel: 0.015 }));
    g.add(slab(arcBand(S.rw, S.rr, S.rr + 0.03, S.rr + 0.06, Math.PI * 0.35, Math.PI * 0.85), 0.2, M.clad, 'garde_boue_arriere', { bevel: 0.015 }));
  }
  const piv = [0.28, by - 0.22];
  for (const sd of Q.simple ? [0] : [1, -1]) g.add(slab([[S.rw, S.rr - 0.05], [piv[0], piv[1] - 0.07], [piv[0], piv[1] + 0.07], [S.rw, S.rr + 0.05]], 0.05, M.trim, 'bras_oscillant', { z: sd * 0.14, bevel: 0.012 }));

  // éclairage
  const nose = S.coque[0], nose2 = S.coque[1];
  g.add(box(0.05, Math.max(0.08, nose2[1] - nose[1] - 0.04), 0.05, M.head, 'phare_avant', [(nose[0] + nose2[0]) / 2 - 0.01, (nose[1] + nose2[1]) / 2, 0], [0, 0, -0.25]));
  if (!Q.simple) for (const sd of [1, -1]) g.add(box(0.3, 0.018, 0.012, M.neon, 'feu_de_jour', [nose2[0] + 0.2, nose2[1] + 0.02, sd * (W * 0.5 * shell(nose2[0] + 0.2) + 0.04)], [0, 0, 0.3]));
  const tl = S.coque[8], tl2 = S.coque[9];
  g.add(box(0.04, Math.max(0.05, tl[1] - tl2[1] - 0.03), W * 0.4, M.tail, 'feu_arriere', [(tl[0] + tl2[0]) / 2 + 0.01, (tl[1] + tl2[1]) / 2, 0]));
  if (S.exhaust && !Q.simple) g.add(cyl(0.055, 0.075, 0.8, M.rim, 'echappement', [0.62, by + 0.1, 0.22], [0, 0, Math.PI / 2 - 0.22], 10));
  if (Q.detail) for (const sd of [1, -1]) g.add(cyl(0.02, 0.02, 0.14, M.trim, 'repose_pied', [S.peg[0], S.peg[1], sd * 0.2], [Math.PI / 2, 0, 0], 6));

  // pilote : mains aux poignées, pieds aux repose-pieds (silhouette légère aux niveaux éloignés)
  const lean = closed ? S.lean * 0.75 : S.lean;
  const hip = V3(S.hip[0], S.hip[1], 0);
  if (Q.lod <= 1) {
    const rider = seatCrew(cr.driver, cr.livery, hip, {
      lean, hands: [V3(S.bar[0] + 0.02, S.bar[1] + 0.02, 0.28), V3(S.bar[0] + 0.02, S.bar[1] + 0.02, -0.28)],
      grip: [V3(0, 0, 1), V3(0, 0, 1)], feet: [V3(S.peg[0] - 0.02, S.peg[1] + 0.07, 0.19), V3(S.peg[0] - 0.02, S.peg[1] + 0.07, -0.19)],
      elbowOut: 0.9, kneeOut: 0.3, footPitch: -0.15
    });
    helmet(rider, M, o.casque);
    g.add(rider);
  } else {
    g.add(riderProxy(cr.driver, cr.livery, hip, lean, S.bar, S.peg, M));
  }

  if (closed) {
    // habitacle fermé : verrière fuselée par-dessus le pilote, arceaux, quille
    const x0 = S.bulle[2][0] + 0.02, x1 = S.hip[0] + 0.85, top = S.hip[1] + 1.02 - 0.2 * lean;
    const canopy = [[x0, S.bulle[2][1] - 0.04], [x0 + 0.3, top - 0.1], [x0 + 0.7, top], [x1 - 0.3, top - 0.12], [x1, S.hip[1] - 0.02]];
    g.add(slab(canopy.concat([[x1 - 0.1, S.hip[1] - 0.06], [x0 + 0.1, S.bulle[2][1] - 0.08]]), W + 0.5, M.glass, 'verriere',
      { bevel: 0.08, sculpt: (x, y) => 1 - 0.4 * clamp((y - S.hip[1]) / 1.0, 0, 1) }));
    if (!Q.simple) for (const sd of [1, -1]) {
      g.add(slab(strip(canopy, 0.06), 0.05, M.paint, 'arceau', { z: sd * (W / 2 + 0.15), bevel: 0.012 }));
      if (Q.detail) g.add(box(0.05, 0.05, 0.05, M.neon, 'balise_arceau', [x0 + 0.7, top + 0.02, sd * (W / 2 + 0.15)]));
    }
    if (Q.detail) g.add(slab(strip([[x0 + 0.3, top - 0.08], [x0 + 0.7, top + 0.02], [x1 - 0.3, top - 0.1]], 0.05), W + 0.3, M.paint, 'quille', { bevel: 0.012 }));
  }

  g.add(wheel(S.fr, 0.14, S.fw, S.fr, 0, M, { spokes: S.spokes || 6, hubless: !!S.hubless, side: 1 }));
  g.add(wheel(S.rr, 0.2, S.rw, S.rr, 0, M, { spokes: S.spokes || 6, hubless: !!S.hubless, side: -1 }));
  return g;
}

export const BUILDERS = { voiture: buildCar, camion: buildTruck, moto: buildBike, bus: buildBus };

/** crewOpts : { driver, passenger (index ou null), livery } ; lod : 0 (vitrine) à 3 (lointain). */
export function build(kind, colors, opts = {}, crewOpts = {}, lod = 0) {
  const cr = { driver: DEFAULT_CREW[kind], passenger: null, livery: COMPANIES[0].hex, ...crewOpts };
  Q = quality(lod);
  try {
    const g = BUILDERS[kind](colors, { ...DEFAULTS[kind], ...opts }, cr);
    g.userData.lod = Q.lod;
    return g;
  } finally {
    Q = quality(0);
  }
}

/** Les niveaux demandés, réunis sous un groupe : enfants « <nom>_LOD1 », « _LOD2 »… (convention Unity, Unreal, Godot). */
export function buildLodPack(kind, colors, opts, crewOpts, name, lods = [1, 2, 3]) {
  const pack = new THREE.Group();
  pack.name = name;
  for (const l of lods) {
    const g = build(kind, colors, opts, crewOpts, l);
    g.name = `${name}_LOD${l}`;
    delete g.userData.lod;
    pack.add(g);
  }
  return pack;
}

/** Nombre de triangles d'un objet. */
export function triangles(object) {
  let n = 0;
  object.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return Math.round(n);
}

/** Dimensions hors-tout, pour la fiche. */
export function measure(group) {
  const b = new THREE.Box3().setFromObject(group);
  const s = b.getSize(new THREE.Vector3());
  return { l: s.x, h: s.y, w: s.z };
}

export function recolor(group, colors) {
  const seen = new Set();
  group.traverse(o => {
    const m = o.material;
    if (!m || seen.has(m)) return;
    seen.add(m);
    if (m.name === 'peinture') m.color.set(colors.body);
    if (m.name === 'neon' || m.name === 'ecran') { m.color.set(colors.neon); m.emissive.set(colors.neon); }
    if (m.name === 'chassis') m.color.set(colors.trim);
  });
}

/** Le casque du pilote de moto sur un autre corps du même membre (le piéton articulé de la mise en scène). */
export function fitHelmet(person, colors, visor = DEFAULTS.moto.casque, lod = 0) {
  Q = quality(lod);
  try { helmet(person, mats(colors), visor); } finally { Q = quality(0); }
}
