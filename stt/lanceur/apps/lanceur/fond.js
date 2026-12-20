/* Lanceur STT — fond animé : des étoiles à trois profondeurs qui dérivent et scintillent, deux nébuleuses (bruit fractal
   teinté aux couleurs du jeu) qui se croisent lentement, une étoile filante de temps en temps. Dessiné en 2D sur un canvas
   fixe derrière la page, sans dépendance ni ressource externe (marche hors ligne). Une seule image fixe quand l'utilisateur
   demande moins d'animations (prefers-reduced-motion) ; arrêt quand l'onglet est caché. */
(function () {
  'use strict';
  const toile = document.getElementById('fond');
  if (!toile || !toile.getContext) return;
  const g = toile.getContext('2d');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tactile = matchMedia('(hover: none)').matches;
  let L = 0, H = 0, dpr = 1;
  const bas = document.createElement('canvas'), gb = bas.getContext('2d'), ECH = 0.4;      // nébuleuses : tampon à 40 % de la définition

  /* hasard déterministe (mulberry32) : le même ciel à chaque ouverture */
  function graine(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* bruit de valeur lissé, fractal (4 octaves) : sert de matière aux nébuleuses */
  function nuage(taille, alea, couleurs, force) {
    const n = 8, grille = Array.from({ length: (n + 1) * (n + 1) }, alea);
    const lisse = t => t * t * (3 - 2 * t);
    const bruit = (x, y, f) => {
      const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = lisse(X - i), v = lisse(Y - j);
      const at = (a, b) => grille[((b % n + n) % n) * (n + 1) + ((a % n + n) % n)];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
    const c = document.createElement('canvas'); c.width = c.height = taille;
    const x = c.getContext('2d'), img = x.createImageData(taille, taille), d = img.data;
    for (let py = 0; py < taille; py++) for (let px = 0; px < taille; px++) {
      const u = px / taille, v = py / taille;
      const w = bruit(u + 0.35 * bruit(u, v, 2), v + 0.35 * bruit(v, u, 2), 1.4);        // un peu de déformation : des volutes
      let s = 0, a = 0.5, f = 1;
      for (let o = 0; o < 4; o++) { s += a * bruit(u + w, v - w, f * 1.7); a *= 0.5; f *= 2; }
      const dx = u - 0.5, dy = v - 0.5, bord = Math.max(0, 1 - Math.hypot(dx, dy) * 2.05);  // fondu aux bords : pas de carré visible
      const k = Math.pow(Math.max(0, s - 0.24) / 0.5, 1.25) * bord * force;
      const m = Math.min(1, k * 1.5), p = (py * taille + px) * 4;
      const [c1, c2] = couleurs;
      d[p] = c1[0] + (c2[0] - c1[0]) * m; d[p + 1] = c1[1] + (c2[1] - c1[1]) * m; d[p + 2] = c1[2] + (c2[2] - c1[2]) * m;
      d[p + 3] = Math.min(255, k * 255);
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  const alea = graine(20261122);
  /* couleurs du jeu : cyan du HUD et violet de la distorsion ; ambre du logo et rose de la brume des étoiles chaudes */
  const nebuleuses = [
    { img: nuage(220, alea, [[25, 130, 165], [165, 120, 255]], 1.25), x: 0.74, y: 0.26, taille: 1.3, vx: 0.011, vy: 0.007, rot: 0.010, alpha: 0.85 },
    { img: nuage(220, alea, [[170, 70, 90], [255, 175, 105]], 1.15), x: 0.18, y: 0.8, taille: 1.15, vx: -0.009, vy: -0.006, rot: -0.013, alpha: 0.7 },
    { img: nuage(220, alea, [[20, 90, 140], [94, 234, 212]], 0.9), x: 0.45, y: 0.5, taille: 0.9, vx: 0.007, vy: -0.009, rot: 0.016, alpha: 0.4 },
  ];
  /* étoiles : [x, y, rayon, phase, vitesse de scintillement, couleur] par couche de profondeur */
  const teintes = ['232,237,245', '255,236,200', '190,225,255', '255,200,170'];
  function etoiles(nb, rmin, rmax) {
    return Array.from({ length: nb }, () => ({ x: alea(), y: alea(), r: rmin + alea() * (rmax - rmin), p: alea() * 6.283,
      f: 0.6 + alea() * 2.2, c: teintes[Math.floor(alea() * teintes.length)] }));
  }
  const couches = [
    { liste: etoiles(150, 0.4, 0.8), vitesse: 2.5, prof: 0.2, alpha: 0.55 },
    { liste: etoiles(60, 0.7, 1.3), vitesse: 6, prof: 0.5, alpha: 0.8 },
    { liste: etoiles(22, 1.2, 2.2), vitesse: 13, prof: 1, alpha: 1, halo: true },
  ];

  let filante = null, prochaine = 4;
  let px = 0, py = 0, cx = 0, cy = 0;         // parallaxe de la souris, lissée
  function dimensions() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    L = innerWidth; H = innerHeight;
    toile.width = Math.round(L * dpr); toile.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    bas.width = Math.ceil(L * ECH); bas.height = Math.ceil(H * ECH); gb.setTransform(ECH, 0, 0, ECH, 0, 0);
  }

  function image(t) {
    g.clearRect(0, 0, L, H); gb.clearRect(0, 0, L, H);
    cx += (px - cx) * 0.04; cy += (py - cy) * 0.04;
    gb.globalCompositeOperation = 'screen';
    for (const n of nebuleuses) {
      const s = Math.max(L, H) * n.taille, ox = Math.sin(t * n.vx * 6.283 + n.x * 9) * L * 0.08, oy = Math.cos(t * n.vy * 6.283 + n.y * 9) * H * 0.07;
      gb.save();
      gb.translate(n.x * L + ox + cx * 14, n.y * H + oy + cy * 14); gb.rotate(t * n.rot);
      gb.globalAlpha = n.alpha * (0.88 + 0.12 * Math.sin(t * 0.25 + n.x * 5));
      gb.drawImage(n.img, -s / 2, -s / 2, s, s);
      gb.restore();
    }
    g.drawImage(bas, 0, 0, L, H);
    for (const c of couches) {
      const dec = (t * c.vitesse) / L;
      for (const e of c.liste) {
        let x = (e.x - dec) % 1; if (x < 0) x += 1;
        const X = x * L + cx * 22 * c.prof, Y = e.y * H + cy * 22 * c.prof;
        const sc = 0.65 + 0.35 * Math.sin(t * e.f + e.p);
        g.fillStyle = 'rgba(' + e.c + ',' + (c.alpha * sc).toFixed(3) + ')';
        g.beginPath(); g.arc(X, Y, e.r, 0, 6.283); g.fill();
        if (c.halo && sc > 0.8) { g.fillStyle = 'rgba(' + e.c + ',' + (0.12 * sc).toFixed(3) + ')'; g.beginPath(); g.arc(X, Y, e.r * 4, 0, 6.283); g.fill(); }
      }
    }
    g.globalCompositeOperation = 'source-over';
    if (voy) saut(t);
    if (filante) {
      const f = filante, k = (t - f.t0) / f.duree;
      if (k >= 1) filante = null;
      else {
        const x = f.x + f.dx * k, y = f.y + f.dy * k, a = Math.sin(k * Math.PI);
        const gr = g.createLinearGradient(x, y, x - f.dx * 0.12, y - f.dy * 0.12);
        gr.addColorStop(0, 'rgba(255,236,210,' + (0.9 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,180,84,0)');
        g.strokeStyle = gr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - f.dx * 0.12, y - f.dy * 0.12); g.stroke();
      }
    } else if (t > prochaine) {
      const a = (0.1 + alea() * 0.5) * L;
      filante = { t0: t, duree: 1.1 + alea() * 0.5, x: a, y: alea() * H * 0.4, dx: L * (0.25 + alea() * 0.2), dy: H * (0.12 + alea() * 0.18) };
      prochaine = t + 7 + alea() * 6;
    }
  }

  /* le voyage (un clic hors des vignettes) : les étoiles s'étirent en traits qui jaillissent du centre, de plus en plus vite, un éclair
     au milieu (c'est là que lanceur.js change de page), puis tout ralentit. Pas de moteur 3D : le lanceur reste léger. */
  let voy = null;
  const traits = Array.from({ length: 260 }, () => ({ a: alea() * 6.283, z: alea(), v: 0.6 + alea() * 0.9, c: alea() }));
  function saut(t) {
    if (voy.debut === null) voy.debut = t;
    const k = (t - voy.debut) / voy.duree;
    if (k >= 1) { voy = null; return; }
    const env = Math.pow(Math.sin(k * Math.PI), 1.4), prog = k * k * (3 - 2 * k) * 3.2, R = Math.hypot(L, H) / 2;
    g.globalCompositeOperation = 'lighter';
    for (const s of traits) {
      const zt = s.z + prog * s.v, zq = zt - env * 0.3 * s.v;
      const tete = Math.pow(zt % 1, 2) * R, queue = Math.pow(((zq % 1) + 1) % 1, 2) * R;
      if (queue > tete) continue;                         // la traînée a franchi le bord : on la saute
      const ca = Math.cos(s.a), sa = Math.sin(s.a), x0 = L / 2 + ca * queue, y0 = H / 2 + sa * queue, x1 = L / 2 + ca * tete, y1 = H / 2 + sa * tete;
      const col = s.c < 0.55 ? '255,255,255' : s.c < 0.8 ? '94,234,212' : '255,180,84';
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(1, 'rgba(' + col + ',' + (0.35 + 0.65 * env).toFixed(3) + ')');
      g.strokeStyle = gr; g.lineWidth = 0.7 + 2 * tete / R; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    const eclair = Math.exp(-Math.pow((k - 0.5) / 0.09, 2));
    const lueur = g.createRadialGradient(L / 2, H / 2, 0, L / 2, H / 2, R * 0.9);
    lueur.addColorStop(0, 'rgba(210,235,255,' + (0.55 * env * env + 0.4 * eclair).toFixed(3) + ')'); lueur.addColorStop(1, 'rgba(94,234,212,0)');
    g.fillStyle = lueur; g.fillRect(0, 0, L, H);
    g.fillStyle = 'rgba(255,255,255,' + (0.7 * eclair).toFixed(3) + ')'; g.fillRect(0, 0, L, H);
    g.globalCompositeOperation = 'source-over';
  }
  /* voyage(secondes) : lance le saut ; faux quand il n'y a rien à animer (animations réduites) */
  self.__FOND = { voyage(duree) { if (reduit) return false; voy = { debut: null, duree }; return true; } };

  dimensions();
  addEventListener('resize', () => { dimensions(); if (reduit) image(8); });
  if (reduit) { image(8); toile.classList.add('pret'); return; }      // une image fixe
  if (!tactile) addEventListener('pointermove', e => { px = e.clientX / L - 0.5; py = e.clientY / H - 0.5; }, { passive: true });
  let t0 = null, vu = true;
  document.addEventListener('visibilitychange', () => { vu = !document.hidden; if (vu) { t0 = null; requestAnimationFrame(boucle); } });
  let dernier = 0;
  function boucle(ts) {
    if (!vu) return;
    if (ts - dernier < 30) { requestAnimationFrame(boucle); return; }      // 30 images par seconde : la dérive est lente, la page garde de la marge
    dernier = ts;
    if (t0 === null) t0 = ts - (self.__fondT || 0) * 1000;
    const t = (ts - t0) / 1000; self.__fondT = t;
    const r = document.documentElement.classList;
    if (document.documentElement.dataset.theme !== 'light' || r.contains('ouverture') || r.contains('voyage')) image(t);      // thème clair : canvas masqué (sauf ouverture et voyage), rien à dessiner
    if (!toile.classList.contains('pret')) toile.classList.add('pret');      // fondu d'entrée à la première image
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
})();
