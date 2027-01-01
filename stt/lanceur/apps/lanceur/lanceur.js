/* Lanceur STT — page : galerie des produits (produits.js), installation, produits gardés hors ligne.
   Le service worker (../../sw.js) garde aussi, de lui-même, chaque produit ouvert ; cette page sait en plus en
   télécharger un d'avance (« Garder hors ligne ») avec ses ressources externes (three.js, polices). */
(function () {
  'use strict';
  const PRODUITS = self.STT_PRODUITS, CACHES = self.STT_CACHES, LG = self.STT_LANGUES;
  const BASE = new URL('../../', location.href).href;            // racine du dépôt = portée du service worker
  const capture = new URLSearchParams(location.search).has('capture');   // tools/pwa/images.py captures
  const avecCache = 'caches' in self && 'serviceWorker' in navigator && isSecureContext;
  const tactile = matchMedia('(hover: none)').matches;
  const $ = id => document.getElementById(id);

  /* ── langue : les quatre du jeu (fr, en, es, de). Ordre de choix : ?lang=, puis le choix gardé dans ce navigateur, puis la
     langue du navigateur, puis le français. Les textes sont dans langues.js, ceux des produits dans produits.js (français)
     et langues.js (autres langues). ── */
  const CLE_LANGUE = 'stt.lanceur.langue';
  function langueInitiale() {
    const url = new URLSearchParams(location.search).get('lang');
    if (url && LG.ordre.includes(url)) return url;
    try { const g = localStorage.getItem(CLE_LANGUE); if (g && LG.ordre.includes(g)) return g; } catch (e) { /* stockage refusé */ }
    for (const l of navigator.languages || [navigator.language]) { const c = String(l).slice(0, 2).toLowerCase(); if (LG.ordre.includes(c)) return c; }
    return 'fr';
  }
  let langue = langueInitiale();
  const t = (cle, vars) => {
    let s = (LG.textes[langue] || {})[cle];
    if (s === undefined) s = LG.textes.fr[cle];
    if (s === undefined) return cle;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  };
  const texteProduit = p => { const tr = ((LG.produits || {})[p.id] || {})[langue] || {}; return { nom: tr.nom || p.nom, resume: tr.resume || p.resume, infos: tr.infos || p.infos || [] }; };
  const externe = p => !p.prefixe;   // page hors du dépôt (adresse complète) : ouverte telle quelle, rien n'est gardé ici
  const genre = g => t({ jeu: 'genreJeu', demo: 'genreDemo', appli: 'genreAppli' }[g]);
  let nombre = new Intl.NumberFormat(LG.locales[langue], { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const mo = octets => nombre.format(octets / 1048576) + ' ' + t('unite');
  const lignes = new Map();          // id -> { p, tuile, etat, ouvrir, bouton, barre, garde, taille, poids, occupe }

  document.querySelectorAll('[data-version]').forEach(e => { e.textContent = 'v' + self.STT_LANCEUR_VERSION; e.hidden = capture; });   // version du lanceur (produits.js)

  /* ── service worker ── */
  if (avecCache) navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE }).catch(() => {});

  /* ── galerie ── */
  const ORBITE = `<svg class="orbite" viewBox="0 0 1200 600" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs><linearGradient id="trainee" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb454" stop-opacity="0"/>
    <stop offset=".75" stop-color="#ffb454" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9a0"/></linearGradient></defs>
    <ellipse class="orbite-anneau" cx="700" cy="330" rx="540" ry="150" transform="rotate(-12 700 330)"/>
    <path class="orbite-trainee" pathLength="1" d="M 170 425 A 540 150 -12 0 1 1235 205"/></svg>`;
  function rendre() {
    const modele = $('modele-tuile'), galerie = $('galerie');
    PRODUITS.forEach((p, i) => {
      const li = modele.content.firstElementChild.cloneNode(true), vedette = i === 0;
      li.dataset.id = p.id;
      li.style.setProperty('--i', i);                  // rang d'apparition à l'ouverture animée
      if (vedette) {
        li.classList.add('tuile-vedette'); li.querySelector('.tuile-image').insertAdjacentHTML('afterend', ORBITE);
        const leg = li.querySelector('.tuile-legende'), logo = document.createElement('img'), texte = document.createElement('div');
        logo.className = 'tuile-logo'; logo.src = '../../docs/logo/stt-emblem-' + (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark') + '.svg'; logo.alt = ''; logo.width = 190; logo.height = 105;
        texte.append(...leg.childNodes);               // le logo du jeu à côté de son nom, qui tient sur une ligne
        leg.append(logo, texte);
      }
      const img = li.querySelector('.tuile-image');
      img.src = p.image;
      if (p.cadre) img.style.objectPosition = p.cadre;
      if (vedette) { img.loading = 'eager'; img.width = 1280; img.height = 720; }
      const panneau = li.querySelector('.panneau'), toucher = li.querySelector('.tuile-toucher');
      panneau.id = 'panneau-' + p.id;
      toucher.setAttribute('aria-controls', panneau.id);
      li.addEventListener('click', e => {      // appui sur l'image (le bouton couvrant, ou la tuile si le panneau est apparu sous le doigt)
        if (!panneau.contains(e.target)) ouvrirPanneau(li, !li.classList.contains('ouverte'));
      });
      const ouvrir = document.createElement('a');
      ouvrir.className = 'bouton ' + (vedette ? 'bouton-principal' : 'bouton-clair');
      ouvrir.href = new URL(p.entree, BASE).href;
      const bouton = document.createElement('button');
      bouton.type = 'button'; bouton.className = 'bouton bouton-discret'; bouton.hidden = !avecCache || externe(p);
      bouton.addEventListener('click', () => basculer(p.id));
      li.querySelector('.actions').append(ouvrir, bouton);
      galerie.append(li);
      lignes.set(p.id, { p, tuile: li, etat: li.querySelector('.etat'), ouvrir, bouton, barre: li.querySelector('.tuile-progression') });
      textesTuile(lignes.get(p.id));
    });
    document.addEventListener('click', e => {      // toucher hors d'une tuile ouverte : elle se referme
      for (const l of lignes.values()) if (l.tuile.classList.contains('ouverte') && !l.tuile.contains(e.target)) ouvrirPanneau(l.tuile, false);
    });
  }
  /* les textes d'une tuile, dans la langue courante (appelé à la création, puis à chaque changement de langue) */
  function textesTuile(l) {
    const p = l.p, tp = texteProduit(p), li = l.tuile, vedette = li.classList.contains('tuile-vedette'), g = genre(p.genre);
    li.querySelector('.tuile-genre').textContent = g; li.querySelector('.tuile-nom').textContent = tp.nom;
    li.querySelector('.panneau-genre').textContent = g; li.querySelector('.panneau-nom').textContent = tp.nom;
    li.querySelector('.panneau-resume').textContent = tp.resume;
    const infos = li.querySelector('.panneau-infos'); infos.replaceChildren();
    for (const f of tp.infos) { const e = document.createElement('li'); e.textContent = f; infos.append(e); }
    li.querySelector('.tuile-toucher').setAttribute('aria-label', t('infosSur', { nom: tp.nom }));
    l.ouvrir.textContent = t(vedette ? 'jouer' : 'ouvrir');
    l.ouvrir.setAttribute('aria-label', t(vedette ? 'jouerA' : 'ouvrirNom', { nom: tp.nom }));
  }
  function ouvrirPanneau(li, ouvert) {
    if (ouvert) for (const l of lignes.values()) if (l.tuile !== li) ouvrirPanneau(l.tuile, false);
    li.classList.toggle('ouverte', ouvert);
    li.querySelector('.tuile-toucher').setAttribute('aria-expanded', String(ouvert));
  }

  /* ── état de chaque produit : gardé (et sa taille) ou poids à télécharger ── */
  const sousPrefixe = (url, p) => url.split('?')[0].startsWith(BASE + p.prefixe);
  async function entreesGardees(p) {
    if (!avecCache || externe(p)) return [];
    const cache = await caches.open(CACHES.produits);
    return (await cache.keys()).filter(r => sousPrefixe(r.url, p));
  }
  const annexes = p => (p.annexes || []).map(f => BASE + f);          // fichiers communs à plusieurs produits : une seule copie
  async function tailleGardee(p) {
    const cache = await caches.open(CACHES.produits);
    let t = 0;
    for (const r of [...await entreesGardees(p), ...annexes(p)]) { const rep = await cache.match(r); if (rep) t += (await rep.blob()).size; }
    return t;
  }
  /* navigator.onLine peut se tromper (réseau qui ne répond pas, émulation) : un échec de requête vaut « hors ligne ». */
  let reseauMuet = false;
  const enLigne = () => navigator.onLine && !reseauMuet;
  function afficher(l) {
    if (externe(l.p)) { l.etat.textContent = t('seGardeSeule'); return; }      // son propre service worker la garde : « Ouvrir » reste actif sans réseau
    const reseau = enLigne();
    l.etat.classList.toggle('garde', !!l.garde);
    l.tuile.classList.toggle('gardee', !!l.garde);
    if (l.occupe) { /* texte écrit par la progression */ }
    else if (l.erreur) l.etat.textContent = t('echec');
    else if (l.garde) l.etat.textContent = t('surAppareil', { taille: mo(l.taille) });
    else if (!reseau) l.etat.textContent = t('indisponible');
    else l.etat.textContent = l.poids ? t('telechargement', { taille: mo(l.poids) }) : '';
    l.bouton.textContent = t(l.garde ? 'nePlusGarder' : 'garder');
    l.bouton.disabled = !!l.occupe || (!l.garde && !reseau);
    l.bouton.setAttribute('aria-label', t(l.garde ? 'nePlusGarderNom' : 'garderNom', { nom: texteProduit(l.p).nom }));
    const fermee = !reseau && !l.garde;
    l.ouvrir.setAttribute('aria-disabled', fermee ? 'true' : 'false');
    if (fermee) l.ouvrir.setAttribute('tabindex', '-1'); else l.ouvrir.removeAttribute('tabindex');
  }
  async function actualiser(id) {
    const l = lignes.get(id);
    const n = (await entreesGardees(l.p)).length;
    l.garde = n > 0; l.taille = l.garde ? await tailleGardee(l.p) : 0;
    afficher(l);
  }
  async function actualiserTout() {
    await Promise.all([...lignes.keys()].map(actualiser));
    resumerStockage();
  }
  function resumerStockage() {
    const gardes = [...lignes.values()].filter(l => l.garde);
    const total = gardes.reduce((s, l) => s + l.taille, 0);
    $('stockage').textContent = !avecCache ? t('stockageHttps')
      : gardes.length ? t(gardes.length > 1 ? 'stockagePlusieurs' : 'stockageUn', { taille: mo(total), n: gardes.length })
      : t('stockageAucun');
  }

  /* Page d'entrée courte qui redirige (ODE, présentation) : sa cible, lue dans son script. */
  function cibleRedirection(texte, url) {
    const m = texte.match(/LATEST\s*=\s*'([^']+)'/) || texte.match(/location\.replace\(\s*'([^']+)'/);
    return m ? new URL(m[1], url).href : null;
  }
  async function poids(l) {
    if (externe(l.p)) return;
    try {
      let url = BASE + l.p.entree;
      if (url.endsWith('/')) { const r = await fetch(url, { cache: 'no-cache' }); url = cibleRedirection(await r.text(), url) || url; }
      const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      l.poids = +r.headers.get('content-length') || 0;
      for (const a of annexes(l.p)) l.poids += +(await fetch(a, { method: 'HEAD', cache: 'no-cache' })).headers.get('content-length') || 0;
      if (reseauMuet) { reseauMuet = false; majReseau(); }
    } catch (e) { l.poids = 0; if (!reseauMuet) { reseauMuet = true; majReseau(); } }
    afficher(l);
  }

  /* ── garder un produit hors ligne ── */
  async function telecharger(url, l, deja) {
    const rep = await fetch(url, { cache: 'no-cache' });
    if (!rep.ok) throw new Error(rep.status + ' sur ' + url);
    const total = rep.headers.get('content-encoding') ? 0 : +rep.headers.get('content-length') || 0;
    const morceaux = []; let recu = 0;
    const lecteur = rep.body.getReader();
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      morceaux.push(value); recu += value.length;
      l.etat.textContent = t('telechargementEnCours', { taille: mo(deja + recu) });
      if (l.barre) l.barre.style.width = total ? Math.round(100 * recu / total) + '%' : '100%';
    }
    const blob = new Blob(morceaux, { type: rep.headers.get('content-type') || 'text/html' });
    const cache = await caches.open(CACHES.produits);
    await cache.put(url.split('?')[0], new Response(blob, { headers: { 'Content-Type': blob.type } }));
    return { texte: blob.size < 4e7 ? await blob.text() : '', taille: blob.size };
  }

  /* Ressources externes d'une page : modules three.js (import map de jsDelivr, imports statiques suivis de
     proche en proche) et polices Google (sous-ensembles latin et latin-ext). Au mieux : une erreur n'arrête rien. */
  async function ressources(texte, url) {
    const cache = await caches.open(CACHES.ressources);
    const prendre = async (u, lire) => {
      if (await cache.match(u, { ignoreVary: true })) return lire ? '' : null;
      const r = await fetch(u, { mode: 'cors' });
      if (!r.ok) return '';
      await cache.put(u, r.clone());
      return lire ? r.text() : null;
    };
    const im = texte.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    const carte = im ? (JSON.parse(im[1]).imports || {}) : {};
    const resoudre = (spec, base) => {
      if (carte[spec]) return carte[spec];
      const cle = Object.keys(carte).filter(k => k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0];
      if (cle) return carte[cle] + spec.slice(cle.length);
      return /^(\.{1,2}\/|\/|https:)/.test(spec) ? new URL(spec, base).href : null;
    };
    const IMPORTS = /\bfrom\s*['"]([^'"\s]+)['"]|\bimport\s*\(\s*['"]([^'"\s]+)['"]\s*\)|\bimport\s+['"]([^'"\s]+)['"]/g;
    const vus = new Set(), file = [];
    const relever = (src, base) => { for (const m of src.matchAll(IMPORTS)) {
      const u = resoudre(m[1] || m[2] || m[3], base);
      if (u && u.startsWith('https://cdn.jsdelivr.net/npm/three@') && !vus.has(u)) { vus.add(u); file.push(u); }
    } };
    relever(texte, url);
    while (file.length && vus.size < 80) {
      const u = file.shift();
      try { const src = await prendre(u, true); if (src) relever(src, u); } catch (e) { /* suivant */ }
    }
    for (const m of texte.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)) {
      try {
        const css = await prendre(m[1].replace(/&amp;/g, '&'), true);
        for (const f of (css || '').matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{[^}]*?url\((https:[^)]+)\)/g))
          if (f[1] === 'latin' || f[1] === 'latin-ext') await prendre(f[2], false).catch(() => null);
      } catch (e) { /* police suivante */ }
    }
  }

  async function garder(l) {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const url = BASE + l.p.entree;
    let r = await telecharger(url, l, 0), taille = r.taille;
    const cible = url.endsWith('/') ? cibleRedirection(r.texte, url) : null;
    if (cible) { r = await telecharger(cible, l, taille); taille += r.taille; }
    const cache = await caches.open(CACHES.produits);
    for (const a of annexes(l.p)) if (!await cache.match(a)) taille += (await telecharger(a, l, taille)).taille;
    l.etat.textContent = t('telechargementPolices');
    await ressources(r.texte, cible || url);
  }
  async function retirer(l) {
    const cache = await caches.open(CACHES.produits);
    for (const r of await entreesGardees(l.p)) await cache.delete(r);
    const encore = new Set();                                          // une annexe reste tant qu'un autre produit gardé s'en sert
    for (const o of lignes.values()) if (o !== l && annexes(o.p).length && (await entreesGardees(o.p)).length) annexes(o.p).forEach(a => encore.add(a));
    for (const a of annexes(l.p)) if (!encore.has(a)) await cache.delete(a);
  }
  async function basculer(id) {
    const l = lignes.get(id);
    if (l.occupe) return;
    l.occupe = true; l.erreur = false; afficher(l);
    try { await (l.garde ? retirer(l) : garder(l)); }
    catch (e) { l.erreur = true; await retirer(l).catch(() => {}); }
    l.occupe = false;
    if (l.barre) l.barre.style.width = '0';
    await actualiser(id); resumerStockage();
  }

  /* ── réseau ── */
  function majReseau() {
    $('reseau').hidden = enLigne() || capture;
    lignes.forEach(afficher);
  }
  addEventListener('online', () => { reseauMuet = false; majReseau(); lignes.forEach(poids); });
  addEventListener('offline', majReseau);

  /* ── installation ── */
  let invite = null;
  const installee = () => matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen), (display-mode: window-controls-overlay)').matches
    || navigator.standalone === true;
  function conseil() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios) return t('conseilIos');
    if (/Firefox\//.test(ua)) {
      if (/Android/.test(ua)) return t('conseilFirefoxAndroid');
      if (/Windows/.test(ua)) return t('conseilFirefoxWindows');
      return t('conseilFirefoxAutre');
    }
    if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua))
      return t('conseilSafariMac');
    return t('conseilAutre');
  }
  function majInstaller() { $('installer').hidden = capture || installee(); }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; majInstaller(); });
  addEventListener('appinstalled', () => { invite = null; $('bulle').hidden = true; majInstaller(); });
  $('installer').addEventListener('click', async () => {
    if (invite) { const i = invite; invite = null; i.prompt(); await i.userChoice.catch(() => null); majInstaller(); return; }
    $('bulle-texte').textContent = conseil();
    $('bulle').hidden = false; $('bulle-fermer').focus();
  });
  $('bulle-fermer').addEventListener('click', () => { $('bulle').hidden = true; $('installer').focus(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('bulle').hidden) $('bulle-fermer').click(); });

  /* ── ouverture animée : logo, titre et jaquette, puis les vignettes qui apparaissent (voir lanceur.css) ──
     N'a lieu que si le <head> a posé « ouverture » sur <html> ; un clic, une touche ou « Passer » l'abrège. */
  function ouverture() {
    const racine = document.documentElement;
    if (!racine.classList.contains('ouverture')) return;
    const titre = $('accueil-titre');
    let fini = false, sortie = null;
    function ajuster() {            // le titre tient sur une ligne, quelle que soit la largeur ou la police
      titre.style.fontSize = '';
      let t = parseFloat(getComputedStyle(titre).fontSize);
      while (titre.scrollWidth > titre.parentElement.clientWidth && t > 14) { t *= .94; titre.style.fontSize = t + 'px'; }
    }
    ajuster(); addEventListener('resize', ajuster); if (document.fonts) document.fonts.ready.then(ajuster);
    function quitter(vite) {
      if (fini) return; fini = true;
      clearTimeout(sortie);
      document.removeEventListener('keydown', abreger); $('accueil').removeEventListener('pointerdown', abreger);
      racine.classList.add('sortie'); if (vite) racine.classList.add('vite');
      setTimeout(() => {
        removeEventListener('resize', ajuster);
        racine.classList.remove('ouverture', 'sortie', 'vite'); racine.classList.add('revele');
        setTimeout(() => racine.classList.remove('revele'), 3500);      // l'animation d'apparition est finie
      }, vite ? 260 : 720);
    }
    const abreger = () => quitter(true);
    document.addEventListener('keydown', abreger); $('accueil').addEventListener('pointerdown', abreger);
    $('accueil-passer').addEventListener('click', abreger);
    sortie = setTimeout(() => quitter(false), 3900);
  }

  /* ── voyage : un clic hors des vignettes lance un saut dans l'espace (fond.js) puis fait revenir l'accueil (titre, logo, jaquette) ;
     un clic de plus, un autre saut, et le lanceur reparaît. Rien ne se passe pendant l'ouverture du début ni pendant un saut. ── */
  let enVoyage = false;
  function voyager(versAccueil) {
    const racine = document.documentElement;
    enVoyage = true;
    const anime = !!(self.__FOND && self.__FOND.voyage(1.8));
    const mi = anime ? 900 : 120, fin = anime ? 1900 : 300;
    racine.classList.add('voyage', versAccueil ? 'voyage-fondu' : 'sortie');
    setTimeout(() => {
      if (versAccueil) {
        racine.classList.remove('voyage-fondu'); racine.classList.add('ouverture', 'accueil-stable');
        const titre = $('accueil-titre'); titre.style.fontSize = '';      // le titre tient sur une ligne
        let s = parseFloat(getComputedStyle(titre).fontSize);
        while (titre.scrollWidth > titre.parentElement.clientWidth && s > 14) { s *= .94; titre.style.fontSize = s + 'px'; }
      } else {
        racine.classList.remove('ouverture', 'accueil-stable', 'sortie'); racine.classList.add('revele');
        setTimeout(() => racine.classList.remove('revele'), 3500);
      }
    }, mi);
    setTimeout(() => { racine.classList.remove('voyage'); enVoyage = false; }, fin);
  }
  document.addEventListener('click', e => {
    if (enVoyage) return;
    const r = document.documentElement.classList;
    if (r.contains('accueil-stable')) { voyager(false); return; }
    if (r.contains('ouverture')) return;
    if (e.target.closest('.tuile, button, a, summary, details, input, select, .bulle')) return;
    voyager(true);
  });
  document.addEventListener('keydown', e => {
    if (!enVoyage && document.documentElement.classList.contains('accueil-stable') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); voyager(false); }
  });

  /* ── sélecteur de langue ── */
  /* thème : clair, sombre ou système ; l'attribut data-theme (light|dark) est celui que lit le CSS, data-choix garde le choix de la personne */
  const THEMES = { clair: 'themeClair', sombre: 'themeSombre', systeme: 'themeSysteme' };
  const sombreSysteme = matchMedia('(prefers-color-scheme: light)');
  function appliquerTheme(choix, memoriser) {
    const clair = choix === 'clair' || (choix === 'systeme' && sombreSysteme.matches), r = document.documentElement;
    r.dataset.choix = choix; r.dataset.theme = clair ? 'light' : 'dark';
    const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.content = clair ? '#eef2f8' : '#0b1220';
    const cs = document.querySelector('meta[name="color-scheme"]'); if (cs) cs.content = clair ? 'light' : 'dark';
    document.querySelectorAll('#themes button').forEach(b => {
      const c = b.dataset.themeChoix, nom = t(THEMES[c]);
      b.setAttribute('aria-pressed', String(c === choix)); b.title = nom; b.setAttribute('aria-label', nom);
    });
    document.querySelectorAll('.tuile-logo').forEach(i => { i.src = '../../docs/logo/stt-emblem-' + (clair ? 'light' : 'dark') + '.svg'; });
    if (memoriser) { try { localStorage.setItem('stt.lanceur.theme', choix); } catch (e) {} }
  }
  document.querySelectorAll('#themes button').forEach(b => b.addEventListener('click', () => appliquerTheme(b.dataset.themeChoix, true)));
  sombreSysteme.addEventListener('change', () => { if (document.documentElement.dataset.choix === 'systeme') appliquerTheme('systeme', false); });

  function construireLangues() {
    const groupe = $('langues');
    for (const code of LG.ordre) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.langue = code; b.lang = code; b.textContent = code.toUpperCase();
      b.title = LG.noms[code]; b.setAttribute('aria-label', LG.noms[code]);
      b.addEventListener('click', () => appliquerLangue(code, true));
      groupe.append(b);
    }
  }
  /* applique une langue à toute la page : <html lang>, titre, textes marqués data-i18n (et data-i18n-attr : « attribut:clé »),
     jaquette, tuiles, états, résumé du stockage, aide à l'installation si elle est ouverte ; `memoriser` la garde dans ce navigateur */
  function appliquerLangue(code, memoriser) {
    langue = code;
    nombre = new Intl.NumberFormat(LG.locales[code], { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    document.documentElement.lang = code;
    document.title = t('titre');
    appliquerTheme(document.documentElement.dataset.choix || 'systeme', false);
    const d = document.querySelector('meta[name="description"]'); if (d) d.content = t('description');
    document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
    document.querySelectorAll('[data-i18n-attr]').forEach(e => {
      for (const par of e.dataset.i18nAttr.split(';')) { const [a, c] = par.split(':'); e.setAttribute(a, t(c)); }
    });
    $('intro').textContent = t(tactile ? 'introTactile' : 'intro');
    $('jaquette').src = 'img/jaquette-' + code + '.webp';
    document.querySelectorAll('#langues button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.langue === code)));
    lignes.forEach(l => { textesTuile(l); afficher(l); });
    resumerStockage();
    if (!$('bulle').hidden) $('bulle-texte').textContent = conseil();
    if (memoriser) try { localStorage.setItem(CLE_LANGUE, code); } catch (e) { /* stockage refusé */ }
  }

  /* ── démarrage ── */
  rendre(); construireLangues(); appliquerLangue(langue, false); appliquerTheme(document.documentElement.dataset.choix || 'systeme', false); majInstaller(); majReseau(); ouverture();
  const pret = [actualiserTout()];
  if (navigator.onLine) pret.push(...[...lignes.values()].map(poids));
  if (document.fonts) pret.push(document.fonts.ready);
  Promise.all(pret).catch(() => {}).then(() => { document.body.dataset.pret = '1'; });
  if (avecCache) navigator.serviceWorker.addEventListener('controllerchange', () => actualiserTout());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) actualiserTout(); });
})();
