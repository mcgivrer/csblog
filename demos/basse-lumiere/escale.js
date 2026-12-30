// Basse-Lumière — l'escale : la page est ouverte par STT (Space Travel & Transport), pendant que le vaisseau attend en orbite. Le joueur en est le capitaine.
// Adresse : ?escale=stt&seed=<univers>&systeme=x,y,z&heure=<minutes depuis minuit>&lang=fr ; écrite par STT, sources/src/JS/game/49h-ville-au-sol.js.
// Ici : le nom de la ville, l'écran d'arrivée, la place dans le hall du spaceport, la partie rangée à part, la remontée. La taille et l'allure de la ville se décident dans ville.js (villeEscale).
// Rien ne passe encore d'un jeu à l'autre : l'argent, le fret et la réputation du capitaine restent à bord.
import { fiche, premier, UNIVERS } from './planete.js';
import { CHOIX } from './ville.js';
import { AXE } from './spaceport.js';
import { barre } from './icones.js';
import { quand } from './langues.js';

export const STT = 'https://mcgivrer.github.io/csblog/stt/lanceur/'; // pour reprendre la route si l'onglet du vaisseau n'est plus là
const $ = id => document.getElementById(id), page = typeof document !== 'undefined', Q = page ? new URLSearchParams(location.search) : null;

// Une fiche d'escale. nom : celui des habitants ; carte : celui des registres du port, quand il diffère (Loka Umbra s'appelle Basse-Lumière pour ceux qui y vivent)
export function escaleDe(q, choix) {
  if (q?.get('escale') !== 'stt') return null; const f = fiche(choix.seed, choix.systeme || undefined); if (!f) return null;
  const chez = f.seed === UNIVERS && f.systeme === premier(UNIVERS), h = q.get('heure'), m = /^\d{1,4}$/.test(h || '') ? +h : NaN;
  return { nom: chez ? 'Basse-Lumière' : f.ville, carte: chez ? f.ville : '', planete: f.planete, cle: `escale ${f.seed}|${f.systeme}`, heure: m < 1440 ? m : null };
}
export const ESC = page && !$('recit') ? escaleDe(Q, CHOIX) : null; // la visite n'est jamais une escale

// Dans le hall, au bas de l'escalier des arrivées, face à la ville ; null si cette ville n'a pas de spaceport
export function auHall(R) { if (!R) return null; const [x, z] = R.monde(AXE + 4.5, 25.6), [u, v] = R.monde(AXE + 4.5, 15); return { x, z, h: Math.atan2(u - x, v - z) }; }
// Une partie retrouvée : quelle que soit la façon dont on est remonté, on revient par la navette, donc par le hall
export function revenir(j, R) { const p = auHall(R); if (!p) return j; const { plat, cab, ab, asc, aero, vol, toit, ...me } = j.me; return { ...j, me: { ...me, ...p, y: 0, v: 0, mode: 'walk', train: -1, in: false }, yaw: p.h, room: null, seat: -1, ride: null, parked: [...j.parked || [], ...j.ride ? [j.ride] : []] }; }

// L'écran d'arrivée remplace l'écran titre : la ville est choisie, il ne reste qu'à descendre de la navette. Les lignes de réglage sont cachées par index.html (html.esc)
function habiller() {
  const d = document.documentElement; if (!ESC) return d.classList.remove('esc'); const h = $('title').querySelector('h1'), titre = () => { document.title = `${ESC.nom} — STT`; }; h.classList.add('moi'); h.textContent = ESC.nom;
  const dit = [ESC.carte ? `Vous arrivez à ${ESC.nom}, que les cartes appellent ${ESC.carte}, sur ${ESC.planete}.` : `Vous arrivez à ${ESC.nom}, sur ${ESC.planete}.`, 'Le vaisseau attend en orbite, avec votre argent et votre fret. Vous avez 45 crédits en poche, et le port vous prête une chambre.'];
  $('title').querySelector('p').replaceChildren(...dit.flatMap((t, i) => { const e = document.createElement('span'); e.textContent = t; return i ? [' ', e] : [e]; })); // deux morceaux : chacun se traduit d'un bloc
  d.classList.add('pret'); titre(); quand(titre);
}
if (page) habiller();

// Au pied de l'escalier, on remonte aussitôt ; depuis la barre ou le menu, une question évite de fermer la ville par mégarde
export function demanderABord(oui) {
  const e = $('pick'); document.exitPointerLock?.(); e.innerHTML = `${barre('Remonter à bord', 'spaceport')}<p>Le vaisseau vous attend en orbite. Votre partie en ville sera gardée pour la prochaine escale.</p><div class="row"><button type="button" class="on" data-oui>Remonter</button><button type="button" data-non>Rester en ville</button></div>`;
  e.hidden = false; e.onclick = a => { const o = a.target.closest('[data-oui]'); if (!o && !a.target.closest('[data-non],.x')) return; e.hidden = true; e.onclick = null; if (o) oui(); }; e.querySelector('[data-oui]').focus({ preventScroll: true });
}

// Remonter : l'onglet se ferme et STT reprend. Un onglet que STT n'a pas ouvert lui-même ne peut pas se fermer : on le dit
export function remonterABord(garde, revient) {
  const o = self.opener, la = !!o && !o.closed; try { if (la) o.focus(); } catch { } try { self.close(); } catch { }
  setTimeout(() => { if (self.closed) return; const e = $('pick'); e.innerHTML = `${barre('À bord', 'spaceport')}<p>${la ? 'Vous voilà de retour à bord. Fermez cet onglet pour reprendre le vol : le vaisseau vous attend dans l\'autre.' : 'Vous voilà de retour à bord, mais l\'onglet du vaisseau n\'est plus ouvert.'}</p><p>${garde ? 'Votre partie en ville est gardée. Vous la retrouverez à votre prochaine escale ici.' : 'Votre partie en ville n\'a pas pu être gardée.'}</p><div class="row">${la ? '' : `<a class="va" href="${STT}">Ouvrir STT</a>`}<button type="button" data-re>Redescendre en ville</button></div>`;
    e.hidden = false; e.onclick = a => { if (a.target.closest('[data-re],.x')) { a.stopPropagation(); e.hidden = true; e.onclick = null; revient(); } }; }, 600);
}
