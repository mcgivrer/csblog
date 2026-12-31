// Basse-Lumière — le vol libre : une caméra que l'on pilote au-dessus et entre les immeubles, pour les pages qui prennent la ville comme décor (moteur.js). Calcul pur, sans rendu ni DOM.
// Elle a un peu d'élan, freine en approchant d'un mur et glisse le long. Elle n'entre jamais dans un immeuble, ni sous le sol, et passe par-dessus les véhicules.
// Repère : x vers l'est, z vers le sud, y vers le haut, en mètres. lacet 0 : vers le sud ; il grandit vers l'est, donc vers la gauche, comme le cap des véhicules (sin, cos).
// Commandes C : avant, cote, haut, tourne, leve entre -1 et 1 (droite et haut positifs) ; regard [droite, haut] en radians, consommé ; vitesse en m/s ; zoom de 1 à 6 ; calme : sans roulis.
const { hypot, min, max, sin, cos, sqrt, exp, ceil, atan, atan2, tan, PI } = Math, borne = (v, a, b) => max(a, min(b, v)), vers = (dt, k) => 1 - exp(-dt * k);
export const VOL = {
  marge: 1.15, frein: .3, ralenti: 26, // distance gardée avec un mur (m) ; à l'approche, la vitesse vers lui ne dépasse jamais ce qui reste à parcourir en .3 s, ni celle que l'on peut perdre à 26 m/s² avant de le toucher
  margeFine: .5, freinFin: .14, // poteaux, branches : on passe plus près
  sol: 1.6, plafond: 1180, large: 1850, // hauteur des yeux au ras du sol ; sous les nuages (1300 m) ; distance au bord de la ville
  mini: 2, maxi: 160, vitesse: 26, champ: 60, zoom: 6, haut: 1.5, // vitesses réglables (m/s), champ de vision (degrés), zoom le plus fort, inclinaison la plus forte (radians)
};
// Le pays : { autour(x, y, z, r) → numéro du premier obstacle mobile, bords(x, y, z, m, f, a, b), sol(x, z), dist(x, z) }
// autour réunit les obstacles, bords donne leur distance et leur normale (camera.js) ; sol : hauteur du terrain ou de l'eau ; dist : distance au bord de la ville, négative dedans
export function makeVol({ autour, bords, sol, dist }) {
  const p = [0, 60, 0], v = [0, 0, 0]; let lacet = 0, tang = 0, lacetV = 0, tangV = 0, tour = 0, roulis = 0, zoom = 1, mobile = 0, hauteur = 0;
  // la vitesse grandit avec la hauteur : lente dans la rue, vive au-dessus des toits
  const allure = h => borne(.55 + h / 85, .55, 4.2);
  // freine ce qui va vers un obstacle, sans toucher à ce qui le longe
  let force = VOL.ralenti; const retient = (nx, ny, nz, d, m, t) => { const a = v[0] * nx + v[1] * ny + v[2] * nz, e = max(0, d - m), lim = -min(e / t, sqrt(2 * force * e)); if (a < lim) { v[0] += nx * (lim - a); v[1] += ny * (lim - a); v[2] += nz * (lim - a); } };
  function pas(dt, C = {}) {
    dt = borne(dt, 0, .1); const r = C.regard; if (r) { lacetV -= r[0] || 0; tangV = borne(tangV + (r[1] || 0), -VOL.haut, VOL.haut); r[0] = r[1] = 0; }
    // le regard : la souris et le doigt le déplacent, les flèches et le stick le font tourner ; plus lent quand on a zoomé
    const zv = borne(+C.zoom || 1, 1, VOL.zoom); zoom += (zv - zoom) * vers(dt, 7); tour += (borne(+C.tourne || 0, -1, 1) - tour) * vers(dt, 7); lacetV -= tour * 1.7 / zoom * dt; tangV = borne(tangV + borne(+C.leve || 0, -1, 1) * 1.25 / zoom * dt, -VOL.haut, VOL.haut);
    const kr = vers(dt, 13), l0 = lacet; lacet += (lacetV - lacet) * kr; tang += (tangV - tang) * kr;
    // la poussée : dans l'axe du regard, de côté, et tout droit vers le haut
    const s0 = sol(p[0], p[2]); hauteur = p[1] - s0; const av = borne(+C.avant || 0, -1, 1), co = borne(+C.cote || 0, -1, 1), mo = borne(+C.haut || 0, -1, 1), n = max(1, hypot(av, co)), V = min(320, borne(+C.vitesse || VOL.vitesse, VOL.mini, VOL.maxi) * allure(hauteur)), S = sin(lacet), K = cos(lacet), Q = cos(tang);
    const but = [(S * Q * av - K * co) / n * V, sin(tang) * av / n * V + mo * max(4, V * .6), (K * Q * av + S * co) / n * V], ke = vers(dt, av || co || mo ? 2.7 : 2.1); for (let i = 0; i < 3; i++) v[i] += (but[i] - v[i]) * ke; // un peu d'élan : elle part et s'arrête en douceur
    // ce qui l'entoure, une fois par image, puis des petits pas
    const vit = hypot(...v), R = min(60, vit * vit / VOL.ralenti / 2 + vit * dt + VOL.marge + 3); force = max(VOL.ralenti, vit * vit / 100); mobile = autour(p[0], p[1], p[2], R); const N = max(1, ceil(vit * dt / .55)), h = dt / N;
    for (let k = 0; k < N; k++) {
      for (let q = 0; q < 3; q++) { bords(p[0], p[1], p[2], R, (nx, ny, nz, d, t) => t ? retient(nx, ny, nz, d, VOL.margeFine, VOL.freinFin) : retient(nx, ny, nz, d, VOL.marge, VOL.frein), 0, mobile); limites(); }
      for (let i = 0; i < 3; i++) p[i] += v[i] * h;
      for (let q = 0; q < 3; q++) { let e = 0; bords(p[0], p[1], p[2], VOL.marge, (nx, ny, nz, d, t) => { const m = t ? VOL.margeFine : VOL.marge; if (d < m) { p[0] += nx * (m - d); p[1] += ny * (m - d); p[2] += nz * (m - d); e++; } }, 0, mobile); if (!e) break; } // au cas où : on ressort par la face la plus proche
      const g = sol(p[0], p[2]) + VOL.sol * .75; if (p[1] < g) p[1] = g;
    }
    // un véhicule arrive : elle monte pour le laisser passer dessous, ou descend s'il vole plus haut
    { let m = 0; bords(p[0], p[1], p[2], 1.6, (nx, ny, nz, d) => { m = max(m, 1.6 - d); }, mobile); if (m) p[1] += min(m, 9 * dt); }
    const vire = atan2(sin(lacet - l0), cos(lacet - l0)) / max(dt, 1e-3); roulis += ((C.calme ? 0 : borne(vire * .055 - co * .035 * min(1, V / 30), -.13, .13)) - roulis) * vers(dt, 3); return pose();
  }
  // le sol, qui se relève devant elle, le plafond, et la fin du pays
  function limites() {
    const g = max(sol(p[0], p[2]), (sol(p[0], p[2]) + sol(p[0] + v[0] * .35, p[2] + v[2] * .35)) / 2) + VOL.sol, d = p[1] - g; if (d < 0) v[1] = max(v[1], min(40, -d * 5)); else retient(0, 1, 0, d, 0, VOL.frein); retient(0, -1, 0, VOL.plafond - p[1], 0, 1);
    const e = dist(p[0], p[2]); if (e > VOL.large - 400) { const a = dist(p[0] + 4, p[2]) - dist(p[0] - 4, p[2]), b = dist(p[0], p[2] + 4) - dist(p[0], p[2] - 4), l = hypot(a, b) || 1; retient(-a / l, 0, -b / l, VOL.large - e, 0, 1.6); const s = (v[0] * a + v[2] * b) / l + min(20, e - VOL.large); if (e > VOL.large && s > 0) { v[0] -= a / l * s; v[2] -= b / l * s; } }
  }
  const pose = () => { const Q = cos(tang); return { c: [...p], v: [p[0] + sin(lacet) * Q * 60, p[1] + sin(tang) * 60, p[2] + cos(lacet) * Q * 60], f: 2 * atan(tan(VOL.champ * PI / 360) / zoom) * 180 / PI, r: roulis }; };
  // elle part d'une pose de caméra : celle du plan en cours, ou une place choisie. elan : vitesse de départ
  function part(q, elan) { for (let i = 0; i < 3; i++) { p[i] = q.c[i]; v[i] = elan?.[i] || 0; } const d = [0, 1, 2].map(i => q.v[i] - q.c[i]), l = hypot(...d) || 1; lacet = lacetV = atan2(d[0], d[2]); tang = tangV = borne(Math.asin(borne(d[1] / l, -1, 1)), -VOL.haut, VOL.haut); tour = 0; roulis = q.r || 0; zoom = borne(tan(VOL.champ * PI / 360) / tan((q.f || VOL.champ) * PI / 360), .8, VOL.zoom); }
  return { pas, part, pose, get place() { return p; }, get vitesse() { return hypot(...v); }, get elan() { return v; }, get hauteur() { return hauteur; }, get cap() { return ((PI - lacet) * 180 / PI % 360 + 360) % 360; } };
}
