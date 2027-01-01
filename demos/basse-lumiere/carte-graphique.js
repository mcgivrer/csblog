// Basse-Lumière — quand la carte graphique lâche la page. Un téléphone la reprend parfois : mémoire pleine, autre application, pilote qui redémarre. L'image se fige, et le reste de la page continue comme si de rien n'était.
// Ici, la ville se met en pause, on le dit, et la partie est gardée. Quand la carte revient, on refait ce qui n'existait que dans sa mémoire, en plus léger, et l'on reprend au même endroit. Si elle ne revient pas, il reste à recharger la page.
// Une image qui échoue n'arrête plus toutes les suivantes : la faute est notée, l'image d'après est tentée, et un accessoire qui échoue trois fois est mis de côté.
import { garde, lis, oublie } from './moteur/interface/reserve.js';
import { ico } from './icones.js';

const CLE = 'bl.incidents', LEGER = 'bl.leger', SEMAINE = 7 * 864e5, ATTENTE = 9000;
export const allegee = () => { const t = +lis(LEGER); return t > 0 && Date.now() - t < SEMAINE; }; // cet appareil a perdu sa carte il y a moins d'une semaine : on commence tout de suite en léger
export const incidents = () => { try { const L = JSON.parse(lis(CLE) || '[]'); return Array.isArray(L) ? L : []; } catch { return []; } };
const CSS = `#cg{position:fixed;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 24px);overflow:auto;padding:16px 18px;--k1:16px}#cg h2{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:700 15px/1.3 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--na)}#cg p{margin:0 0 10px;font-size:14px;line-height:1.45}#cg .row{justify-content:flex-end}#cg i.at{display:block;height:3px;overflow:hidden;background:var(--line)}#cg i.at::after{content:'';display:block;width:30%;height:100%;background:var(--na);animation:cga 1.6s ease-in-out infinite alternate}@keyframes cga{to{transform:translateX(233%)}}@media(prefers-reduced-motion:reduce){#cg i.at::after{width:100%;animation:none;opacity:.5}}`;

// X : { cv, ren, version, sauvegarde() → « jour 2, 8 h 10… » ou rien, pause(), reprend(), garde() → promesse, allege(), refait() → promesse, dit(texte, ton) }
export function makeCarteGraphique(X) {
  let perdue = false, pertes = 0, derniere = -1e9, el = null, minuteur = 0, suite = 0, faute = '', vues = new Map(), sauvee = null; const ecartes = new Set();
  const note = (quoi, detail = '') => { const g = X.ren.info?.memory || {}, L = [{ quand: new Date().toISOString(), version: X.version, quoi, detail: String(detail).slice(0, 300), ecran: `${X.cv.width}×${X.cv.height}`, objets: `${g.geometries ?? '?'} formes, ${g.textures ?? '?'} textures`, appareil: `${navigator.deviceMemory || '?'} Go`, ville: location.search.slice(0, 160) }, ...incidents()].slice(0, 5); garde(CLE, JSON.stringify(L)); };
  const ferme = () => { clearTimeout(minuteur); el?.remove(); el = null; };
  function panneau(titre, textes, boutons = []) { ferme(); if (!document.getElementById('cgs')) document.head.insertAdjacentHTML('beforeend', `<style id="cgs">${CSS}</style>`); el = document.createElement('div'); el.id = 'cg'; el.className = 'p'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<h2>${ico('image')}<span></span></h2>${textes.map(() => '<p></p>').join('')}${boutons.length ? '<div class="row"></div>' : '<i class="at"></i>'}`; el.querySelector('h2 span').textContent = titre; el.querySelectorAll('p').forEach((p, i) => { p.textContent = textes[i]; }); for (const [t, f] of boutons) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; el.querySelector('.row').append(b); } document.body.append(el); el.querySelector('button')?.focus(); }
  const recharge = async () => { await Promise.race([sauvee, new Promise(r => setTimeout(r, 4000))]).catch(() => { }); location.reload(); };
  const tard = () => panneau('L\'image ne revient pas', ['L\'appareil n\'a pas rendu la carte graphique à la page.', X.sauvegarde() ? `Rechargez la page, puis choisissez « Reprendre » : votre partie vous attend à ${X.sauvegarde()}.` : 'Rechargez la page : l\'image sera un peu plus légère.'], [['Recharger la page', recharge]]);

  X.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (perdue) return; perdue = true; pertes++; note('carte graphique perdue', `perte ${pertes}`); garde(LEGER, String(Date.now())); X.pause(); sauvee = X.garde(); sauvee.catch(() => { });
    panneau('L\'image revient', ['L\'appareil a repris la carte graphique, souvent par manque de mémoire.', 'La ville est en pause et vous attend au même endroit.']); minuteur = setTimeout(tard, ATTENTE); });
  X.cv.addEventListener('webglcontextrestored', async () => { clearTimeout(minuteur); const t0 = performance.now(); if (performance.now() - derniere < 6e4 && pertes > 2) return tard(); // elle revient pour repartir aussitôt : mieux vaut repartir de zéro
    await new Promise(r => setTimeout(r, 60)); // le panneau a le temps de s'afficher
    try { X.allege(); await X.refait(); derniere = performance.now(); perdue = false; ferme(); X.reprend(); note('carte graphique revenue', `${Math.round(performance.now() - t0)} ms`); X.dit('L\'image est revenue, un peu plus légère. Réglages, onglet Qualité, pour la régler.'); } catch (e) { console.error('Carte graphique', e); note('image impossible à refaire', e.message); tard(); } });

  return {
    get perdue() { return perdue; }, get pertes() { return pertes; }, ecartes, note,
    // une image du jeu : si elle échoue, la suivante est quand même tentée. Après deux secondes d'échecs, on le dit
    image(f, now) { if (perdue) return; try { f(now); suite = 0; } catch (e) { const cle = String(e?.message || e); if (!suite++) { X.ren.setRenderTarget(null); } if (faute !== cle) { faute = cle; note('image en échec', `${cle} ${(e?.stack || '').split('\n').slice(1, 4).map(s => s.trim()).join(' ')}`); self.reportError ? reportError(e) : console.error(e); }
      if (suite === 120) panneau('L\'image s\'est arrêtée', ['Un calcul échoue à chaque image. Ce message aidera à le corriger :', cle], [['Continuer', () => { ferme(); suite = 1; }], ['Recharger la page', recharge]]); } },
    // un accessoire de l'image (écrans, enseignes) : trois échecs, et l'on continue sans lui
    accessoire(nom, f) { if (ecartes.has(nom)) return; try { f(); } catch (e) { const n = (vues.get(nom) || 0) + 1; vues.set(nom, n); if (n === 1) { note(`${nom} en échec`, e?.message); self.reportError ? reportError(e) : console.error(e); } if (n > 2) ecartes.add(nom); } },
  };
}
export const texteIncidents = () => incidents().map(i => [i.quand.slice(0, 16).replace('T', ' '), i.version, i.quoi, i.detail, i.ecran, i.objets, i.appareil, i.ville].filter(Boolean).join(' · ')).join('\n');
export const effaceIncidents = () => oublie(CLE);
