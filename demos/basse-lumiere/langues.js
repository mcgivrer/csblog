// Basse-Lumière — les langues de la page : français (langue d'origine), anglais, allemand, espagnol, comme dans STT.
// Le français reste la clé : le jeu et la simulation écrivent toujours en français, rien de traduit n'est enregistré ni envoyé au Worker.
// La traduction se fait à la sortie, quand un texte est posé dans la page ou dessiné sur un canevas, avant l'affichage : aucun observateur, aucun clignotement.
// En français, rien n'est branché : le navigateur garde ses propres fonctions.
// Dictionnaires : langues/en.js, de.js, es.js, chargés à la demande (leur forme est décrite dans langues/moteur.js). Un texte inconnu reste en français ;
// outils/textes.mjs et tests/langues.mjs les relèvent. La langue du premier affichage (self.LANGUE) est choisie par une ligne en tête de chaque page.
import { makeMoteur, norme, plie } from './langues/moteur.js';
import { garde } from './moteur/interface/reserve.js';
export const LANGUES = [['fr', 'Français'], ['en', 'English'], ['de', 'Deutsch'], ['es', 'Español']];
const CLE = 'bl.langue', PARLER = { fr: 'fr-FR', en: 'en-US', de: 'de-DE', es: 'es-ES' }, CHARGE = { en: () => import('./langues/en.js'), de: () => import('./langues/de.js'), es: () => import('./langues/es.js') };
let code = 'fr', mod = null, D = null; const suites = [];
export const langue = () => code, parler = () => PARLER[code]; // « en », « en-US »
export const quand = f => { suites.push(f); }; // à refaire après un changement de langue : textures dessinées une fois, listes
export const T = s => D && s ? D.T(typeof s === 'string' ? s : String(s)) : s; // tout texte français, dans la langue choisie
export const tel = s => { D?.tel(s); return s; }; // déjà dans la bonne langue (Gemini Nano)

// ───────── la page : chaque texte traduit garde son original, pour changer de langue sans rien reconstruire
const SRC = new WeakMap(), ATT = new WeakMap(), PROP = ['title', 'aria-label', 'placeholder', 'alt', 'aria-valuetext', 'data-t'], MUETS = /^(SCRIPT|STYLE|TEXTAREA)$/; let poseAttr = null;
const libre = e => MUETS.test(e.nodeName) || !!e.closest?.('[translate=no],.moi'); // ce que le joueur a écrit, les noms des langues
const local = (s, e) => { const L = D?.C.get(plie(norme(s))); if (L) for (const [lieu, v] of L) if (e?.closest?.('#' + lieu)) return v; return T(s); };
function mot(t) { const s = SRC.get(t) ?? t.data, r = local(s, t.parentElement); if (r !== t.data) { SRC.set(t, s); t.data = r; } }
const noter = (e, a, s, r) => { let q = ATT.get(e); if (!q) ATT.set(e, q = {}); q[a] = [s, r]; };
function attributs(e) { for (const a of PROP) { if (!e.hasAttribute(a) || a === 'data-t' && e.parentNode?.id !== 'keys') continue; const v = e.getAttribute(a), o = ATT.get(e)?.[a], s = o && o[1] === v ? o[0] : v, r = local(s, e); if (r !== v) { noter(e, a, s, r); (poseAttr || e.setAttribute).call(e, a, r); } } }
function visite(R) { if (libre(R)) return; attributs(R); const W = document.createTreeWalker(R, 5, n => n.nodeType === 1 && (MUETS.test(n.nodeName) || n.getAttribute('translate') === 'no' || n.classList.contains('moi')) ? 2 : 1); for (let n = W.nextNode(); n; n = W.nextNode()) n.nodeType === 3 ? mot(n) : attributs(n); }
export const francais = e => { let s = ''; const W = document.createTreeWalker(e, 4); for (let n = W.nextNode(); n; n = W.nextNode()) s += SRC.get(n) ?? n.data; return s; }; // le texte d'origine d'un élément
let branche = false; function brancher() { // les portes par où passent tous les textes ; posées une seule fois, et seulement hors du français
  if (branche) return; branche = true; const porte = (P, nom, f) => { const d = Object.getOwnPropertyDescriptor(P, nom); Object.defineProperty(P, nom, { ...d, set(v) { f(this, v, d.set); } }); };
  porte(Node.prototype, 'textContent', (e, v, pose) => { if (!D || e.nodeType !== 1 || v === '' || v == null || libre(e)) return pose.call(e, v); const s = String(v), r = local(s, e); pose.call(e, r); if (r !== s) SRC.set(e.firstChild, s); });
  porte(Element.prototype, 'innerHTML', (e, v, pose) => { pose.call(e, v); if (D && e.nodeName !== 'TEMPLATE') visite(e); });
  porte(Element.prototype, 'outerHTML', (e, v, pose) => { const p = e.parentElement; pose.call(e, v); if (D && p) visite(p); });
  const ins = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (o, h) { ins.call(this, o, h); if (D) visite(/^(beforebegin|afterend)$/i.test(o) && this.parentElement || this); };
  poseAttr = Element.prototype.setAttribute; Element.prototype.setAttribute = function (a, v) { if (D && typeof v === 'string' && a !== 'data-t' && PROP.includes(a) && !libre(this)) { const r = local(v, this); noter(this, a, v, r); v = r; } return poseAttr.call(this, a, v); };
  for (const [P, a] of [[HTMLElement.prototype, 'title'], [HTMLInputElement.prototype, 'placeholder'], [HTMLImageElement.prototype, 'alt']]) porte(P, a, (e, v, pose) => { if (!D || !v || libre(e)) return pose.call(e, v); const s = String(v), r = local(s, e); noter(e, a, s, r); pose.call(e, r); });
  for (const nom of ['fillText', 'strokeText', 'measureText']) { const f = CanvasRenderingContext2D.prototype[nom]; CanvasRenderingContext2D.prototype[nom] = function (s, ...a) { return f.call(this, T(s), ...a); }; }
}

