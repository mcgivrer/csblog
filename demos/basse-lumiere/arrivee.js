// Basse-Lumière — l'arrivée depuis STT. Des nuages pendant que la ville s'éveille ; dès qu'elle est prête, la caméra en sort à la verticale de la place, la ville s'ouvre dans les lettres de son nom, et l'écran d'arrivée revient pendant que la caméra se pose.
// Les dix transitions sont celles de STT (cyber/transition-ville.js, copié par outils/stt.mjs), une autre à chaque arrivée. Adresse : ?transition=<nom> en choisit une, ?transition=0 n'en joue aucune.
import './cyber/transition-ville.js';

const HAUT = 300, POSE = 3, CLE = 'bl.transition', $ = id => document.getElementById(id); // hauteur de départ (m), temps de pose après la transition (s)
const PAS = [1, .72, .5, .32, .18, .08, 0, 1]; // avant d'ouvrir, sous les nuages : quelques images prises le long de la descente, pour que tout soit déjà préparé

// pret : la ville peut être jouée ; attend : quelque chose est ouvert par-dessus (réglages) ; titre : le joueur est encore à l'écran d'arrivée
export function makeArrivee(E, { pret, attend, titre }) {
  const TV = self.__TRANSVILLE, q = E && new URLSearchParams(location.search).get('transition'); if (!E || !TV || q === '0') return null;
  const doux = matchMedia('(prefers-reduced-motion:reduce)').matches, sac = { lire: () => localStorage.getItem(CLE), ecrire: x => localStorage.setItem(CLE, x) };
  const id = q === 'fondu' || TV.LISTE.some(f => f.id === q) ? q : doux ? 'fondu' : TV.tirer(sac), T = TV.create({ id, nom: E.nom, graine: E.cle }), H = document.documentElement;
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.id = 'arrivee'; cv.setAttribute('aria-hidden', 'true'); $('title').before(cv);
  let phase = 0, t = 0, nuit = 0, vu = -1, i = 0, foyer = null; const total = T.duree + POSE;
  const dessine = k => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, Math.sqrt((matchMedia('(pointer:coarse)').matches ? 1.4e6 : 2.2e6) / (w * h))), W = Math.max(2, Math.round(w * d)), Y = Math.max(2, Math.round(h * d)); if (cv.width !== W || cv.height !== Y) { cv.width = W; cv.height = Y; } T.dessine(g, w, h, d, k, nuit); };
  const montre = () => { cv.remove(); H.classList.remove('arr'); removeEventListener('pointerdown', passe, true); removeEventListener('keydown', passe, true); if (foyer?.isConnected) foyer.focus({ preventScroll: true }); };
  function passe(e) { if (phase !== 2 || e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey)) return; e.preventDefault(); e.stopPropagation(); A.passer(); } // un appui ou une touche passe la séquence
  const A = {
    id, get phase() { return phase; }, get k() { return phase === 2 ? t / T.duree : phase > 2 ? 1 : 0; }, get actif() { return phase < 4; },
    passer() { if (phase < 3) montre(); phase = 4; },
    // appelé à chaque image, avant la caméra. Rend la part de la descente qui reste à faire : 1 dans les nuages, 0 devant la place
    frame(dt) {
      if (phase === 4) return 0; if (!titre()) { A.passer(); return 0; } nuit += dt;
      if (phase === 0) { if (nuit - vu > .08 || cv.width < 3) { vu = nuit; dessine(0); } if (pret() && !attend()) { phase = 1; foyer = $('title').contains(document.activeElement) ? document.activeElement : null; H.classList.add('arr'); addEventListener('pointerdown', passe, true); addEventListener('keydown', passe, true); } return doux ? 0 : 1; }
      if (phase === 1) { dessine(0); if (++i >= PAS.length * 2) phase = 2; return doux ? 0 : PAS[Math.min(PAS.length - 1, i >> 1)]; }
      t += dt; if (phase === 2) { if (t < T.duree) dessine(t / T.duree); else { montre(); phase = 3; } } if (t >= total) phase = 4; return doux || phase === 4 ? 0 : 1 - t / total;
    },
    // place de la caméra : à la verticale du cercle qu'elle suit autour de la place, donc dans l'air libre
    camera(cam, u, x, y, z, a, r) { const h = HAUT * u ** 1.7, s = u * u * (3 - 2 * u), S = Math.sin(a), C = Math.cos(a); cam.position.set(x + S * r, y + h, z + C * r); cam.lookAt(x - S * 150 * s, (11 + (h * .3 - 11) * s), z - C * 150 * s); },
  };
  dessine(0); return A;
}
