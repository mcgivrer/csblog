/* SPEC-025 — générateur de visages d'équipage (prototype du futur shared/visages.js).
   Script classique pur : ni THREE ni DOM ni Math.random ; rend une chaîne SVG (buste 120 × 140).
   V2.1 : params() rend le GÉNOME complet (couches 1–7, dont « morpho ») ; look() ses couleurs communes ;
   le SVG est l'avatar du rendu 3D (même génome, mêmes couleurs, même cadrage FRAME), voir SPEC-025 V2.1 § 2.6 et § 2.7.
   Entrée : { rngOf(couche) | seed, job, lvl, age?, mood (trait VISIBLE ou null), faction, livery, region? }.
   Déterminisme : sous-flux par couche, nombre de tirages fixe par couche, aucune trigonométrie
   (seulement + − × ÷ et arrondi au dixième : chaîne identique sur toutes les machines). */
(function(G){
  'use strict';
  /* ---- aléa : mêmes fonctions que le jeu (02-prng) ; utilisées seulement en repli (seed) ---- */
  function xmur3(s){ let h = 1779033703 ^ s.length;
    for(let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function(){ h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
  function mb32(a){ return function(){ a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rngOfSeed = seed => layer => mb32(xmur3(String(seed) + ':' + layer)());
  /* COUCHES dans l'ordre fixé, et nombre de tirages de chacune (jamais conditionnel) */
  const LAYERS = [['profil', 6], ['tete', 6], ['visage', 14], ['coiffure', 8], ['uniforme', 4], ['expression', 3], ['morpho', 16]];
  const draws = (rngOf, l, n) => { const r = rngOf(l), u = []; for(let i = 0; i < n; i++) u.push(r()); return u; };

  /* ---- tables (valeurs ⚑ de la spec § 3) ---- */
  const SKIN = ['#f3d7c2', '#e8bf9f', '#d9a57f', '#c58c63', '#a86f4a', '#8a5636', '#6b3f26', '#4a2a1a'];
  /* poids des 8 teints selon la région d'origine (0 : départ, 1–3 : hachage de la cellule du port) */
  const SKIN_W = [[1, 1, 1, 1, 1, 1, 1, 1], [4, 3, 2, 1, 1, 1, .5, .5], [1, 1.5, 3, 3, 2, 1, .5, .5], [.5, .5, 1, 1, 2, 3, 3, 2]];
  const HAIR = ['#1b1512', '#3b2618', '#5e3b22', '#8a4b26', '#b5652e', '#c9a46a', '#e4d2a8', '#5eead4', '#ffb454'];
  const HAIR_W = [30, 24, 16, 8, 5, 9, 4, 2, 2];
  const EYE = ['#4a2e1c', '#7a5230', '#5d7a3a', '#3f6fa8', '#7d8a96', '#a8742a'];   // une seule palette : le 3D la linéarise
  const GREY = '#c9ccd1';                                                          // cible du grisonnement (les deux moteurs)
  /* cadrage commun (fractions de la hauteur du cadre) : sommet du crâne, menton (après morphs) et col ; mesurés sur le studio 3D
     (caméra « portrait » 17°, légère plongée) — en V1, PORTRAIT3D résout sa caméra pour tomber exactement sur ces valeurs */
  const FRAME = { top: .073, chin: .547, neck: .58 };
  const EYE_W = [40, 18, 12, 14, 10, 6];
  const CUTS = ['rase', 'brosse', 'court', 'degrade', 'boucle', 'milong', 'carre', 'queue', 'chignon', 'nattes', 'crete', 'afro'];
  /* poids des coupes [f, m, n] puis métiers qui les EXCLUENT */
  const CUT_W = [[2, 8, 4], [3, 14, 6], [8, 18, 10], [6, 14, 10], [8, 8, 8], [14, 5, 10], [14, 2, 8], [14, 4, 8], [12, 2, 6], [8, 2, 5], [3, 3, 6], [8, 6, 8]];
  const CUT_NO = { securite: ['milong', 'nattes', 'afro'], capitaine: ['crete'], steward: ['crete', 'rase'], negociateur: ['crete', 'rase'], pilote: ['afro'] };
  const BEARD = ['aucune', 'trois-jours', 'moustache', 'bouc', 'barbe'];
  const BEARD_W = { f: [1, 0, 0, 0, 0], m: [40, 20, 10, 12, 18], n: [80, 12, 2, 3, 3] };
  const JOBS = ['pilote', 'mecanicien', 'fret', 'steward', 'capitaine', 'securite', 'negociateur', 'navigateur'];
  const FACTION = { ports: '#5eead4', smp: '#ffb454', patrols: '#5b9dff', pirates: '#ff7a6b' };
  const MOODS = { // [sourcils : haut, angle ; bouche : courbe, largeur, asymétrie]
    neutre: [0, 0, 0, 1, 0], econome: [-.5, .8, -.3, .82, 0], temeraire: [.6, -.4, 1.4, 1, 1.6], prudent: [1, -1.4, -.8, .95, 0],
    charismatique: [.7, 0, 4.2, 1.15, 0], bricoleur: [-1, .9, 0, .95, .6], loyal: [.3, -.3, 1.4, 1, 0], ambitieux: [-.4, 1.4, .8, .98, .8] };

  /* ---- utilitaires ---- */
  const f1 = x => { const v = Math.round(x * 10) / 10; return (v === 0 ? 0 : v).toString(); };
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  function wpick(u, w){ let s = 0, i; for(i = 0; i < w.length; i++) s += w[i]; let a = u * s;
    for(i = 0; i < w.length; i++){ a -= w[i]; if(a < 0) return i; } return w.length - 1; }
  const hx = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => { const p = hx(a), q = hx(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  /* âge selon le niveau : centre 21 + 4,4 (lvl − 1), écart triangulaire ±8, borné 20–65 (⚑ § 3.1) */
  function ageOf(u0, u1, lvl){ return Math.round(clamp(21 + 4.4 * (clamp(lvl | 0, 1, 10) - 1) + 8 * (u0 + u1 - 1), 20, 65)); }

  /* ---- PARAMÈTRES : toutes les couches tirées dans l'ordre fixé ---- */
  function params(inp){
    const rngOf = inp.rngOf || rngOfSeed(inp.seed == null ? 0 : inp.seed);
    const U = {}; LAYERS.forEach(([l, n]) => { U[l] = draws(rngOf, l, n); });
    const job = JOBS.indexOf(inp.job) >= 0 ? inp.job : 'pilote', lvl = clamp(inp.lvl | 0 || 1, 1, 10);
    const p = U.profil, h = U.tete, v = U.visage, c = U.coiffure, x = U.expression;
    const P = { job: job, lvl: lvl };
    // 1. profil
    P.age = inp.age != null ? clamp(inp.age | 0, 20, 65) : ageOf(p[0], p[3], lvl);
    P.gender = p[1] < .47 ? 'f' : p[1] < .94 ? 'm' : 'n';
    P.skinI = wpick(p[2], SKIN_W[clamp(inp.region | 0, 0, 3)]);
    P.build = p[4];
    // 2. tête : 4 formes de base, 4 paramètres continus
    P.shape = Math.floor(h[0] * 4) % 4; P.jaw = h[1] * 2 - 1; P.brow = h[2] * 2 - 1; P.chin = h[3] * 2 - 1; P.cheek = h[4] * 2 - 1; P.neck = h[5];
    // 3. visage
    P.eyeShape = Math.floor(v[0] * 4) % 4; P.eyeGap = v[1]; P.eyeI = wpick(v[2], EYE_W);
    P.browShape = Math.floor(v[3] * 3) % 3; P.browW = v[4];
    P.nose = Math.floor(v[5] * 4) % 4; P.noseS = v[6]; P.mouthW = v[7]; P.lips = v[8];
    P.ear = v[9]; P.wrinkle = v[10]; P.bags = v[11]; P.freck = v[12] < .12 && P.skinI < 4; P.mole = v[13] < .15 ? v[13] / .15 : -1;
    // 4. coiffure (coupes autorisées selon le poste ; calvitie selon l'âge)
    const gi = { f: 0, m: 1, n: 2 }[P.gender], no = CUT_NO[job] || [];
    P.cut = CUTS[wpick(c[0], CUT_W.map((w, i) => no.indexOf(CUTS[i]) >= 0 ? 0 : w[gi]))];
    P.hairI = wpick(c[1], HAIR_W);
    if(P.hairI >= 7 && (job === 'capitaine' || job === 'securite')) P.hairI = 1;   // teintures vives : pas pour ces postes
    const g = clamp((P.age - 32) / 33, 0, 1); P.grey = clamp(g * g * (.5 + 1.2 * c[2]), 0, 1);
    P.part = c[3] < .5 ? -1 : 1; P.bald = P.gender === 'm' && P.age > 38 && c[4] < (P.age - 38) / 45;
    P.beard = 'aucune';   // pas de barbe dans l'équipage pour le moment ; le tirage c[5] reste réservé, les autres traits ne bougent pas
    P.vol = c[6];
    // 5. uniforme
    P.collarAlt = U.uniforme[0] < .5; P.livery = /^#[0-9a-f]{6}$/i.test(inp.livery || '') ? inp.livery.toLowerCase() : '#2d6cdf';
    P.faction = FACTION[inp.faction] ? inp.faction : 'ports';
    // 6. expression : trait VISIBLE seulement (null → neutre) ; jamais le trait caché
    P.mood = MOODS[inp.mood] ? inp.mood : 'neutre'; P.moodK = .75 + .25 * x[0]; P.moodSide = x[1] < .5 ? -1 : 1;
    // 7. morpho (V2.1, fin de liste : couches 1–6 inchangées) — commune au 3D et au SVG
    const u = U.morpho;
    P.g = P.gender === 'f' ? .04 + .1 * u[0] : P.gender === 'm' ? .88 + .12 * u[0] : .4 + .2 * u[0];   // genre continu
    P.w = clamp(.3 + .4 * P.build + .12 * (u[1] - .5), .22, .78);                                        // corpulence
    const t = P.skinI / 7, b = [t, 1 - Math.abs(t - .5) * 2, 1 - t];                                       // ascendances (af, as, eu), lien faible au teint ⚑
    const e = [0, 1, 2].map(i => .35 * b[i] + .65 * u[2 + i] * u[2 + i]), se = e[0] + e[1] + e[2];
    P.eth = e.map(v => v / se);
    P.shapeK = .5 + .5 * u[5]; P.chinW = u[6] * 2 - 1; P.bulge = u[7]; P.earOut = clamp((u[8] - .7) / .3, 0, 1);
    return P;
  }

  /* ---- COULEURS COMMUNES (sRGB) : le 3D les linéarise, le SVG les peint ---- */
  function look(P){
    const skin = SKIN[P.skinI], hair = mix(HAIR[P.hairI], GREY, P.grey);
    return { skin: skin, hair: hair, brow: mix(mix(HAIR[P.hairI], GREY, P.grey * .45), '#000000', .25), iris: EYE[P.eyeI],
      lip: mix(skin, '#9c3f4a', .35 + .25 * P.lips), beard: mix(hair, '#000000', .1), livery: P.livery, cloth: mix(P.livery, '#0b1220', .45), faction: FACTION[P.faction],
      collar: [0, 1, 1, 2, 0, 0, 2, 0][JOBS.indexOf(P.job)], rank: [Math.min(5, Math.ceil(P.lvl / 2)), P.lvl >= 7 ? 1 : 0] };
  }

  const MOOD3D = { neutre: {}, econome: { 'ex-pince': .7, 'ex-fronce': .3 }, temeraire: { 'ex-sourire': .35, 'ex-sourcil-g': .8 },
    prudent: { 'ex-souci': .9, 'ex-moue': .35 }, charismatique: { 'ex-sourire': 1, 'ex-plisse': .4 }, bricoleur: { 'ex-fronce': .6, 'ex-pince': .25 },
    loyal: { 'ex-sourire': .5 }, ambitieux: { 'ex-fronce': .5, 'ex-sourire': .2 } };
  /* ---- POIDS DES MORPHS (purs ; le 3D les applique, la cuisson SVG les combine) ---- */
  function morphs(P){
    const W = {}, add = (k, v) => { if(v) W[k] = (W[k] || 0) + v; };
    const wf = 1 - P.g, wm = P.g;
    const old = clamp((P.age - 25) / 45, 0, 1), young = 1 - old;
    const wmin = P.w < .5 ? (.5 - P.w) * 2 : 0, wmax = P.w > .5 ? (P.w - .5) * 2 : 0, wavg = 1 - wmin - wmax;
    [['f', wf], ['m', wm]].forEach(([g, gw]) => [['j', young], ['v', old]].forEach(([a, aw]) => {
      add('mac-' + g + '-' + a + '-min', gw * aw * wmin); add('mac-' + g + '-' + a + '-moy', gw * aw * wavg); add('mac-' + g + '-' + a + '-max', gw * aw * wmax);
      ['af', 'as', 'eu'].forEach((en, i) => add('eth-' + en + '-' + g + '-' + a, P.eth[i] * gw * aw));
    }));
    add(['tete-ovale', 'tete-ronde', 'tete-carree', 'tete-etroite'][P.shape], P.shapeK);
    if(P.shape === 3) add('menton-haut', .5);
    add(P.jaw > 0 ? 'machoire-large' : 'machoire-fine', Math.abs(P.jaw) * .8 + (P.gender === 'm' ? .25 : 0));
    add(P.chin > 0 ? 'menton-avance' : 'menton-fuyant', Math.abs(P.chin) * .7);
    add(P.chinW > 0 ? 'menton-large' : 'menton-etroit', Math.abs(P.chinW) * .6);
    add('pommettes-hautes', Math.max(0, P.cheek) * .8);
    add(P.age > 45 ? 'joues-creuses' : 'joues-pleines', P.age > 45 ? clamp((P.age - 45) / 20, 0, 1) * .6 : Math.max(0, -P.cheek) * .6);
    add(P.brow > 0 ? 'front-haut' : 'front-bas', Math.abs(P.brow) * .6); add('front-bombe', P.bulge * .4);
    const ns = .5 + .5 * P.noseS;
    [[['nez-fin', .5]], [['nez-large', .8], ['nez-epate', .5]], [['nez-bosse', .9], ['nez-long', .4]], [['nez-retrousse', .8], ['nez-fin', .2]]][P.nose].forEach(([k, v]) => add(k, v * ns));
    add(P.mouthW > .5 ? 'bouche-large' : 'bouche-etroite', Math.abs(P.mouthW - .5) * 1.4);
    add(P.lips > .5 ? 'levres-pleines' : 'levres-fines', Math.abs(P.lips - .5) * 1.6);
    [[], [['yeux-grands', .6]], [['yeux-tombants', .8]], [['yeux-bridés', .7], ['yeux-petits', .3]]][P.eyeShape].forEach(([k, v]) => add(k, v));
    add('yeux-ecartes', (P.eyeGap - .5) * .8 > 0 ? (P.eyeGap - .5) * .8 : 0);
    add(P.browShape === 1 ? 'sourcils-hauts' : P.browShape === 2 ? 'sourcils-bas' : '', .5);
    add('oreilles-grandes', Math.max(0, P.ear - .4)); add('oreilles-decollees', P.earOut * .6);
    add(P.neck > .5 ? 'cou-large' : 'cou-fin', Math.abs(P.neck - .5) + (P.gender === 'm' ? .3 : 0));
    const ex = MOOD3D[P.mood] || {}; Object.keys(ex).forEach(k => add(k === 'ex-sourcil-g' && P.moodSide < 0 ? 'ex-sourcil-d' : k, ex[k] * P.moodK * 1.6));   // côté : moodSide (image droite = gauche du personnage)
    add('ex-ouvert', .3);                                        // V2.1 : yeux ouverts à l'expression neutre (blanc visible)
    delete W[''];
    return W;
  }

  /* ---- GÉOMÉTRIE ---- */
  const BASE = [[27, 29, 23, 10, 98], [28, 31, 27, 13, 96], [28, 29, 28, 15, 97], [25, 26, 22, 10, 101]]; // ovale, rond, carré, long : front, joues, mâchoire, menton (½ largeurs), y du menton
  const BMEAN = [0, 1, 2, 3, 4].map(i => (BASE[0][i] + BASE[1][i] + BASE[2][i] + BASE[3][i]) / 4);
  function headPts(P){
    const k = P.shapeK == null ? 1 : P.shapeK, b = BASE[P.shape].map((v, i) => BMEAN[i] + (v - BMEAN[i]) * k);
    const gm = P.g == null ? (P.gender === 'm' ? 1 : P.gender === 'f' ? -1 : 0) : 2 * P.g - 1, wb = P.w == null ? 0 : P.w - .5, eth = P.eth || [0, 0, 0];
    const F = b[0] + 2.5 * P.brow + .8 * (P.bulge || 0), C = b[1] + 2.5 * P.cheek + 4 * wb + 1.5 * eth[1], J = b[2] + 3 * P.jaw + 1.8 * gm + 4 * wb,
      K = b[3] + 2.5 * P.chin + gm + 2 * (P.chinW || 0), Y = b[4] + 3 * P.chin;
    const T = 22 - 2 * P.brow;
    return { F: F, C: C, J: J, K: K, Y: Y, T: T, R: [[F * .78, T + 3], [F, T + 21], [C, 60], [J, 81], [K, Y - 5]] };
  }
  /* courbe fermée de Catmull-Rom → Bézier cubiques */
  function closed(pts){
    const n = pts.length, P = i => pts[(i + n) % n];
    let d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]);
    for(let i = 0; i < n; i++){ const a = P(i - 1), b = P(i), c = P(i + 1), e = P(i + 2);
      d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(f1).join(' '); }
    return d + 'Z';
  }
  const sym = (R, top, bot) => [[60, top]].concat(R.map(q => [60 + q[0], q[1]]), [[60, bot]], R.slice().reverse().map(q => [60 - q[0], q[1]]));
  const el = (tag, a) => '<' + tag + Object.keys(a).map(k => ' ' + k + '="' + a[k] + '"').join('') + '/>';
  const path = (d, fill, extra) => '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>';
  const line = (d, col, w, op) => '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + f1(w) + '"' + (op != null && op < 1 ? ' opacity="' + f1(op) + '"' : '') + '/>';
  const M = (x, y) => 'M' + f1(x) + ' ' + f1(y), L = (x, y) => 'L' + f1(x) + ' ' + f1(y);
  const Q = (a, b, x, y) => 'Q' + f1(a) + ' ' + f1(b) + ' ' + f1(x) + ' ' + f1(y);
  const grp = (name, s) => s ? '<g data-l="' + name + '">' + s + '</g>' : '';

  /* ---- couche uniforme (buste) ---- */
  function bust(P, small){
    const S = P.w == null ? 44 + 7 * P.build : 40 + 14 * P.w, cl = look(P).cloth, lt = mix(P.livery, '#e8edf5', .25), am = '#ffb454', dk = '#0b1220';
    const job = P.job;
    let s = path(M(60 - 13, 100) + Q(60 - S + 8, 108, 60 - S, 122) + L(60 - S - 5, 140) + L(60 + S + 5, 140) + L(60 + S, 122) + Q(60 + S - 8, 108, 60 + 13, 100) + 'Z',
      job === 'mecanicien' ? mix(cl, '#5d6f92', .35) : job === 'negociateur' ? mix(cl, dk, .35) : cl);
    const V = (w, y, col) => path(M(60 - w, 102) + L(60, y) + L(60 + w, 102) + 'Z', col);
    if(job === 'pilote'){ s += path(M(48, 99) + L(72, 99) + L(73, 108) + L(47, 108) + 'Z', lt) + line(M(56, 108) + L(70, 140), dk, 1.4); }
    else if(job === 'mecanicien'){ s += V(11, 116, '#2a3448') + line(M(46, 112) + L(44, 140) + M(74, 112) + L(76, 140), lt, 3); }
    else if(job === 'fret'){ s += path(M(49, 99) + L(71, 99) + L(71, 106) + L(49, 106) + 'Z', lt) + line(M(60 - S + 6, 121) + L(60 - S + 18, 112), am, 4) + line(M(60 - S + 6, 121) + L(60 - S + 18, 112), dk, 4, 1).replace('/>', ' stroke-dasharray="2 2"/>'); }
    else if(job === 'steward'){ s += V(10, 122, '#e8edf5') + path(M(50, 101) + L(60, 123) + L(54, 140) + L(40, 140) + 'Z', lt) + path(M(70, 101) + L(60, 123) + L(66, 140) + L(80, 140) + 'Z', lt) + path(M(56, 106) + L(64, 106) + L(60, 113) + 'Z', am); }
    else if(job === 'capitaine'){ s += path(M(47, 98) + L(73, 98) + L(74, 109) + L(46, 109) + 'Z', cl) + line(M(47, 104) + L(73, 104), am, 1.2) +
      path(M(60 - S + 3, 116) + L(60 - S + 19, 109) + L(60 - S + 21, 114) + L(60 - S + 5, 121) + 'Z', am) + path(M(60 + S - 3, 116) + L(60 + S - 19, 109) + L(60 + S - 21, 114) + L(60 + S - 5, 121) + 'Z', am) +
      [118, 127, 136].map(y => el('circle', { cx: 55, cy: y, r: 1.3, fill: am }) + el('circle', { cx: 65, cy: y, r: 1.3, fill: am })).join(''); }
    else if(job === 'securite'){ s += path(M(42, 108) + L(78, 108) + L(80, 140) + L(40, 140) + 'Z', '#1c2638') + line(M(44, 118) + L(76, 118) + M(43, 128) + L(77, 128), '#3a4a68', 1.2) + path(M(47, 97) + L(73, 97) + L(75, 108) + L(45, 108) + 'Z', '#141c2c'); }
    else if(job === 'negociateur'){ s += V(10, 124, '#d8dee8') + path(M(58, 104) + L(62, 104) + L(63, 128) + L(60, 132) + L(57, 128) + 'Z', lt) +
      path(M(50, 101) + L(59, 124) + L(52, 140) + L(38, 140) + 'Z', mix(cl, '#e8edf5', .08)) + path(M(70, 101) + L(61, 124) + L(68, 140) + L(82, 140) + 'Z', mix(cl, '#e8edf5', .08)); }
    else { s += path(M(49, 99) + L(71, 99) + L(70, 107) + L(50, 107) + 'Z', lt) + line(M(60 - S + 8, 116) + L(74, 140) + M(60 + S - 8, 116) + L(46, 140), mix(lt, dk, .3), 2.4) + el('circle', { cx: 60, cy: 128, r: 3, fill: dk, stroke: am, 'stroke-width': 1 }); }
    // insignes : grade (niveau), écusson de faction, badge de poste
    const n = Math.min(5, Math.ceil(P.lvl / 2)), gc = P.lvl >= 7 ? am : '#e8edf5';
    let ins = ''; for(let i = 0; i < n; i++) ins += line(M(60 + S - 16 - i * 3.2, 127) + L(60 + S - 12 - i * 3.2, 121), gc, small ? 2.2 : 1.5);
    const ex = 60 - S + 13, ey = 126, fc = FACTION[P.faction];
    const crest = { ports: el('circle', { cx: ex, cy: ey, r: 4.5, fill: dk, stroke: fc, 'stroke-width': 1.6 }),
      smp: path(M(ex - 4.5, ey - 4.5) + L(ex + 4.5, ey - 4.5) + L(ex + 4, ey + 1) + L(ex, ey + 5) + L(ex - 4, ey + 1) + 'Z', fc),
      patrols: path(M(ex, ey - 5.5) + L(ex + 5, ey) + L(ex, ey + 5.5) + L(ex - 5, ey) + 'Z', fc),
      pirates: path(M(ex - 5, ey - 4) + L(ex + 5, ey - 4) + L(ex, ey + 5) + 'Z', fc) }[P.faction];
    const bx = 60 + S * .42, by = 134, G2 = { pilote: M(bx - 3, by + 1) + L(bx, by - 2) + L(bx + 3, by + 1), mecanicien: M(bx - 2.5, by + 2.5) + L(bx + 2.5, by - 2.5),
      fret: M(bx - 2.5, by - 2) + L(bx + 2.5, by - 2) + L(bx + 2.5, by + 2) + L(bx - 2.5, by + 2) + 'Z', steward: M(bx - 3, by) + L(bx + 3, by) + M(bx, by - 3) + L(bx, by + 3),
      capitaine: M(bx, by - 3) + L(bx + 1, by - 1) + L(bx + 3, by) + L(bx + 1, by + 1) + L(bx, by + 3) + L(bx - 1, by + 1) + L(bx - 3, by) + L(bx - 1, by - 1) + 'Z',
      securite: M(bx - 2.5, by - 2.5) + L(bx + 2.5, by - 2.5) + L(bx, by + 3) + 'Z', negociateur: M(bx - 3, by - 1) + L(bx + 3, by - 1) + M(bx - 3, by + 1.5) + L(bx + 3, by + 1.5),
      navigateur: M(bx, by - 3) + L(bx + 1.2, by) + L(bx, by + 3) + L(bx - 1.2, by) + 'Z' }[P.job];
    ins += crest + el('circle', { cx: f1(bx), cy: by, r: 5, fill: dk, stroke: '#25375c', 'stroke-width': 1 }) + line(G2, am, small ? 1.6 : 1.1);
    return [s, ins];
  }

  /* ---- couche coiffure (arrière et avant) ---- */
  function hair(P, H, col){
    const F = H.F, T = H.T, hl = T + 13 + (P.bald ? 7 : 0), v = 3 + 6 * P.vol, back = [], front = [];
    const cap = (top, side) => path(M(60 - F - 1.5, side) + Q(60 - F - 2, T - 2, 60 - F * .4, top) + Q(60, top - 1.5, 60 + F * .4, top) + Q(60 + F + 2, T - 2, 60 + F + 1.5, side) +
      Q(60 + F * .5, hl - 2, 60, hl + (P.cut === 'carre' ? 6 : 0)) + Q(60 - F * .5, hl - 2, 60 - F - 1.5, side) + 'Z', col);
    const sides = op => path(M(60 - F - 1.2, T + 30) + Q(60 - F - 2, T - 1, 60, T - 1.5) + Q(60 + F + 2, T - 1, 60 + F + 1.2, T + 30) + L(60 + F - 2, T + 22) + Q(60, T + 2, 60 - F + 2, T + 22) + 'Z', col, ' opacity="' + op + '"');
    const longBack = y => path(M(60 - F - 3, T + 18) + Q(60 - F - 6, T - 6, 60, T - 4) + Q(60 + F + 6, T - 6, 60 + F + 3, T + 18) + L(60 + F + 4 + v * .4, y) + L(60 - F - 4 - v * .4, y) + 'Z', col);
    switch(P.cut){
      case 'rase': front.push(sides(.5)); break;
      case 'brosse': front.push(P.bald ? sides(.75) : cap(T - 2.5, T + 20)); break;
      case 'court': front.push(P.bald ? sides(.85) : cap(T - v * .7, T + 22) + path(M(60 + P.part * 4, T + 1) + Q(60 - P.part * F * .4, T + 7, 60 - P.part * (F - 2), T + 17) + L(60 - P.part * (F + 1), T + 8) + 'Z', col)); break;
      case 'degrade': front.push(sides(.55) + (P.bald ? '' : path(M(60 - F + 4, T + 12) + L(60 - F + 2, T - v) + Q(60, T - v - 4, 60 + F - 2, T - v) + L(60 + F - 4, T + 12) + Q(60, T + 6, 60 - F + 4, T + 12) + 'Z', col))); break;
      case 'boucle': { let d = M(60 - F - 2, T + 22); for(let i = 0; i <= 8; i++){ const t = i / 8, x = 60 - F - 2 + t * (2 * F + 4), y = T - v * .9 + 9 * (2 * t - 1) * (2 * t - 1);
        d += Q(x - (F / 8), y - 5, x, y); } front.push(path(d + L(60 + F + 2, T + 22) + Q(60, hl - 6, 60 - F - 2, T + 22) + 'Z', col)); break; }
      case 'milong': back.push(longBack(104)); front.push(cap(T - v * .5, T + 30) + line(M(60 + P.part * 3, T - 1) + L(60 + P.part * 2, hl - 1), mix(col, '#000000', .3), 1)); break;
      case 'carre': back.push(longBack(86)); front.push(cap(T - v * .5, T + 24)); break;
      case 'queue': back.push(path(M(60 + F, T + 8) + Q(60 + F + 14, T + 18, 60 + F + 9, T + 60) + Q(60 + F + 4, T + 40, 60 + F - 4, T + 16) + 'Z', col)); front.push(cap(T - 2, T + 20)); break;
      case 'chignon': back.push(el('circle', { cx: 60, cy: f1(T - 3), r: f1(8 + v * .4), fill: col })); front.push(cap(T - 1.5, T + 20)); break;
      case 'nattes': front.push(cap(T - 2, T + 24) + [-1, 1].map(sg => { let d = ''; for(let i = 0; i < 6; i++) d += el('ellipse', { cx: f1(60 + sg * (F + 1)), cy: f1(T + 30 + i * 7), rx: 3.2, ry: 4, fill: col }); return d; }).join('')); break;
      case 'crete': front.push(sides(.45) + path(M(54, T + 14) + L(55, T - 9 - v) + Q(60, T - 13 - v, 65, T - 9 - v) + L(66, T + 14) + 'Z', col)); break;
      case 'afro': back.push(el('ellipse', { cx: 60, cy: f1(T + 18), rx: f1(F + 9 + v), ry: f1(26 + v * .8), fill: col })); front.push(cap(T - 3, T + 20)); break;
    }
    return [back.join(''), front.join('')];
  }

  /* ---- rendu ---- */
  function svg(inp, opts){
    opts = opts || {};
    let P = inp.job && inp.lvl && inp.shape != null ? inp : params(inp);
    if(opts.cut) P = Object.assign({}, P, { cut: opts.cut });       // prototype : la coupe que montre le 3D
    const px = opts.px || 120, small = px < 72, only = opts.layers || null, show = n => !only || only.indexOf(n) >= 0;
    const H = headPts(P), lk = look(P), skin = lk.skin, sd = mix(skin, '#2a1408', .28), ink = mix(skin, '#140804', .7);
    const hc = lk.hair, eth = P.eth || [0, 0, 0], out = [];
    // fond (cadre du HUD)
    if(opts.frame !== false && !opts.ids) out.push(grp('fond', el('rect', { width: 120, height: 140, rx: 6, fill: '#0e1729' }) + line(M(3, 15) + L(3, 3) + L(15, 3) + M(117, 125) + L(117, 137) + L(105, 137), '#ffb454', 1.5)));
    const [hb, hf] = hair(P, H, hc), [ub, ui] = bust(P, small);
    if(show('coiffure')) out.push(grp('coiffure-arriere', hb));
    if(show('profil')) out.push(grp('cou', path(M(60 - 10 - 2 * P.neck, 84) + L(60 - 11 - 2 * P.neck, 106) + Q(60, 112, 60 + 11 + 2 * P.neck, 106) + L(60 + 10 + 2 * P.neck, 84) + 'Z', sd)));
    if(show('uniforme')) out.push(grp('uniforme', ub));
    if(show('tete')){
      const eo = P.earOut || 0, er = 4 + 2 * P.ear, ex = H.C - 1.2 + 1.8 * eo;
      out.push(grp('oreilles', [-1, 1].map(sg => el('ellipse', { cx: f1(60 + sg * ex), cy: 63, rx: f1(er * (.62 + .25 * eo)), ry: f1(er + 3), fill: sd })).join('')));
      out.push(grp('tete', path(closed(sym(H.R, H.T, H.Y)), skin) + (small ? '' : path(M(60 - H.C + 3, 70) + Q(60 - H.J, 86, 60 - H.K + 2, H.Y - 3) + Q(60 - H.J + 4, 84, 60 - H.C + 3, 70) + 'Z', sd, ' opacity=".35"'))));
    }
    if(show('visage')){
      const E = 11 + 3 * P.eyeGap, ey = 61, m = MOODS[P.mood], k = P.moodK, s = [];
      const ec = lk.iris, ew = [5.4, 4.6, 5.2, 5.6][P.eyeShape], eh = [2.6, 3.3, 2.8, 1.9][P.eyeShape] * (1 - .15 * eth[1]), drop = P.eyeShape === 2 ? 1 : 0;
      const squint = P.mood === 'charismatique' ? .75 : 1;
      [-1, 1].forEach(sg => { const cx = 60 + sg * E;
        if(small) s.push(el('ellipse', { cx: f1(cx), cy: ey, rx: 3, ry: f1(2.6 * squint), fill: ink }));
        else s.push(path(M(cx - ew, ey + (sg < 0 ? drop : 0)) + Q(cx, ey - 2 * eh * squint, cx + ew, ey + (sg > 0 ? drop : 0)) + Q(cx, ey + 1.6 * eh * squint, cx - ew, ey + (sg < 0 ? drop : 0)) + 'Z', '#eef1f4', ' class="scl"') +
          el('circle', { cx: f1(cx), cy: f1(ey - .2), r: f1(Math.min(2.6, eh * squint)), fill: ec, class: 'iris' }) + el('circle', { cx: f1(cx), cy: f1(ey - .2), r: 1.1, fill: '#0b0d10', class: 'pup' }) +
          line(M(cx - ew - .4, ey + (sg < 0 ? drop : 0)) + Q(cx, ey - 2.1 * eh * squint, cx + ew + .4, ey + (sg > 0 ? drop : 0)), ink, 1.2));
      });
      // sourcils (expression : hauteur et angle ; forme : droit, arqué, anguleux)
      const bw = small ? 2.6 : 1.4 + 1.6 * P.browW, by = ey - 8 - m[0] * k * 1.6;
      [-1, 1].forEach(sg => { const cx = 60 + sg * E, a = m[1] * k * 1.4 * (P.mood === 'temeraire' && sg === P.moodSide ? -1.5 : 1);
        const xi = cx - sg * 5.5, xo = cx + sg * 5.5, yi = by + a, yo = by - a * .4;
        s.push(line(M(xi, yi) + (P.browShape === 1 ? Q(cx, by - 3, xo, yo + 1) : P.browShape === 2 ? L(cx + sg * 2, by - 2) + L(xo, yo + 1.2) : L(xo, yo)), lk.brow, bw)); });
      // nez : droit, large, aquilin, retroussé
      const nl = 9 + 4 * P.noseS, ny = ey + nl, nw = [3, 4.6, 3.2, 2.8][P.nose] * (1 + .25 * eth[0]);
      s.push(line(M(60 + 1.2, ey + 2) + (P.nose === 2 ? Q(63.5, ey + nl * .5, 61.5, ny - 1) : L(61.5, ny - 1.5)) + Q(60 + nw, ny, 60, ny + .6) + M(60 - nw, ny) + Q(60 - nw - .8, ny - 2, 60 - nw + .6, ny - 3), ink, small ? 1.6 : 1.1, .75));
      // bouche : largeur, lèvres, courbe de l'expression
      const mw = (6 + 3 * P.mouthW) * m[3], my = ny + 8 + 2 * P.chin, cv = m[2] * k, as = 0;   // V2.1 : pas d'asymétrie de bouche (le 3D n'a pas d'unité par côté)
      const mw0 = 6 + 3 * P.mouthW, lip = lk.lip;
      if(!small) s.push(path(M(60 - mw, my - cv * .5) + Q(60, my + 2 + 2.5 * P.lips + cv * .6, 60 + mw, my - cv * .5 - as) + Q(60, my + .8, 60 - mw, my - cv * .5) + 'Z', lip));
      s.push(line(M(60 - mw, my - cv * .5) + Q(60, my + cv * .9, 60 + mw, my - cv * .5 - as), mix(lip, '#2a0a10', .55), small ? 1.8 : 1.1));
      out.push(grp('visage', s.join('')));
      // âge : rides, plis, cernes ; taches de rousseur, grain de beauté (absents à 48 px)
      if(!small){ const a = P.age, w = []; const op = t => clamp((a - t) / 18, 0, .7) * (.6 + .5 * P.wrinkle);
        if(a > 33) w.push(line(M(60 - 4.5, ny - 1) + Q(60 - mw0 - 3, my - 5, 60 - mw0 - 1.5, my + 1) + M(60 + 4.5, ny - 1) + Q(60 + mw0 + 3, my - 5, 60 + mw0 + 1.5, my + 1), sd, 1, op(33)));
        if(a > 41) w.push(line(M(60 - 9, H.T + 12) + Q(60, H.T + 10.5, 60 + 9, H.T + 12) + (a > 52 ? M(60 - 7, H.T + 15.5) + Q(60, H.T + 14, 60 + 7, H.T + 15.5) : ''), sd, 1, op(41)));
        if(a > 45) w.push(line([-1, 1].map(sg => M(60 + sg * (E + 6), ey - 1) + L(60 + sg * (E + 9), ey - 2.5) + M(60 + sg * (E + 6), ey + 1) + L(60 + sg * (E + 9), ey + 2)).join(''), sd, .9, op(45)));
        if(a > 47 || P.bags > .8) w.push(line([-1, 1].map(sg => M(60 + sg * (E - 4), ey + 4.5) + Q(60 + sg * E, ey + 6.5, 60 + sg * (E + 4), ey + 4)).join(''), sd, 1, Math.max(op(47), P.bags > .8 ? .35 : 0)));
        if(P.freck) { let d = ''; for(let i = 0; i < 7; i++) d += el('circle', { cx: f1(60 + (i % 2 ? 1 : -1) * (E - 2 + (i * 1.7) % 6)), cy: f1(ey + 6 + (i * 2.3) % 5), r: .6, fill: sd }); w.push(d); }
        if(P.mole >= 0) w.push(el('circle', { cx: f1(60 + (P.mole * 2 - 1) * 14), cy: f1(my - 4 + 6 * P.mole), r: .9, fill: ink }));
        out.push(grp('age', w.join(''))); }
    }
    if(show('coiffure')){
      let b = ''; const bc = lk.beard, J = H.J, Y = H.Y, C = H.C, my = 61 + 9 + 4 * P.noseS + 8 + 2 * P.chin;
      if(P.beard === 'trois-jours' && !small) b = path(M(60 - C + 2, 68) + Q(60 - J, 90, 60, Y + .5) + Q(60 + J, 90, 60 + C - 2, 68) + Q(60, 82, 60 - C + 2, 68) + 'Z', bc, ' opacity=".28"');
      if(P.beard === 'moustache' || P.beard === 'barbe') b += path(M(60 - 8, my - 1.2) + Q(60, my - 6.5, 60 + 8, my - 1.2) + Q(60, my - 3.5, 60 - 8, my - 1.2) + 'Z', bc);
      if(P.beard === 'bouc' || P.beard === 'barbe') b += path(M(60 - 6, my + 3.5) + Q(60, my + 2, 60 + 6, my + 3.5) + L(60 + 5, Y + 1) + Q(60, Y + 3, 60 - 5, Y + 1) + 'Z', bc);
      if(P.beard === 'barbe') b += path(M(60 - C + 1, 66) + Q(60 - J - 1, 92, 60, Y + 2.5) + Q(60 + J + 1, 92, 60 + C - 1, 66) + L(60 + C - 4, 70) + Q(60 + 10, my + 6, 60, my + 6) + Q(60 - 10, my + 6, 60 - C + 4, 70) + 'Z', bc);
      out.push(grp('pilosite', b));
      out.push(grp('coiffure', hf));
    }
    if(show('uniforme')) out.push(grp('insignes', ui));
    const h = Math.round(px * 140 / 120);
    let body = out.join('');
    const B = opts.bake || G.__VISAGES_BAKE || null;
    if(B && !small){                         // V2.1 : avatar cuit (contour, repères, silhouettes du pack 3D)
      const C = cooked(P, B), m = C.m, G_ = {}, K = B.K, KN = B.KN;
      out.forEach(g => { const k = (g.match(/^<g data-l="([^"]+)"/) || [])[1]; if(k) G_[k] = g; });
      // silhouette extérieure (cou, oreilles) en teinte d'ombre, puis visage (au-dessus du bord de la mâchoire)
      const side = (L, R, k0, k1) => { const r = [], l = []; for(let k = k0; k <= k1; k++){ const y = C.Y(C.ry(m, k)); r.push([C.X(R[k + KN]), y]); l.push([C.X(L[k + KN]), y]); }
        return r.concat([[C.X(0), C.Y(m.top)]], l.reverse()); };
      let nl = -1, nr = 1; for(let k = 0; k <= KN; k++){ nl = Math.max(nl, m.ol[k]); nr = Math.min(nr, m.or[k]); }   // cou : rangée la plus étroite sous le menton
      const ol = m.ol.map((v, k) => k <= KN ? nl : v), or = m.or.map((v, k) => k <= KN ? nr : v);
      const outer = side(ol, or, 0, K - 1); outer.unshift([C.X(nl), 140]); outer.push([C.X(nr), 140]);   // le cou descend sous le col
      const faceK0 = (() => { for(let k = 0; k < K; k++) if(m.xr[k + KN] - m.xl[k + KN] > .004) return k; return 0; })();
      const facePts = side(m.xl, m.xr, faceK0, K - 1).concat([[C.X(0), C.Y(m.chin)]]);
      const dPts = P_ => M(P_[0][0], P_[0][1]) + P_.slice(1).map(p => L(p[0], p[1])).join('') + 'Z';
      const cou = grp('cou', path(closed(outer), sd)), tete = grp('tete', path(closed(facePts), skin));
      // traits de V1.0 recalés sur les repères cuits : yeux (61, 60 ± E) et bouche (my) de V1.0 → repères du 3D
      const E = 11 + 3 * P.eyeGap, my = 61 + 9 + 4 * P.noseS + 8 + 2 * P.chin;
      const ex = (C.X(m.eyeL[0]) - C.X(m.eyeR[0])) / (2 * E), ey = (C.Y(m.mouth[1]) - C.Y((m.eyeL[1] + m.eyeR[1]) / 2)) / (my - 61);
      const tx = C.X((m.eyeL[0] + m.eyeR[0]) / 2) - 60 * ex, ty = C.Y((m.eyeL[1] + m.eyeR[1]) / 2) - 61 * ey;
      const feat = s_ => s_ ? '<g transform="matrix(' + [ex, 0, 0, ey, tx, ty].map(v => (Math.round(v * 1000) / 1000).toString()).join(' ') + ')">' + s_ + '</g>' : '';
      const hk = 'h:' + ({ rase: null, brosse: 'court', court: 'court', degrade: 'court', boucle: 'court', crete: 'court', milong: 'carre', carre: 'carre', nattes: 'carre', afro: 'carre', queue: 'queue', chignon: 'queue' }[P.cut]) + (P.bald ? '*' : '');
      const hair = B.masks[hk] ? grp('coiffure', B.masks[hk].map(Lp => path(poly(Lp, C.map), hc)).join('').replace(/"\/>/g, '" fill-rule="evenodd"/>')) : '';
      const bm = B.masks['b:' + P.beard], beard = bm ? grp('pilosite', bm.map(Lp => path(poly(Lp, C.map), lk.beard)).join('')) :
        (P.beard === 'trois-jours' ? feat(G_.pilosite || '') : '');
      const T = tf(P), bw = '<g transform="matrix(' + [T.bk, 0, 0, T.bk, 60 - 60 * T.bk, 140 * FRAME.neck - 100 * T.bk].map(v => (Math.round(v * 1000) / 1000).toString()).join(' ') + ')">' + (G_.uniforme || '') + (G_.insignes || '') + '</g>';
      body = (G_.fond || '') + cou + bw + tete + feat((G_.visage || '') + (G_.age || '')) + beard + hair;
    }
    else if(opts.frameV2 !== false){            // V2.1 : cadrage commun FRAME (tête mise à l'échelle comme le 3D ; buste ancré au col)
      const T = tf(P), heads = /<g data-l="(coiffure-arriere|cou|oreilles|tete|visage|age|pilosite|coiffure)">/;
      const parts = body.split(/(?=<g data-l=")/), fond = [], bustG = [], headG = [];
      parts.forEach(g => { if(g.startsWith('<g data-l="fond"')) fond.push(g); else if(heads.test(g)) headG.push(g); else bustG.push(g); });
      const bw = '<g transform="matrix(' + [T.bk, 0, 0, T.bk, 60 - 60 * T.bk, 140 * FRAME.neck - 100 * T.bk].map(v => (Math.round(v * 1000) / 1000).toString()).join(' ') + ')">' + bustG.join('') + '</g>';
      const hd = '<g transform="matrix(' + [T.a, 0, 0, T.a, 60 - 60 * T.a, T.b].map(v => (Math.round(v * 1000) / 1000).toString()).join(' ') + ')">' + headG.join('') + '</g>';
      const cou = (headG.join('').match(/<g data-l="cou">[\s\S]*?<\/g>/) || [''])[0];   // le cou passe SOUS le buste
      body = fond.join('') + '<g transform="matrix(' + [T.a, 0, 0, T.a, 60 - 60 * T.a, T.b].map(v => (Math.round(v * 1000) / 1000).toString()).join(' ') + ')">' + cou + '</g>' + bw + hd.replace(cou, '');
    }
    const ids = opts.ids ? '<style>*{opacity:1}g[data-l] *{fill:#000;stroke:#000}' +
      'g[data-l=cou] *,g[data-l=tete] *,g[data-l=oreilles] *,g[data-l=visage] *,g[data-l=age] *{fill:#f00!important;stroke:#f00!important}' +
      'g[data-l=coiffure] *,g[data-l=coiffure-arriere] *{fill:#0f0!important;stroke:#0f0!important}g[data-l=pilosite] *{fill:#ff0!important;stroke:#ff0!important}' +
      'g[data-l=uniforme] *,g[data-l=insignes] *{fill:#00f!important;stroke:#00f!important}' +
      'g[data-l] [fill=none]{fill:none!important}g[data-l=visage] .scl{fill:#fff!important;stroke:none!important}g[data-l=visage] .iris{fill:#f0f!important;stroke:none!important}g[data-l=visage] .pup{fill:#0ff!important;stroke:none!important}' +
      '[opacity=".5"],[opacity=".55"],[opacity=".45"],[opacity=".28"],[opacity=".35"]{display:none}</style><rect width="120" height="140" fill="#000"/>' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140" width="' + px + '" height="' + h + '" stroke-linecap="round" role="img"' + (opts.label ? ' aria-label="' + String(opts.label).replace(/[&<>"]/g, '') + '"' : '') + '>' + ids + body + '</svg>';
  }

  /* ---- AVATAR CUIT (V2.1) : contour, repères et silhouettes cuits depuis le pack 3D (table B, générée par la chaîne) ---- */
  function cooked(P, B){
    const W = morphs(P), b = B.base.slice(), nR = B.K + B.KN + 1;
    for(const k in W){ const d = B.d[k]; if(!d) continue; const w = W[k]; for(let i = 0; i < b.length; i++) b[i] += w * d[i]; }
    const u = (A, i) => A[i] / 1e4, rowsOf = (A, o) => A.slice(10 + o * nR, 10 + (o + 1) * nR).map(v => v / 1e4);
    const g = A => ({ top: u(A, 0), chin: u(A, 1), eyeL: [u(A, 2), u(A, 3)], eyeR: [u(A, 4), u(A, 5)], mouth: [u(A, 6), u(A, 7)], nose: [u(A, 8), u(A, 9)],
      xl: rowsOf(A, 0), xr: rowsOf(A, 1), ol: rowsOf(A, 2), or: rowsOf(A, 3) });
    const m = g(b), n = g(B.base), a = 140 * (FRAME.chin - FRAME.top) / (m.top - m.chin);
    const X = x => 60 + a * x, Y = y => 140 * FRAME.top + a * (m.top - y), ry = (G_, k) => G_.chin + (G_.top - G_.chin) * k / B.K;
    const half = (G_, f) => { const t = clamp(f, -B.KN / B.K, .85) * B.K + B.KN, i = Math.floor(t), r = t - i, w = j => (G_.or[j] - G_.ol[j]) / 2;
      return w(i) + (w(Math.min(nR - 1, i + 1)) - w(i)) * r; };
    const map = (x, y) => { const f = (y - n.chin) / (n.top - n.chin); return [X(x * half(m, f) / half(n, f)), Y(m.chin + f * (m.top - m.chin))]; };
    return { m: m, a: a, X: X, Y: Y, ry: ry, map: map };
  }
  const poly = (L, map) => { const P = []; for(let i = 0; i < L.length; i += 2) P.push(map(L[i] / 1e4, L[i + 1] / 1e4));
    let d = M((P[P.length - 1][0] + P[0][0]) / 2, (P[P.length - 1][1] + P[0][1]) / 2);
    for(let i = 0; i < P.length; i++){ const c = P[i], e = P[(i + 1) % P.length]; d += Q(c[0], c[1], (c[0] + e[0]) / 2, (c[1] + e[1]) / 2); }
    return d + 'Z'; };

  /* cadrage commun : tête (T → FRAME.top, Y → FRAME.chin), buste agrandi et ancré au col (FRAME.neck) */
  function tf(P){ const H = headPts(P), a = 140 * (FRAME.chin - FRAME.top) / (H.Y - H.T); return { a: a, b: 140 * FRAME.top - a * H.T, bk: 1.35 }; }
  /* repères en fractions du cadre (test de cohérence) : yeux, sommet, menton, bouche */
  function marks(P, B){
    if(B){ const C = cooked(P, B), m = C.m, f = p => [C.X(p[0]) / 120, C.Y(p[1]) / 140]; return { eyeL: f(m.eyeL), eyeR: f(m.eyeR), top: C.Y(m.top) / 140, chin: C.Y(m.chin) / 140, mouth: C.Y(m.mouth[1]) / 140 }; }
    const H = headPts(P), T = tf(P), E = 11 + 3 * P.eyeGap, X = x => (60 + T.a * (x - 60)) / 120, Y = y => (T.a * y + T.b) / 140;
    const my = 61 + 9 + 4 * P.noseS + 8 + 2 * P.chin;
    return { eyeL: [X(60 + E), Y(61)], eyeR: [X(60 - E), Y(61)], top: Y(H.T), chin: Y(H.Y), mouth: Y(my) }; }

  /* empreinte perceptive (§ 4) : ce qui se voit à 48 px, uniforme et expression exclus */
  function fingerprint(P, strict){
    const gq = P.grey > .55 ? 'g' : P.hairI;
    if(strict) return [P.gender, P.skinI, P.shape, P.bald ? P.cut + '*' : P.cut, gq, P.beard, P.age < 35 ? 0 : P.age < 50 ? 1 : 2].join('.');
    return [P.gender, P.skinI, P.shape, P.jaw < -.33 ? 0 : P.jaw > .33 ? 2 : 1, P.bald ? P.cut + '*' : P.cut, gq, P.beard,
      P.age < 35 ? 0 : P.age < 50 ? 1 : 2, P.eyeShape, P.browShape, P.nose].join('.');
  }

  G.__VISAGES = { params: params, morphs: morphs, look: look, cooked: cooked, marks: marks, FRAME: FRAME, EYE: EYE, HAIR: HAIR, GREY: GREY, svg: svg, fingerprint: fingerprint, ageOf: ageOf, rngOfSeed: rngOfSeed, LAYERS: LAYERS, JOBS: JOBS, SKIN: SKIN, CUTS: CUTS, MOODS: Object.keys(MOODS), VERSION: '0.2' };
})(typeof window !== 'undefined' ? window : globalThis);
