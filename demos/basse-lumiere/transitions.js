// Basse-Lumière — les passages. D'une ville à l'autre ou d'un lieu à l'autre, des nuages se ferment, la scène change dessous, puis tout se rouvre. Le moteur est commun avec STT (moteur/scenes/transition-ville.js) : dix manières de rouvrir, une autre à chaque fois.
// Adresse : ?transition=<nom> en choisit une, ?transition=0 n'en joue aucune. Mouvement réduit : un simple fondu. La ville posée en décor dans une autre page n'en a aucune : c'est à cette page de choisir.
// Ici, ce que le jeu (arrivee.js) et la visite (vitrine.js) ont en commun.
import { TRANSVILLE } from './moteur/scenes/transition-ville.js';
import { lis, garde } from './moteur/interface/reserve.js';

const Q = new URLSearchParams(location.search).get('transition'), sac = { lire: () => lis('bl.transition'), ecrire: x => garde('bl.transition', x) };
export const TV = TRANSVILLE, COUPE = Q === '0', DOUX = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const tirer = () => Q === 'fondu' || TV.LISTE.some(f => f.id === Q) ? Q : DOUX ? 'fondu' : TV.tirer(sac);
// Part de la transition où le nom est entièrement percé, et où rien d'autre ne s'est encore ouvert
export const REPOS = { traversee: .33, crue: .35, sas: .37, iris: .24, buee: .35, nuages: .37, neon: .395, trame: .35, arrivees: .45, eclats: .35, fondu: .5 };

// Une toile et la transition qu'on y dessine. k : avancement ; t : horloge des nuages (s) ; voile : nuages pleins par-dessus, pour refermer
export function makePlaque(cv) {
  const g = cv.getContext('2d'), grain = matchMedia('(pointer:coarse)').matches ? 1.4e6 : 2.2e6; let T = null, C = null;
  return {
    get T() { return T; }, neuve(o) { return T = TV.create({ id: tirer(), ...o }); }, vide() { T = null; },
    dessine(k, t, w = innerWidth, h = innerHeight, voile = 0) {
      const d = Math.min(devicePixelRatio || 1, Math.sqrt(grain / (w * h))), W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      if (T) T.dessine(g, w, h, d, k, t); else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); } if (voile <= 0) return;
      C ??= document.createElement('canvas'); const a = Math.round(w / 2), b = Math.round(h / 2); if (C.width !== a || C.height !== b) { C.width = a; C.height = b; } const c = C.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; TV.nuages(c, a, b, t); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = Math.min(1, voile); g.drawImage(C, 0, 0, W, H); g.globalAlpha = 1;
    },
  };
}

// Un passage dans la page. Il ne retient rien : on lit, on défile et on clique pendant qu'il se joue. Un autre demandé en route referme d'abord ce qui était en train de s'ouvrir.
// agir : change la scène, sous les nuages ; pret : on peut rouvrir ; nom : les lettres à percer (sans nom, tout part d'un point) ; centre : d'où l'on rouvre ; tout : par-dessus toute la page
const FERME = .22, PERCE = .3; // secondes pour refermer, puis pour percer
export function makePassage(cv) {
  const P = makePlaque(cv); let ph = 0, v = 0, k = 0, k0 = 0, t = 0, n = 0, der = 0, vu = 0, demande = 0, agirs = [], o = {}, centre = null; cv.classList.add('nue'); cv.hidden = true;
  const place = ([x, y] = [innerWidth / 2, innerHeight / 2]) => { const w = 2 * Math.max(x, innerWidth - x), h = 2 * Math.max(y, innerHeight - y); Object.assign(cv.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` }); return [w, h]; };
  const finir = () => { const { fin } = o; o = {}; ph = 0; v = 0; cv.hidden = true; cv.classList.remove('tout'); P.vide(); fin?.(); };
  function image(now) {
    if (!ph) return; const dt = Math.min(.25, Math.max(0, now - der) / 1000); der = now; t += dt;
    if (ph === 1 && (v += dt / FERME) >= 1) { ph = 2; n = 0; vu = now; }
    if (ph === 2 && now - demande > 140) { if (agirs.length) { const A = agirs; agirs = []; for (const f of A) f(); n = 0; vu = now; } else if (++n > 2 && (!o.pret || o.pret() || now - vu > 8000)) { ph = 3; k = 0; centre = o.centre; k0 = REPOS[P.neuve({ nom: o.nom || '', graine: String(now) }).id] || .35; } } // deux images de la nouvelle scène avant de rouvrir
    if (ph === 3) { k += k < k0 ? k0 * dt / PERCE : dt * (o.rythme || 1.6) / P.T.duree; if (k >= 1) return finir(); v = 0; }
    P.dessine(k, t, ...place(centre), ph < 3 ? v : 0); requestAnimationFrame(image);
  }
  return {
    get phase() { return ph; }, get id() { return P.T?.id; }, get k() { return k; }, get nom() { return o.nom || ''; },
    va(q) { if (ph && o.tout) return; /* on quitte la page : plus rien d'autre ne compte */ agirs.push(q.agir); o = q; demande = performance.now(); if (q.tout) cv.classList.add('tout'); if (ph === 1 || ph === 2) return; const neuf = !ph; if (neuf) { t = Math.random() * 5; centre = q.centre; k = 0; der = demande; } ph = 1; v = 0; cv.hidden = false; if (neuf) requestAnimationFrame(image); },
    passer() { if (ph === 3) finir(); },
  };
}

// Avant de recharger la page sur une autre ville : les nuages se ferment, puis f. La page suivante s'ouvre sur les mêmes nuages
export function refermer(f) {
  if (COUPE) return f(); const cv = document.createElement('canvas'), P = makePlaque(cv), t0 = performance.now(), T = Math.random() * 5; cv.setAttribute('aria-hidden', 'true'); cv.id = 'passage'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;visibility:visible!important'; document.body.append(cv); let fait = false; const partir = () => { if (!fait) { fait = true; f(); } }; setTimeout(partir, 900); // onglet caché : on part quand même
  requestAnimationFrame(function image(now) { const s = Math.max(0, now - t0) / 1000; P.dessine(0, T + s, innerWidth, innerHeight, s / .32); if (s < .36) requestAnimationFrame(image); else partir(); });
}