// ───────── choisir
const page = typeof document !== 'undefined', titre0 = page ? document.title : ''; let tour = 0; // sans page (essais lancés dans Node) : le français, et rien d'autre
async function poser(l) { const n = ++tour, m = l === 'fr' ? null : await CHARGE[l](); if (n !== tour) return; code = l; mod = m; D = m && makeMoteur(m.default, l); if (D) brancher();
  const h = document.documentElement; h.lang = l; document.title = T(titre0); visite(document.body); marquer(); h.classList.remove('tr'); }
export async function changer(l) { // au milieu d'une partie, rien n'est rechargé : la ville continue
  if (l === code || !PARLER[l]) return; garde(CLE, l); try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); history.replaceState(history.state, '', u); } } catch { }
  try { await poser(l); } catch (e) { return console.error('langue', l, e.message); } for (const f of suites) try { f(l); } catch (e) { console.error('langue', e.message); } }
// Les quatre boutons, chacun dans sa langue : écran titre, Réglages, visite. Souris, doigt, clavier et manette passent tous par un clic.
export const rangee = () => LANGUES.map(([c, n]) => `<button type="button" data-lang="${c}" lang="${c}" translate="no" class="${c === code ? 'on' : ''}" aria-pressed="${c === code}">${n}</button>`).join('');
const marquer = () => { for (const b of document.querySelectorAll('[data-lang]')) { const v = b.dataset.lang === code; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } };
if (page) { document.addEventListener('click', e => { const b = e.target.closest?.('button[data-lang]'); if (b) changer(b.dataset.lang); }); for (const e of document.querySelectorAll('.langs')) e.innerHTML = rangee(); }

// ───────── dialogues : ce que le dictionnaire apporte en plus des textes
export const intention = s => mod?.intentions.find(([, r]) => r.test(s))?.[0]; // de quoi parle le joueur
export const demande = s => mod?.demandes.find(([, r]) => r.test(s))?.[0]; // les deux demandes qui ont un effet : une course, un restaurant
export const nano = () => mod?.nano; // consignes de Gemini Nano, dans la langue
if (page && PARLER[self.LANGUE] && self.LANGUE !== 'fr') await poser(self.LANGUE).catch(e => { console.error('langue', e.message); document.documentElement.classList.remove('tr'); });
if (page) self.langues = { T, changer, langue, francais, get moteur() { return D; } }; // pour les essais
