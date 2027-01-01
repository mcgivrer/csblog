// Basse-Lumière — le garage : un véhicule du parc et son équipage dans un studio, sans construire la ville. Mêmes modèles, mêmes matières, mêmes personnages que dans la rue.
// La page s'ouvre dans un cadre et parle par messages, { garage: 'nom', … } dans un sens comme dans l'autre. Mode d'emploi : docs/garage.md
import * as THREE from 'three';
import './sim.js'; // en premier : les modules de la ville se citent en rond
import { mat, mesh, fleet, U } from './world.js';
import { MODELS, teint } from './fleet.js';
import { NOMS_MACHINES } from './engins-agricoles.js';
import { loadPeople } from './gens.js';
import { makeBord } from './bord.js';
import { makeCine } from './cine.js';
import { lisVehicule, lisEquipier, embarque, teinte } from './commande.js';
import { studio } from './studio.js';

const hote = parent !== self ? parent : null, dit = (nom, o = {}, transfert = []) => hote?.postMessage({ garage: nom, ...o }, '*', transfert), calme = matchMedia('(prefers-reduced-motion:reduce)').matches, borne = (v, a, b) => Math.min(b, Math.max(a, v));
const cv = document.getElementById('c'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = .92;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .08, 120); cam.layers.enable(1);
const decor = studio(ren, scene), IMAGE = { look: 'neutre', halo: 55, lumiere: 100, contraste: 100, teinte: 0, grain: 0 }, cine = makeCine(ren, scene, cam, IMAGE, () => ({ cab: false, day: 0, rain: 0, wind: 0, flash: 0, lens: 0, speed: 0 })); cine.bloom.threshold = 1.1;
const F = fleet([]), bord = makeBord(); scene.add(...F.ground.gd.map((_, i) => F.o[i]), ...bord.o); let gens = null;

// ───────── le véhicule
const ID = 787800, RANG = MODELS.length, BRAQUE = 200 + 2 * 18; let v = null, R = null, B = null, tour = 0, rang = 1, outil = 0; /* outil : la fraction qui dit à un engin agricole où est son outil, 0 tel que dessiné */ // RANG : après tout le parc, deux places prises tour à tour : le modèle d'avant garde ses programmes graphiques en vie, le suivant n'a rien à compiler ; BRAQUE : les roues avant, un peu tournées
const places = () => v.m.kind === 4 ? 1 : R.places.length; // un bus : son conducteur
function pose(o) {
  const n = lisVehicule(o); if (!n) return false; const neuf = !v || v.rang !== n.rang, repeint = neuf || v.peinture !== n.peinture || v.neon !== n.neon; v = n;
  if (repeint) { if (R) { R.near.mesh.visible = false; if (R.near.glass) R.near.glass.visible = false; } rang ^= 1; R = F.ajoute(scene, n.imposee ? { ...n.m } : teint(n.rang, n), RANG + rang).r; B = R.boite; ren.compile(scene, cam); /* sans attendre : three.js surveillerait aussi les matières d'un modèle déjà remplacé, et s'arrêterait sur une erreur */ }
  if (gens) embarque(gens, bord, ID, n.equipage, places(), false); if (neuf) { tour++; outil = 0; decor.taille(B); cadre(true); }
  dit('vehicule', { modele: n.m.n, places: places(), moto: !!R.places[0]?.guidon, imposee: n.imposee, l: B.max.z - B.min.z, w: B.max.x - B.min.x, h: B.max.y }); return true;
}

