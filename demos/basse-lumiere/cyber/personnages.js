// Équipage de Space Travel & Transport (SPEC-025) en 3D, assis aux commandes des véhicules.
// Même génome que les portraits du jeu : visages-core.js (window.__VISAGES) tire les paramètres et les couleurs,
// ce module ne fait que les traduire en volumes. Mètres, y vers le haut, avant vers −x, hanches à l'origine.
import * as THREE from 'three';

const VIS = () => globalThis.__VISAGES;

/* ───────── les membres, tirés comme au bureau d'embauche (tools/visages/3d/planches.js) ───────── */

function xmur3(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
function mb32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RNG = { of: (seed, tag) => mb32(xmur3(seed + ':game:' + tag)()) };
const faceKey = m => (m.origin || '-') + ':' + m.avatar + ':' + m.name;
const regionOf = o => (!o || o === 'depart') ? 0 : 1 + xmur3('region:' + String(o).split('/')[0])() % 3;
const factionOf = m => m.vet ? 'smp' : m.repenti ? 'pirates' : m.job === 'securite' ? 'patrols' : 'ports';
const TRAITS = ['econome', 'temeraire', 'prudent', 'charismatique', 'bricoleur', 'loyal', 'ambitieux'];
const NAMES = ['Ilsa Varek', 'Tomas Oyelaran', 'Mei Kessandra', 'Ruan Dahl', 'Sefa Moraine', 'Kofi Brandt',
  'Anouk Telles', 'Iker Nakamura', 'Lior Asante', 'Nadia Volkov', 'Teo Marchetti', 'Ama Lindqvist'];

export const SEED = 'galaxie-4217';
export const JOBN = { pilote: 'Pilote', mecanicien: 'Mécanicien', fret: 'Officier de fret', steward: 'Steward',
  capitaine: 'Capitaine', securite: 'Sécurité', negociateur: 'Négociateur', navigateur: 'Navigateur' };
/* livrées des compagnies, comme sur la planche « compagnies » du prototype */
export const COMPANIES = [
  { id: 'meridian', nom: 'Meridian', hex: '#2d6cdf' },
  { id: 'mercator', nom: 'Mercator', hex: '#c0392b' },
  { id: 'halo', nom: 'Halo', hex: '#1e9e6a' }
];

/** Seul point d'entrée vers le générateur : le trait n'y passe que s'il est visible. */
export function inputOf(m, livery = COMPANIES[0].hex) {
  const k = 'visage:' + faceKey(m);
  return { rngOf: l => RNG.of(SEED, k + ':' + l), job: m.job, lvl: m.lvl, age: m.age, mood: m.hid ? null : m.trait,
    faction: factionOf(m), livery, region: regionOf(m.origin) };
}
function member(i) {
  const V = VIS(), r = RNG.of(SEED, 'demo:' + i);
  const m = { id: i, name: NAMES[i], job: V.JOBS[Math.floor(r() * 8)], lvl: 1 + Math.floor(r() * 6),
    trait: TRAITS[Math.floor(r() * 7)], hid: r() < .35, avatar: Math.floor(r() * 1000), origin: 'c' + Math.floor(r() * 40) + '/p' + Math.floor(r() * 3) };
  const a = RNG.of(SEED, 'visage:' + faceKey(m) + ':age'); m.age = V.ageOf(a(), a(), m.lvl);
  return m;
}
let CREW = null;
/** Les 12 membres de la planche « 12 membres tirés comme au bureau » (graine galaxie-4217). */
export function crew() { return CREW || (CREW = NAMES.map((_, i) => member(i))); }
/** Portrait SVG du jeu (avatar du rendu 3D, même génome). */
export function portrait(m, livery) { return VIS().svg(inputOf(m, livery)); }
export function genome(m, livery) { const P = VIS().params(inputOf(m, livery)); return { P, L: VIS().look(P) }; }

/* ───────── outils de volume ───────── */

const TAU = Math.PI * 2;
/** Niveau de détail du membre en cours de construction : 0 = vitrine, 1 = ville proche (allégé). */
let QD = 0;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
function hexMix(a, b, t) {
  const p = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), q = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function mesh(geo, mat, name, pos) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  return m;
}

/** Catmull-Rom sur une suite d'anneaux de contrôle { y, rx, rz, ox } → n anneaux lissés. */
function smoothRings(ctrl, n) {
  const at = (s) => {
    const i = clamp(Math.floor(s), 0, ctrl.length - 2), t = s - i;
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const cr = k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
    return { y: cr('y'), rx: Math.max(0.001, cr('rx')), rz: Math.max(0.001, cr('rz')), ox: cr('ox') };
  };
  const out = [];
  for (let k = 0; k < n; k++) out.push(at(k / (n - 1) * (ctrl.length - 1)));
  out.at = at;
  const memo = new Map();
  out.atY = (y) => {                                   // anneau à la hauteur y (bissection, y croissant)
    const key = Math.round(y * 1e5);
    if (memo.has(key)) return memo.get(key);
    let a = 0, b = ctrl.length - 1;
    for (let it = 0; it < 24; it++) { const m = (a + b) / 2; if (at(m).y < y) a = m; else b = m; }
    const r = at((a + b) / 2);
    memo.set(key, r);
    return r;
  };
  return out;
}

