// Basse-Lumière — l'arrivée en ville, depuis STT ou en ouvrant le jeu. Des nuages pendant que la ville s'éveille ; dès qu'elle est prête, la caméra en sort à la verticale de la place, la ville s'ouvre dans les lettres de son nom, et l'écran d'arrivée revient pendant que la caméra se pose.
// Les dix transitions sont celles de STT, une autre à chaque arrivée (transitions.js). La même séquence se rejoue quand on change de planète sans changer de ville.
import { COUPE, DOUX as doux, TV, makePlaque, refermer } from './transitions.js';
import { avant } from './ville.js';

const HAUT = 300, POSE = 3, $ = id => document.getElementById(id); // hauteur de départ (m), temps de pose après la transition (s)
const PAS = [1, .72, .5, .32, .18, .08, 0, 1]; // avant d'ouvrir, sous les nuages : quelques images prises le long de la descente, pour que tout soit déjà préparé
const STYLE = '.suite :is(#hud,#toast,#fade){visibility:hidden}'; // une partie qui reprend d'elle-même s'ouvre dans les lettres : ni interface, ni fondu au noir

// E : nom, cle (graine du dessin) ; direct : le jeu ouvert sans STT ; suite : une partie va reprendre d'elle-même, on ouvre sur elle
// pret : la ville peut être jouée ; attend : quelque chose est ouvert par-dessus, ou le joueur a la main sur un réglage ; titre : le joueur est encore à l'écran d'arrivée
export function makeArrivee(E, { pret, attend, titre }) {
  if (!E || COUPE) return null; if (E.direct) avant.partir = refermer; 
  const H = document.documentElement, cv = document.createElement('canvas'), P = makePlaque(cv); cv.id = 'arrivee'; cv.setAttribute('aria-hidden', 'true'); if (E.suite) { document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE })); H.classList.add('suite'); }
  let phase = 0, t = 0, nuit = 0, vu = -1, i = 0, foyer = null, T, total, voile = 0, agir = null, enJeu = false, debut = 0, premiere = true;
  const nuages = E.direct ? (g, w, h, s) => { TV.nuages(g, w, h, s); if (premiere && s < .9) { g.fillStyle = `rgba(11,18,32,${1 - s / .9})`; g.fillRect(0, 0, w, h); } } : undefined; // à l'ouverture de la page, les nuages naissent du fond, sans à-coup
  const prepare = () => { T = P.neuve({ nom: E.nom, graine: E.cle, couvrir: nuages }); total = T.duree + POSE; t = i = 0; vu = -1; phase = 0; };
  const dessine = (k, v) => P.dessine(k, nuit, innerWidth, innerHeight, v), cache = () => { foyer = $('title').contains(document.activeElement) ? document.activeElement : null; H.classList.add('arr'); addEventListener('pointerdown', passe, true); addEventListener('keydown', passe, true); };
  const montre = () => { cv.remove(); H.classList.remove('arr', 'suite'); removeEventListener('pointerdown', passe, true); removeEventListener('keydown', passe, true); if (foyer?.isConnected) foyer.focus({ preventScroll: true }); foyer = null; };
  const avale = e => { e.preventDefault(); e.stopPropagation(); };
  function passe(e) { if (phase !== 2 || e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey)) return; avale(e); if (e.type === 'pointerdown') { addEventListener('click', avale, { capture: true, once: true }); setTimeout(() => removeEventListener('click', avale, true), 600); } A.passer(); } // un appui ou une touche passe la séquence, et ne fait que cela : le bouton qui revient sous le doigt n'est pas pressé
  const A = {
    get id() { return T.id; }, get phase() { return phase; }, get k() { return phase === 2 ? t / T.duree : phase > 2 ? 1 : 0; }, get actif() { return phase < 4; }, get nom() { return E.nom; },
    get couvre() { return !!E.direct && phase >= 0 && phase < 2; }, // rien ne se voit encore : le pays alentour peut prendre plus de temps à chaque image
    passer() { if (phase < 0) agir?.(); agir = null; if (phase < 3) montre(); phase = 4; },
    // changer de planète : les nuages se ferment sur la ville, f, puis l'arrivée se rejoue
    rejoue(f, nom) { if (nom) E.nom = nom; if (phase === 0) { f(); return prepare(); } if (phase !== 4) A.passer(); premiere = false; P.vide(); agir = f; voile = 0; phase = -1; $('title').before(cv); dessine(0, 0); },
    // appelé à chaque image, avant la caméra. Rend la part de la descente qui reste à faire : 1 dans les nuages, 0 devant la place
    frame(dt) {
      if (phase === 4) return 0; nuit += dt; if (!titre() && !enJeu) { if (phase !== 0 || !E.suite) { A.passer(); return 0; } enJeu = true; }
      if (phase === -1) { voile += dt / .4; dessine(0, voile); if (voile < 1) return 0; const f = agir; agir = null; f?.(); prepare(); return doux ? 0 : 1; }
      if (phase === 0) { if (nuit - vu > .08 || cv.width < 3) { vu = nuit; dessine(0); } if (enJeu || pret() && !attend()) { phase = 1; if (!E.direct || enJeu) cache(); } return doux || enJeu ? 0 : 1; }
      if (phase === 1) { dessine(0); if (++i >= PAS.length * 2) { phase = 2; debut = performance.now(); if (E.direct && !enJeu) cache(); } return doux || enJeu ? 0 : PAS[Math.min(PAS.length - 1, i >> 1)]; }
      t += dt; if (phase === 2) { if (t < T.duree && !(E.direct && performance.now() - debut > T.duree * 1600)) dessine(t / T.duree); else { montre(); phase = enJeu ? 4 : 3; } } if (t >= total) phase = 4; return doux || enJeu || phase === 4 ? 0 : 1 - t / total; // machine très lente : l'écran d'arrivée n'attend pas la fin
    },
    // place de la caméra : à la verticale du cercle qu'elle suit autour de la place, donc dans l'air libre
    camera(cam, u, x, y, z, a, r) { const [h, s] = descente(u), S = Math.sin(a), C = Math.cos(a); cam.position.set(x + S * r, y + h, z + C * r); cam.lookAt(x - S * 150 * s, (11 + (h * .3 - 11) * s), z - C * 150 * s); },
  };
  $('title').before(cv); prepare(); dessine(0); return A;
}
// u : ce qui reste de la descente, de 1 à 0. Rend la hauteur gagnée (m) et la part du regard encore tournée vers le lointain
export const descente = u => [HAUT * u ** 1.7, u * u * (3 - 2 * u)];
