// COPIÉ par outils/stt.mjs : ne pas modifier ici. Source : shared/transition-ville.js de STT.
/* eslint-disable */
/* =========================================================================
   TRANSITIONS VERS UNE VILLE — window.__TRANSVILLE (module partagé)
   Au sortir des nuages, la ville apparaît d'abord dans les lettres de son nom, puis le reste s'ouvre. Dix manières de le
   faire, d'après l'ouverture de la visite de Basse-Lumière (« on traverse le I de LUMIÈRE »).
   Un canevas 2D posé sur l'image de la ville : une plaque opaque (les nuages), percée peu à peu. Ni THREE ni DOM ici, sauf des
   canevas hors écran. Tout est une fonction de l'avancement k (0 → 1) : on peut suspendre, reprendre, redimensionner, revenir.
     const T = __TRANSVILLE.create({ nom, id, graine, police, couvrir });
     T.dessine(ctx, w, h, dpr, k, t);      // k = 0 : plaque pleine (on change de scène dessous) ; k = 1 : plus rien
     __TRANSVILLE.tirer({ lire, ecrire })  // une autre à chaque fois : les dix passent avant qu'une revienne
   couvrir(g, w, h, t) peint la matière de la plaque (opaque) ; par défaut, des nuages de nuit.
   Aucun tirage dans les flux du monde. Pas d'éclairs : le néon s'allume une lettre à la fois.
   ========================================================================= */