/** Surface fermée par anneaux elliptiques (θ = 0 devant, vers −x ; θ croissant vers +z). */
function loft(rings, seg = 28, caps = true) {
  const pos = [], idx = [];
  for (const r of rings) for (let i = 0; i < seg; i++) {
    const t = i / seg * TAU;
    pos.push(r.ox - r.rx * Math.cos(t), r.y, r.rz * Math.sin(t));
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, b, c, c, b, d);
  }
  if (caps) {
    const r0 = rings[0], r1 = rings[rings.length - 1];
    const lo = pos.length / 3; pos.push(r0.ox, r0.y, 0);
    const hi = pos.length / 3; pos.push(r1.ox, r1.y, 0);
    const top = (rings.length - 1) * seg;
    for (let i = 0; i < seg; i++) {
      idx.push(lo, (i + 1) % seg, i);
      idx.push(hi, top + i, top + (i + 1) % seg);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Segment de membre : capsule effilée le long de +y, de 0 à L (rayons r1 en bas, r2 en haut). */
function limbGeo(L, r1, r2, seg = 14) {
  if (QD) {                                            // allégé : un anneau par extrémité, deux pôles
    seg = Math.min(seg, 6);
    return loft([{ y: -r1 * 0.7, rx: r1 * 0.5, rz: r1 * 0.5, ox: 0 }, { y: 0, rx: r1, rz: r1, ox: 0 }, { y: L, rx: r2, rz: r2, ox: 0 }, { y: L + r2 * 0.7, rx: r2 * 0.5, rz: r2 * 0.5, ox: 0 }], seg);
  }
  const rings = [];
  for (let k = 1; k <= 3; k++) { const a = -Math.PI / 2 + k / 3 * Math.PI / 2; rings.push({ y: r1 * Math.sin(a), rx: r1 * Math.cos(a), rz: r1 * Math.cos(a), ox: 0 }); }
  for (let k = 1; k <= 3; k++) { const t = k / 4, r = lerp(r1, r2, t); rings.push({ y: L * t, rx: r, rz: r, ox: 0 }); }
  for (let k = 0; k <= 2; k++) { const a = k / 3 * Math.PI / 2; rings.push({ y: L + r2 * Math.sin(a), rx: r2 * Math.cos(a), rz: r2 * Math.cos(a), ox: 0 }); }
  rings.unshift({ y: -r1 * 0.98, rx: r1 * 0.2, rz: r1 * 0.2, ox: 0 });
  rings.push({ y: L + r2 * 0.98, rx: r2 * 0.2, rz: r2 * 0.2, ox: 0 });
  return loft(rings, seg);
}
const UP = new THREE.Vector3(0, 1, 0);
/** Membre posé de a à b (vecteurs), dans le repère du parent. */
function limb(a, b, r1, r2, mat, name, seg) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = mesh(limbGeo(L, r1, r2, seg), mat, name);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
function ellipsoid(rx, ry, rz, mat, name, pos, ws = 16, hs = 12) {
  if (QD) { ws = Math.max(6, ws >> 1); hs = Math.max(4, hs >> 1); }
  const m = mesh(new THREE.SphereGeometry(1, ws, hs), mat, name, pos);
  m.scale.set(rx, ry, rz);
  return m;
}
/** Tube lisse par des points. */
function tube(pts, r, mat, name, seg = 12, rs = 6) {
  if (QD) { seg = Math.max(4, seg >> 1); rs = 4; }
  const c = new THREE.CatmullRomCurve3(pts);
  return mesh(new THREE.TubeGeometry(c, seg, r, rs, false), mat, name);
}

/** Deux os, cible t depuis s : coude (genou) du côté de pole. */
function ik2(s, t, a, b, pole) {
  const dir = new THREE.Vector3().subVectors(t, s);
  const d = clamp(dir.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  dir.normalize();
  const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const along = a * ca, h = a * Math.sqrt(1 - ca * ca);
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const e = s.clone().add(dir.clone().multiplyScalar(along)).add(p.multiplyScalar(h));
  const end = s.clone().add(dir.multiplyScalar(d));
  return { e, end };
}

/* Découpe des triangles d'une géométrie plane (x, y) : on coupe l'arête la plus longue en deux
   tant qu'elle dépasse maxLen (les pièces d'uniforme restent légères, même longues et fines). */
function subdivide(geo, maxLen) {
  const P = geo.attributes.position, I = geo.index ? geo.index.array : [...Array(P.count).keys()];
  const todo = [], out = [];
  for (let i = 0; i < I.length; i += 3) todo.push([0, 1, 2].map(k => [P.getX(I[i + k]), P.getY(I[i + k])]));
  while (todo.length) {
    const t = todo.pop();
    let k = -1, best = maxLen;
    for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (l > best) { best = l; k = e; } }
    if (k < 0 || out.length > 4000) { out.push(t); continue; }
    const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    todo.push([a, m, c], [m, b, c]);
  }
  return out;
}

/* ───────── le membre d'équipage ───────── */

const DK = '#0b1220', AMBER = '#ffb454';

/** Matériaux d'un membre, nommés pour l'export. */
function materials(P, L) {
  const std = (name, hex, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0, ...o }); m.name = name; return m; };
  const job = P.job, lt = hexMix(P.livery, '#e8edf5', 0.25);
  const base = job === 'mecanicien' ? hexMix(L.cloth, '#5d6f92', 0.35) : job === 'negociateur' ? hexMix(L.cloth, DK, 0.35) : L.cloth;
  return {
    peau: std('peau', L.skin, { roughness: 0.52 }),
    levres: std('levres', L.lip, { roughness: 0.45 }),
    cheveux: std('cheveux', L.hair, { roughness: 0.5, metalness: 0.04 }),
    sourcils: std('sourcils', L.brow, { roughness: 0.7 }),
    barbe: std('barbe', L.beard, { roughness: 0.75 }),
    chaume: std('chaume', hexMix(L.skin, L.beard, 0.3), { roughness: 0.7 }),
    oeil: std('blanc_oeil', '#eef0f2', { roughness: 0.18 }),
    iris: std('iris', L.iris, { roughness: 0.2 }),
    pupille: std('pupille', '#07080a', { roughness: 0.1 }),
    uni: std('uniforme', base, { roughness: 0.68 }),
    pantalon: std('pantalon', job === 'mecanicien' ? base : hexMix(base, DK, 0.2), { roughness: 0.72 }),
    clair: std('uniforme_clair', lt, { roughness: 0.6 }),
    sombre: std('uniforme_sombre', hexMix(lt, DK, 0.3), { roughness: 0.6 }),
    ambre: std('insigne_ambre', AMBER, { roughness: 0.35, metalness: 0.45, emissive: new THREE.Color(AMBER), emissiveIntensity: 0.08 }),
    blanc: std('chemise', job === 'negociateur' ? '#d8dee8' : '#e8edf5', { roughness: 0.55 }),
    noir: std('insigne_fond', DK, { roughness: 0.5 }),
    faction: std('ecusson', L.faction, { roughness: 0.4, emissive: new THREE.Color(L.faction), emissiveIntensity: 0.35 }),
    gilet: std('gilet', '#1c2638', { roughness: 0.75 }),
    nervure: std('gilet_nervure', '#3a4a68', { roughness: 0.6 }),
    col_sombre: std('col_sombre', '#141c2c', { roughness: 0.6 }),
    rayure: std('bande_securite', '#11161f', { roughness: 0.6 }),
    bottes: std('bottes', '#16191e', { roughness: 0.55, metalness: 0.1 }),
    gants: std('gants', '#20252d', { roughness: 0.65 }),
    galon: std('galon', L.rank[1] ? AMBER : '#e8edf5', { roughness: 0.4, metalness: L.rank[1] ? 0.4 : 0 })
  };
}

/** Tête : sphère déformée selon la forme, la mâchoire, le menton et la corpulence du génome. */
function headShape(P, s) {
  const ax = 0.097 * s, ay = 0.118 * s, az0 = 0.077 * s;
  const sk = P.shapeK;
  let az = az0, ayk = ay, jawK = 0.30;
  if (P.shape === 1) { az *= 1 + 0.07 * sk; ayk *= 1 - 0.03 * sk; jawK = 0.2; }
  if (P.shape === 2) { az *= 1 + 0.04 * sk; jawK = 0.12; }
  if (P.shape === 3) { az *= 1 - 0.05 * sk; ayk *= 1 + 0.06 * sk; jawK = 0.3; }
  jawK -= 0.1 * P.jaw + 0.05 * P.chinW;
  az *= 1 + 0.06 * (P.w - 0.5) + 0.03 * (P.g - 0.5);
  return (p) => {                                       // p : point de la sphère unité → point de la tête
    let x = p.x, y = p.y, z = p.z;
    if (y < 0) z *= 1 - jawK * Math.pow(-y, 1.4);                         // mâchoire
    if (y < -0.2 && x < 0) x -= 0.06 * P.chin * (-y - 0.2) * (-x);      // menton en avant ou fuyant
    if (x < 0) x *= 0.9 - 0.05 * Math.max(0, -y);                        // visage plus plat que le crâne
    if (x > 0 && y > -0.3) x *= 1.07;                                    // occiput
    if (y > 0.15 && x < 0) x -= 0.03 * P.bulge * (-x);                   // front bombé
    if (y < -0.75) y = -0.75 - (-0.75 - y) * 0.6;                         // menton moins pointu
    const sock = (ey, ez) => Math.exp(-((y - ey) ** 2 + (z - ez) ** 2) / 0.012);
    if (x < 0) x += 0.06 * (sock(0.08, 0.38) + sock(0.08, -0.38)) * (-x); // orbites
    return new THREE.Vector3(x * ax, y * ayk, z * az);
  };
}

