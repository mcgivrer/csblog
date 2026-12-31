// Basse-Lumière — la place du joueur : personne ne marche ni ne se tient dans son corps. Fonctions pures, sans rendu.
// Qui marche fait un pas de côté un mètre et demi avant ; qui est arrêté recule. À bord des trams et des bus, bord.js s'en charge déjà.
export const PLACE = .60; // d'axe à axe : deux corps de face se frôlent sans se toucher
const lisse = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
// Dans la cabine d'un ascenseur, avec le joueur : chacun prend un coin ou un côté resté libre, à distance de lui. u, v : repère de la cabine, de -.95 à .95
export const COINS = [[.66, .66], [-.66, .66], [.66, -.66], [-.66, -.66], [.66, 0], [-.66, 0], [0, .66], [0, -.66]];
export function makeCabine() {
  const S = new Map(); return (id, u, v, mu, mv, t) => { for (const [k, q] of S) if (t - q.t > .4 || t < q.t) S.delete(k);
    const loin = i => Math.hypot(COINS[i][0] - mu, COINS[i][1] - mv) >= PLACE - .02, q = S.get(id); if (q && loin(q.i)) { q.t = t; return COINS[q.i]; }
    const pris = new Set(); for (const [k, w] of S) if (k !== id) pris.add(w.i); let b = -1, bd = 9; COINS.forEach((c, i) => { const d = Math.hypot(c[0] - u, c[1] - v); if (d < bd && !pris.has(i) && loin(i)) { bd = d; b = i; } }); if (b < 0) return null; S.set(id, { i: b, t }); return COINS[b]; };
}
export function makeEcart() {
  const E = new Map(), R = [0, 0];
  // moi : { x, y, z } ou null ; h : cap de l'habitant ; w : allure (0 arrêté) ; libre(x, z) : faux dans un mur ou un meuble ; cage(id, x, z) : sa place dans la cabine de l'ascenseur, ou rien
  return { n: () => E.size, ecarte(id, x, y, z, h, w, dt, moi, libre, cage) {
    let e = E.get(id), tx = 0, tz = 0, vite = 7; const dx = moi ? x - moi.x : 9, dz = moi ? z - moi.z : 9, d = Math.hypot(dx, dz), pres = moi && d < 1.9 && Math.abs(y - moi.y) < 1.4; if (!pres && !e) return null; if (!e) E.set(id, e = { x: 0, z: 0, s: 0 });
    if (pres) {
      if (w > .25) { const n = Math.sin(h), c = Math.cos(h), av = dx * n + dz * c, la = dx * c - dz * n; if (!e.s) e.s = Math.abs(la) > .06 ? Math.sign(la) : id & 1 ? 1 : -1; const veut = s => { const k = Math.max(0, PLACE - s * la) * s * lisse((1.6 - Math.abs(av)) / .9); return [c * k, -n * k]; }; let v = veut(e.s); if (libre && !libre(x + v[0], z + v[1])) { const u = veut(-e.s); if (libre(x + u[0], z + u[1])) { e.s = -e.s; v = u; } } [tx, tz] = v; }
      else { e.s = 0; if (d < PLACE) { const a = d > .04 ? null : id * 2.4, ux = a === null ? dx / d : Math.cos(a), uz = a === null ? dz / d : Math.sin(a); for (const r of [0, .9, -.9, 1.7, -1.7]) { const c = Math.cos(r), n = Math.sin(r), vx = (moi.x + (ux * c - uz * n) * PLACE) - x, vz = (moi.z + (ux * n + uz * c) * PLACE) - z; if (r === 0 || !libre || libre(x + vx, z + vz)) { tx = vx; tz = vz; if (!libre || libre(x + vx, z + vz)) break; } } } }
      if (d < PLACE) vite = 16; if (cage) { const q = cage(id, x, z); if (q) { tx = q[0] - x; tz = q[1] - z; } } }
    else e.s = 0;
    const k = Math.min(1, dt * vite); e.x += (tx - e.x) * k; e.z += (tz - e.z) * k; if (!pres && Math.abs(e.x) + Math.abs(e.z) < .01) { E.delete(id); return null; } R[0] = e.x; R[1] = e.z; return R; } };
}
