// Calepinage d'étagère — service worker : démarrage instantané et fonctionnement hors ligne.
// Incrémenter VERSION à chaque publication : l'application propose alors « Mettre à jour ».
const VERSION = 'etagere-2026-11-30-6';
const SHELL = ['index.html', 'manifest.webmanifest', 'lib/three.min.js', 'lib/jspdf.umd.min.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/etagere-icon.svg',
  'fonts/Inter-400.woff2', 'fonts/Inter-600.woff2', 'fonts/SpaceGrotesk-500.woff2', 'fonts/SpaceGrotesk-700.woff2',
  'aide/index.html',
  'aide/img/01-nouveau-projet.webp',
  'aide/img/02-projets.webp',
  'aide/img/03-piece.webp',
  'aide/img/04-modeles.webp',
  'aide/img/05-editeur.webp',
  'aide/img/06-panneau-tiroirs.webp',
  'aide/img/07-tiroirs-ouverts.webp',
  'aide/img/08-panneau-portes.webp',
  'aide/img/09-portes-encastrees.webp',
  'aide/img/10-amenager.webp',
  'aide/img/11-bibliotheque.webp',
  'aide/img/12-zones-ouverture.webp',
  'aide/img/13-rendu.webp',
  'aide/img/14-plans-de-coupe.webp',
  'aide/img/15-pieces.webp',
  'aide/img/16-percages.webp',
  'aide/img/17-menu.webp',
  'aide/img/18-palette.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('etagere-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    const sub = new URL(req.url).pathname.indexOf('/aide/') >= 0;
    e.respondWith(caches.open(VERSION).then(c => c.match(sub ? 'aide/index.html' : 'index.html')).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
