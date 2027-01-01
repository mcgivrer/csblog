/* Service worker de STT — lanceur installable et produits hors ligne (apps/lanceur/README.md).
   Il est à la racine du dépôt pour que sa portée couvre tous les produits : /stt/ sur GitHub Pages, / en local
   (python3 -m http.server à la racine). Le lanceur et le jeu l'enregistrent ; il n'intervient que sur :
   - la coquille du lanceur (STT_COQUILLE et vignettes) : gardée à l'installation, servie réseau d'abord ;
   - les pages des produits (STT_PRODUITS) : réseau d'abord, cache si le réseau manque ou tarde (4 s) ; chaque page
     ouverte est gardée, sans ses paramètres d'URL, avec au plus une autre page du même produit que sa page d'entrée ;
   - leurs annexes (la ville commune, montrée dans un cadre) : comme les pages, une seule copie pour tous les produits ;
   - three.js sur jsDelivr et les polices Google : cache d'abord (adresses versionnées ou stables).
   Tout le reste (documents, éditeur, sous-ressources des produits) passe sans intervention. */
importScripts('apps/lanceur/produits.js');

const VERSION = self.STT_LANCEUR_VERSION;                                        // apps/lanceur/produits.js, seule source : le lanceur l'affiche aussi
const COQUILLE = 'stt-lanceur-' + VERSION;
const { produits: PRODUITS, ressources: RESSOURCES } = self.STT_CACHES;
const BASE = new URL('./', self.location).href;                                  // racine du dépôt, avec « / » final
const FICHIERS = self.STT_COQUILLE.concat(self.STT_PRODUITS.map(p => 'apps/lanceur/' + p.image));
const DANS_COQUILLE = new Set(FICHIERS.concat(['apps/lanceur/index.html']));
const DELAI_RESEAU = 4000;
const ANNEXES = new Set(self.STT_PRODUITS.flatMap(p => p.annexes || []));
const externe = u => (u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/three@'))
  || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(COQUILLE)
    .then(c => c.addAll(FICHIERS.map(f => new Request(BASE + f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith('stt-lanceur-') && n !== COQUILLE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (externe(url)) e.respondWith(cacheDabord(req));
    return;
  }
  if (!url.href.startsWith(BASE)) return;
  const chemin = decodeURI(url.pathname).slice(decodeURI(new URL(BASE).pathname).length);
  if (DANS_COQUILLE.has(chemin)) {
    const cle = BASE + (chemin === 'apps/lanceur/index.html' ? 'apps/lanceur/' : chemin);
    e.respondWith(reseauDabord(e, COQUILLE, cle, null, req.mode === 'navigate' ? 'apps/lanceur/' : null));
    return;
  }
  if (req.mode !== 'navigate') return;
  if (ANNEXES.has(chemin)) { e.respondWith(reseauDabord(e, PRODUITS, BASE + chemin)); return; }
  const p = self.STT_PRODUITS.find(x => x.prefixe && chemin.startsWith(x.prefixe));      // sans préfixe : page hors du dépôt
  if (p) e.respondWith(reseauDabord(e, PRODUITS, BASE + chemin, cache => ranger(cache, p, BASE + chemin), null, p));
});

const attendre = ms => new Promise(r => setTimeout(r, ms));

/* Réseau d'abord : la réponse fraîche remplace la copie gardée ; sans réseau (ou au-delà de DELAI_RESEAU quand une
   copie existe), la copie est servie, et la réponse du réseau, si elle arrive, met le cache à jour en arrière-plan. */
async function reseauDabord(e, nomCache, cle, apres, repli, produit) {
  const cache = await caches.open(nomCache);
  const garde = await cache.match(cle, { ignoreSearch: true });
  const reseau = fetch(e.request).then(async rep => {
    if (rep.ok && rep.type === 'basic') {
      await cache.put(cle, rep.clone());
      if (apres) await apres(cache);
    }
    return rep;
  });
  e.waitUntil(reseau.catch(() => null));
  const secours = async () => garde || (repli && await cache.match(BASE + repli)) || pageHorsLigne(produit);
  if (!garde) return reseau.catch(secours);
  return Promise.race([reseau.catch(secours), attendre(DELAI_RESEAU).then(secours)]);
}

/* Un produit garde sa page d'entrée et une seule autre page (la cible de sa redirection, ou la dernière ouverte) :
   une nouvelle version de l'ODE remplace l'ancienne au lieu de s'y ajouter. */
async function ranger(cache, p, cle) {
  const entree = BASE + p.entree;
  for (const req of await cache.keys()) {
    const u = req.url.split('?')[0];
    if (u.startsWith(BASE + p.prefixe) && u !== cle && u !== entree) await cache.delete(req);
  }
}

async function cacheDabord(req) {
  const cache = await caches.open(RESSOURCES);
  const garde = await cache.match(req, { ignoreVary: true });
  if (garde) return garde;
  const rep = await fetch(req);
  if (rep.ok || rep.type === 'opaque') await cache.put(req, rep.clone());
  return rep;
}

function pageHorsLigne(p) {
  const nom = p ? p.nom.replace(/&/g, '&amp;') : 'Cette page';
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hors ligne — STT</title><meta name="theme-color" content="#0b1220"><style>
html,body{margin:0;height:100%;background:#0b1220;color:#e8edf5;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:34rem;margin:0 auto;padding:18vh 1.5rem 2rem}h1{font-size:1.5rem;line-height:1.2;margin:0 0 .75rem}
p{color:#9aa9c7;margin:0 0 1.5rem}a{color:#0b1220;background:#ffb454;padding:.6rem 1.1rem;border-radius:.4rem;text-decoration:none;font-weight:600}
a:focus-visible{outline:2px solid #5eead4;outline-offset:3px}</style></head><body><main>
<h1>« ${nom} » n’est pas disponible hors ligne sur cet appareil</h1>
<p>Vous êtes hors ligne. Reconnectez-vous pour l’ouvrir, ou, la prochaine fois, utilisez « Garder hors ligne » dans le lanceur.</p>
<a href="${BASE}apps/lanceur/">Revenir au lanceur</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
