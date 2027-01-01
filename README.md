# csblog — blog et portfolio de McGivrer

Site statique personnel de Frédéric Delorme (McGivrer) : une page d'accueil en plusieurs variantes graphiques, et une série de démos interactives en HTML autonome (3D, raycasting ASCII, visualisation de données, simulateur spatial…).

Aucune installation : pas de gestionnaire de paquets, pas de compilation à la racine.

## Aperçu en local

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Pages d'accueil

| Fichier | Contenu |
|---|---|
| `index.html` | Page d'accueil courante, dont les news (bloc généré, voir plus bas) ; sa section « Latest updates » renvoie vers les démos, dont celles de `stt/` |
| `index-1998.html` | Variante rétro, style 1998 |
| `index-cyberspace.html` | Variante « cyberspace », présentée comme un flux |

## News et archives

La section « Latest updates » de `index.html` affiche les **4 news les plus récentes en cartes** et les autres **en liste** ; la date de publication est un tag, suivi des tags de thème et de langage (cliquables : ils ouvrent les archives filtrées). Les **archives** sont sur `archives/` ([`archives/index.html`](./archives/index.html), une page par mois `archives/AAAA-MM.html`) : zone de recherche, filtre par un ou plusieurs tags (cumulatifs : la news doit porter tous les tags choisis), liens profonds `?q=…&tag=…`.

Tout vient d'un **index JSON statique**, [`archives/news.json`](./archives/news.json) : `tags` (thèmes et langages avec leur libellé) et `news` (id, date, titre, url, texte HTML, vignette `img` ou `svg`, image large optionnelle `image`, `themes`, `langages`). Les pages d'archives le chargent par `fetch` et gardent une copie intégrée pour s'ouvrir aussi hors serveur.

**Ajouter une news** : ajouter son objet en tête de `archives/news.json` (avec des tags déclarés dans `tags`), puis lancer `python3 tools/news.py` : il régénère `index.html` (entre `NEWS:START` et `NEWS:END`, ne pas y toucher à la main), `archives/index.html` et les pages mensuelles. `python3 tools/news.py --check` vérifie que tout est à jour. Seule la bibliothèque standard de Python est nécessaire.

## Démos

Chaque démo est un fichier HTML unique, sauf indication contraire. Les bibliothèques externes (Three.js, polices) sont chargées depuis un CDN au premier chargement.