/** Calotte (cheveux, barbe) : points de la sphère unité dont l'angle polaire va de θmin(φ) à θmax(φ). */
function cap(shape, thMin, thMax, off, seg = 44, rows = 12, bump = null, phiRange = null, taper = false) {
  if (QD) { seg = Math.max(12, Math.round(seg * 0.4)); rows = Math.max(3, Math.round(rows * 0.4)); }
  const pos = [], idx = [];
  const [p0, p1] = phiRange || [0, TAU], closed = !phiRange;
  const cols = closed ? seg : seg + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
    const phi = p0 + (p1 - p0) * i / seg, t = j / rows;
    const th = lerp(thMin(phi), thMax(phi), t);
    const u = new THREE.Vector3(-Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi));
    const q = shape(u), n = q.clone().normalize();
    const o = (typeof off === 'function' ? off(phi, th, t) : off) + (bump ? bump(phi, th) : 0);
    q.addScaledVector(n, o * (taper ? 1 - 0.75 * Math.pow(t, 6) : 1));
    pos.push(q.x, q.y, q.z);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * cols + i, b = j * cols + (closed ? (i + 1) % seg : i + 1), c = a + cols, d = b + cols;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildHead(P, L, M, s) {
  const g = new THREE.Group();
  g.name = 'tete';
  const shape = headShape(P, s);
  // crâne et visage
  const sph = QD ? new THREE.SphereGeometry(1, 16, 12) : new THREE.SphereGeometry(1, 40, 30), pa = sph.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const q = shape(v); pa.setXYZ(i, q.x, q.y, q.z); }
  sph.computeVertexNormals();
  const skull = mesh(sph, M.peau, 'visage');
  g.add(skull);
  skull.updateMatrixWorld();
  // point de la surface du visage à (y, z), vu de face
  const ray = new THREE.Raycaster();
  const front = (y, z) => {
    ray.set(new THREE.Vector3(-1, y, z), new THREE.Vector3(1, 0, 0));
    const h = ray.intersectObject(skull, false)[0];
    return h ? h.point.x : -0.08 * s;
  };
  const MO = { neutre: [0, 0, 0, 1, 0], econome: [-.5, .8, -.3, .82, 0], temeraire: [.6, -.4, 1.4, 1, 1.6], prudent: [1, -1.4, -.8, .95, 0],
    charismatique: [.7, 0, 4.2, 1.15, 0], bricoleur: [-1, .9, 0, .95, .6], loyal: [.3, -.3, 1.4, 1, 0], ambitieux: [-.4, 1.4, .8, .98, .8] }[P.mood] || [0, 0, 0, 1, 0];
  const mk = P.moodK;

  // yeux : globe, iris, pupille, paupière supérieure
  const eyeY = 0.006 * s, eyeZ = (0.031 + 0.012 * (P.eyeGap - 0.5)) * s, er = 0.0118 * s;
  const eyeH = [1, 1.1, 0.95, 0.78][P.eyeShape];
  if (QD) {                                            // allégé : yeux en pastilles, pas de traits fins
    for (const side of [1, -1]) {
      const z = side * eyeZ, fx = front(eyeY, z);
      const e = mesh(new THREE.CircleGeometry(er * 0.75, 8), M.iris, 'oeil', [fx - 0.001 * s, eyeY, z]);
      e.rotation.y = -Math.PI / 2;
      g.add(e);
    }
    if (P.beard === 'barbe') g.add(mesh(cap(shape, () => Math.PI * 0.66, () => Math.PI * 0.9, (0.006 + 0.006 * P.vol) * s, 30, 8, null, [-Math.PI * 0.58, Math.PI * 0.58]), M.barbe, 'barbe'));
    buildHair(P, M, s, shape, g);
    return g;
  }
  for (const side of [1, -1]) {
    const z = side * eyeZ, fx = front(eyeY, z);
    const eye = new THREE.Group();
    eye.name = 'oeil';
    eye.position.set(fx + er * 0.72, eyeY, z);
    eye.add(mesh(new THREE.SphereGeometry(er, 16, 12), M.oeil, 'globe'));
    const iris = mesh(new THREE.CircleGeometry(er * 0.56, 18), M.iris, 'iris', [-er * 0.985, 0, 0]);
    iris.rotation.y = -Math.PI / 2;
    const pup = mesh(new THREE.CircleGeometry(er * 0.24, 14), M.pupille, 'pupille', [-er * 0.995, 0, 0]);
    pup.rotation.y = -Math.PI / 2;
    eye.add(iris, pup);
    // paupière : calotte de peau qui couvre le haut du globe (plus ou moins selon la forme des yeux)
    const lidCut = Math.PI * (0.34 + 0.1 * (1 - eyeH)) + (P.eyeShape === 2 ? 0.08 : 0);
    const lid = mesh(new THREE.SphereGeometry(er * 1.06, 18, 8, 0, TAU, 0, lidCut), M.peau, 'paupiere');
    lid.rotation.z = 0.5 + (P.eyeShape === 2 ? 0.25 * side * 0 : 0);
    eye.add(lid);
    const low = mesh(new THREE.SphereGeometry(er * 1.08, 18, 6, 0, TAU, Math.PI * 0.78, Math.PI * 0.22), M.peau, 'paupiere_inf');
    low.rotation.z = -0.3;
    eye.add(low);
    // trait de cils
    g.add(eye);

    // sourcil
    const by = eyeY + (0.021 + 0.004 * P.browShape * (P.browShape === 2 ? -1 : 1) + 0.003 * MO[0] * mk) * s;
    const bw = (0.0022 + 0.0022 * P.browW) * s, tilt = 0.004 * MO[1] * mk * s;
    const bp = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, zz = side * (eyeZ - 0.017 * s + t * 0.036 * s);
      const yy = by + Math.sin(t * Math.PI) * 0.004 * s * (P.browShape === 1 ? 1.6 : 1) - tilt * (1 - t) - 0.002 * s * t;
      bp.push(new THREE.Vector3(front(yy, zz) - 0.0015 * s, yy, zz));
    }
    g.add(tube(bp, bw, M.sourcils, 'sourcil', 10, 5));

    // oreille
    const earS = 0.9 + 0.35 * P.ear;
    const ear = ellipsoid(0.011 * s, 0.03 * s * earS, 0.017 * s, M.peau, 'oreille', [0.006 * s, -0.004 * s, 0], 10, 8);
    ear.position.z = side * (shape(new THREE.Vector3(0, 0, 1)).z - 0.004 * s);
    ear.rotation.y = side * (0.25 + 0.5 * P.earOut);
    g.add(ear);
  }

  // nez
  const nose = new THREE.Group();
  nose.name = 'nez';
  const nl = (0.03 + 0.012 * P.noseS) * s, nTop = eyeY - 0.004 * s, nTip = nTop - nl;
  const wide = [0.85, 1.3, 0.95, 0.9][P.nose] * (1 + 0.2 * (P.eth ? P.eth[0] : 0));
  const proj = [0.016, 0.014, 0.021, 0.016][P.nose] * s;
  const tipX = front(nTip, 0) - proj;
  const bridge = [];
  for (let k = 0; k <= 4; k++) {
    const t = k / 4, yy = lerp(nTop, nTip + 0.004 * s, t);
    const bump = P.nose === 2 ? Math.sin(t * Math.PI) * 0.004 * s : 0;
    bridge.push(new THREE.Vector3(lerp(front(yy, 0) - 0.002 * s, tipX + 0.003 * s, t * t) - bump, yy, 0));
  }
  nose.add(tube(bridge, 0.0062 * s * (P.nose === 0 ? 0.85 : 1), M.peau, 'arete', 8, 7));
  nose.add(ellipsoid(0.011 * s, 0.0095 * s, 0.011 * s * wide, M.peau, 'bout_du_nez', [tipX + 0.004 * s, nTip + (P.nose === 3 ? 0.003 * s : 0), 0], 12, 10));
  for (const side of [1, -1]) nose.add(ellipsoid(0.0062 * s, 0.0058 * s, 0.0068 * s, M.peau, 'aile_du_nez', [front(nTip, side * 0.01 * s * wide) - 0.0015 * s, nTip + 0.0015 * s, side * 0.0098 * s * wide], 10, 8));
  g.add(nose);

  // bouche : deux lèvres le long d'une courbe ; les coins suivent l'expression visible
  const mouthY = nTip - 0.02 * s, half = (0.017 + 0.008 * P.mouthW) * s * MO[3];
  const curve = 0.0011 * MO[2] * mk * s, asym = 0.0009 * MO[4] * mk * s * P.moodSide;
  const lipPts = (dy, depth) => {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, zz = lerp(-half, half, t), c = Math.pow(Math.abs(t - 0.5) * 2, 2);
      const yy = mouthY + dy * Math.sin(t * Math.PI) + curve * c + asym * (t - 0.5);
      pts.push(new THREE.Vector3(front(yy, zz) - depth, yy, zz));
    }
    return pts;
  };
  const lipR = (0.0023 + 0.002 * P.lips) * s;
  g.add(tube(lipPts(0.0022 * s, 0.0008 * s), lipR * 0.8, M.levres, 'levre_sup', 14, 6));
  g.add(tube(lipPts(-0.0034 * s, 0.0006 * s), lipR, M.levres, 'levre_inf', 14, 6));

  // pilosité du visage
  const lowFace = (thA, thB, off, mat, name, phiW = 0.62) => mesh(cap(shape, thA, () => thB, off, 30, 8, null, [-Math.PI * phiW, Math.PI * phiW]), mat, name);
  const jawLine = (front, sideA) => (phi) => lerp(Math.PI * front, Math.PI * sideA, clamp(Math.abs(phi) / (Math.PI * 0.32), 0, 1) ** 1.5);
  if (P.beard !== 'aucune') g.add(lowFace(jawLine(0.74, 0.64), Math.PI * 0.86, 0.0012 * s, M.chaume, 'chaume'));
  if (P.beard === 'barbe') g.add(lowFace(jawLine(0.76, 0.6), Math.PI * 0.9, (0.006 + 0.006 * P.vol) * s, M.barbe, 'barbe', 0.58));
  if (P.beard === 'bouc') g.add(ellipsoid(0.012 * s, 0.017 * s, 0.014 * s, M.barbe, 'bouc', [front(mouthY - 0.03 * s, 0) + 0.004 * s, mouthY - 0.028 * s, 0], 12, 10));
  if (P.beard === 'moustache' || P.beard === 'bouc' || P.beard === 'barbe')
    g.add(tube(lipPts(0.0075 * s, -0.0008 * s).map((p, k, a) => { const t = k / (a.length - 1); p.y -= Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.006 * s; return p; }),
      0.0034 * s, M.barbe, 'moustache', 12, 6));

  // chevelure
  buildHair(P, M, s, shape, g);
  return g;
}

