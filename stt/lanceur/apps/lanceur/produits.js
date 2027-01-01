/* Lanceur STT — catalogue commun à la page (apps/lanceur/index.html) et au service worker (sw.js, importScripts).
   Les chemins sont relatifs à la racine du dépôt, qui est la portée du service worker (/stt/ sur GitHub Pages).
   - entree  : page ouverte par le lanceur (une page d'entrée courte qui redirige, comme celle de l'ODE, est suivie :
               sa cible est gardée avec elle) ;
   - prefixe : pages du produit que le service worker garde quand on les ouvre (la page d'entrée et la dernière autre) ;
   - une page qui vit ailleurs que dans ce dépôt (la visite de Basse-Lumière, sur le blog) a une adresse complète pour
     « entree » et pas de « prefixe » : le lanceur l'ouvre, sans rien garder d'elle ni proposer « Garder hors ligne » ;
   - annexes : fichiers que la page va chercher en plus d'elle-même (la ville commune, shared/ville/ville.html, et son
               garage, montrés dans un cadre) : gardés hors ligne avec le produit, publiés avec lui ;
   - image   : vignette, relative à apps/lanceur/ (tools/pwa/images.py) ;
   - cadre   : ce qui reste en vue quand la vignette est recadrée (object-position) ; au centre sinon.
   - infos   : faits courts du panneau de la galerie (version, commandes…) : à tenir à jour aux livraisons, comme le README.
   Ajouter un produit : une entrée ici, sa vignette dans tools/pwa/images.py (VIGNETTES), un raccourci au besoin
   dans manifest.webmanifest. Le premier produit est le jeu, mis en avant en tête du lanceur.
   STT_LANCEUR_VERSION est la version du lanceur : affichée sur son écran d'ouverture et en bas de la galerie, elle nomme
   aussi le cache de la coquille (sw.js). La changer quand STT_COQUILLE, une vignette ou le lanceur changent. */