| Démo | Contenu |
|---|---|
| `demos/3d-city.html` | Ville en vraie 3D façon GTA (Three.js) |
| `demos/ascii-city.html` | Ville façon GTA en raycasting ASCII haute définition |
| `demos/cyberdeck.html` | Interface « cyberdeck » (captures dans `demos/img/`) |
| [`demos/basse-lumiere/`](./demos/basse-lumiere/LISEZMOI.txt) | *Basse-Lumière* v0.44.1 : jeu de ville simulée (`jeu.html`) et sa visite animée (`visite.html`), chacun installable et jouable hors ligne, en français, anglais, allemand et espagnol ; quatre tailles de ville, cinq ambiances, quatre styles de bâtiments, sur les planètes de *Space Travel & Transport* ; three.js, polices et sons inclus, documentation en PDF dans `docs/`. Licence CC BY-NC 4.0 (`credits.html`). Dossier généré par `outils/blog/` du dépôt [mcgivrer/basse-lumiere](https://github.com/mcgivrer/basse-lumiere), ne pas le modifier ici |
| `demos/oceans-data.html` | Circulation océanique : courants, température, vent (variantes `_2` et `_3`) |
| [`demos/space-travel/`](./demos/space-travel/README.md) | Simulateur de vol spatial procédural *Space Travel & Transport*, démo cinématique *Observation des étoiles*, et [présentation à fond cinématique](./demos/space-travel/presentation/README.md) ([en ligne](https://mcgivrer.github.io/csblog/demos/space-travel/presentation/)). Seul projet doté d'un vrai build (voir son `CLAUDE.md`) |
| [`stt/`](./stt/index.html) | *Space Travel & Transport* en ligne, versions à jour : *Observation des étoiles*, la présentation, *Véhicules cyber*, *Basse-Lumière, vol libre* et *Univers Editor* (voir plus bas). Remplace la copie ancienne de `demos/space-travel/` pour ces deux pages |
| `demos/skill-charte-graphique-mcgivrer/` | Charte graphique McGivrer : guide HTML, Markdown, PDF, DOCX et gabarits |

## Space Travel & Transport en ligne (`stt/`)

Cinq pages générées, copiées depuis le dépôt du jeu [mcgivrer/stt](https://github.com/mcgivrer/stt) : **ne pas les modifier ici**, elles sont remplacées à chaque publication. Elles sont servies par GitHub Pages à `https://mcgivrer.github.io/csblog/stt/`.

**Chaque démo est une application installable** (PWA) : ouverte dans Chrome, Edge ou Safari, elle s'installe comme une appli (icône du jeu, sa propre fenêtre), et une fois ouverte elle se rouvre sans réseau. Chaque page porte un bloc `<!--@PWA@-->` dans son en-tête qui lie **son** manifeste (`stt/<page>.webmanifest`, portée : la page elle-même, puisque les cinq démos partagent ce dossier) et enregistre le service worker `stt/sw.js` (portée `stt/` : réseau d'abord, chaque page ouverte gardée pour le hors-ligne). La page d'accueil l'annonce dans le bandeau de chaque vignette et dans sa section « Installer une démo ».

| Fichier | Contenu | Origine dans `mcgivrer/stt` |
|---|---|---|
| `stt/index.html` | Page d'accueil des cinq démos et de la visite de *Basse-Lumière* (un lien vers `demos/basse-lumiere/visite.html`, sa version est à tenir à jour ici), écrite pour le blog avec le **design du lanceur du jeu** (`apps/lanceur/` de `mcgivrer/stt`, sans le jeu lui-même) : fenêtres à coins ambre, détail au survol, fond d'étoiles animé, thème clair / sombre / système, langues FR / EN / ES / DE (`?lang=`, choix gardé dans le navigateur, sinon langue du navigateur) | — |
| `stt/game/index.html` | *Space Travel & Transport* v2.49.0, **le jeu en version alpha** (≈ 13 Mo, autonome) ; aucune page du blog n'y renvoie, seule la première vignette de `stt/` l'ouvre, avec l'avertissement « cette version ne représente en rien la version définitive du jeu » ; `noindex`, non installable (lignes PWA du jeu retirées) | `sources/target/space-travel.min.html` |
| `stt/observation-des-etoiles.html` | *Observation des étoiles* v8.13.0, caméra automatique dans l'univers du jeu, plongées vers la ville de Basse-Lumière : lumière des planètes, géantes gazeuses animées, trous noirs, comètes, mode vitrine, planètes en 3D sur la carte (≈ 12,4 Mo, autonome) | `demos/observation-des-etoiles/observation-des-etoiles-v8.12.min.html` |
| `stt/presentation.html` | Présentation du jeu v1.6.1, 35 diapositives, fond cinématique temps réel, descente vers la ville de Basse-Lumière (≈ 11 Mo) | `demos/presentation/dist/presentation.min.html` |
| `stt/cyber-cars.html` | *Véhicules cyber* v2.1.1 : les trente véhicules de Basse-Lumière, leur équipage, et la vraie ville pour les conduire (≈ 0,6 Mo ; le garage et la ville sont lus dans `stt/lanceur/shared/ville/`, ≈ 25 Mo) | `demos/cyber-cars/cyber-cars.html` |
| `stt/inc-demo.html` | *Basse-Lumière, vol libre* v2.1.1 : on vole entre les tours au clavier, à la souris, au doigt ou à la manette (≈ 0,6 Mo) | `demos/inc-demo/demo-net-city.html` |
| `stt/univers-editor.html` | *Univers Editor* v1.5.1 : on compose une scène spatiale en reliant des nodes (univers, étoile, planète, vaisseaux, mouvements, caméras, look) et on la voit aussitôt en 3D ; flottes (générateur, formations), trafic entre deux corps, incidents et combats repris du jeu, surbrillance de l'objet du node sélectionné ; ligne de temps, signaux, aiguillage des caméras avec fondus, saut quantique, modèles « Escale », « Convoi attaqué » et « Trafic » ; caméra automatique ou pilotée à la souris, au toucher ou à la manette ; aide de chaque node, aide complète illustrée et guide de découverte ; zone expérimentale « Décrire la scène » (modèle intégré du navigateur, Chrome de bureau) (≈ 2,9 Mo, autonome) | `demos/univers-editor/univers-editor.html` |
| `stt/img/` | Vignettes du blog (`ode.png`, `presentation.png`, `cyber-cars.png`, `vol-libre.png`, `univers-editor.png`) et previews 640×360 de `stt/index.html` (`preview-*.webp` ; `preview-visite.webp` vient de `articles/visite-basse-lumiere/img/vies.webp`) | `apps/lanceur/img/ode-96.png`, `presentation-96.png`, `cyber-96.png`, `vol-libre-96.png`, `univers-editor-96.png` ; `ode.webp`, `presentation.webp`, `cyber.webp`, `vol-libre.webp`, `univers-editor.webp` |
| `stt/*.webmanifest`, `stt/sw.js`, `stt/img/icones/` | Manifestes des cinq démos, service worker du blog, icônes du jeu (SVG, 180, 192, 512 et variantes « maskable ») | écrits par `tools/pwa/csblog.py` (`tools/pwa/demos.json`, `csblog-sw.js`, `docs/logo/`) |
| `stt/polices/` | JetBrains Mono et Barlow Condensed (licence OFL, textes fournis) et logos `stt/img/stt-logo-horizontal-*.svg` de la page d'accueil | `apps/lanceur/polices/`, `docs/logo/` |

**La ville commune.** *Observation des étoiles*, la présentation et le vol libre montrent la ville de Basse-Lumière dans un cadre : elles vont chercher `stt/lanceur/shared/ville/ville.html` (14 Mo, une seule copie, posée par `csblog_lanceur.py`, à lancer avant `csblog.py`). Sans ce fichier, les deux premières restent dans l'espace et le vol libre ne s'ouvre pas.

Les autres pages sont autonomes : seules les polices Google Fonts viennent d'un CDN. Elles demandent un navigateur récent avec WebGL 2.

**Mettre à jour** : dans une copie de `mcgivrer/stt` (branche `main` à jour), reconstruire ce qui change (`python3 build/build.py` dans `demos/presentation/`, snapshot publié d'ODE dans `demos/observation-des-etoiles/`), puis `python3 tools/pwa/csblog.py <chemin de csblog>` : il copie les cinq pages sous leur nom du tableau en leur donnant le bloc PWA du blog, et réécrit manifestes, service worker et icônes (`--liste` montre seulement ce qu'il copierait). Vérifier avec `python3 tools/pwa/tests/demos_pwa_test.py --csblog <chemin de csblog>` (installabilité de chaque page servie en http), ouvrir chaque page pour vérifier qu'elle démarre, puis publier. Changer `VERSION` dans `tools/pwa/csblog-sw.js` n'est utile que pour vider les copies gardées. Pour une nouvelle version d'ODE, de Véhicules cyber, de la démo en vol libre ou d'Univers Editor (`demos/inc-demo/releases/`), mettre à jour le numéro dans ce tableau (`demos/cyber-cars/` : `npm ci && npm run build` produit le fichier).

## Structure

```
index*.html                  pages d'accueil
demos/                       démos autonomes
articles/                    articles de fond, une page par dossier ; version anglaise dans en/
archives/                    index des news (news.json) et archives mensuelles générées
tools/news.py                générateur des archives et du bloc de news de l'accueil
stt/                         Space Travel & Transport en ligne (pages générées, voir ci-dessus)
images/                      images des pages d'accueil
spec-space_travel_and_transport-2.6.md   ancienne spécification du simulateur spatial
```

`demos/space-travel/` est une copie plus ancienne du projet (par exemple *Observation des étoiles* jusqu'à la v7.19.2). La documentation à jour et le code du jeu sont dans [mcgivrer/stt](https://github.com/mcgivrer/stt) ; `demos/space-travel/docs/` reste la documentation de cette copie.

## Auteur

© Frédéric Delorme — [McGivrer](https://github.com/mcgivrer)