/** Coupe : les 12 coupes du jeu, en calottes, rideaux, queue, chignon, nattes et crête. */
function buildHair(P, M, s, shape, g) {
  const cut = P.cut, vol = 0.7 + 0.6 * P.vol;
  const hl = (front, back) => (phi) => front + (back - front) * (1 - Math.cos(phi)) / 2;
  let th0 = () => 0, th1 = hl(Math.PI * 0.30, Math.PI * 0.66), off = 0.009 * s * vol, bump = null, mat = M.cheveux;
  const noise = (a, b, k) => (phi, th) => k * s * (Math.sin(phi * a + 1.3) * Math.sin(th * b) + 0.6 * Math.sin(phi * (a + 3) * 1.7 + th * b * 0.8));
  switch (cut) {
    case 'rase': off = 0.0018 * s; mat = M.chaume; break;
    case 'brosse': off = (phi, th) => (th < 0.5 ? 0.016 : 0.007) * s * vol; break;
    case 'court': off = 0.009 * s * vol; break;
    case 'degrade': off = (phi, th) => lerp(0.012, 0.003, clamp((th - 0.7) / 0.8, 0, 1)) * s * vol; break;
    case 'boucle': off = 0.012 * s * vol; bump = noise(9, 11, 0.004); break;
    case 'afro': off = 0.042 * s * vol; bump = noise(8, 9, 0.006); th1 = hl(Math.PI * 0.30, Math.PI * 0.62); break;
    case 'crete': off = 0.0018 * s; mat = M.chaume; break;
    case 'milong': case 'carre': off = 0.011 * s * vol; th1 = hl(Math.PI * (cut === 'carre' ? 0.36 : 0.32), Math.PI * 0.62); break;
    case 'queue': case 'chignon': case 'nattes': off = 0.008 * s * vol; th1 = hl(Math.PI * 0.30, Math.PI * 0.64); break;
  }
  if (P.bald) th0 = (phi) => Math.PI * (0.34 + 0.1 * (1 + Math.cos(phi)) / 2);
  g.add(mesh(cap(shape, th0, th1, off, 48, 16, bump, null, true), mat, 'cheveux'));
  if (cut === 'crete') {                                // crête : une lame du front à la nuque
    const fin = [];
    for (let k = 0; k <= 10; k++) {
      const th = lerp(Math.PI * 0.3, -Math.PI * 0.55, k / 10);
      const q = shape(new THREE.Vector3(-Math.sin(th), Math.cos(th), 0));
      fin.push(q.multiplyScalar(1.06 + 0.16 * Math.sin(k / 10 * Math.PI)));
    }
    g.add(tube(fin, 0.011 * s, M.cheveux, 'crete', 16, 6));
  }
  if (cut === 'milong' || cut === 'carre') {           // rideau : des tempes à la nuque, jusqu'aux mâchoires ou aux épaules
    const yEnd = (cut === 'carre' ? -0.12 : -0.2) * s, pos = [], idx = [];
    const seg = QD ? 14 : 36, rows = QD ? 2 : 6, a0 = Math.PI * 0.36, a1 = TAU - a0;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const phi = lerp(a0, a1, i / seg), th = th1(phi), t = j / rows;
      const u = new THREE.Vector3(-Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi));
      const q = shape(u); q.addScaledVector(q.clone().normalize(), off);
      const flare = 1 + 0.12 * t + (cut === 'carre' ? 0.05 * t * t : 0);
      const p = new THREE.Vector3(q.x * flare + 0.01 * s * t, lerp(q.y, yEnd, t), q.z * flare);
      pos.push(p.x, p.y, p.z);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const curtain = mesh(geo, M.cheveux.clone(), 'rideau');
    curtain.material.side = THREE.DoubleSide; curtain.material.name = 'cheveux_rideau';
    g.add(curtain);
  }
  const back = shape(new THREE.Vector3(1, 0.2, 0).normalize());
  if (cut === 'chignon') g.add(ellipsoid(0.042 * s * vol, 0.038 * s * vol, 0.045 * s * vol, M.cheveux, 'chignon', [back.x + 0.02 * s, back.y + 0.03 * s, 0]));
  if (cut === 'queue') {
    const p = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; p.push(new THREE.Vector3(back.x + 0.01 * s + 0.07 * s * Math.sin(t * 1.4), back.y + 0.02 * s - 0.24 * s * t, 0)); }
    const tail = new THREE.Group(); tail.name = 'queue';
    for (let k = 0; k < p.length - 1; k++) tail.add(limb(p[k], p[k + 1], (0.026 - 0.003 * k) * s * vol, (0.023 - 0.003 * k) * s * vol, M.cheveux, 'meche', 10));
    g.add(tail);
  }
  if (cut === 'nattes') for (const side of [1, -1]) {
    const nat = new THREE.Group(); nat.name = 'natte';
    for (let k = 0; k < 8; k++) nat.add(ellipsoid(0.016 * s * (1 - k * 0.05), 0.02 * s, 0.016 * s * (1 - k * 0.05), M.cheveux, 'tresse',
      [0.03 * s, -0.04 * s - k * 0.028 * s, side * (0.07 * s + 0.004 * s * k)], 10, 8));
    g.add(nat);
  }
}

/* ───────── le corps assis ───────── */

/**
 * Construit un membre d'équipage assis.
 * pose : { lean (rad, + = penché en avant), hands: [gauche, droite] cibles de prise (THREE.Vector3, repère des hanches) ou null,
 *          grip: axe de la prise (Vector3) pour chaque main, feet: [gauche, droite] chevilles, headPitch, elbowOut }
 * gauche = +z (le membre regarde vers −x).
 */
