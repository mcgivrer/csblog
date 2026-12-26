// Basse-Lumière — la salle qu'on voit par la vitrine : le client entre à pied, contourne les tables, s'assoit ; quand il repart, il se lève et regagne la porte.
const PAS = .3, V = 1.35, abs = Math.abs;
export function makeSalle() {
  const foule = new Map(); let R = null, G = null, frais = false; // habitant → { s, a, x, y, z, h, w, ph, as, e, p, i }
  // Plan de la salle : cases libres entre les meubles
  function plan(r) {
    const hw = r.w / 2, nx = Math.max(2, Math.floor((r.w - .5) / PAS)), nz = Math.max(2, Math.floor((r.D - .5) / PAS)), L = new Uint8Array(nx * nz), pos = (i, j) => [-hw + .25 + (i + .5) * PAS, .25 + (j + .5) * PAS];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [x, z] = r.at(...pos(i, j)), m = .17; L[j * nx + i] = r.solids.some(o => x > o[0] - m && x < o[1] + m && z > o[2] - m && z < o[3] + m) ? 0 : 1; }
    const caseDe = (a, d) => { let b = -1, bd = 1e9; const i0 = (a + hw - .25) / PAS - .5, j0 = (d - .25) / PAS - .5; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (L[j * nx + i] === 1) { const q = (i - i0) ** 2 + (j - j0) ** 2; if (q < bd) { bd = q; b = j * nx + i; } } return b; };
    // seules comptent les cases qu'on peut atteindre depuis la porte
    const d0 = caseDe(0, 1.15), F = [d0], vu = new Uint8Array(nx * nz); vu[d0] = 1; for (let k = 0; k < F.length; k++) { const c = F[k], i = c % nx; for (const [q, ok] of [[c - 1, i > 0], [c + 1, i < nx - 1], [c - nx, c >= nx], [c + nx, c < nx * (nz - 1)]]) if (ok && L[q] && !vu[q]) { vu[q] = 1; F.push(q); } } for (let k = 0; k < L.length; k++) if (!vu[k]) L[k] = 0;
    const libre = (a, b) => { const [x0, y0] = pos(a % nx, a / nx | 0), [x1, y1] = pos(b % nx, b / nx | 0), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .12); for (let k = 0; k <= n; k++) { const i = Math.round((x0 + (x1 - x0) * k / n + hw - .25) / PAS - .5), j = Math.round((y0 + (y1 - y0) * k / n - .25) / PAS - .5); if (!L[j * nx + i]) return false; } return true; };
    const chemin = (A, B) => { // du point A au point B, en repère monde : largeur d'abord, puis on tire les cordes
      const [a0, a1] = r.local(...A), [b0, b1] = r.local(...B), s = caseDe(a0, a1), t = caseDe(b0, b1), de = new Int32Array(nx * nz).fill(-1), Q = [s]; de[s] = s; for (let k = 0; k < Q.length && de[t] < 0; k++) { const c = Q[k], i = c % nx, j = c / nx | 0; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const I = i + u, J = j + v, q = J * nx + I; if (!u && !v || I < 0 || J < 0 || I >= nx || J >= nz || !L[q] || de[q] >= 0 || u && v && (!L[j * nx + I] || !L[J * nx + i])) continue; de[q] = c; Q.push(q); } }
      const C = [t]; while (de[C[0]] >= 0 && C[0] !== s) C.unshift(de[C[0]]); const O = [C[0]]; for (let k = 1, a = 0; k < C.length; k++) if (k === C.length - 1 || !libre(C[a], C[k + 1])) { O.push(C[k]); a = k; } return [...O.slice(1).map(c => r.at(...pos(c % nx, c / nx | 0))), B]; };
    // places debout quand tous les sièges sont pris : cases libres au milieu de la salle, loin de l'allée d'entrée
    const debout = []; for (let j = 5; j < nz - 1; j += 3) for (let i = 1; i < nx - 1; i += 3) if (L[j * nx + i]) { const [a, d] = pos(i, j); if (abs(a) < .7 && d < 3) continue; const [x, z] = r.at(a, d), [X, Z] = r.at(a, d + 1); debout.push({ x, z, y: r.y0, h: Math.atan2(X - x, Z - z) + ((i * 7 + j * 3) % 5 - 2) * .5, pose: 0 }); }
    return { chemin, debout };
  }
  const long = (q, p) => { let l = 0, x = q.x, z = q.z; for (const [a, b] of p) { l += Math.hypot(a - x, b - z); x = a; z = b; } return l; };
  function place(c, a, pris) { const pool = a === 2 ? [...R.staff, ...R.stands] : R.kind === 'bar' && c % 5 < 2 ? [...R.stands, ...R.seats] : [...R.seats.filter((_, i) => (i * 7 + c) % 3 === 0), ...R.seats, ...R.stands]; return pool.find(q => !pris.has(q)) || (G ||= plan(R)).debout.find(q => !pris.has(q)) || null; }
  const pris = moi => { const s = new Set([...foule.values()].map(q => q.s)); if (moi) s.add(moi); return s; }, va = q => { G ||= plan(R); q.p = G.chemin([q.x, q.z], [q.s.x, q.s.z]); q.i = 0; q.e = 'va'; };
  const api = { foule,
    ouvre(r) { R = r; G = null; foule.clear(); frais = true; },
    // Liste des occupants réels, chaque seconde. La première fois, ils sont déjà installés ; ensuite, qui arrive entre par la porte
    gens(L, moi) {
      if (!R) return; const ids = new Set(L.map(q => q[0])); for (const [c, q] of foule) if (!ids.has(c) && q.e !== 'sort' && !(q.neuf > 0)) api.sort(c, null); for (const [c, a] of L) { const o = foule.get(c); if (!o) { if (!frais) { api.entre(c, a, moi); continue; } const s = place(c, a, pris(moi)); if (s) foule.set(c, { s, a, x: s.x, y: s.y, z: s.z, h: s.h, w: 0, ph: c % 6, as: s.pose === 2 ? 1 : 0, e: 'la', neuf: 0 }); } else if (o.e === 'sort') { if (!o.t) { o.s = place(c, a, pris(moi)) || o.s; va(o); } } else if (o.a !== a) { o.a = a; const s = place(c, a, pris(moi)); if (s) { o.s = s; va(o); } } } frais = false;
    },
    entre(c, a, moi, x, z) { // x, z : où il se trouve, juste derrière la porte
      if (!R || foule.has(c) && foule.get(c).e !== 'sort') return; const [X, Z] = x === undefined ? R.at(.3, 1.1) : [x, z], [IX, IZ] = R.at(0, 2), s = place(c, a, pris(moi)); if (!s) return; const q = { s, a, x: X, y: R.y0, z: Z, h: Math.atan2(IX - X, IZ - Z), w: 1, ph: c % 6, as: 0, e: 'va', neuf: 3 }; foule.set(c, q); va(q);
    },
    sort(c, t) { const q = foule.get(c); if (!q || !R) return; G ||= plan(R); const B = R.at(-.32, 1.15); q.p = G.chemin([q.x, q.z], B); q.i = 0; q.e = 'sort'; q.t = t; q.l = long(q, q.p) + (q.as ? 1 : 0); q.fin = 0; }, // t : heure de simulation où il doit passer la porte
    frame(dt, simT, dehors) { // dehors : vrai si la rue l'a repris
      if (!R) return; for (const [c, q] of foule) {
        if (q.neuf > 0) q.neuf -= dt; if (q.e === 'sort' && dehors(c)) { foule.delete(c); continue; } let but = 0, v = V; if (q.e === 'sort') { if (q.t) { const r = q.t - simT; if (r > q.l / V + .3 && !q.go) { rester(q, dt); continue; } q.go = 1; v = Math.max(V, Math.min(2.3, q.l / Math.max(.4, r))); } if (q.i >= q.p.length) { if ((q.fin += dt) > (q.t ? 4 : .1)) foule.delete(c); q.w = Math.max(0, q.w - dt * 6); continue; } } else if (q.e === 'la') { rester(q, dt); continue; }
        if (q.as > 0) { q.as = Math.max(0, q.as - dt * 1.8); q.w = 0; continue; } let m = v * dt; while (q.i < q.p.length && m > 0) { const [X, Z] = q.p[q.i], dx = X - q.x, dz = Z - q.z, d = Math.hypot(dx, dz); if (d > .02) { but = Math.atan2(dx, dz); q.h += tour(but - q.h) * Math.min(1, dt * 8); } if (d > m) { q.x += dx / d * m; q.z += dz / d * m; m = 0; } else { q.x = X; q.z = Z; m -= d; q.i++; } } q.l -= v * dt; q.w += (1 - q.w) * Math.min(1, dt * 9); q.ph += dt * v * 3.7; q.y += ((q.i >= q.p.length - 1 && q.e === 'va' ? q.s.y : R.y0) - q.y) * Math.min(1, dt * 5); if (q.e === 'va' && q.i >= q.p.length) q.e = 'la';
      } } };
  const tour = a => a - Math.round(a / 6.283185) * 6.283185, rester = (q, dt) => { q.w = Math.max(0, q.w - dt * 7); const k = Math.min(1, dt * 6); q.h += tour(q.s.h - q.h) * k; q.x += (q.s.x - q.x) * k; q.z += (q.s.z - q.z) * k; q.y += (q.s.y - q.y) * k; if (q.s.pose === 2 && abs(tour(q.s.h - q.h)) < .5) q.as = Math.min(1, q.as + dt * 1.8); };
  api.pose = q => q.w > .15 ? 0 : q.as > 0 ? q.as < 1 ? 10 + q.as : 2 : q.e === 'la' ? q.s.pose === 2 ? 0 : q.s.pose : 0; return api;
}
