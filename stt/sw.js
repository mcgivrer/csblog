/* Service worker des démos Space Travel & Transport du blog (csblog, dossier stt/) — copié par tools/pwa/csblog.py du dépôt
   mcgivrer/stt : ne pas le modifier dans le blog. Portée : stt/ (les démos, leur page d'accueil, images et polices).
   Réseau d'abord : la réponse fraîche remplace la copie gardée ; sans réseau, ou si le réseau tarde plus de 4 s alors qu'une
   copie existe, la copie est servie. Chaque démo ouverte une fois est donc gardée (sans ses paramètres d'URL) et se rouvre
   hors ligne, installée ou non : ses pages sont autonomes (tout est dans le fichier). Rien d'autre n'est intercepté. */
const VERSION = '1';
const CACHE = 'csblog-stt-' + VERSION;
const BASE = new URL('./', self.location).href;
const DELAI_RESEAU = 4000;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith('csblog-stt-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE)) return;
  e.respondWith(reseauDabord(e, url.origin + url.pathname, req.mode === 'navigate'));
});

const attendre = ms => new Promise(r => setTimeout(r, ms));

async function reseauDabord(e, cle, page) {
  const cache = await caches.open(CACHE);
  const garde = await cache.match(cle, { ignoreSearch: true });
  const reseau = fetch(e.request).then(async rep => {
    if (rep.ok && rep.type === 'basic') await cache.put(cle, rep.clone());
    return rep;
  });
  e.waitUntil(reseau.catch(() => null));
  const secours = async () => garde || (page ? horsLigne() : Response.error());
  if (!garde) return reseau.catch(secours);
  return Promise.race([reseau.catch(secours), attendre(DELAI_RESEAU).then(secours)]);
}

function horsLigne() {
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hors ligne — Space Travel &amp; Transport</title><meta name="theme-color" content="#0b1220"><style>
html,body{margin:0;height:100%;background:#0b1220;color:#e8edf5;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:34rem;margin:0 auto;padding:18vh 1.5rem 2rem}h1{font-size:1.5rem;line-height:1.2;margin:0 0 .75rem}
p{color:#a9b6d0;margin:0 0 1.5rem}a{color:#0b1220;background:#ffb454;padding:.6rem 1.1rem;text-decoration:none;font-weight:600}
a:focus-visible{outline:2px solid #5eead4;outline-offset:3px}</style></head><body><main>
<h1>Cette page n’est pas encore sur cet appareil</h1>
<p>Vous êtes hors ligne. Une démo se garde la première fois qu’on l’ouvre avec le réseau ; reconnectez-vous pour l’ouvrir.</p>
<a href="${BASE}">Les démos</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
