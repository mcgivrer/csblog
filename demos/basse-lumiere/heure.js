// Basse-Lumière : choisir l'heure de la journée au curseur, dans « Ciel et climat » et sur l'écran titre.
// La ville n'est pas téléportée : la lumière suit le curseur, puis la simulation vit, en accéléré, les heures qui manquent.
// On ne revient pas en arrière : une heure déjà passée, c'est celle de demain.
import { SPM } from './sim.js';
import { sunDir } from './climate.js';
export const JOUR = 1440 * SPM, PRES = 3 * SPM; // une journée, et l'écart en dessous duquel on y est déjà (en secondes de simulation)
const deux = v => String(v).padStart(2, '0'), mod = (a, b) => (a % b + b) % b;
export const hm = m => `${deux(Math.floor(mod(m, 1440) / 60))}:${deux(Math.floor(mod(m, 1440) % 60))}`;
export const minute = t => mod(t / SPM, 1440); // l'heure qu'il est, en minutes depuis minuit
export function cible(t, m) { const d = mod(m * SPM - t, JOUR); return d < PRES || d > JOUR - PRES ? t : t + d; } // l'instant où il sera m
export const allure = d => Math.max(60, Math.min(120, d / 16)); // ce que l'on demande : une journée en 24 s. L'ordinateur fait ce qu'il peut, souvent deux à quatre fois moins
export function duree(d) { const m = Math.round(d / SPM), h = Math.floor(m / 60); return h ? m % 60 ? `${h} h ${deux(m % 60)}` : `${h} h` : `${m} min`; }
// Le fond du curseur : les couleurs du ciel de ce jour-là, à cette latitude, de minuit à minuit (hauteur du soleil en degrés)
const TEINTES = [[-14, [8, 13, 30]], [-8, [24, 34, 78]], [-3, [112, 66, 110]], [0, [226, 118, 74]], [5, [246, 190, 112]], [14, [138, 184, 214]], [35, [92, 158, 212]]];
export function teinte(e) { let i = 0; while (i < TEINTES.length - 2 && e > TEINTES[i + 1][0]) i++; const [a, A] = TEINTES[i], [b, B] = TEINTES[i + 1], k = Math.max(0, Math.min(1, (e - a) / (b - a))); return A.map((v, j) => Math.round(v + (B[j] - v) * k)); }
export function bande(lat, doy, n = 72) { const L = []; for (let i = 0; i <= n; i++) L.push(`rgb(${teinte(Math.asin(Math.max(-1, Math.min(1, sunDir(lat, doy, i / n * 24)[1]))) * 57.296)}) ${(i / n * 100).toFixed(1)}%`); return `linear-gradient(to right,${L.join(',')})`; }
// Souris et doigt : on part au relâchement. Clavier et manette (« change » à chaque touche) : après un court silence.
function manie(r, saisit, lance) { let tenu = false, doigt = false, mise = 0; const dans = ms => { clearTimeout(mise); mise = setTimeout(lance, ms); }; r.onpointerdown = () => { tenu = doigt = true; clearTimeout(mise); }; r.onpointerup = r.onpointercancel = () => { tenu = false; dans(250); }; r.oninput = () => { saisit(+r.value); clearTimeout(mise); if (!tenu) { doigt = false; dans(900); } }; r.onchange = () => { tenu = false; dans(doigt ? 250 : 900); }; return () => clearTimeout(mise); }
const curseur = (id, v) => `<div class="jr"><i hidden></i><input id="${id}" type="range" min="0" max="1435" step="5" value="${v}" aria-label="Heure de la journée"></div>`;

const ecrit = (e, s) => { if (e.dit !== s) e.textContent = e.dit = s; }; // l'élément retient le français : son texte, lui, peut être traduit

