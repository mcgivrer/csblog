// Basse-Lumière installée : bouton « Installer », copie hors ligne et mises à jour. Rien ici ne touche au jeu.
import { langue, quand } from './langues.js';
import { enCours, noter, POP } from './ville.js';
// Ces quelques textes n'existent que sur le blog : ils sont traduits ici, et le jeu n'y touche pas (translate="no").
const TXT = {
  fr: { inst: 'Installer', instv: 'Installer la visite', fait: 'Installée. Vous la retrouverez parmi vos applications.', safari: 'Dans Safari : touchez Partager, puis « Sur l\'écran d\'accueil ».', tard: 'Vous pourrez l\'installer plus tard depuis le menu du navigateur.', sons: n => `Sons gardés sur l'appareil : ${n} %`, pret: 'Prête à jouer sans réseau.', spec: 'Spécification du jeu (PDF)', archi: 'Architecture (PDF)', cred: 'Crédits et licences', lic: 'Licence CC BY-NC 4.0 : pas d\'usage commercial' },
  en: { inst: 'Install', instv: 'Install the tour', fait: 'Installed. You\'ll find it with your other apps.', safari: 'In Safari: tap Share, then “Add to Home Screen”.', tard: 'You can install it later from the browser menu.', sons: n => `Sounds saved on this device: ${n}%`, pret: 'Ready to play offline.', spec: 'Game specification (PDF, in French)', archi: 'Architecture (PDF, in French)', cred: 'Credits and licenses (in French)', lic: 'CC BY-NC 4.0 license: no commercial use' },
  de: { inst: 'Installieren', instv: 'Rundgang installieren', fait: 'Installiert. Du findest es bei deinen Apps.', safari: 'In Safari: auf „Teilen“ tippen, dann auf „Zum Home-Bildschirm“.', tard: 'Du kannst es später über das Browsermenü installieren.', sons: n => `Klänge auf dem Gerät gespeichert: ${n} %`, pret: 'Bereit, auch ohne Netz.', spec: 'Spielbeschreibung (PDF, auf Französisch)', archi: 'Architektur (PDF, auf Französisch)', cred: 'Mitwirkende und Lizenzen (auf Französisch)', lic: 'Lizenz CC BY-NC 4.0: keine kommerzielle Nutzung' },
  es: { inst: 'Instalar', instv: 'Instalar la visita', fait: 'Instalada. La encontrarás entre tus aplicaciones.', safari: 'En Safari: toca Compartir y luego «Añadir a pantalla de inicio».', tard: 'Podrás instalarla más tarde desde el menú del navegador.', sons: n => `Sonidos guardados en el dispositivo: ${n} %`, pret: 'Lista para jugar sin conexión.', spec: 'Especificación del juego (PDF, en francés)', archi: 'Arquitectura (PDF, en francés)', cred: 'Créditos y licencias (en francés)', lic: 'Licencia CC BY-NC 4.0: sin uso comercial' },
};
// Une ville reçue par un lien vaut pour tout l'onglet : de la visite au jeu, on reste dans la même
if (/[?&](taille|ambiance|style|graine|seed|systeme)=/.test(location.search)) noter({ ...enCours(), habitants: POP });

const mot = (k, n) => { const v = (TXT[langue()] || TXT.en)[k]; return typeof v === 'function' ? v(n) : v; };
const bouton = document.getElementById('inst'), note = document.getElementById('instn'), garde = document.getElementById('hl');
const chezSoi = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const pomme = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const etat = new Map(), dit = (el, k, n) => { etat.set(el, [k, n]); el.textContent = mot(k, n); el.hidden = false; };
const traduire = () => { for (const e of document.querySelectorAll('[data-i]')) { e.textContent = mot(e.dataset.i); if (e.dataset.i === 'lic') e.href = e.href.replace(/deed\.\w+$/, 'deed.' + langue()); } for (const [el, [k, n]] of etat) el.textContent = mot(k, n); }; traduire(); quand(traduire);

let offre = self.__offre || null; const propose = () => { if (!chezSoi && offre) bouton.hidden = false; }; propose();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offre = e; propose(); });
addEventListener('appinstalled', () => { bouton.hidden = true; dit(note, 'fait'); toutGarder(); });
if (pomme && !chezSoi) bouton.hidden = false;                    // Safari n'a pas de demande d'installation : on explique le geste
bouton.onclick = async () => {
  if (!offre) return dit(note, 'safari');
  const o = offre; offre = self.__offre = null; bouton.hidden = true; o.prompt(); const { outcome } = await o.userChoice; if (outcome !== 'accepted') dit(note, 'tard');
};

const enJeu = () => document.getElementById('title').hidden && !document.getElementById('hud').hidden;
let reg = null; const toutGarder = () => { if (!navigator.connection?.saveData) reg?.active?.postMessage('sons'); };
async function debut() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const avant = navigator.serviceWorker.controller; let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avant && !recharge && !enJeu()) { recharge = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', e => { const m = e.data; if (m?.k === 'sons' && chezSoi) m.n < m.t ? dit(garde, 'sons', Math.round(m.n / m.t * 100)) : dit(garde, 'pret'); });
  try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './' }); } catch { return; }
  const passe = w => { if (!enJeu()) w.postMessage('passe'); };    // une version neuve ne s'installe jamais au milieu d'une partie
  if (reg.waiting && avant) passe(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && avant) passe(w); }); });
  if (chezSoi) navigator.serviceWorker.ready.then(toutGarder);
}
// la copie hors ligne attend que la ville tourne : elle ne retarde pas la première image
(function attend(n) { if (self.bl && !document.getElementById('go').disabled || n > 60) setTimeout(debut, 1500); else setTimeout(attend, 1000, n + 1); })(0);