export function buildCrewMember(m, livery, pose = {}, detail = 0) {
  QD = detail ? 1 : 0;
  const { P, L } = genome(m, livery);
  const M = materials(P, L);
  const s = (1.6 + 0.16 * P.g) / 1.75;                 // taille : 1,60 m à 1,76 m selon le genre continu
  const k = 0.88 + 0.45 * (P.w - 0.5);                  // carrure
  const root = new THREE.Group();
  root.name = 'equipage_' + m.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, '_');
  root.userData.membre = { nom: m.name, poste: JOBN[m.job], niveau: m.lvl, age: m.age };

  const sh = (0.172 + 0.03 * P.g + 0.025 * (P.w - 0.5)) * s, hp = (0.158 - 0.01 * P.g + 0.03 * (P.w - 0.5)) * s;
  const bust = 0.03 * (1 - P.g) * s;
  const ctrl = [
    { y: -0.105, rx: 0.085, rz: hp / s * 0.78, ox: 0.02 },
    { y: -0.04, rx: 0.12, rz: hp / s, ox: 0.015 },
    { y: 0.06, rx: 0.115 * k, rz: hp / s * 0.94, ox: 0.006 },
    { y: 0.16, rx: 0.105 * k, rz: (0.128 * k + 0.012 * (1 - P.g)), ox: 0 },
    { y: 0.27, rx: 0.112 * k + bust / s * 0.6, rz: 0.142 * k + 0.012 * P.g, ox: -bust / s * 0.35 },
    { y: 0.36, rx: 0.118 * k + bust / s, rz: sh / s - 0.028, ox: -bust / s * 0.6 - 0.004 },
    { y: 0.44, rx: 0.112, rz: sh / s - 0.004, ox: 0.002 },
    { y: 0.5, rx: 0.092, rz: sh / s - 0.02, ox: 0.012 },
    { y: 0.545, rx: 0.07, rz: 0.11, ox: 0.016 },
    { y: 0.566, rx: 0.058, rz: 0.07, ox: 0.016 }
  ].map(r => ({ y: r.y * s, rx: r.rx * s, rz: r.rz * s, ox: r.ox * s }));
  const R = smoothRings(ctrl, QD ? 12 : 26);

  const torso = new THREE.Group();
  torso.name = 'buste';
  const lean = pose.lean ?? 0;
  torso.rotation.z = lean;
  root.add(torso);
  torso.add(mesh(loft(R, QD ? 14 : 30), M.uni, 'torse'));

  /* ── uniforme : pièces posées sur le torse (u : arc depuis le milieu du devant, + vers la gauche ; y : hauteur) ── */
  const surf = (u, y, off) => {
    const r = R.atY(y), th = u / ((r.rx + r.rz) / 2);
    const c = Math.cos(th), sn = Math.sin(th);
    const n = new THREE.Vector3(-c / r.rx, 0, sn / r.rz).normalize();
    return new THREE.Vector3(r.ox - r.rx * c, y, r.rz * sn).addScaledVector(n, off);
  };
  const patch = (poly, mat, name, off = 0.0035 * s, holes = []) => {
    const shp = new THREE.Shape(poly.map(([u, y]) => new THREE.Vector2(u * s, y * s)));
    for (const h of holes) shp.holes.push(new THREE.Path(h.map(([u, y]) => new THREE.Vector2(u * s, y * s))));
    const tris = subdivide(new THREE.ShapeGeometry(shp), 0.012 * s);
    const pos = [];
    for (const t of tris) for (const [u, y] of t) { const p = surf(u, y, off); pos.push(p.x, p.y, p.z); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const o = mesh(geo, mat, name);
    o.material.side = THREE.DoubleSide;
    torso.add(o);
    return o;
  };
  const band = (a, b, w, mat, name, off) => {          // bande droite de a à b, largeur w (coordonnées u, y)
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2;
    return patch([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], mat, name, off);
  };
  const disc = (u, y, r, mat, name, off, n = 14, inner = 0) => {
    const ring = [...Array(n)].map((_, i) => [u + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU)]);
    const hole = inner ? [[...Array(n)].map((_, i) => [u + inner * Math.cos(-i / n * TAU), y + inner * Math.sin(-i / n * TAU)])] : [];
    return patch(ring, mat, name, off, hole);
  };
  const shell = (y0, y1, grow, mat, name) => {         // gilet : coque un peu plus large que le torse
    const rings = []; for (let i = 0; i <= 10; i++) { const r = R.atY(lerp(y0, y1, i / 10) * s); rings.push({ y: r.y, rx: r.rx + grow * s, rz: r.rz + grow * s, ox: r.ox }); }
    const o = mesh(loft(rings, 30, false), mat, name); torso.add(o); return o;
  };
  const collarStand = (mat) => {
    const rings = []; for (let i = 0; i <= 3; i++) { const y = lerp(0.53, 0.6, i / 3) * s, r = neckR + 0.009 * s + 0.008 * s * (3 - i) / 3; rings.push({ y, rx: r, rz: r * 1.04, ox: 0.014 * s }); }
    const c = mesh(loft(rings, 24, false), mat.clone(), 'col_montant'); c.material.side = THREE.DoubleSide; c.material.name = mat.name + '_col';
    torso.add(c);
  };
  const collarRound = (mat) => { const t = mesh(new THREE.TorusGeometry(neckR + 0.012 * s, 0.006 * s, 6, 26), mat, 'col_rond', [0.016 * s, 0.548 * s, 0]); t.rotation.x = Math.PI / 2; t.scale.set(1.05, 1.14, 1); torso.add(t); };

  const job = P.job;
  const neckR = (0.048 + 0.01 * P.neck + 0.006 * P.g) * s;
  if (QD) { if (L.collar === 1) collarRound(M.clair); else if (L.collar === 0) collarStand(job === 'securite' ? M.col_sombre : M.clair); }
  if (QD && job === 'securite') shell(0.04, 0.47, 0.014, M.gilet, 'gilet');
  if (QD) disc(-0.115, 0.32, 0.024, M.faction, 'ecusson', 0.007 * s, 8);
  if (!QD) {
  if (job === 'pilote') { collarStand(M.clair); band([-0.015, 0.5], [0.12, 0.04], 0.006, M.noir, 'couture'); }
  if (job === 'mecanicien') {
    patch([[-0.07, 0.545], [0, 0.43], [0.07, 0.545]], M.noir, 'encolure');
    collarRound(M.clair);
    for (const sd of [1, -1]) band([sd * 0.075, 0.53], [sd * 0.09, 0.0], 0.03, M.clair, 'bretelle');
  }
  if (job === 'fret') {
    collarRound(M.clair);
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, a = [-0.2, 0.39], b = [-0.06, 0.53];
      band([lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)], [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1)], 0.04, i % 2 ? M.rayure : M.ambre, 'bande_fret'); }
  }
  if (job === 'steward') {
    patch([[-0.058, 0.548], [0, 0.34], [0.058, 0.548]], M.blanc, 'chemise');
    for (const sd of [1, -1]) patch([[sd * 0.06, 0.55], [sd * 0.002, 0.34], [sd * 0.05, 0.08], [sd * 0.13, 0.14], [sd * 0.1, 0.45]], M.clair, 'revers', 0.006 * s);
    patch([[-0.018, 0.53], [0.018, 0.53], [0, 0.49]], M.ambre, 'foulard', 0.008 * s);
  }
  if (job === 'capitaine') {
    collarStand(M.uni);
    const li = mesh(new THREE.TorusGeometry(neckR + 0.0095 * s, 0.003 * s, 4, 26), M.ambre, 'liseret', [0.014 * s, 0.592 * s, 0]); li.rotation.x = Math.PI / 2; torso.add(li);
    for (const y of [0.4, 0.31, 0.22]) for (const u of [-0.04, 0.04]) disc(u, y, 0.008, M.ambre, 'bouton', 0.005 * s);
  }
  if (job === 'securite') {
    shell(0.04, 0.47, 0.014, M.gilet, 'gilet');
    for (const y of [0.3, 0.19]) { const r = R.atY(y * s); const t = mesh(new THREE.TorusGeometry(1, 0.004 * s, 4, 30), M.nervure, 'nervure', [r.ox, y * s, 0]);
      t.rotation.x = Math.PI / 2; t.scale.set(r.rx + 0.016 * s, r.rz + 0.016 * s, 1); torso.add(t); }
    collarStand(M.col_sombre);
  }
  if (job === 'negociateur') {
    patch([[-0.06, 0.548], [0, 0.32], [0.06, 0.548]], M.blanc, 'chemise');
    patch([[-0.009, 0.52], [0.009, 0.52], [0.012, 0.36], [0, 0.32], [-0.012, 0.36]], M.clair, 'cravate', 0.007 * s);
    const lap = M.uni.clone(); lap.color.set(hexMix(hexMix(L.cloth, DK, 0.35), '#e8edf5', 0.08)); lap.name = 'revers';
    for (const sd of [1, -1]) patch([[sd * 0.062, 0.55], [sd * 0.004, 0.32], [sd * 0.05, 0.06], [sd * 0.15, 0.1], [sd * 0.11, 0.46]], lap, 'revers', 0.006 * s);
  }
  if (job === 'navigateur') {
    collarStand(M.clair);
    band([-0.15, 0.47], [0.13, 0.06], 0.026, M.sombre, 'harnais');
    band([0.15, 0.47], [-0.13, 0.06], 0.026, M.sombre, 'harnais');
    disc(-0.003, 0.27, 0.022, M.noir, 'boucle_harnais', 0.008 * s);
    disc(-0.003, 0.27, 0.022, M.ambre, 'boucle_anneau', 0.0085 * s, 18, 0.016);
  }
  // insignes : écusson de faction (côté droit), galons (côté gauche), badge de poste
  const crestU = -0.115, crestY = 0.32;
  if (P.faction === 'ports') disc(crestU, crestY, 0.024, M.faction, 'ecusson', 0.007 * s, 20, 0.015);
  if (P.faction === 'smp') patch([[crestU - 0.022, crestY + 0.022], [crestU + 0.022, crestY + 0.022], [crestU + 0.02, crestY - 0.004], [crestU, crestY - 0.026], [crestU - 0.02, crestY - 0.004]], M.faction, 'ecusson', 0.007 * s);
  if (P.faction === 'patrols') patch([[crestU, crestY + 0.028], [crestU + 0.024, crestY], [crestU, crestY - 0.028], [crestU - 0.024, crestY]], M.faction, 'ecusson', 0.007 * s);
  if (P.faction === 'pirates') patch([[crestU - 0.025, crestY + 0.02], [crestU + 0.025, crestY + 0.02], [crestU, crestY - 0.026]], M.faction, 'ecusson', 0.007 * s);
  for (let i = 0; i < L.rank[0]; i++) band([0.085 + i * 0.014, 0.37], [0.1 + i * 0.014, 0.4], 0.006, M.galon, 'galon', 0.007 * s);
  const bU = 0.1, bY = 0.25;
  disc(bU, bY, 0.022, M.noir, 'badge', 0.007 * s, 18);
  const G = {
    pilote: [[[-0.012, -0.004], [0, 0.009], [0.012, -0.004]]], mecanicien: [[[-0.01, -0.01], [0.01, 0.01]]],
    fret: [[[-0.01, -0.008], [0.01, -0.008]], [[0.01, -0.008], [0.01, 0.008]], [[0.01, 0.008], [-0.01, 0.008]], [[-0.01, 0.008], [-0.01, -0.008]]],
    steward: [[[-0.012, 0], [0.012, 0]], [[0, -0.012], [0, 0.012]]], capitaine: [[[-0.012, 0], [0.012, 0]], [[0, -0.012], [0, 0.012]], [[-0.008, -0.008], [0.008, 0.008]], [[-0.008, 0.008], [0.008, -0.008]]],
    securite: [[[-0.01, 0.009], [0.01, 0.009]], [[0.01, 0.009], [0, -0.011]], [[0, -0.011], [-0.01, 0.009]]], negociateur: [[[-0.012, 0.004], [0.012, 0.004]], [[-0.012, -0.006], [0.012, -0.006]]],
    navigateur: [[[0, 0.012], [0.005, 0]], [[0.005, 0], [0, -0.012]], [[0, -0.012], [-0.005, 0]], [[-0.005, 0], [0, 0.012]]]
  }[job] || [];
  for (const segm of G) for (let i = 0; i < segm.length - 1; i++) band([bU + segm[i][0], bY + segm[i][1]], [bU + segm[i + 1][0], bY + segm[i + 1][1]], 0.0045, M.ambre, 'badge_poste', 0.0085 * s);
  }

  /* ── épaules, cou, tête ── */
  const shoulder = (sd) => new THREE.Vector3(0.012 * s, 0.458 * s, sd * (sh - 0.045 * s));
  for (const sd of [1, -1]) {
    torso.add(ellipsoid(0.062 * s * (0.9 + 0.2 * k), 0.058 * s, 0.06 * s, M.uni, 'epaule', shoulder(sd).toArray(), 14, 10));
    if (job === 'capitaine') {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.012 * s, 0.1 * s), M.ambre);
      ep.name = 'epaulette'; ep.position.copy(shoulder(sd)).add(new THREE.Vector3(0, 0.05 * s, -sd * 0.035 * s)); ep.rotation.x = sd * 0.25;
      torso.add(ep);
    }
  }
  torso.add(limb(new THREE.Vector3(0.016 * s, 0.53 * s, 0), new THREE.Vector3(0.006 * s, 0.63 * s, 0), neckR, neckR * 0.94, M.peau, 'cou', 14));
  const head = buildHead(P, L, M, s);
  head.position.set(-0.002 * s, 0.705 * s, 0);
  head.rotation.z = -lean * 0.85 + (pose.headPitch || 0);
  head.rotation.y = pose.headYaw || 0;
  torso.add(head);

  /* ── bras : épaule → coude → poignet, la main serre la cible ── */
  torso.updateMatrix();
  const ua = 0.29 * s, fa = 0.255 * s, armR = (0.043 + 0.012 * (P.w - 0.5)) * s * (0.92 + 0.12 * P.g);
  const gloves = job === 'pilote' || job === 'mecanicien' || job === 'securite';
  const handMat = gloves ? M.gants : M.peau;
  const rest = (sd) => new THREE.Vector3(-0.3 * s, 0.07 * s, sd * 0.13 * s);
  for (const [i, sd] of [[0, 1], [1, -1]]) {
    const S = shoulder(sd).applyMatrix4(torso.matrix);
    const grip = (pose.hands && pose.hands[i]) ? pose.hands[i].clone() : rest(sd);
    const pole = new THREE.Vector3(0.35, -1, sd * (pose.elbowOut ?? 0.55)).normalize();
    let { e, end } = ik2(S, grip, ua, fa + 0.075 * s, pole);
    const fdir = end.clone().sub(e).normalize();
    const W = grip.clone().addScaledVector(fdir, -0.075 * s);
    ({ e } = ik2(S, W, ua, fa, pole));
    const arm = new THREE.Group(); arm.name = sd > 0 ? 'bras_gauche' : 'bras_droit';
    arm.add(limb(S, e, armR, armR * 0.86, M.uni, 'bras', 14));
    arm.add(limb(e, W, armR * 0.84, armR * 0.68, M.uni, 'avant_bras', 14));
    const cuff = limb(W.clone().addScaledVector(fdir, -0.02 * s), W.clone().addScaledVector(fdir, 0.004 * s), armR * 0.74, armR * 0.74, job === 'capitaine' ? M.ambre : M.clair, 'poignet', 12);
    arm.add(cuff);
    // main : un poing refermé sur la cible (ou posé à plat sur la cuisse)
    const hand = new THREE.Group(); hand.name = 'main';
    const axis = (pose.grip && pose.grip[i]) ? pose.grip[i].clone().normalize() : new THREE.Vector3(0, 0, 1);
    const ny = new THREE.Vector3().crossVectors(axis, fdir).normalize(), nz = new THREE.Vector3().crossVectors(fdir, ny).normalize();
    hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fdir, ny, nz));
    hand.position.copy(W).addScaledVector(fdir, 0.05 * s);
    if (pose.hands) {
      hand.add(ellipsoid(0.05 * s, 0.042 * s, 0.05 * s, handMat, 'poing', [0, 0, 0], 12, 10));
      hand.add(ellipsoid(0.028 * s, 0.014 * s, 0.014 * s, handMat, 'pouce', [0.006 * s, 0.03 * s, sd * 0.028 * s], 8, 6));
    } else {
      hand.add(ellipsoid(0.06 * s, 0.018 * s, 0.045 * s, handMat, 'main_a_plat', [0.01 * s, 0, 0], 12, 8));
    }
    arm.add(hand);
    root.add(arm);
  }

  /* ── jambes : hanche → genou → cheville, bottes ── */
  const th = 0.44 * s, sn = 0.43 * s, legR = (0.074 + 0.03 * (P.w - 0.5)) * s;
  for (const [i, sd] of [[0, 1], [1, -1]]) {
    const H = new THREE.Vector3(-0.02 * s, -0.02 * s, sd * (hp - 0.06 * s));
    const A = (pose.feet && pose.feet[i]) ? pose.feet[i].clone() : new THREE.Vector3(-0.5 * s, -0.42 * s, sd * 0.14 * s);
    const { e: K, end } = ik2(H, A, th, sn, new THREE.Vector3(-1, 0.6, sd * (pose.kneeOut ?? 0.1)).normalize());
    const leg = new THREE.Group(); leg.name = sd > 0 ? 'jambe_gauche' : 'jambe_droite';
    leg.add(limb(H, K, legR, legR * 0.74, M.pantalon, 'cuisse', 14));
    leg.add(limb(K, end, legR * 0.7, legR * 0.5, M.pantalon, 'tibia', 14));
    const boot = new THREE.Group(); boot.name = 'botte';
    const fwd = new THREE.Vector3(-1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), pose.footPitch || 0);
    boot.add(limb(end.clone().addScaledVector(UP, 0.07 * s), end.clone().addScaledVector(UP, -0.03 * s), legR * 0.56, legR * 0.58, M.bottes, 'tige', 12));
    const toe = end.clone().addScaledVector(fwd, 0.17 * s).addScaledVector(UP, -0.045 * s);
    boot.add(limb(end.clone().addScaledVector(fwd, -0.035 * s).addScaledVector(UP, -0.045 * s), toe, 0.042 * s, 0.038 * s, M.bottes, 'pied', 12));
    leg.add(boot);
    root.add(leg);
  }
  return root;
}

