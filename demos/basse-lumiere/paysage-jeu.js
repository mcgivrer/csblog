// Basse-Lumière — sortir de la ville : où l'on pose le pied et la roue, ce qui arrête, la limite du pays, ce que l'on entend et ce que montre le plan.
// game.js n'appelle que les fonctions rendues ici ; en ville, toutes répondent « rien ne change ».
import { DOUCE, LIMITE, PLAT } from './paysage.js';
import { SITE } from './ville.js';

const { hypot: hyp, abs, sin, cos, max: ma, min: mi, PI } = Math, cl = (v, a, b) => ma(a, mi(b, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const FREIN = [.58, .40, .50, .34, .60, 0], GUE = .85, GUEV = .55; // ralentissement hors de la route, par type de véhicule ; profondeur d'eau que l'on passe à pied, puis en voiture

export function makePaysJeu({ pays, port, E, dire }) {
  let averti = 0, douce = false; const pres = SITE.bande - 6, P = () => pays.presse(), dehors = (x, z) => (x < -pres || z < -pres || x > E + pres || z > E + pres) && !!pays.P && pays.P.dist(x, z) > PLAT - 6;
  const sol = (x, z) => dehors(x, z) ? P().sol(x, z) : 0, surface = (x, z) => dehors(x, z) ? P().surface(x, z) : 0;
  const R = port?.R, dansClos = (a, c, m) => a > 20 - m && a < 180 + m && c > 20 - m && c < 180 + m;
  // normale du bord de la ville, pour repousser vers l'intérieur du pays praticable
  const versVille = (x, z) => { const p = pays.P, a = p.dist(x + 4, z) - p.dist(x - 4, z), b = p.dist(x, z + 4) - p.dist(x, z - 4), l = hyp(a, b) || 1; return [-a / l, -b / l]; };
  const limite = d => { if (d > DOUCE && !douce) { douce = true; dire('Vous êtes loin de la ville. Encore un peu, et il n\'y a plus de chemin.'); } else if (d < DOUCE - 120) douce = false; if (d > LIMITE - 4 && performance.now() - averti > 9000) { averti = performance.now(); dire('Le chemin s\'arrête ici. La ville est derrière vous.'); } };
  // obstacles ronds et murs autour d'un disque : f(nx, nz, enfoncement)
  function chocs(x, z, r, y, f) {
    const p = P(); p.autour(x, z, r, (a, b, q, t, s) => { const h = p.surface(a, b) + (t === 4 ? .75 * s : 5); if (y > h) return; const dx = x - a, dz = z - b, d = hyp(dx, dz); if (d < r + q && d > 1e-4) f(dx / d, dz / d, r + q - d); }, b => {
      const haut = b.y + (b.t === 0 ? b.e + 1.6 : b.t === 1 ? b.e + 1.5 : b.e); if (y > haut) return; const dx = x - b.x, dz = z - b.z, s = sin(b.h), c = cos(b.h); if (b.t > 2) { const d = hyp(dx, dz), q = b.t === 4 ? 2.1 : b.t === 5 ? 3.3 : b.l; if (d < r + q && d > 1e-4) f(dx / d, dz / d, r + q - d); return; }
      const u = dx * c - dz * s, v = dx * s + dz * c, eu = abs(u) - b.l, ev = abs(v) - b.p; if (eu > r || ev > r) return; let nu, nv, e; if (eu <= 0 && ev <= 0) { if (eu > ev) { nu = Math.sign(u) || 1; nv = 0; e = r - eu; } else { nu = 0; nv = Math.sign(v) || 1; e = r - ev; } } else { const a = ma(eu, 0), q = ma(ev, 0), d = hyp(a, q); if (d >= r) return; nu = a / d * (Math.sign(u) || 1); nv = q / d * (Math.sign(v) || 1); e = r - d; } f(nu * c + nv * s, -nu * s + nv * c, e); });
  }
  const api = {
    sol, surface, dehors, loin: (x, z) => dehors(x, z) && pays.P.dist(x, z) > 40,
    // la clôture du spaceport : on n'entre que par le hall, d'où que l'on vienne
    cloture(x, z, x0, z0) { if (!R) return [x, z]; const [a, c] = R.local(x, z); if (!dansClos(a, c, .6)) return [x, z]; const [a0, c0] = R.local(x0, z0); if (a0 > 30.4 && a0 < 149.6 && c0 < 44.6) return c > 19.4 ? R.monde(cl(a, 30.6, 149.4), c) : [x, z]; const L = [[a - 19.4, 19.4, c], [180.6 - a, 180.6, c], [c - 19.4, a, 19.4], [180.6 - c, a, 180.6]].sort((p, q) => p[0] - q[0])[0]; return R.monde(L[1], L[2]); },
    // le coursier à pied, après son pas depuis (x0, z0) : pentes, eau profonde, arbres, murs et limite. Renvoie la hauteur du sol et ce qui le ralentit
    pied(me, x0, z0) {
      [me.x, me.z] = api.cloture(me.x, me.z, x0, z0); if (!dehors(me.x, me.z)) { me.sol = 0; me.lent = 1; return; } const p = P(), va = (x, z) => (p.prof(x, z) < GUE || p.surPont(x, z)) && !(p.sol(x, z) - p.sol(x0, z0) > .25 + 1.35 * hyp(x - x0, z - z0)); // ni dans l'eau profonde, ni sur une paroi, ni sous un pont
      { const q = p.surPont(x0, z0); if (q) { const a = me.x - q.x, b = me.z - q.z, s = sin(q.h), c = cos(q.h), l = a * c - b * s, e = cl(l, -q.w + .45, q.w - .45) - l; if (e && abs(a * s + b * c) < q.l + 1) { me.x += c * e; me.z -= s * e; } } } // le garde-corps
      if (!va(me.x, me.z)) { if (va(me.x, z0)) me.z = z0; else if (va(x0, me.z)) me.x = x0; else { me.x = x0; me.z = z0; } if (p.prof(me.x, me.z) >= GUE) { const e = 3, a = p.prof(me.x + e, me.z) - p.prof(me.x - e, me.z), b = p.prof(me.x, me.z + e) - p.prof(me.x, me.z - e), l = hyp(a, b) || 1; me.x -= a / l * .1; me.z -= b / l * .1; } }
      for (let k = 0; k < 2; k++) chocs(me.x, me.z, .34, p.sol(me.x, me.z) + .2, (nx, nz, e) => { me.x += nx * e; me.z += nz * e; }); const d = p.dist(me.x, me.z); limite(d); if (d > LIMITE) { const [a, b] = versVille(me.x, me.z); me.x += a * (d - LIMITE); me.z += b * (d - LIMITE); }
      const y = p.sol(me.x, me.z), n = p.normale(me.x, me.z, 1.2), w = p.prof(me.x, me.z); me.lent = cl(1.12 - (1 - n[1]) * 1.9, .42, 1) * (p.surPont(me.x, me.z) ? 1 : 1 - .5 * cl(w / GUE, 0, 1)); me.sol = me.sol === undefined || abs(y - me.sol) > 3 ? y : y; me.eau = p.surPont(me.x, me.z) ? 0 : ma(0, w);
    },
    // ce que la conduite lit : drive.js, env.pays
    conduite: {
      sol: (x, z, vol) => vol ? surface(x, z) : sol(x, z),
      pente(c) { if (!dehors(c.x, c.z)) return 0; const p = P(), s = sin(c.h), q = cos(c.h), e = ma(.7, (c.s?.hl || 2.2) * .62); return Math.atan((p.sol(c.x + s * e, c.z + q * e) - p.sol(c.x - s * e, c.z - q * e)) / (2 * e)); },
      devers(c) { if (!dehors(c.x, c.z)) return 0; const p = P(), s = sin(c.h), q = cos(c.h), e = c.s?.hw || 1; return Math.atan((p.sol(c.x + q * e, c.z - s * e) - p.sol(c.x - q * e, c.z + s * e)) / (2 * e)); },
      // freine dans l'herbe, dans l'eau et sous les arbres
      frein(c) { if (!dehors(c.x, c.z)) return 0; const p = P(); if (p.surPont(c.x, c.z)) return 0; const i = Math.round((c.z - p.O) / 4) * p.W1 + Math.round((c.x - p.O) / 4), r = p.Rn[i] ?? 99; return FREIN[c.kind] * (c.s.track ? .2 : 1) * ss(3.0, 4.4, r) * (1 + 1.6 * cl(p.prof(c.x, c.z) / GUEV, 0, 1)); },
      // après le déplacement : parois, eau, troncs et murs, limite. push(nx, nz, enfoncement)
      arrete(c, x0, z0, push) {
        { const [x, z] = api.cloture(c.x, c.z, x0, z0); if ((x !== c.x || z !== c.z) && c.y < 9) { const d = hyp(x - c.x, z - c.z) || 1; push((x - c.x) / d, (z - c.z) / d, d); } } if (!dehors(c.x, c.z)) return; const p = P(), fly = c.s.fly;
        if (!fly) { const q = p.surPont(x0, z0); if (q) { const a = c.x - q.x, b = c.z - q.z, s = sin(q.h), k = cos(q.h), l = a * k - b * s, e = abs(l) + c.s.hw + .22 - q.w; if (e > 0) push(-k * Math.sign(l), s * Math.sign(l), e); } }
        if (!fly && !p.surPont(c.x, c.z)) { const w = p.prof(c.x, c.z); if (w > GUEV || p.sol(c.x, c.z) - c.y > .5 + 1.1 * hyp(c.x - x0, c.z - z0)) { const e = 3, f = w > GUEV ? p.prof : p.sol, a = f(c.x + e, c.z) - f(c.x - e, c.z), b = f(c.x, c.z + e) - f(c.x, c.z - e), l = hyp(a, b) || 1; c.x = x0; c.z = z0; push(-a / l, -b / l, .04); c.vx *= .8; c.vz *= .8; } }
        const s = sin(c.h), q = cos(c.h), r = c.s.hw, m = ma(0, c.s.hl - r); for (const k of m > .4 ? [-m, 0, m] : [0]) chocs(c.x + s * k, c.z + q * k, r, c.y + .3, (nx, nz, e) => push(nx, nz, e, k)); const d = p.dist(c.x, c.z); limite(d); if (d > LIMITE) { const [a, b] = versVille(c.x, c.z); push(a, b, d - LIMITE); }
      },
    },
    // la caméra reste au-dessus du sol, et rien ne passe entre elle et ce qu'elle suit
    leve(pos, vise) { if (!dehors(pos[0], pos[2]) && !dehors(vise[0], vise[2])) return; let h = 0; for (const k of [.35, .7, 1]) { const x = vise[0] + (pos[0] - vise[0]) * k, z = vise[2] + (pos[2] - vise[2]) * k, y = vise[1] + (pos[1] - vise[1]) * k; h = ma(h, (surface(x, z) + (k === 1 ? .45 : .2) - y) / k); } if (h > 0) pos[1] += h; },
    obstacles(oeil, x, y, z, r) { if (!dehors(x, z)) return; const p = P(); p.autour(x, z, r, (a, b, q, t, s) => { const h = p.surface(a, b); if (t === 4) { if (s > .45) oeil.boite(a, h - .3, h + .72 * s, b, 0, q, q, 0); return; } oeil.boite(a, h, h + 3, b, 0, q, q, 1); const f = t === 2 ? [1.5, .9, 5.5] : t === 5 ? [1.0, 2.4, 10] : [2.0, 2.5, 7.4]; oeil.boite(a, h + f[1] * s, h + f[2] * s, b, 0, f[0] * s, f[0] * s, 1); }, b => { const e = b.t > 3 ? 3 : b.l; oeil.boite(b.x, b.b, b.y + b.e + (b.t < 2 ? b.p * .5 : 0), b.z, b.h, e, b.t > 2 ? e : b.p, 0); }); for (const q of p.ponts) if (hyp(q.x - x, q.z - z) < q.l + r) oeil.boite(q.x, q.y - 1, q.y - .05, q.z, q.h, q.w, q.l + 3, 0); },
    // le nom de l'endroit, pour le panneau du coursier
    lieu(x, z) { if (!dehors(x, z)) return ''; const p = pays.P; if (p.surPont(x, z)) return 'Le pont'; const i = Math.round((z - p.O) / 4) * p.W1 + Math.round((x - p.O) / 4); if (p.Rn[i] < 4) return 'Route de campagne'; if (p.prof(x, z) > -1.2) return p.Q.mer && abs(p.cote(x, z)) < 60 ? 'La plage' : 'La rive'; if (p.batis.some(b => b.t < 2 && hyp(b.x - x, b.z - z) < 26)) return 'Un hameau'; if (p.Bn[i * 4] > 130) return 'La forêt'; if (p.Bn[i * 4 + 1] > 110) return 'Les champs'; return p.Bn[i * 4 + 2] > 120 ? 'La montagne' : p.Bn[i * 4 + 3] > 130 ? 'La steppe' : 'La campagne'; },
    // ce que l'on entend ici, de 0 à 1 : { nature, vent, vagues, riviere, ville }
    ecoute(x, y, z) { const p = pays.P; if (!p || !dehors(x, z)) return null; const d = p.dist(x, z), h = ma(0, y - surface(x, z)), i = cl(Math.round((z - p.O) / 4), 0, p.G) * p.W1 + cl(Math.round((x - p.O) / 4), 0, p.G), c = p.Q.mer ? p.cote(x, z) : -1e4, k = ss(0, 90, d), pr = 1 - ss(10, 90, h); return { k, nature: k * pr * (.55 + .45 * p.Bn[i * 4] / 255) * (1 - .6 * p.Bn[i * 4 + 3] / 255), vent: k * cl(.35 + h / 90 + ma(0, surface(x, z)) / 260, 0, 1), vagues: c > -400 ? k * ss(-330, -6, c) * (1 - ss(20, 160, h)) : 0, riviere: k * pr * ss(110, 8, p.loinRiv(x, z)), ville: 1 - .82 * ss(0, 700, d) }; },
    // le bruit du pas : herbe, sable et cailloux, eau, bois du pont ou goudron
    sousPas(x, z) { if (!dehors(x, z)) return null; const p = pays.P; if (p.surPont(x, z)) return 'route'; const w = p.prof(x, z), i = Math.round((z - p.O) / 4) * p.W1 + Math.round((x - p.O) / 4); return w > .04 ? 'pas-eau' : p.Rn[i] < 3.4 ? 'route' : w > -1.1 || p.Bn[i * 4 + 2] > 130 ? 'pas-gravats' : 'pas-herbe'; },
    // le plan : une image du pays, une fois calculée
    dessine(g) { const p = pays.P; if (!p?.pret) return; if (api.carte?.p !== p) { const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d'); api.carte = { p, c, q, I: q.createImageData(n, n), j: 0 }; } const A_ = api.carte, n = 512; if (A_.j < n) { const M = (a, b, t) => a + (b - a) * t; for (const fin = mi(n, A_.j + 40); A_.j < fin; A_.j++) for (let i = 0, j = A_.j; i < n; i++) { const a = Math.round((i + .5) / n * p.G), b = Math.round((j + .5) / n * p.G), k = b * p.W1 + a, x = p.O + a * 4, z = p.O + b * 4, w = p.En[k] - p.Hn[k], bo = p.Bn[k * 4] / 255, cu = p.Bn[k * 4 + 1] / 255, ro = p.Bn[k * 4 + 2] / 255, li = 1 + cl((p.Hn[mi(k + 1, p.Hn.length - 1)] - p.Hn[k]) * .16 + (p.Hn[mi(k + p.W1, p.Hn.length - 1)] - p.Hn[k]) * .16, -.45, .45), C = w > 0 ? [24, 62 - mi(24, w * 2), 92 - mi(34, w * 2.4)] : [0, 1, 2].map(v => M(M(M([30, 52, 46][v], [52, 60, 44][v], cu), [20, 44, 36][v], bo), [66, 68, 76][v], ro) * li); if (p.dist(x, z) < 6 && w <= 0) { C[0] = 24; C[1] = 34; C[2] = 48; } A_.I.data.set([...C, 255], (j * n + i) * 4); } if (A_.j < n) return; A_.q.putImageData(A_.I, 0, 0); } /* quelques lignes par image, puis montrée entière */ g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 1; g.drawImage(A_.c, p.O, p.O, p.G * 4, p.G * 4); g.strokeStyle = 'rgba(222,214,190,.62)'; g.lineWidth = 6.4; g.lineCap = 'round'; g.lineJoin = 'round'; for (const r of p.routes) { g.beginPath(); r.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } g.fillStyle = 'rgba(232,215,190,.75)'; for (const b of p.batis) { g.save(); g.translate(b.x, b.z); g.rotate(-b.h); if (b.t < 3) g.fillRect(-b.l, -b.p, 2 * b.l, 2 * b.p); else { g.beginPath(); g.arc(0, 0, b.t === 4 ? 4 : b.l, 0, 7); g.fill(); } g.restore(); } g.restore(); },
  };
  return api;
}