// ───────── la caméra tourne autour du véhicule : doigt, souris, manette, ordres de l'hôte
const VUES = { ensemble: [.62, .16], avant: [0, .12], profil: [Math.PI / 2, .10], arriere: [Math.PI - .55, .16], dessus: [.7, .95] }; // tour et hauteur, en radians
const C = { a: .62, e: .16, d: 9, x: 0, y: .7, z: 0 }, V = { ...C }; let auto = !calme, bouge = 0, vue = 'ensemble';
const haut = () => Math.max(B.max.y, R.places[0]?.guidon ? 1.78 : 0), dist = () => { const t = Math.tan(cam.fov * Math.PI / 360), l = Math.hypot(B.max.z - B.min.z, B.max.x - B.min.x), h = haut(); return Math.max(l / 2 / (t * cam.aspect) * .98, h / 2 / t * 1.35) + (B.max.x - B.min.x) * .4; };
const tete = () => { const q = R.places[0]; return q ? [q.x, q.y + (q.guidon ? .52 : .60) * (q.siege.taille || 1), q.z + Math.sin(-q.siege.lean || 0) * -.4] : [0, B.max.y * .7, B.max.z * .4]; };
function cadre(net, nom = 'ensemble') { // un cadrage tout fait
  if (!B) return; vue = nom; IMAGE.halo = nom === 'conducteur' ? 18 : 55; /* de près, le liseré de la planche de bord attirerait l'œil */ if (nom === 'conducteur') { const [x, y, z] = tete(), q = R.places[0], [a, e, d] = q?.guidon ? [.75, .06, 2.3] : q?.z < -.6 ? [1.25, .10, 2.4] /* un salon, à l'arrière : on regarde par le côté */ : [.34, .10, 2.9]; Object.assign(V, { a, e, d, x, y, z }); auto = false; } else { const [a, e] = Object.hasOwn(VUES, nom) ? VUES[nom] : VUES.ensemble; Object.assign(V, { a, e, d: dist(), x: 0, y: haut() * .47, z: (B.max.z + B.min.z) / 2 }); auto = !calme && nom === 'ensemble'; }
  if (net) Object.assign(C, V); else { V.a += Math.round((C.a - V.a) / 6.2832) * 6.2832; }
}
const touche = () => { auto = false; bouge = performance.now(); }, tourne = (dx, dy) => { touche(); V.a -= dx; V.e = borne(V.e + dy, -.04, 1.35); }, zoome = k => { touche(); V.d = borne(V.d * k, 1.1, dist() * 1.7); };
function glisse(dx, dy) { touche(); const k = V.d * Math.tan(cam.fov * Math.PI / 360) * 2 / innerHeight, s = Math.sin(V.a), c = Math.cos(V.a); V.x = borne(V.x - dx * k * c, B.min.x, B.max.x); V.z = borne(V.z + dx * k * s, B.min.z, B.max.z); V.y = borne(V.y + dy * k, .1, B.max.y); }
{ const P = new Map(); let ecart = 0, cx = 0, cy = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { P.delete(e.pointerId); ecart = 0; });
  cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q || !B) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (P.size === 1) return e.buttons & 2 || e.shiftKey ? glisse(dx, dy) : tourne(dx * .0065, dy * .005); const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (ecart) { zoome(ecart / Math.max(20, d)); glisse(x - cx, y - cy); } ecart = d; cx = x; cy = y; });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (B) zoome(Math.exp(borne(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0011)); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('dblclick', () => cadre());
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: () => tourne(-.12, 0), ArrowRight: () => tourne(.12, 0), ArrowUp: () => tourne(0, .08), ArrowDown: () => tourne(0, -.08), '+': () => zoome(.9), '=': () => zoome(.9), '-': () => zoome(1.1), Home: () => cadre() }[e.key]; if (k && B) { e.preventDefault(); k(); } }); }
let bout = []; function manette(dt) { // stick droit ou gauche : tourner ; gâchettes : zoom ; les autres boutons sont pour l'hôte
  let g = null; try { g = [...navigator.getGamepads()].find(q => q?.connected && q.mapping === 'standard'); } catch { } if (!g || !B) return; const z = v => Math.abs(v) < .14 ? 0 : v, x = z(g.axes[2]) || z(g.axes[0]), y = z(g.axes[3]) || z(g.axes[1]); if (x || y) tourne(-x * dt * 2.2, y * dt * 1.4); const q = (g.buttons[6]?.value || 0) - (g.buttons[7]?.value || 0); if (Math.abs(q) > .05) zoome(Math.exp(q * dt * 1.4));
  g.buttons.forEach((b, i) => { if (b.pressed && !bout[i] && ![6, 7].includes(i)) { if (i === 11) cadre(); else dit('bouton', { i }); } bout[i] = b.pressed; });
}

