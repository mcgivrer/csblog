// Basse-Lumière — placement de la caméra : elle ne doit jamais se trouver dans un objet, ni avoir un obstacle massif entre elle et ce qu'elle suit.
// Les obstacles viennent des boîtes réellement dessinées (immeubles, mobilier, quais, auvents, voies), des arbres et des véhicules de l'instant.
// Trois sortes : 0 massif (arrête le regard) ; 1 mince ou léger (poteau, feuillage, cage vitrée : on voit au travers, mais on ne s'y place pas) ; 2 le véhicule suivi (on doit en rester dehors).
const C = 8, MG = .3, MH = .16, cl = (v, a, b) => Math.max(a, Math.min(b, v)), N = 11; // case de la grille, marge de côté et de hauteur, valeurs par obstacle
export function makeCamera({ champ, bati, courbes, segs, arbres, cages, places = [] }) {
  // --- Inventaire fixe : numéros rangés par case ; les valeurs sont relues à la source, un immeuble tombé disparaît donc aussi d'ici
  const src = [], grille = new Map(), pose = (q, x, z, r) => { const i = src.push(q) - 1; for (let a = Math.floor((x - r[0]) / C); a <= Math.floor((x + r[0]) / C); a++) for (let b = Math.floor((z - r[1]) / C); b <= Math.floor((z + r[1]) / C); b++) { const k = (a + 512) * 4096 + b + 512; let L = grille.get(k); L || grille.set(k, L = []); L.push(i); } }, etend = (h, w, d) => { const c = Math.abs(Math.cos(h)), s = Math.abs(Math.sin(h)); return [c * w + s * d, s * w + c * d]; };
  const sorte = (w, h, d) => { const v = [w, h, d].sort((a, b) => b - a); return v[1] < .45 ? 1 : 0; };
  { const { P, S, total } = champ; for (let i = 0; i < total; i++) { const w = Math.abs(S[i * 4]), h = Math.abs(S[i * 4 + 1]), d = Math.abs(S[i * 4 + 2]); if (P[i * 4 + 1] < 60 && P[i * 4 + 1] + h < .3 || Math.max(w, h, d) < .12) continue; pose([0, i, sorte(w, h, d)], P[i * 4], P[i * 4 + 2], etend(P[i * 4 + 3], w / 2, d / 2)); } }
  { const g = bati.geometry.attributes, n = g.aP.count; for (let i = 0; i < n; i++) pose([1, i, 0], g.aP.array[i * 4], g.aP.array[i * 4 + 2], [g.aS.array[i * 4] / 2, g.aS.array[i * 4 + 2] / 2]); }
  for (const q of courbes?.murs || []) pose([3, q, 0], q[1], q[4], [q[5], q[6]]); // tours courbes du style futuriste, par tranches
  const fixe = (x, y0, y1, z, h, w, d, t) => pose([2, [x, y0, y1, z, Math.cos(h), Math.sin(h), w / 2, d / 2, t]], x, z, etend(h, w / 2, d / 2));
  for (const [x, y0, y1, z, h, w, d] of segs) if (y1 > .3) fixe(x, y0, y1, z, h, w, d, sorte(w, y1 - y0, d));
  for (let i = 0; i < arbres.length; i += 4) { const x = arbres[i], z = arbres[i + 2]; fixe(x, 2.6, 5.5, z, 0, 3.2, 3.2, 1); }
  for (const a of cages) fixe(a.x, 0, a.y1 + 2.9, a.z, 0, 2.3, 2.3, 1);
  for (const [x, z, w, d, h] of places) fixe(x, 0, h, z, 0, w, d, 0);
  // --- Obstacles autour du sujet, pour l'image en cours
  let O = new Float32Array(N * 1024), n = 0; const vu = new Uint32Array(src.length); let tour = 0;
  const met = (x, y0, y1, z, c, s, w, d, t) => { if (n * N + N > O.length) { const q = new Float32Array(O.length * 2); q.set(O); O = q; } const k = n++ * N; O[k] = x; O[k + 1] = y0; O[k + 2] = y1; O[k + 3] = z; O[k + 4] = c; O[k + 5] = s; O[k + 6] = w; O[k + 7] = d; O[k + 8] = t; };
  const gb = bati.geometry.attributes;
  let plus = []; // obstacles de saison (sapin et chalets)
  function autour(x, y, z, r) {
    n = 0; tour++; for (const q of plus) if (Math.abs(q[0] - x) < r + 5 && Math.abs(q[3] - z) < r + 5) met(q[0], q[1], q[2], q[3], Math.cos(q[4]), Math.sin(q[4]), q[5] / 2, q[6] / 2, q[7]); for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++) for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++) { const L = grille.get((a + 512) * 4096 + b + 512); if (L) for (const i of L) { if (vu[i] === tour) continue; vu[i] = tour; const q = src[i]; let k = q[1];
      if (q[0] === 0) { k *= 4; const { P, S } = champ, y0 = P[k + 1], y1 = y0 + S[k + 1]; if (y0 > y + r || y1 < y - r) continue; const h = P[k + 3]; met(P[k], Math.min(y0, y1), Math.max(y0, y1), P[k + 2], h ? Math.cos(h) : 1, h ? Math.sin(h) : 0, Math.abs(S[k]) / 2, Math.abs(S[k + 2]) / 2, q[2]); }
      else if (q[0] === 1) { k *= 4; if (gb.aD.array[k + 2] > 9e3) continue; const y0 = gb.aP.array[k + 1]; met(gb.aP.array[k], y0, y0 + gb.aS.array[k + 1], gb.aP.array[k + 2], 1, 0, gb.aS.array[k] / 2, gb.aS.array[k + 2] / 2, 0); }
      else if (q[0] === 3) { if (k[2] < y + r && k[3] > y - r && !courbes.tombe(k[0])) met(k[1], k[2], k[3], k[4], 1, 0, k[5], k[6], k[7] || 0); }
      else if (k[1] < y + r && k[2] > y - r) met(...k); } }
  }
  const boite = (x, y0, y1, z, h, w, d, t = 0) => met(x, y0, y1, z, Math.cos(h), Math.sin(h), w, d, t);
  // --- Rayon contre une boîte orientée élargie ; renvoie l'entrée et la sortie dans I
  const I = [0, 0], tranche = (p, d, h) => { if (Math.abs(d) < 1e-6) return Math.abs(p) < h; let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a]; if (a > I[0]) I[0] = a; if (b < I[1]) I[1] = b; return I[0] < I[1]; };
  const coupe = (k, x, y, z, dx, dy, dz, m, mh) => { const c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3], ym = (O[k + 1] + O[k + 2]) / 2; I[0] = -1e9; I[1] = 1e9; return tranche(ex * c - ez * s, dx * c - dz * s, O[k + 6] + m) && tranche(ex * s + ez * c, dx * s + dz * c, O[k + 7] + m) && tranche(y - ym, dy, (O[k + 2] - O[k + 1]) / 2 + mh); };
  // Distance libre depuis un point, vers une direction unitaire
  function libre(x, y, z, dx, dy, dz, L, m = MG) {
    let t = L; for (let i = 0; i < n; i++) { const k = i * N; if (O[k + 8] !== 0 || !coupe(k, x, y, z, dx, dy, dz, m, Math.min(m, MH)) || I[1] <= 0 || I[0] >= t) continue; if (I[0] >= 0) { t = I[0]; continue; } // on part déjà dans la marge : seul compte l'objet lui-même, et s'il nous contient on l'ignore
      if (!coupe(k, x, y, z, dx, dy, dz, .03, .02) || I[1] <= 0 || I[0] < 0) continue; t = Math.min(t, Math.max(0, I[0] - m * .8)); } return t;
  }
  // Une fois la distance connue : ne pas s'arrêter dans un poteau, un feuillage ou le véhicule suivi. haut : si l'on recule vers une distance plus grande, on passe derrière
  const dansSuivi = (x, y, z, m = .12) => { for (let i = 0; i < n; i++) { const k = i * N; if (O[k + 8] !== 2) continue; const c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3]; if (Math.abs(ex * c - ez * s) < O[k + 6] + m && Math.abs(ex * s + ez * c) < O[k + 7] + m && y > O[k + 1] - m && y < O[k + 2] + m) return true; } return false; };
  const occupe = (x, y, z, m = .1) => { for (let i = 0; i < n; i++) { const k = i * N, c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3]; if (Math.abs(ex * c - ez * s) < O[k + 6] + m && Math.abs(ex * s + ez * c) < O[k + 7] + m && y > O[k + 1] - m && y < O[k + 2] + m) return true; } return false; }; // parmi les obstacles de l'image en cours, véhicule suivi compris
  function pointLibre(x, y, z, dx, dy, dz, t, max) { let ok = false; for (let e = 0; e < 7 && !ok; e++) { ok = true; for (let i = 0; i < n; i++) { const k = i * N, q = O[k + 8]; if (q === 0) continue; if (q === 1 && O[k + 6] < .25 && O[k + 7] < .25 && coupe(k, x, y, z, dx, dy, dz, .12, 0) && I[0] > 1.2 && t > I[0] - .25 && t - I[1] < 1.1) { t = I[0] - .26; ok = false; break; } /* un poteau juste devant l'objectif cacherait le sujet : on passe devant lui */ if (!coupe(k, x, y, z, dx, dy, dz, q === 2 ? .45 : .24, q === 2 ? .35 : .2)) continue; if (t <= I[0] || t >= I[1]) continue; if (q === 2) { if (I[1] + .02 > max) return -1; t = I[1] + .02; ok = false; break; } if (I[0] <= 0) { if (coupe(k, x, y, z, dx, dy, dz, 0, 0) && I[0] <= 0) continue; I[0] = 0; } if (I[1] + .02 <= max && I[1] - t < .5) t = I[1] + .02; else t = Math.max(0, I[0] - .02); ok = false; break; } } return !ok && dansSuivi(x + dx * t, y + dy * t, z + dz * t) ? -1 : t; } // poteau collé au véhicule suivi : ni devant ni derrière, ce recul-là ne vaut rien
  // --- Pièce : la caméra reste entre ses murs, sauf par l'embrasure de la porte
  let piece = null; const mur = (x, y, z, dx, dy, dz, t) => { if (!piece) return t; const { A, B, porte } = piece; let m = t, face = -1; const F = [[x, dx, A.x + .24, B.x - .24], [y, dy, A.y + .2, B.y - .24], [z, dz, A.z + .24, B.z - .24]]; F.forEach(([p, d, a, b], i) => { const e = d > 1e-6 ? Math.max(0, (b - p) / d) : d < -1e-6 ? Math.max(0, (a - p) / d) : 1e9; if (e < m) { m = e; face = i * 2 + (d > 0 ? 1 : 0); } });
    if (porte && face === porte.face) { const X = x + dx * m, Y = y + dy * m, Z = z + dz * m, l = porte.face < 2 ? Z - porte.c : X - porte.c; if (Math.abs(l) < .5 && Y < A.y + 2.2) { const v = [dx, 0, dz][porte.face >> 1], e = .5 / Math.max(.05, Math.abs(v)); if (Math.abs(l + (porte.face < 2 ? dz : dx) * e) < .5) return t; } } return m; };
  const but = (x, y, z, dx, dy, dz, L, sol) => { let t = libre(x, y, z, dx, dy, dz, L); t = mur(x, y, z, dx, dy, dz, t); if (dy < -1e-4) t = Math.min(t, Math.max(0, (y - sol - .25) / -dy)); return t; };
  // --- Écarts essayés autour d'un véhicule quand la place manque derrière lui : d'abord plus haut, puis de côté
  const ECARTS = []; for (const a of [0, .14, .28, .42, .58, .76, .96, 1.18]) for (const b of [0, .28, -.28, .6, -.6, 1, -1, 1.5, -1.5]) ECARTS.push([a, b, a + Math.abs(b) * .8]); ECARTS.sort((a, b) => a[2] - b[2]);
  const E = { cd: null, a: 0, b: 0, ta: 0, tb: 0, ep: 1, mode: '' };
  const dir = (yaw, pit) => { const c = Math.cos(pit); return [-Math.sin(yaw) * c, Math.sin(pit), -Math.cos(yaw) * c]; };
  // Aucun recul ordinaire ne convient : la sortie la plus courte hors du véhicule suivi, par le haut ou les côtés, sans traverser d'objet massif
  const sors = (x, y, z, yaw, pit, zo, sol) => { let m = 1e9, r = null; for (const a of [0, .3, .6, .9, 1.2, 1.4]) for (let i = 0; i < 16; i++) { const b = (i + 1 >> 1) * (i & 1 ? 1 : -1) * .3927, [ox, oy, oz] = dir(yaw + b, Math.max(pit, a)); let L = libre(x, y, z, ox, oy, oz, zo * 1.7, .14); if (oy < -1e-4) L = Math.min(L, Math.max(0, (y - sol - .25) / -oy)); for (let t = .5; t <= L; t += .1) if (!dansSuivi(x + ox * t, y + oy * t, z + oz * t, .3)) { const v = t + Math.abs(b) * 1.5 + a; if (v < m) { m = v; r = [Math.max(pit, a), b, t]; } break; } } if (!r) return 0; E.a = E.ta = r[0] - pit + E.a; E.b = E.tb = E.b + r[1]; return r[2]; };
  // q : { tete, vise, yaw, pit, zo, sol, dt, mode, epaule, piece, suivi } ; renvoie { p, o, d, s } : position, direction, distance et décalage d'épaule
  function place(q) {
    piece = q.piece || null; const [hx, hy, hz] = q.tete; let [x, y, z] = q.vise; if (q.mode !== E.mode) { E.mode = q.mode; E.cd = null; E.a = E.b = E.ta = E.tb = 0; E.ep = 1; }
    { const dx = x - hx, dy = y - hy, dz = z - hz, L = Math.hypot(dx, dy, dz); if (L > .02 && L < 3) { const t = libre(hx, hy, hz, dx / L, dy / L, dz / L, L, .2); if (t < L) { x = hx + dx / L * t; y = hy + dy / L * t; z = hz + dz / L * t; } } } // la visée suit avec retard : elle ne coupe pas un angle de mur
    let yaw = q.yaw, pit = q.pit, d, t, sx = 0, sz = 0; const f = Math.min(1, q.dt * 5);
    if (q.suivi) { // véhicule : ne jamais entrer dedans ; si le recul manque, chercher plus haut ou de côté
      const essai = (a, b) => { const [ox, oy, oz] = dir(yaw + b, Math.min(1.42, pit + a)), L = but(x, y, z, ox, oy, oz, q.zo, q.sol); return pointLibre(x, y, z, ox, oy, oz, L, L); };
      const veut = q.zo * .52, bon = v => v >= veut; const t0 = essai(0, 0); if (bon(t0) && (E.ta === 0 && E.tb === 0 || t0 > q.zo * .62)) E.ta = E.tb = 0;
      else if (!bon(essai(E.ta, E.tb)) || E.ta === 0 && E.tb === 0) { let m = -1e9, r = null; for (const [a, b, c] of ECARTS) { const v = essai(a, b); if (v < 0) continue; const n_ = (bon(v) ? 10 : v / veut * 4) - c - .25 * (Math.abs(a - E.ta) + Math.abs(b - E.tb)); if (n_ > m) { m = n_; r = [a, b]; } if (bon(v) && c > 1.6) break; } if (r) [E.ta, E.tb] = r; else E.ta = 1.3, E.tb = 0; }
      E.a += (E.ta - E.a) * Math.min(1, q.dt * 4); E.b += (E.tb - E.b) * Math.min(1, q.dt * 4); t = essai(E.a, E.b); if (t < 0) { E.a = E.ta; E.b = E.tb; t = essai(E.a, E.b); } if (t < 0) t = sors(x, y, z, yaw + E.b, Math.min(1.42, pit + E.a), q.zo, q.sol);
      yaw += E.b; pit = Math.min(1.42, pit + E.a);
    } else { const [ox, oy, oz] = dir(yaw, pit), ex = -Math.cos(yaw), ez = Math.sin(yaw), ep = q.epaule || 0, s0 = ep ? Math.min(ep, mur(x, y, z, ex, 0, ez, libre(x, y, z, ex, 0, ez, ep, .26))) : 0, val = s => { const X = x + ex * s, Z = z + ez * s, L = but(X, y, Z, ox, oy, oz, q.zo, q.sol); return pointLibre(X, y, Z, ox, oy, oz, L, L); };
      const a = val(s0), b = s0 > .05 && a < 1.6 ? val(0) : a; E.ep += ((b > a * 1.15 + .1 ? 0 : 1) - E.ep) * Math.min(1, q.dt * 6); let s = s0 * E.ep; t = val(s); if (t < .9) s *= t / .9; sx = ex * s; sz = ez * s; }
    const [ox, oy, oz] = dir(yaw, pit); d = E.cd === null || t < E.cd ? t : E.cd + (t - E.cd) * f; if (d < t - .02) { const e = pointLibre(x + sx, y, z + sz, ox, oy, oz, d, t); if (e >= 0) d = e; else if (q.suivi) d = t; } E.cd = d;
    return { p: [x + sx + ox * d, y + oy * d, z + sz + oz * d], v: [x + sx, y, z + sz], o: [ox, oy, oz], d, coupe: d < .9 };
  }
  // --- Orbites (écran titre, nuit) : hauteur ou rayon sûrs pour chaque angle, calculés une fois
  function orbite(x, y, z, r, h, monte, recueille = autour) { const K = 96, T = new Float32Array(K); for (let i = 0; i < K; i++) { const a = i / K * 6.28318, sx = Math.sin(a), sz = Math.cos(a); if (monte) { let H = h; for (; H < 330; H += 6) { const L = Math.hypot(r, H - y); recueille((x + sx * r / 2), (y + H) / 2, z + sz * r / 2, L / 2 + 4); if (libre(x, y, z, sx * r / L, (H - y) / L, sz * r / L, L, 2.5) >= L - .1) break; } T[i] = H; } else { const L = Math.hypot(r, h - y); recueille(x + sx * r / 2, (y + h) / 2, z + sz * r / 2, L / 2 + 2); T[i] = Math.max(3, Math.min(r, libre(x, y, z, sx * r / L, (h - y) / L, sz * r / L, L, .6) / L * r)); } }
    const U = T.map((_, i) => { let m = T[i]; for (let k = -5; k <= 5; k++) { const v = T[(i + k + K) % K]; m = monte ? Math.max(m, v) : Math.min(m, v); } return m; }), V = U.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++) s += U[(i + k + K) % K]; return s / 9; }); return a => { const q = ((a / 6.28318) % 1 + 1) % 1 * K, i = q | 0; return V[i] + (V[(i + 1) % K] - V[i]) * (q - i); }; }
  // Un point et sa marge touchent-ils un obstacle réuni par autour ? hote : ce qui contient cet autre point (l'immeuble où l'on se trouve) ne compte pas, sauf le véhicule suivi. Pour l'appareil photo
  const contient = (k, x, y, z, m) => { const c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3]; return Math.abs(ex * c - ez * s) < O[k + 6] + m && Math.abs(ex * s + ez * c) < O[k + 7] + m && y > O[k + 1] - m && y < O[k + 2] + m; }, touche = (x, y, z, m, hote) => { for (let i = 0; i < n; i++) { const k = i * N; if (contient(k, x, y, z, m) && !(hote && O[k + 8] !== 2 && contient(k, ...hote, 0))) return true; } return false; };
  // Le point est-il dans un objet ? Sert aux contrôles
  const dedans = (x, y, z, m = 0) => { autour(x, y, z, 1.5); for (let i = 0; i < n; i++) { const k = i * N; if (O[k + 8] === 2) continue; const c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3]; if (Math.abs(ex * c - ez * s) < O[k + 6] + m && Math.abs(ex * s + ez * c) < O[k + 7] + m && y > O[k + 1] - m && y < O[k + 2] + m) return [...O.subarray(k, k + 9)].map(v => +v.toFixed(2)); } return null; };
  // Autour d'un point : distance et normale de chaque obstacle réuni par autour, du numéro a au numéro b ; distance négative dedans, avec la sortie la plus courte (jamais par le dessous d'un volume posé au sol). Pour le vol libre (vol.js)
  function bords(x, y, z, m, f, a = 0, b = n) {
    for (let i = a; i < b; i++) {
      const k = i * N, w = y - (O[k + 1] + O[k + 2]) / 2, dw = Math.abs(w) - (O[k + 2] - O[k + 1]) / 2; if (dw > m) continue; const c = O[k + 4], s = O[k + 5], ex = x - O[k], ez = z - O[k + 3], u = ex * c - ez * s, du = Math.abs(u) - O[k + 6]; if (du > m) continue; const v = ex * s + ez * c, dv = Math.abs(v) - O[k + 7]; if (dv > m) continue;
      let nu = 0, nv = 0, nw = 0, d; if (du <= 0 && dv <= 0 && dw <= 0) { const h = w < 0 && O[k + 1] < 2.5 ? -1e9 : dw; d = Math.max(du, dv, h); if (d === h) nw = Math.sign(w) || 1; else if (d === du) nu = Math.sign(u) || 1; else nv = Math.sign(v) || 1; }
      else { nu = Math.max(du, 0) * Math.sign(u); nv = Math.max(dv, 0) * Math.sign(v); nw = Math.max(dw, 0) * Math.sign(w); d = Math.hypot(nu, nv, nw); if (d > m) continue; nu /= d; nv /= d; nw /= d; }
      f(nu * c + nv * s, nw, nv * c - nu * s, d, O[k + 8], i);
    }
  }
  return { autour, boite, libre, place, orbite, touche, bords, dedans, dansSuivi, occupe, etat: E, saison(L) { plus = L; }, recule(d) { E.cd = d; }, get n() { return n; }, total: src.length };
}