/* ───────── le corps articulé : à pied, monter, descendre, tomber ───────── */

/**
 * Le même membre d'équipage, articulé : buste, tête et uniforme du membre assis ; bras et jambes en segments
 * (épaule → coude → main ; hanche → genou → cheville → botte). Origine au bassin, avant vers −x, gauche +z ;
 * au repos, bras et jambes pendent (−y). Hanches, épaules et chevilles tournent par quaternions (repère du parent),
 * genoux et coudes autour de leur z : genou + = plie vers l'arrière, coude − = plie vers l'avant.
 * Renvoie { root, pelvis, torso, head, J: { hip, knee, ankle, sh, el, hand }, dim }.
 */
export function buildCrewWalker(m, livery, detail = 0) {
  const base = buildCrewMember(m, livery, { lean: 0 }, detail);
  QD = detail ? 1 : 0;
  const { P } = genome(m, livery);
  const s = (1.6 + 0.16 * P.g) / 1.75;
  const sh = (0.172 + 0.03 * P.g + 0.025 * (P.w - 0.5)) * s, hp = (0.158 - 0.01 * P.g + 0.03 * (P.w - 0.5)) * s;
  const matOf = (...names) => { let r = null; base.traverse(o => { if (!r && o.isMesh && names.includes(o.name)) r = o.material; }); return r; };
  const uni = matOf('bras'), cuffM = matOf('poignet'), pant = matOf('cuisse'), boots = matOf('pied', 'tige'), handM = matOf('main_a_plat', 'poing');
  for (const n of ['bras_gauche', 'bras_droit', 'jambe_gauche', 'jambe_droite']) {
    const o = base.getObjectByName(n);
    if (o) { o.removeFromParent(); o.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); }
  }
  const torso = base.getObjectByName('buste'), head = torso.getObjectByName('tete');
  const root = new THREE.Group(); root.name = base.name.replace('equipage_', 'pieton_'); root.userData.membre = base.userData.membre;
  const pelvis = new THREE.Group(); pelvis.name = 'bassin'; root.add(pelvis);
  pelvis.add(torso); torso.rotation.set(0, 0, 0);
  const down = (o) => { o.rotation.x = Math.PI; return o; };        // les segments sont construits vers +y : on les retourne
  const ua = 0.29 * s, fa = 0.255 * s, armR = (0.043 + 0.012 * (P.w - 0.5)) * s * (0.92 + 0.12 * P.g);
  const th = 0.44 * s, sn = 0.43 * s, legR = (0.074 + 0.03 * (P.w - 0.5)) * s;
  const J = { hip: [], knee: [], ankle: [], sh: [], el: [], hand: [] }, shPos = [], hipPos = [];
  for (const [i, sd] of [[0, 1], [1, -1]]) {
    // bras : épaule, coude, main détendue (paume vers la cuisse)
    const S0 = new THREE.Vector3(0.012 * s, 0.458 * s, sd * (sh - 0.045 * s)); shPos.push(S0);
    const shJ = new THREE.Group(); shJ.name = sd > 0 ? 'epaule_gauche' : 'epaule_droite'; shJ.position.copy(S0); torso.add(shJ);
    shJ.add(down(mesh(limbGeo(ua, armR, armR * 0.86, 14), uni, 'bras')));
    const elJ = new THREE.Group(); elJ.name = 'coude'; elJ.position.y = -ua; shJ.add(elJ);
    elJ.add(down(mesh(limbGeo(fa, armR * 0.84, armR * 0.68, 14), uni, 'avant_bras')));
    const cuff = down(mesh(limbGeo(0.024 * s, armR * 0.74, armR * 0.74, 12), cuffM, 'poignet')); cuff.position.y = -fa + 0.02 * s; elJ.add(cuff);
    const hand = new THREE.Group(); hand.name = 'main'; hand.position.y = -fa - 0.006 * s; elJ.add(hand);
    hand.add(ellipsoid(0.04 * s, 0.056 * s, 0.022 * s, handM, 'main', [0, -0.046 * s, 0], 12, 8));
    hand.add(ellipsoid(0.013 * s, 0.028 * s, 0.013 * s, handM, 'pouce', [-0.03 * s, -0.026 * s, 0], 8, 6));
    J.sh.push(shJ); J.el.push(elJ); J.hand.push(hand);
    // jambe : hanche, genou, cheville ; la botte (tige et pied vers l'avant)
    const H = new THREE.Vector3(-0.02 * s, -0.02 * s, sd * (hp - 0.06 * s)); hipPos.push(H);
    const hipJ = new THREE.Group(); hipJ.name = sd > 0 ? 'hanche_gauche' : 'hanche_droite'; hipJ.position.copy(H); pelvis.add(hipJ);
    hipJ.add(down(mesh(limbGeo(th, legR, legR * 0.74, 14), pant, 'cuisse')));
    const kneeJ = new THREE.Group(); kneeJ.name = 'genou'; kneeJ.position.y = -th; hipJ.add(kneeJ);
    kneeJ.add(down(mesh(limbGeo(sn, legR * 0.7, legR * 0.5, 14), pant, 'tibia')));
    const ankJ = new THREE.Group(); ankJ.name = 'cheville'; ankJ.position.y = -sn; kneeJ.add(ankJ);
    ankJ.add(limb(new THREE.Vector3(0, 0.07 * s, 0), new THREE.Vector3(0, -0.03 * s, 0), legR * 0.56, legR * 0.58, boots, 'tige', 12));
    ankJ.add(limb(new THREE.Vector3(0.035 * s, -0.045 * s, 0), new THREE.Vector3(-0.17 * s, -0.045 * s, 0), 0.042 * s, 0.038 * s, boots, 'pied', 12));
    J.hip.push(hipJ); J.knee.push(kneeJ); J.ankle.push(ankJ);
  }
  const sole = 0.087 * s;
  return { root, pelvis, torso, head, J, member: m, dim: { s, th, sn, ua, fa, legR, armR, sole, hipH: 0.02 * s + th + sn + sole, shPos, hipPos } };
}