// ───────── une image
const body = (x, y, z, h, s, ph, w, p, id = s, siege = null) => gens.add(id, x, y, z, h, s, ph, w, p, siege); let seul = null; // seul : un personnage debout, pour son portrait
function dessine(now, dt) {
  U.uT.value = now / 1000 % 3600; decor.temps(now / 1000); const c = Math.cos(C.e); cam.position.set(C.x + Math.sin(C.a) * c * C.d, Math.max(.12, C.y + Math.sin(C.e) * C.d), C.z + Math.cos(C.a) * c * C.d); cam.lookAt(C.x, C.y, C.z); cam.updateMatrixWorld();
  const la = R && !seul ? 1 : 0, G = F.ground; if (R) { const z = v.m.mil ? 20 : 2, D = R.near; D.a.set([0, 0, 0, 0]); D.b.set([ID % 9973 + .5, (v.m.kind === 3 || v.m.kind > 3 ? 200 : BRAQUE) + outil, z, 0]); D.g.instanceCount = la; D.mesh.visible = !!la; if (D.glass) { D.glass.visible = !!la; D.glass.geometry.instanceCount = la; } for (const k of ['aP', 'aQ', 'aZ']) D.g.attributes[k].needsUpdate = true;
    G.a.set([0, 0, 0, 0]); G.b.set([(B.max.z - B.min.z) / 2, v.m.kind === 3 ? .42 : (B.max.x - B.min.x) / 2.1, teinte(v.neon || '#58e6ff', .5), v.m.kind === 3 ? 1 : 0]); } for (const g of G.gd) g.instanceCount = la; G.attr.aP.needsUpdate = G.attr.aS.needsUpdate = true;
  if (gens) { gens.begin(cam, now / 1000, 1.6); bord.debut(dt, body, gens, null); if (la) bord.equipage(ID, { k: tour, x: 0, y: 0, z: 0, h: 0, pi: 0 }, R, {}); if (seul) body(0, 0, 0, seul.h, seul.s, 0, 0, 0, seul.id); bord.fin(); gens.end(); }
  decor.ombre(scene, F.ground.gd.map((_, i) => F.o[i])); cine.render(dt);
}
let pr = 0, L = 0, H = 0, lent = 0, nb = 0; const plein = () => Math.min(devicePixelRatio || 1, 2);
function mesure() { const l = innerWidth, h = innerHeight; pr ||= plein(); if (l === L && h === H && ren.getPixelRatio() === pr || !l || !h) return; const a = B && L && vue !== 'conducteur' ? V.d / dist() : 0; L = l; H = h; ren.setPixelRatio(pr); ren.setSize(l, h, false); cine.size(l, h, pr); cam.aspect = l / h; cam.fov = l < h ? 40 : 32; cam.updateProjectionMatrix(); if (a) V.d = C.d = dist() * a; }
let marche = true, avant = 0, vu = false; function tic(now) {
  if (!marche || document.hidden) return; requestAnimationFrame(tic); const brut = Math.min(.5, (now - avant) / 1000), dt = Math.min(.1, brut); avant = now; mesure(); if (!R) return; manette(dt);
  if (auto) V.a += dt * .16; else if (!calme && vue === 'ensemble' && now - bouge > 14000 && bouge) auto = true; const k = 1 - Math.exp(-dt * 7); for (const q in C) C[q] += (V[q] - C[q]) * k; dessine(now, dt);
  lent += brut; if (++nb === 24) { const m = lent / nb; nb = lent = 0; const p = plein(); if (m > .036 && pr > .5 * p) pr = Math.max(.5 * p, pr * .8); else if (m < .014 && pr < p) pr = Math.min(p, pr * 1.15); } // l'image s'allège si la carte peine
  if (!vu) { vu = true; dit('image'); document.documentElement.classList.add('pret'); } }
const repart = () => { if (marche && !document.hidden) { avant = performance.now(); nb = lent = 0; requestAnimationFrame(tic); } }; document.addEventListener('visibilitychange', repart);

