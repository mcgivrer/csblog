// Basse-Lumière installée : bouton « Installer », copie hors ligne et mises à jour. Rien ici ne touche au jeu.
const bouton = document.getElementById('inst'), note = document.getElementById('instn'), garde = document.getElementById('hl');
const chezSoi = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const pomme = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const dit = (el, t) => { el.textContent = t; el.hidden = !t; };

let offre = self.__offre || null; const propose = () => { if (!chezSoi && offre) bouton.hidden = false; }; propose();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offre = e; propose(); });
addEventListener('appinstalled', () => { bouton.hidden = true; dit(note, 'Installée. Vous la retrouverez parmi vos applications.'); toutGarder(); });
if (pomme && !chezSoi) bouton.hidden = false;                    // Safari n'a pas de demande d'installation : on explique le geste
bouton.onclick = async () => {
  if (!offre) return dit(note, 'Dans Safari : touchez Partager, puis « Sur l\'écran d\'accueil ».');
  const o = offre; offre = self.__offre = null; bouton.hidden = true; o.prompt(); const { outcome } = await o.userChoice; if (outcome !== 'accepted') dit(note, 'Vous pourrez l\'installer plus tard depuis le menu du navigateur.');
};

const enJeu = () => document.getElementById('title').hidden && !document.getElementById('hud').hidden;
let reg = null; const toutGarder = () => { if (!navigator.connection?.saveData) reg?.active?.postMessage('sons'); };
async function debut() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const avant = navigator.serviceWorker.controller; let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avant && !recharge && !enJeu()) { recharge = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', e => { const m = e.data; if (m?.k === 'sons' && chezSoi) dit(garde, m.n < m.t ? `Sons gardés sur l'appareil : ${Math.round(m.n / m.t * 100)} %` : 'Prête à jouer sans réseau.'); });
  try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './' }); } catch { return; }
  const passe = w => { if (!enJeu()) w.postMessage('passe'); };    // une version neuve ne s'installe jamais au milieu d'une partie
  if (reg.waiting && avant) passe(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && avant) passe(w); }); });
  if (chezSoi) navigator.serviceWorker.ready.then(toutGarder);
}
// la copie hors ligne attend que la ville tourne : elle ne retarde pas la première image
(function attend(n) { if (self.bl && !document.getElementById('go').disabled || n > 60) setTimeout(debut, 1500); else setTimeout(attend, 1000, n + 1); })(0);