/* Poses : { pelvis (Q), spine, headP, headY, hip [Q, Q], knee [a, a], ankle [Q, Q], sh [Q, Q], el [a, a] } ; index 0 = gauche (+z). */
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
export const qE = (x, y, z, order = 'XYZ') => new THREE.Quaternion().setFromEuler(_e.set(x, y, z, order));
export function emptyPose() {
  const Q = () => new THREE.Quaternion();
  return { pelvis: Q(), spine: 0, headP: 0, headY: 0, hip: [Q(), Q()], knee: [0, 0], ankle: [Q(), Q()], sh: [Q(), Q()], el: [0, 0] };
}
export function copyPose(a, o = emptyPose()) {
  o.pelvis.copy(a.pelvis); o.spine = a.spine; o.headP = a.headP; o.headY = a.headY;
  for (let i = 0; i < 2; i++) { o.hip[i].copy(a.hip[i]); o.knee[i] = a.knee[i]; o.ankle[i].copy(a.ankle[i]); o.sh[i].copy(a.sh[i]); o.el[i] = a.el[i]; }
  return o;
}
/** Mélange de deux poses (t de 0 à 1), dans o. */
export function blendPose(a, b, t, o = emptyPose()) {
  const L = (x, y) => x + (y - x) * t;
  o.pelvis.slerpQuaternions(a.pelvis, b.pelvis, t); o.spine = L(a.spine, b.spine); o.headP = L(a.headP, b.headP); o.headY = L(a.headY, b.headY);
  for (let i = 0; i < 2; i++) {
    o.hip[i].slerpQuaternions(a.hip[i], b.hip[i], t); o.knee[i] = L(a.knee[i], b.knee[i]); o.ankle[i].slerpQuaternions(a.ankle[i], b.ankle[i], t);
    o.sh[i].slerpQuaternions(a.sh[i], b.sh[i], t); o.el[i] = L(a.el[i], b.el[i]);
  }
  return o;
}
export function applyPose(W, p) {
  W.pelvis.quaternion.copy(p.pelvis); W.torso.rotation.set(0, 0, p.spine); W.head.rotation.set(0, p.headY, p.headP);
  for (let i = 0; i < 2; i++) {
    W.J.hip[i].quaternion.copy(p.hip[i]); W.J.knee[i].rotation.set(0, 0, p.knee[i]); W.J.ankle[i].quaternion.copy(p.ankle[i]);
    W.J.sh[i].quaternion.copy(p.sh[i]); W.J.el[i].rotation.set(0, 0, p.el[i]);
  }
}