window.__TRANSVILLE = (function(){
  'use strict';
  const PI = Math.PI, borne = (v, a, b) => v < a ? a : v > b ? b : v, pas = (a, b, x) => { x = borne((x - a)/(b - a), 0, 1); return x*x*(3 - 2*x); };
  const mix = (a, b, k) => a + (b - a)*k, toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function semis(s){ let h = 2166136261; s = String(s); for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function(){ h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; }; }

  /* ---------- la matière par défaut : des nuages de nuit, trois couches qui s'ouvrent depuis le centre ---------- */
  let TUILE = null;
  function tuile(){
    if(TUILE) return TUILE;
    const N = 256, cv = toile(N, N), g = cv.getContext('2d'), im = g.createImageData(N, N), r = semis('nuages'), G = {};
    [6, 12, 24, 48].forEach(p => { G[p] = new Float32Array(p*p); for(let i = 0; i < p*p; i++) G[p][i] = r(); });
    const bruit = (x, y, p) => { const a = Math.floor(x), b = Math.floor(y), u = pas(0, 1, x - a), v = pas(0, 1, y - b), q = (i, j) => G[p][(j % p)*p + i % p]; return mix(mix(q(a, b), q(a + 1, b), u), mix(q(a, b + 1), q(a + 1, b + 1), u), v); };
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ let s = 0, a = .5; for(const p of [6, 12, 24, 48]){ s += a*bruit(x/N*p, y/N*p, p); a *= .5; } const i = (y*N + x)*4; im.data[i] = 128; im.data[i + 1] = 138; im.data[i + 2] = 160; im.data[i + 3] = 255*pas(.36, .78, s); }
    g.putImageData(im, 0, 0); return TUILE = cv;
  }
  function nuages(g, w, h, t){
    g.fillStyle = '#0e121c'; g.fillRect(0, 0, w, h); const motif = g.createPattern(tuile(), 'repeat');
    for(let i = 0; i < 3; i++){ const p = (t*.2 + i/3) % 1, s = .4*Math.pow(6, p)*Math.max(w, h)/256; g.save(); g.globalAlpha = Math.sin(PI*p)*.95; g.translate(w/2, h/2); g.scale(s, s); g.fillStyle = motif; g.fillRect(-w/(2*s), -h/(2*s), w/s, h/s); g.restore(); }
  }

  /* ---------- une transition prête à dessiner ---------- */
  function create(o){
    const T = { id: o.id, nom: (o.nom || '').trim().toUpperCase() || '·', police: o.police || '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace', graine: o.graine || o.nom || '', lueur: o.lueur || '#5eead4', chaud: o.chaud || '#ffb454' };
    const F = FORMES[o.id] || FORMES.traversee, couvrir = o.couvrir || nuages; let P = null, C = null, cle = '';
    T.duree = F.duree;

    /* le nom, en une, deux ou trois lignes : le découpage qui donne les plus grandes lettres */
    function mise(w, h){
      const m = toile(8, 8).getContext('2d'), mots = T.nom.match(/[^\s-]+-?|-/g) || [T.nom], n = mots.length, joint = L => L.reduce((a, m) => a + (!a || a.endsWith('-') ? '' : ' ') + m, ''),   /* on coupe aux espaces et après les traits d'union */
         essais = []; m.font = `800 100px ${T.police}`;
      (function couper(i, L){ if(i === n) return void essais.push(L); for(let j = i + 1; j <= n; j++) if(L.length < 3) couper(j, L.concat(joint(mots.slice(i, j)))); })(0, []);
      let best = null; for(const L of essais){ const e = L.slice(1).some(s => s.normalize('NFD') !== s) ? 1.14 : .96, large = Math.max(...L.map(s => m.measureText(s).width))/100, f = Math.min(w*.86/large, h*.62/(L.length*.96*e), h*.42); if(!best || f > best.f*1.04) best = { L, f, e }; }
      const f = T.f = best.f, H = best.L.length*f*best.e; T.lignes = best.L; T.l = []; m.font = `800 ${f}px ${T.police}`;
      best.L.forEach((s, i) => { const W = m.measureText(s).width, y = h/2 - H/2 + f*best.e*i + f*(.37 + best.e/2); let x = w/2 - W/2; for(const c of s){ const q = m.measureText(c).width; if(c !== ' ') T.l.push({ c, x, y, w: q, i: T.l.length }); x += q; } });
      T.haut = h/2 - H/2; T.bas = h/2 + H/2;
      /* carte des distances aux lettres, dehors et dedans : le plein le plus large sert de porte, le reste dit qui s'ouvre d'abord */
      const e = Math.min(1, 420/Math.max(w, h)), a = Math.max(2, Math.round(w*e)), b = Math.max(2, Math.round(h*e)), c = toile(a, b), g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(a/w, 0, 0, b/h, 0, 0); g.font = m.font; for(const l of T.l) g.fillText(l.c, l.x, l.y);
      const d = g.getImageData(0, 0, a, b).data, dehors = new Float32Array(a*b), dedans = new Float32Array(a*b); for(let i = 0; i < a*b; i++){ const p = d[i*4 + 3] > 127; dehors[i] = p ? 0 : 1e6; dedans[i] = p ? 1e6 : 0; }
      for(const D of [dehors, dedans]) for(const s of [1, -1]) for(let j = s > 0 ? 0 : b - 1; j >= 0 && j < b; j += s) for(let i = s > 0 ? 0 : a - 1; i >= 0 && i < a; i += s){ let v = D[j*a + i]; const q = (x, y, k) => { if(x >= 0 && x < a && y >= 0 && y < b){ const u = D[y*a + x] + k; if(u < v) v = u; } }; q(i - s, j, 1); q(i, j - s, 1); q(i - s, j - s, 1.414); q(i + s, j - s, 1.414); D[j*a + i] = v; }
      let r = 0; T.porte = { x: w/2, y: h/2, r: f*.08 }; for(let j = 0; j < b; j++) for(let i = 0; i < a; i++){ const v = dedans[j*a + i]; if(v < 1e5){ const q = v*(1 - .25*Math.hypot(i/a - .5, j/b - .5)); if(q > r){ r = q; T.porte = { x: (i + .5)/a*w, y: (j + .5)/b*h, r: Math.max(1, v - .7)/e }; } } }
      T.loin = (x, y) => dehors[borne(Math.floor(y/h*b), 0, b - 1)*a + borne(Math.floor(x/w*a), 0, a - 1)]/e; T.max = Math.max(T.loin(0, 0), T.loin(w - 1, 0), T.loin(0, h - 1), T.loin(w - 1, h - 1));
      T.r = semis(T.graine + ':' + T.id); T.w = w; T.h = h; T.D = Math.hypot(w, h); T.x = {}; if(F.prepare) F.prepare(T, w, h);
    }
    /* la plaque : la matière, assombrie pour que les lettres se lisent, plus un bord un peu plus noir */
    T.plaque = function(g, t, sombre){ const c = C.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; couvrir(c, C.width, C.height, t); g.drawImage(C, 0, 0, T.w, T.h); g.fillStyle = `rgba(6,10,20,${sombre})`; g.fillRect(0, 0, T.w, T.h); g.fillStyle = '#000'; };
    T.ecris = function(g, trait){ g.font = `800 ${T.f}px ${T.police}`; for(const l of T.l) trait ? g.strokeText(l.c, l.x, l.y) : g.fillText(l.c, l.x, l.y); };
    /* lettres percées, avec un liseré clair ; ouvert : 0 → 1 */
    T.perce = function(g, ouvert, lisere, ep){ if(ouvert <= 0) return; g.save(); g.lineJoin = 'round'; if(lisere > 0){ g.globalAlpha = lisere*ouvert; g.strokeStyle = 'rgba(214,232,255,.9)'; g.lineWidth = ep || 3; T.ecris(g, true); } g.globalCompositeOperation = 'destination-out'; g.globalAlpha = ouvert; T.ecris(g); g.restore(); };
    T.hors = function(d){ if(!P) P = toile(T.w*d, T.h*d); const g = P.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, P.width, P.height); g.setTransform(d, 0, 0, d, 0, 0); return g; };
    T.dessine = function(ctx, w, h, d, k, t){
      const q = w + '|' + h + '|' + d; if(q !== cle){ cle = q; P = null; C = toile(w*.5, h*.5); mise(w, h); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); if(k >= 1) return;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.save(); F.dessine(ctx, T, Math.max(0, k), t || 0, d, () => P); ctx.restore();
    };
    return T;
  }

  const FORMES = {};

  /* 1. On traverse la lettre au plein le plus large, comme le I de la visite */
  FORMES.traversee = { nom: 'Traverser la lettre', duree: 4, dessine(g, T, k, t){
    const e = pas(0, .16, k), Z = 1.25*T.D/(2*T.porte.r), p = borne((k - .34)/.66, 0, 1), z = mix(.93, 1, pas(0, .34, k))*Math.exp(Math.log(Z)*Math.pow(p, 1.7)), c = pas(0, .55, p), X = mix(T.porte.x, T.w/2, c), Y = mix(T.porte.y, T.h/2, c);
    T.plaque(g, t, mix(0, .58, e)); g.save(); g.translate(X, Y); g.scale(z, z); g.translate(-T.porte.x, -T.porte.y); g.font = `800 ${T.f}px ${T.police}`; g.lineJoin = 'round';
    const L = T.l.filter(l => { const x = X + (l.x - T.porte.x)*z, y = Y + (l.y - T.porte.y)*z; return x < T.w && x + l.w*z > 0 && y - T.f*z < T.h && y + T.f*.3*z > 0; });
    if(z < 8){ g.globalAlpha = e*(1 - pas(2, 8, z)); g.strokeStyle = 'rgba(214,232,255,.85)'; g.lineWidth = 3/z; for(const l of L) g.strokeText(l.c, l.x, l.y); }
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = e; for(const l of L) g.fillText(l.c, l.x, l.y); g.restore();
  } };

  /* 2. Les lettres gonflent, se touchent, et finissent par tout prendre */
  FORMES.crue = { nom: 'La crue', duree: 3.8, dessine(g, T, k, t){
    const e = pas(0, .16, k), p = borne((k - .36)/.64, 0, 1), lw = 2*(T.max + 20)*Math.pow(p, 2.6); T.plaque(g, t, mix(0, .58, e)); T.perce(g, e, .8*(1 - p)); if(lw < .4) return; if(p > .985){ g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, T.w, T.h); return; }
    g.lineJoin = g.lineCap = 'round'; g.globalCompositeOperation = 'source-atop'; for(const [m, a] of lw < T.f*.6 ? [[34, .12], [18, .22], [7, .8]] : [[22, .22], [7, .8]]){ g.globalAlpha = a*(1 - pas(.7, 1, p)*.6); g.strokeStyle = T.lueur; g.lineWidth = lw + m; T.ecris(g, true); }
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.lineWidth = lw; T.ecris(g, true); T.ecris(g);
  } };

  /* 3. Un sas : des panneaux inclinés coulissent, un vers le haut, un vers le bas, et le nom se défait avec eux */
  FORMES.sas = { nom: 'Le sas', duree: 3.8, prepare(T, w, h){ const n = borne(Math.round(w/130), 5, 11), i = Math.tan(.2)*h; T.x.n = n; T.x.i = i; T.x.b = (w + i)/n; T.x.o = Array.from({ length: n }, (_, j) => .5*Math.abs(j - (n - 1)/2)/((n - 1)/2) + .12*T.r()); },
    dessine(g, T, k, t, d, P){ const e = pas(0, .16, k), { n, i, b, o } = T.x, q = T.hors(d); T.plaque(q, t, mix(0, .6, e)); T.perce(q, e, .8); if(k < .38) g.drawImage(P(), 0, 0, T.w, T.h);
      for(let j = 0; j < n; j++){ const p = borne((k - .38 - .2*o[j])/.42, 0, 1), s = (j % 2 ? 1 : -1)*(p < .16 ? pas(0, .16, p)*.012 : .012 + 1.06*Math.pow((p - .16)/.84, 2.4))*T.h, x = j*b; if(Math.abs(s) >= T.h*1.05) continue;
        g.save(); g.translate(0, s); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + b + .5, 0); g.lineTo(x + b - i + .5, T.h); g.lineTo(x - i, T.h); g.closePath(); g.clip(); if(k >= .38) g.drawImage(P(), 0, 0, T.w, T.h);
        const v = pas(.02, .2, k); g.globalAlpha = v; g.lineWidth = 3; g.strokeStyle = 'rgba(0,4,12,.7)'; g.beginPath(); g.moveTo(x + b, 0); g.lineTo(x + b - i, T.h); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(190,214,245,.45)'; g.beginPath(); g.moveTo(x + 1, 0); g.lineTo(x - i + 1, T.h); g.stroke();
        if(p > 0){ g.globalAlpha = .9*(1 - p); g.strokeStyle = T.chaud; g.lineWidth = 4; g.beginPath(); const y = j % 2 ? 2 : T.h - 2, u = j % 2 ? x : x - i; g.moveTo(u, y); g.lineTo(u + b, y); g.stroke(); } g.restore(); }
    } };

  /* 4. Un diaphragme : neuf lames tournent et s'écartent */
  FORMES.iris = { nom: "L'iris", duree: 3.8, dessine(g, T, k, t, d, P){
    const N = 9, e = pas(0, .16, k), p = borne((k - .4)/.6, 0, 1), R = (.62*T.D)*Math.pow(p, 1.9), a = .25 + 1.5*pas(0, 1, p), q = T.hors(d), cx = T.w/2, cy = T.h/2, b = .24*pas(0, 1, p), s = Math.cos(b) + Math.max(T.w/T.h, T.h/T.w)*Math.sin(b); T.plaque(q, t, mix(0, .6, e)); T.perce(q, e, .8);
    g.save(); g.translate(cx, cy); g.rotate(b); g.scale(s, s); g.drawImage(P(), -cx, -cy, T.w, T.h); g.restore();
    const S = i => [cx + R*Math.cos(a + i*2*PI/N), cy + R*Math.sin(a + i*2*PI/N)], v = pas(.16, .4, k); g.lineCap = 'round';
    for(let i = 0; i < N; i++){ const [x, y] = S(i), [u, w] = R > 1 ? S(i + 1) : [cx + Math.cos(a + (i + .8)*2*PI/N), cy + Math.sin(a + (i + .8)*2*PI/N)], l = Math.hypot(u - x, w - y) || 1, dx = (u - x)/l, dy = (w - y)/l, G = g.createLinearGradient(u, w, u + dy*78, w - dx*78); G.addColorStop(0, `rgba(0,4,12,${.5*v})`); G.addColorStop(1, 'rgba(0,4,12,0)');
      g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx*T.D*1.4, y + dy*T.D*1.4); g.lineTo(x + dx*T.D*1.4 + dy*80, y + dy*T.D*1.4 - dx*80); g.lineTo(x + dy*80, y - dx*80); g.closePath(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = G; g.fill(); g.globalAlpha = v; g.strokeStyle = 'rgba(190,214,245,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx*T.D*1.4, y + dy*T.D*1.4); g.stroke(); g.restore(); }
    if(R > 1){ g.beginPath(); for(let i = 0; i < N; i++) g.lineTo(...S(i)); g.closePath(); g.globalAlpha = 1; g.strokeStyle = T.chaud; g.lineWidth = 5; g.stroke(); g.globalCompositeOperation = 'destination-out'; g.fill(); }
  } };

  /* 5. La buée : on écrit au doigt sur la vitre, puis les gouttes la lavent */
  FORMES.buee = { nom: 'La buée', duree: 4.8, prepare(T, w, h){ const n = borne(Math.round(w/22), 16, 64); T.x.n = n; T.x.g = Array.from({ length: n }, (_, i) => { const x = (i + .15 + .7*T.r())*w/n; return { x, y: -20 - 60*T.r(), d: T.r(), v: .75 + .5*T.r(), a: 3 + 7*T.r(), f: .012 + .02*T.r(), p: 6.28*T.r(), l: .35 + .5*T.r() }; });
      for(const l of T.l) if(T.r() < .75) T.x.g.push({ x: l.x + l.w*(.3 + .4*T.r()), y: l.y - T.f*.06, d: -.55 + .35*T.r(), v: .5 + .4*T.r(), a: 2 + 3*T.r(), f: .02, p: 6.28*T.r(), l: .22, c: 1 }); },
    dessine(g, T, k, t){ const { n, g: L } = T.x, b = T.w/n; T.plaque(g, t, .12); g.fillStyle = `rgba(150,172,200,${.3*pas(0, .1, k)})`; g.fillRect(0, 0, T.w, T.h);
      g.save(); g.globalCompositeOperation = 'destination-out'; g.lineJoin = 'round'; g.lineWidth = T.f*.035; g.font = `800 ${T.f}px ${T.police}`; const N = T.l.length; for(const l of T.l){ const p = borne((k - .03 - .27*l.i/N)/(.05 + .27/N), 0, 1); if(!p) continue; g.save(); g.beginPath(); g.rect(l.x - 4, l.y - T.f*.95, l.w + 8, T.f*1.25*p); g.clip(); g.globalAlpha = .92; g.strokeText(l.c, l.x, l.y); g.fillText(l.c, l.x, l.y); g.restore(); } g.restore();
      const large = pas(.78, 1, k), T0 = q => q.c ? .4 + .2*q.d : .46 + .3*q.d, course = q => borne((k - Math.max(.3, T0(q)))/(.3/q.v), 0, 1); g.lineCap = g.lineJoin = 'round';
      for(const q of L){ const p = course(q); if(!p) continue; const y1 = q.y + (T.h + 60 - q.y)*Math.pow(p, 1.5), ep = q.c ? T.f*.05 + b*2.2*large : b*(q.l + 2.4*large); g.globalCompositeOperation = 'destination-out'; g.lineWidth = ep; g.beginPath(); for(let y = q.y; ; y += 14){ const v = Math.min(y, y1); g.lineTo(q.x + q.a*Math.sin(v*q.f + q.p), v); if(y >= y1) break; } g.stroke();
        if(p < 1 && large < .5){ const x = q.x + q.a*Math.sin(y1*q.f + q.p), r = Math.max(3, Math.min(9, ep*.62)); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(205,224,245,.5)'; g.beginPath(); g.ellipse(x, y1, r, r*1.35, 0, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - r*.3, y1 - r*.45, r*.28, 0, 6.3); g.fill(); } }
      if(large > .6){ g.globalCompositeOperation = 'destination-out'; g.globalAlpha = pas(.6, 1, large); g.fillStyle = '#000'; g.fillRect(0, 0, T.w, T.h); }
    } };

  /* 6. Les nuages s'écartent, en commençant autour du nom */
  FORMES.nuages = { nom: 'La trouée', duree: 4.2, prepare(T, w, h){ const c = T.x.c = toile(96, 96), g = c.getContext('2d'), G = g.createRadialGradient(48, 48, 6, 48, 48, 48); G.addColorStop(0, 'rgba(0,0,0,1)'); G.addColorStop(.45, 'rgba(0,0,0,.82)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(0, 0, 96, 96); T.x.m = toile(w*.25, h*.25);
      const s = Math.sqrt(w*h/150), L = T.x.b = []; for(let y = -s*.5; y < h + s; y += s) for(let x = -s*.5; x < w + s; x += s){ const X = x + s*(T.r() - .5)*.9, Y = y + s*(T.r() - .5)*.9; L.push({ x: X, y: Y, r: s*(1.15 + .8*T.r()), d: .78*T.loin(borne(X, 0, w - 1), borne(Y, 0, h - 1))/T.max*1.1 + .2*T.r(), a: (T.r() - .5)*.9 }); } },
    dessine(g, T, k, t){ const e = pas(0, .2, k); T.plaque(g, t, mix(0, .42, e)); g.save(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(214,232,255,1)'; for(const [l, a] of [[.2, .05], [.14, .08], [.09, .1]]){ g.lineWidth = T.f*l; g.globalAlpha = a*e; T.ecris(g, true); } g.strokeStyle = '#000'; g.globalCompositeOperation = 'destination-out'; for(const [l, a] of [[.12, .12], [.07, .2], [.03, .35]]){ g.lineWidth = T.f*l; g.globalAlpha = a*e; T.ecris(g, true); } g.globalAlpha = e; T.ecris(g); g.restore();
      const f = pas(.38, .46, k); if(!f) return; const m = T.x.m, c = m.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, m.width, m.height); if(f < 1){ c.globalAlpha = 1 - f; c.fillStyle = '#000'; c.fillRect(0, 0, m.width, m.height); } c.setTransform(m.width/T.w, 0, 0, m.height/T.h, 0, 0);
      for(const b of T.x.b){ const p = borne((k - .4 - .34*b.d)/.32, 0, 1); if(p >= 1) continue; const u = p*p*(1.5 - .5*p), a = b.a*u, dx = (b.x - T.w/2)*(1 + .7*u), dy = (b.y - T.h/2)*(1 + .7*u), r = b.r*(1 + .2*u)*(1 - .55*u); c.globalAlpha = 1 - pas(.55, 1, p); c.drawImage(T.x.c, T.w/2 + dx*Math.cos(a) - dy*Math.sin(a) - r, T.h/2 + dx*Math.sin(a) + dy*Math.cos(a) - r, 2*r, 2*r); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .8; c.drawImage(m, 0, 0);   /* bords des bouffées plus francs */
      g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(m, 0, 0, T.w, T.h);
    } };

  /* 7. L'enseigne : les tubes s'allument, un trait file d'un bord à l'autre, et la nuit s'ouvre en deux */
  FORMES.neon = { nom: "L'enseigne", duree: 4.2, prepare(T){ T.x.a = T.l.map(() => .03 + .2*T.r()); T.x.t = T.r() < .5 ? ['255,92,170', '#ff5caa'] : ['94,234,212', '#5eead4']; T.x.y = T.lignes.length === 2 ? T.h/2 + T.f*.03 : T.bas + T.f*.06; },
    dessine(g, T, k, t, d, P){ const [c, C] = T.x.t, q = T.hors(d), y0 = T.x.y, o = pas(.24, .38, k), f = pas(.4, .54, k), p = borne((k - .56)/.44, 0, 1), s = Math.pow(p, 2.2); T.plaque(q, t, mix(0, .74, pas(0, .12, k)));
      q.lineJoin = 'round'; q.font = `800 ${T.f}px ${T.police}`; const lum = i => { const u = k - T.x.a[i]; return u < 0 ? 0 : u < .015 ? .5 : u < .03 ? .15 : 1; };
      for(const [ep, a] of [[T.f*.3, .07], [T.f*.16, .12], [T.f*.08, .25]]){ q.lineWidth = ep; q.strokeStyle = `rgba(${c},${a})`; T.l.forEach((l, i) => { q.globalAlpha = lum(i); if(lum(i)) q.strokeText(l.c, l.x, l.y); }); }
      q.globalAlpha = o; q.globalCompositeOperation = 'destination-out'; T.ecris(q); q.globalCompositeOperation = 'source-over'; for(const [ep, col] of [[T.f*.035, C], [T.f*.014, '#fff']]){ q.lineWidth = Math.max(1.2, ep); q.strokeStyle = col; T.l.forEach((l, i) => { q.globalAlpha = lum(i); if(lum(i)) q.strokeText(l.c, l.x, l.y); }); } q.globalAlpha = 1;
      for(const h of [-1, 1]){ const dy = h*s*(h < 0 ? y0 : T.h - y0)*1.04, a = h < 0 ? 0 : y0, b = h < 0 ? y0 : T.h - y0; g.drawImage(P(), 0, a*d, T.w*d, b*d, 0, a + dy, T.w, b); if(f){ const x = T.w/2*f, y = y0 + dy; g.globalAlpha = 1 - pas(.8, 1, p); for(const [ep, col] of [[26, `rgba(${c},.1)`], [12, `rgba(${c},.25)`], [5, C], [2, '#fff']]){ g.strokeStyle = col; g.lineWidth = ep; g.lineCap = 'round'; g.beginPath(); g.moveTo(T.w/2 - x, y); g.lineTo(T.w/2 + x, y); g.stroke(); } g.globalAlpha = 1; } }
    } };

  /* 8. La trame : le nom s'affiche point par point, puis les points grandissent de proche en proche */
  FORMES.trame = { nom: 'La trame', duree: 3.8, prepare(T, w, h){ const p = T.x.p = Math.max(6, Math.sqrt(w*h/7200)), L = T.x.c = []; let j = 0; for(let y = 0; y < h + p; y += p*.866, j++) for(let x = (j % 2)*p/2; x < w + p; x += p){ const d = T.loin(Math.min(x, w - 1), Math.min(y, h - 1)); L.push(x, y, d < p*.3 ? -1 : d/T.max, T.r()); } },
    dessine(g, T, k, t){ const { p, c } = T.x, R = p*.6; T.plaque(g, t, mix(0, .6, pas(0, .16, k))); const F = borne((k - .36)/.64, 0, 1), o = 1.25*Math.pow(F, 1.5), V = new Path2D(), B = new Path2D(); let n = 0;
      for(let i = 0; i < c.length; i += 4){ const x = c[i], y = c[i + 1], q = c[i + 2]; let r; if(q < 0) r = R*pas(0, .1, k - .02 - .16*c[i + 3])*mix(.8, 1, pas(0, .1, F)); else { const u = (o - q - .06*c[i + 3])/.2; r = R*borne(u, 0, 1); if(u > -.28 && u < .5){ B.moveTo(x + R*.5, y); B.arc(x, y, R*.5, 0, 6.3); n++; } } if(r > .3){ V.moveTo(x + r, y); V.arc(x, y, r, 0, 6.3); } }
      if(n){ g.globalAlpha = .75; g.fillStyle = T.lueur; g.fill(B); g.globalAlpha = 1; } g.globalCompositeOperation = 'destination-out'; g.fill(V);
    } };

  /* 9. Le tableau des arrivées : les palettes cherchent leurs lettres, puis tombent une à une */
  FORMES.arrivees = { nom: 'Le tableau des arrivées', duree: 4.6, prepare(T, w, h){
      const L = T.lignes, m = Math.max(...L.map(s => s.length)), n = Math.max(m + 2, w > h ? 12 : 8), b = w/n, H = b*1.42, r = Math.ceil(h/H/2 + .5)*2 + L.length % 2, y0 = h/2 - r*H/2, j0 = (r - L.length)/2; T.x = { n, b, H, r, y0, c: [] }; T.x.f = H*.84;
      for(let j = 0; j < r; j++) for(let i = 0; i < n; i++){ const s = L[j - j0], c = s ? s[i - Math.floor((n - s.length)/2)] : undefined, x = (i + .5)*b, y = y0 + (j + .5)*H; T.x.c.push({ x: i*b, y: y0 + j*H, c: c && c !== ' ' ? c : '', fin: .1 + .2*(i/n) + .05*T.r(), chute: .55*Math.hypot(x - w/2, y - h/2)/(T.D/2) + .45*T.r(), g: Math.floor(T.r()*26) }); } },
    dessine(g, T, k, t, d, P){ const X = T.x, { b, H } = X, q = T.hors(d), v = pas(0, .1, k), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; T.plaque(q, t, mix(0, .62, v)); q.font = `800 ${X.f}px ${T.police}`; q.textAlign = 'center';
      for(const c of X.c){ q.globalAlpha = v; q.fillStyle = 'rgba(0,4,12,.55)'; q.fillRect(c.x, c.y, b, 2.5); q.fillRect(c.x, c.y, 2.5, H); q.fillStyle = 'rgba(190,214,245,.12)'; q.fillRect(c.x + 2.5, c.y + 2.5, b - 2.5, 1.5); q.fillStyle = 'rgba(255,255,255,.035)'; q.fillRect(c.x + 2.5, c.y + 2.5, b - 2.5, H/2 - 3);
        if(c.c){ const x = c.x + b/2 + 1, y = c.y + H*.79; if(k < c.fin){ if(k > .03){ q.fillStyle = 'rgba(214,232,255,.75)'; q.fillText(A[(c.g + Math.floor(k*46)) % 26], x, y); } } else { const u = pas(0, .05, k - c.fin); q.globalAlpha = .8; q.strokeStyle = 'rgba(214,232,255,.9)'; q.lineWidth = 3; q.lineJoin = 'round'; q.strokeText(c.c, x, y); q.globalAlpha = u; q.fillStyle = '#000'; q.globalCompositeOperation = 'destination-out'; q.fillText(c.c, x, y); q.globalCompositeOperation = 'source-over'; q.globalAlpha = (1 - u)*.75; q.fillStyle = 'rgb(214,232,255)'; q.fillText(c.c, x, y); } }
        q.globalAlpha = v; q.fillStyle = 'rgba(0,4,12,.7)'; q.fillRect(c.x, c.y + H/2 - 1, b, 2); }
      q.globalAlpha = 1; q.textAlign = 'start';
      const im = P(), W = im.width, Hh = im.height; for(const c of X.c){ const p = borne((k - .5 - .3*c.chute)/.2, 0, 1); if(p >= 1) continue; const sx = Math.max(0, c.x*d), sy = Math.max(0, c.y*d), sw = Math.min(W, (c.x + b)*d) - sx, sh = Math.min(Hh, (c.y + H)*d) - sy; if(sw <= 0 || sh <= 0) continue; const f = Math.cos(p*PI/2), x = sx/d, y = sy/d, ww = sw/d + .4, hh = sh/d; g.drawImage(im, sx, sy, sw, sh, x, y, ww, hh*f + .4); if(p > 0){ g.fillStyle = `rgba(0,4,12,${.6*p})`; g.fillRect(x, y, ww, hh*f); } }
    } };

  /* 10. La vitre se fend autour du nom et tombe en éclats */
  FORMES.eclats = { nom: 'Les éclats', duree: 4, prepare(T, w, h){
      const cx = T.x.cx = w*(.4 + .2*T.r()), cy = T.x.cy = h*(.42 + .16*T.r()), S = [[cx, cy]], N = borne(Math.round(w*h/9000), 36, 78), D = T.D; for(let i = 1; i < N; i++){ const a = i*2.399963 + .5*T.r(), r = D*.62*Math.pow(i/N, .72)*(.86 + .28*T.r()); S.push([cx + r*Math.cos(a), cy + r*Math.sin(a)]); }
      T.x.e = []; S.forEach(([x, y], i) => { let p = [[-40, -40], [w + 40, -40], [w + 40, h + 40], [-40, h + 40]]; S.forEach(([u, v], j) => { if(i === j || !p.length) return; const mx = (x + u)/2, my = (y + v)/2, nx = u - x, ny = v - y, s = q => (q[0] - mx)*nx + (q[1] - my)*ny, R = []; for(let a = 0; a < p.length; a++){ const A = p[a], B = p[(a + 1) % p.length], sa = s(A), sb = s(B); if(sa <= 0) R.push(A); if(sa*sb < 0){ const f = sa/(sa - sb); R.push([A[0] + (B[0] - A[0])*f, A[1] + (B[1] - A[1])*f]); } } p = R; });
        if(p.length < 3) return; const X = p.map(q => q[0]), Y = p.map(q => q[1]), mx = X.reduce((a, b) => a + b)/p.length, my = Y.reduce((a, b) => a + b)/p.length; T.x.e.push({ p, mx, my, x0: Math.max(0, Math.min(...X) - 1), y0: Math.max(0, Math.min(...Y) - 1), x1: Math.min(w, Math.max(...X) + 1), y1: Math.min(h, Math.max(...Y) + 1), d: Math.hypot(mx - cx, my - cy)/(D*.62), a: (T.r() - .5)*2.6, v: .7 + .6*T.r(), u: (T.r() - .5) }); });
      T.x.e.sort((a, b) => b.d - a.d); },
    dessine(g, T, k, t, d, P){ const e = pas(0, .16, k), q = T.hors(d), f = pas(.36, .5, k), { cx, cy } = T.x; T.plaque(q, t, mix(0, .58, e)); T.perce(q, e, .8); if(!f) return void g.drawImage(P(), 0, 0, T.w, T.h);
      for(const s of T.x.e){ const p = borne((k - .52 - .2*s.d)/.3, 0, 1); if(p >= 1 || s.x1 <= s.x0 || s.y1 <= s.y0) continue; const u = p*p, dx = (s.mx - cx)*.35*u + s.u*T.w*.06*u, dy = u*T.h*1.15*s.v - Math.sin(p*PI)*T.h*.03, z = 1 + .55*u;
        g.save(); g.translate(s.mx + dx, s.my + dy); g.rotate(s.a*u); g.scale(z*(1 - .5*u*Math.abs(s.u)*2), z); g.translate(-s.mx, -s.my); g.beginPath(); s.p.forEach(c => g.lineTo(c[0], c[1])); g.closePath(); g.save(); g.clip(); const sx = s.x0, sy = s.y0, sw = s.x1 - sx, sh = s.y1 - sy; g.drawImage(P(), sx*d, sy*d, sw*d, sh*d, sx, sy, sw, sh); if(p > 0){ g.globalCompositeOperation = 'source-atop'; g.fillStyle = s.u > 0 ? `rgba(214,232,255,${.16*Math.sin(p*PI)})` : `rgba(0,4,12,${.35*u})`; g.fill(); } g.restore();
        const vu = pas(0, .12, f - s.d*.85); if(vu){ g.globalAlpha = vu*(1 - pas(.75, 1, p)); g.lineWidth = 1.3; g.strokeStyle = 'rgba(224,238,255,.75)'; g.stroke(); } g.restore(); }
    } };

  /* mouvement réduit : le nom apparaît, puis la plaque s'efface. Rien ne bouge. */
  FORMES.fondu = { nom: 'Fondu', duree: 2.6, dessine(g, T, k, t){ g.globalAlpha = 1; T.plaque(g, 0, mix(0, .58, pas(0, .2, k))); T.perce(g, pas(0, .25, k), .8); const f = pas(.55, 1, k); if(f){ g.globalCompositeOperation = 'destination-out'; g.globalAlpha = f; g.fillStyle = '#000'; g.fillRect(0, 0, T.w, T.h); } } };

  const LISTE = Object.keys(FORMES).filter(i => i !== 'fondu').map(id => ({ id, nom: FORMES[id].nom, duree: FORMES[id].duree }));

  /* une autre à chaque fois : un sac mélangé, vidé avant d'être rempli. memoire : { lire(), ecrire(texte) }, facultative */
  let sac = [], derniere = '';
  function tirer(memoire, hasard){
    const r = hasard || Math.random; if(memoire) try { const s = memoire.lire(); if(s){ const q = JSON.parse(s); sac = (q.sac || []).filter(i => FORMES[i] && i !== 'fondu'); derniere = q.derniere || ''; } } catch(e){ /* mémoire illisible ou refusée : on garde le sac de cette page */ }
    if(!sac.length){ sac = LISTE.map(f => f.id); for(let i = sac.length - 1; i > 0; i--){ const j = Math.floor(r()*(i + 1)); [sac[i], sac[j]] = [sac[j], sac[i]]; } if(sac[sac.length - 1] === derniere) sac.unshift(sac.pop()); }
    derniere = sac.pop(); if(memoire) try { memoire.ecrire(JSON.stringify({ sac, derniere })); } catch(e){ /* stockage refusé : le sac reste dans la page */ }
    return derniere;
  }
  return { create, tirer, LISTE, nuages };
})();