self.STT_LANCEUR_VERSION = '1.4.4';
const VILLE_COMMUNE = ['shared/ville/ville.html'];
self.STT_PRODUITS = [
  { id: 'jeu', genre: 'jeu', nom: 'Space Travel & Transport',
    resume: 'Pilotez un cargo de port en port, dans un univers procédural à l’échelle réelle.',
    entree: 'sources/target/space-travel.min.html', prefixe: 'sources/target/', image: 'img/jeu.webp',
    infos: ['Version 2.48.0', 'Missions, flotte, station de la compagnie, incidents, trous noirs et technologies', 'Clavier, souris, manette ou écran tactile'] },
  { id: 'ode', genre: 'demo', nom: 'Observation des étoiles',
    resume: 'Un réalisateur automatique filme l’univers du jeu, sans fin et sans intervention.',
    entree: 'demos/observation-des-etoiles/', prefixe: 'demos/observation-des-etoiles/', annexes: VILLE_COMMUNE, image: 'img/ode.webp',
    infos: ['Version 8.13.0','Trous noirs, comètes, plongées vers les villes', 'Choix des plans : touche P'] },
  { id: 'presentation', genre: 'demo', nom: 'Voyage spatial, la présentation',
    resume: '35 diapositives sur un fond cinématique calculé en temps réel.',
    entree: 'demos/presentation/', prefixe: 'demos/presentation/', annexes: VILLE_COMMUNE, image: 'img/presentation.webp', cadre: '3% 50%',
    infos: ['Version 1.6.1, présente le jeu v2.44','Descente vers une ville, ses champs et son spaceport', 'Diapositive suivante : flèche droite'] },
  { id: 'vol-libre', genre: 'demo', nom: 'Basse-Lumière, vol libre',
    resume: 'Survolez la ville de Basse-Lumière, à toute heure et par tous les temps. Vous tenez la caméra.',
    entree: 'demos/inc-demo/demo-net-city.html', prefixe: 'demos/inc-demo/', annexes: VILLE_COMMUNE, image: 'img/vol-libre.webp',
    infos: ['Version 2.1.1', 'Six paysages, quatre tailles de ville, neige, pluie et brouillard', 'Clavier, souris, manette ou écran tactile ; photo : F8'] },
  { id: 'cyber', genre: 'demo', nom: 'Véhicules cyber',
    resume: 'Choisissez un véhicule de Basse-Lumière et son équipage, puis conduisez-le dans les rues, au milieu des habitants.',
    entree: 'demos/cyber-cars/cyber-cars.html', prefixe: 'demos/cyber-cars/', annexes: [...VILLE_COMMUNE, 'shared/ville/garage.html'], image: 'img/cyber.webp',
    infos: ['Version 2.1.1', 'Trente-deux véhicules, de la moto au char, avec leur équipage', 'Clavier, manette ou écran tactile ; photo : F8, vidéo : Maj + F8'] },
  { id: 'visite', genre: 'demo', nom: 'Visite de Basse-Lumière',
    resume: 'Une page à faire défiler et, derrière le texte, une ville où douze mille personnes vivent leur journée.',
    entree: 'https://mcgivrer.github.io/csblog/demos/basse-lumiere/visite.html', image: 'img/visite.webp', cadre: '84% 50%',
    infos: ['Version 0.43.0', 'Suivez un passant, choisissez l’heure', 'Au bout, on entre dans le jeu Basse-Lumière'] },
  { id: 'configurateur', genre: 'demo', nom: 'gen-planet, configurateur',
    resume: 'Réglez chaque paramètre d’une planète et visitez-la aussitôt.',
    entree: 'demos/planete-generator-demo/planete-generator-demo.html', prefixe: 'demos/planete-generator-demo/', annexes: VILLE_COMMUNE, image: 'img/configurateur.webp',
    infos: ['16 réglages, en français ou en anglais', 'Lien à partager pour retrouver la même planète'] },
  { id: 'univers-editor', genre: 'demo', nom: 'Univers Editor',
    resume: 'Composez une scène spatiale en reliant des nodes, et voyez-la aussitôt en 3D.',
    entree: 'demos/univers-editor/', prefixe: 'demos/univers-editor/', image: 'img/univers-editor.webp', cadre: '42% 84%',
    infos: ['Version 1.5.1', 'Nodes reliés, ligne de temps, flottes, combats ; description par des mots (expérimentale)', 'Fichier unique hors ligne, lien à partager'] },
  { id: 'ville', genre: 'appli', nom: 'Infinity Network City, première version',
    resume: 'La première ville de nuit, générée autour de la caméra, avec sa circulation et sa météo. Basse-Lumière a pris la suite.',
    entree: 'apps/infinity-network-city/dist/index.html', prefixe: 'apps/infinity-network-city/dist/', image: 'img/ville.webp',
    infos: ['Version 1.5.0, la dernière', 'Astroports, long-courriers du jeu et météo changeante', 'Réglages par fichier JSON'] },
  { id: 'gen-planet', genre: 'appli', nom: 'gen-planet',
    resume: 'Une planète vue d’orbite, la descente, puis sa surface : six types de mondes.',
    entree: 'apps/gen-planet/dist/index.html', prefixe: 'apps/gen-planet/dist/', annexes: VILLE_COMMUNE, image: 'img/gen-planet.webp', cadre: '12% 50%',
    infos: ['Version 1.3.1 · océan, continent, désert, glace, volcan, géante gazeuse', 'Désert complet (nuages, mirage, poussière) ; mers et lacs animés par le vent'] },
];

/* Fichiers du lanceur gardés dès l'installation du service worker (en plus des vignettes ci-dessus). */
self.STT_COQUILLE = [
  'apps/lanceur/', 'apps/lanceur/lanceur.css', 'apps/lanceur/lanceur.js', 'apps/lanceur/produits.js', 'apps/lanceur/fond.js',
  'apps/lanceur/manifest.webmanifest', 'apps/lanceur/langues.js',
  'apps/lanceur/img/jaquette-fr.webp', 'apps/lanceur/img/jaquette-en.webp', 'apps/lanceur/img/jaquette-es.webp', 'apps/lanceur/img/jaquette-de.webp',
  'apps/lanceur/polices/barlow-condensed-latin-600-normal.woff2', 'apps/lanceur/polices/barlow-condensed-latin-800-normal.woff2',
  'apps/lanceur/polices/jetbrains-mono-latin-400-normal.woff2', 'apps/lanceur/polices/jetbrains-mono-latin-700-normal.woff2',
  'docs/logo/stt-logo-horizontal-dark.svg', 'docs/logo/stt-logo-horizontal-light.svg', 'docs/logo/stt-emblem-dark.svg', 'docs/logo/stt-emblem-light.svg', 'docs/logo/pwa/stt-lanceur.svg',
  'docs/logo/pwa/stt-lanceur-32.png', 'docs/logo/pwa/stt-lanceur-180.png', 'docs/logo/pwa/stt-lanceur-192.png',
];

/* Noms des caches (la page garde un produit elle-même, le service worker le resert). */
self.STT_CACHES = { produits: 'stt-produits', ressources: 'stt-ressources' };