// ───────── les ordres de l'hôte
async function photographie(m, prepare, range, vise) { // une image à la taille voulue, sans déranger celle que l'on regarde
  const l = borne(m.l | 0 || 640, 16, 3840), h = borne(m.h | 0 || 360, 16, 2160), g = { ...C }, f = cam.fov, etait = marche; marche = false; try { ren.setPixelRatio(1); ren.setSize(l, h, false); cine.size(l, h, 1); cam.aspect = l / h; prepare(); if (gens) gens.fige = true; /* personne ne cligne des yeux sur une photo */ cam.updateProjectionMatrix(); for (let i = 0; i < 4; i++) { dessine(performance.now(), .05); vise?.(); } const b = await createImageBitmap(cv); dit('image', { id: m.id, image: b }, [b]); } catch (e) { dit('image', { id: m.id, erreur: e.message }); } if (gens) gens.fige = false; range?.(); Object.assign(C, g); cam.fov = f; L = 0; marche = etait; mesure(); repart();
}
const ORDRES = {
  vehicule(m) { if (!pose(m)) dit('erreur', { quoi: 'modele' }); }, // { modele, peinture, neon, equipage: [{ corps, livree }, …] }
  vue(m) { cadre(false, String(m.nom)); }, // ensemble, avant, profil, arriere, dessus, conducteur
  tourne(m) { if (B) { if (Number.isFinite(m.x) || Number.isFinite(m.y)) tourne(+m.x || 0, +m.y || 0); if (Number.isFinite(m.zoom)) zoome(borne(m.zoom, .2, 5)); } },
  outil(m) { outil = Number.isFinite(m.u) && NOMS_MACHINES.includes(v?.m.n) ? .02 + .96 * borne(m.u, 0, 1) : 0; }, // l'outil d'un engin agricole : 0 et 1 en terre, .5 replié ; sans u, tel qu'il est dessiné
  marche(m) { if (marche === !!m.oui) return; marche = !!m.oui; repart(); }, // en pause, le garage ne coûte plus rien
  image(m) { if (R) photographie(m, () => { if (m.vue) { const g = { ...V }, a = auto, w = vue; cadre(true, String(m.vue)); if (m.camera && typeof m.camera === 'object') for (const k in C) if (Number.isFinite(m.camera[k])) C[k] = m.camera[k]; Object.assign(V, g); auto = a; vue = w; } }); }, // le véhicule, dans un cadrage donné
  portrait(m) { const q = lisEquipier(m); if (!q || !gens) return dit('image', { id: m.id, erreur: 'corps' }); const id = 90050, k = gens.corps(q.corps); photographie(m, () => { embarque(gens, bord, ID, [q], 1, false); gens.roles.set(id, gens.roles.get(90001)); gens.humeur(id, .55); seul = { id, h: .32, s: 0 }; const o = gens.C[k].o; gens.suivre(id); gens.regarder(id, [.10, o[1], 2.4, 1]); /* il nous regarde */ Object.assign(C, { a: 0, e: .02, d: 1.02, x: 0, y: o[1], z: o[2] - .08 }); cam.fov = 23; ren.toneMappingExposure = .84; }, () => { seul = null; ren.toneMappingExposure = .92; gens.roles.delete(id); gens.suivre(); gens.regarder(id); if (v) embarque(gens, bord, ID, v.equipage, places(), false); }, () => { const q = gens.tete(id); if (q) Object.assign(C, { x: q[0], y: q[1] - .015, z: q[2] - .06 }); }); }, // un visage, de près
  async exporte(m) { if (!R) return; const { glb } = await import('./export-glb.js'); try { const b = await glb(v.imposee ? v.m : teint(v.rang, v)); dit('export', { id: m.id, nom: v.m.n, glb: b }, [b]); } catch (e) { dit('export', { id: m.id, erreur: e.message }); } }, // le véhicule seul, en GLB
  etat() { dit('etat', { version: document.querySelector('meta[name="basse-lumiere-version"]')?.content || '', gens: !!gens, modele: v?.m.n, triangles: R ? (R.near.g.index || R.near.g.attributes.position).count / 3 : 0, finesse: pr / plein() }); },
};
addEventListener('message', e => { if (hote && e.source !== hote) return; const m = e.data; if (!m || typeof m !== 'object' || typeof m.garage !== 'string' || !Object.hasOwn(ORDRES, m.garage)) return; ORDRES[m.garage](m); });
addEventListener('error', e => dit('erreur', { quoi: 'code', texte: String(e.message || '') })); cv.addEventListener('webglcontextlost', () => dit('erreur', { quoi: 'carte' }));
self.garage = { ordres: ORDRES, dessine, cadre, mesure, get gens() { return gens; }, get R() { return R; }, imposee: n => lisVehicule({ modele: n })?.imposee, cam, C, V, U, scene, ren, cine }; repart(); dit('ouvert'); // l'hôte peut parler
loadPeople(scene, p => dit('avance', { p })).then(g => { gens = g; if (v) embarque(gens, bord, ID, v.equipage, places(), false); dit('pret'); }).catch(e => dit('erreur', { quoi: 'personnages', texte: e.message }));