// o : t() l'instant de la simulation, ciel() { lat, doy }, regarde(heure ou null) la lumière montrée, avance(instant), arrete(), empeche() la raison de refuser, livrer() l'échéance d'un colis
export function makeHeure(o) {
  let el = null, r = null, vise = null, enRoute = false, oublie = () => { }, fond = ''; const q = s => el?.querySelector(s);
  const lache = () => { oublie(); vise = null; enRoute = false; o.regarde(null); };
  function choisit(m) { if (o.empeche()) return; if (enRoute) { enRoute = false; o.arrete(); } vise = m; o.regarde(m / 60); maj(); }
  function lance() { oublie(); if (vise === null || enRoute) return; const t = o.t(), c = cible(t, vise); if (c === t || o.empeche()) { lache(); return maj(); } enRoute = true; o.avance(c, allure(c - t)); r?.blur(); maj(); }
  function maj() {
    if (!r?.isConnected) return; const t = o.t(), non = o.empeche(), m = vise ?? minute(t), c = cible(t, m), d = c - t, { lat, doy } = o.ciel(), f = `${lat.toFixed(1)}/${Math.round(doy)}`;
    if (f !== fond) { fond = f; r.parentNode.style.setProperty('--ciel', bande(lat, doy)); }
    r.disabled = !!non && !enRoute; if (vise === null && document.activeElement !== r) r.value = m; ecrit(q('output'), hm(m)); r.setAttribute('aria-valuetext', hm(m));
    const n = q('.jr i'); n.hidden = vise === null; n.style.setProperty('--n', (minute(t) / 1435).toFixed(4));
    const demain = Math.floor(c / JOUR) > Math.floor(t / JOUR), tard = vise !== null && o.livrer() && c > o.livrer(), T = enRoute ? `En route : il est ${hm(minute(t))} dans la ville.` : non ? non : vise === null || !d ? 'Déplacez le curseur : la ville vit jusqu\'à l\'heure choisie.' : demain ? `Demain, dans ${duree(d)} : on ne revient pas en arrière.` : `Aujourd'hui, dans ${duree(d)}.`;
    ecrit(q('.hl i'), T); ecrit(q('.hl b'), tard ? 'Votre livraison sera en retard.' : ''); q('.hs').hidden = !enRoute;
  }
  return {
    html: (boutons = '') => `<h3>Heure de la journée</h3><div class="hj"><p class="hl"><output></output><span role="status"><i></i> <b></b></span></p>${curseur('hr', 0)}<p class="jh" aria-hidden="true"><b>0 h</b><b>6 h</b><b>12 h</b><b>18 h</b><b>24 h</b></p><div class="row" id="kt">${boutons}<button class="hs" hidden>Arrêter ici</button></div></div>`,
    branche(p) { // le panneau vient d'être écrit
      el = p.querySelector('.hj'); r = q('#hr'); fond = ''; oublie(); oublie = manie(r, choisit, lance);
      q('.hs').onclick = () => { o.arrete(); lache(); maj(); }; if (vise !== null) r.value = vise; maj();
    },
    maj, va(m) { if (o.empeche()) return; vise = Math.round(m) % 1440; if (r) r.value = vise; o.regarde(vise / 60); lance(); },
    frame(roule) { if (enRoute && !roule) { lache(); maj(); } }, lache, get enRoute() { return enRoute; }, get vise() { return vise; },
  };
}

// Sur l'écran titre, la partie commence à l'heure choisie : la journée est simulée de nouveau, de midi à cette heure
export function heureTitre(apres, v, { ciel, regarde, depart, prete }) {
  apres.style.marginBottom = '8px'; apres.insertAdjacentHTML('afterend', `<div class="row" id="heures"><span>Heure</span>${curseur('hd', v)}<output>${hm(v)}</output></div>`); const L = apres.nextElementSibling, r = L.querySelector('input'), e = L.querySelector('output'); let attend = false, fond = '';
  const oublie = manie(r, v => { e.textContent = hm(v); r.setAttribute('aria-valuetext', hm(v)); regarde(v / 60); touche = true; }, () => { oublie(); if (!touche) return; touche = false; attend = true; depart(+r.value); }); let touche = false;
  return { get v() { return +r.value; }, get enMain() { return touche; }, maj() { const { lat, doy } = ciel(), f = `${lat.toFixed(1)}/${Math.round(doy)}`; if (f !== fond) { fond = f; r.parentNode.style.setProperty('--ciel', bande(lat, doy)); } if (attend && prete(+r.value)) { attend = false; regarde(null); } }, oublie() { oublie(); attend = touche = false; } };
}