/** Chaîne à deux segments : la rotation de l'articulation haute (repère du parent) et l'angle de la charnière. bend = +1 jambe, −1 bras. */
function solve2(root, target, a, b, pole, bend) {
  const d = new THREE.Vector3().subVectors(target, root), dist = clamp(d.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const dh = d.normalize();
  const ca = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const ph = pole.clone().addScaledVector(dh, -pole.dot(dh)).normalize();
  const K = root.clone().addScaledVector(dh, a * ca).addScaledVector(ph, a * sa);
  const end = root.clone().addScaledVector(dh, dist);
  const u = K.clone().sub(root).normalize(), l = end.clone().sub(K).normalize();
  let X = l.clone().addScaledVector(u, -l.dot(u));
  if (X.lengthSq() < 1e-8) X = ph.clone().multiplyScalar(-1);
  X.normalize().multiplyScalar(bend);
  const Y = u.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  X.crossVectors(Y, Z);
  const q = new THREE.Quaternion().setFromRotationMatrix(_m4.makeBasis(X, Y, Z));
  return { q, angle: bend * Math.acos(clamp(u.dot(l), -1, 1)) };
}
/**
 * Pose assise retrouvée sur un membre construit par buildCrewMember (penché, mains et chevilles aux mêmes cibles) :
 * le corps articulé prend sa place sans saut. person : le groupe « equipage_… » posé dans le véhicule.
 */
export function seatPoseOf(W, person) {
  const p = emptyPose(), s = W.dim.s;
  const bust = person.getObjectByName('buste'), head = bust && bust.getObjectByName('tete');
  const lean = bust ? bust.rotation.z : 0;
  p.spine = lean; p.headP = head ? head.rotation.z : 0;
  const tz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lean);   // repère du buste
  for (const [i, sd] of [[0, 1], [1, -1]]) {
    const leg = person.getObjectByName(sd > 0 ? 'jambe_gauche' : 'jambe_droite'), arm = person.getObjectByName(sd > 0 ? 'bras_gauche' : 'bras_droit');
    const tige = leg && leg.getObjectByName('tige'), foot = leg && leg.getObjectByName('pied'), hand = arm && arm.getObjectByName('main');
    if (tige) {
      const A = tige.position.clone().add(new THREE.Vector3(0, -0.07 * s, 0));
      const r = solve2(W.dim.hipPos[i], A, W.dim.th, W.dim.sn, new THREE.Vector3(-1, 0.6, sd * 0.15), 1);
      p.hip[i].copy(r.q); p.knee[i] = r.angle;
      const fwd = foot ? new THREE.Vector3(0, 1, 0).applyQuaternion(foot.quaternion) : new THREE.Vector3(-1, 0, 0);
      const pitch = Math.atan2(-fwd.y, -fwd.x);
      const world = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch);
      const parent = r.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r.angle));
      p.ankle[i].copy(parent.invert().multiply(world));
    }
    if (hand) {
      const T = hand.position.clone().applyQuaternion(tz);
      const r = solve2(W.dim.shPos[i], T, W.dim.ua, W.dim.fa + 0.05 * s, new THREE.Vector3(0.35, -1, sd * 0.6), -1);
      p.sh[i].copy(r.q); p.el[i] = r.angle;
    }
  }
  return p;
}

/** La hauteur du point le plus bas du corps (semelles, genoux, mains, fessier, dos, poitrine, tête), pour poser la pose au sol. */
const _v = new THREE.Vector3();
const KEYS_LOW = (W) => {
  const s = W.dim.s, out = [];
  for (let i = 0; i < 2; i++) {
    out.push([W.J.ankle[i], [0.035 * s, -W.dim.sole, 0], 0], [W.J.ankle[i], [-0.19 * s, -W.dim.sole + 0.01 * s, 0], 0]);
    out.push([W.J.knee[i], [0, 0, 0], W.dim.legR * 0.75], [W.J.hand[i], [0, -0.05 * s, 0], 0.03 * s], [W.J.el[i], [0, 0, 0], W.dim.armR]);
    out.push([W.J.sh[i], [0, 0.02 * s, 0], 0.06 * s]);
  }
  out.push([W.pelvis, [0.05 * s, -0.1 * s, 0.07 * s], 0], [W.pelvis, [0.05 * s, -0.1 * s, -0.07 * s], 0]);
  out.push([W.torso, [0.11 * s, 0.25 * s, 0], 0], [W.torso, [-0.12 * s, 0.32 * s, 0], 0], [W.torso, [0.1 * s, 0.45 * s, 0], 0]);
  out.push([W.head, [0, 0.05 * s, 0], 0.125 * s]);
  return out;
};
export function lowestPoint(W) {
  if (!W.low) W.low = KEYS_LOW(W);
  W.root.updateMatrixWorld(true);
  let lo = Infinity;
  for (const [o, p, r] of W.low) { _v.set(p[0], p[1], p[2]).applyMatrix4(o.matrixWorld); lo = Math.min(lo, _v.y - r); }
  return lo;
}
