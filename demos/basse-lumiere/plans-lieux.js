// Basse-Lumière — plans de caméra d'un endroit précis, pour les pages qui prennent la ville comme décor (moteur.js) : la nature autour de la ville, le grand parc, les champs, le spaceport, la zone de fret, une rue passante.
// Chaque plan est une seule avancée lente, droite et régulière. On ne le garde que si la caméra passe à l'écart de tout et si rien ne lui bouche la vue. Calcul pur, sans rendu ni DOM ; rien n'est calculé tant que personne ne demande un de ces plans.
const { hypot, min, max, abs, sin, cos, atan2, PI, floor } = Math, mel = (a, b, k) => a + (b - a) * k;
export const LIEUX = { nature: 'La campagne et ses bois', parc: 'Le grand parc', champs: 'Les champs et les serres', port: 'Le spaceport', fret: 'La zone de fret', trafic: 'Une rue passante' };
export const DUREE = 40; // secondes : le temps de lire une page ; ensuite, la page redemande le plan avec un autre hasard
// Monde : { N, P, axe (rue sous la traversée), ferme(v, i, j) → tronçon fermé aux voitures, voies : lignes aériennes [[[x, z], …], …], parcs, port : repère du spaceport ou null, pays : () → le paysage (paysage.js) ou null, sol(x, z), libre(x, y, z, m) → rien à moins de m mètres, travaux : () → [[x, z], …], les engins à l'ouvrage, etats : () → l'état de chaque champ [sol, culture, avancement, hauteur de la culture de 0 à 1, …] ou null }
export function makeLieux({ N, P: ILOT, axe = 0, ferme = () => false, voies = [], parcs = [], port = null, pays = () => null, sol, libre, travaux = () => [], etats = () => null }) {
  const memo = new Map(), M = N * ILOT / 2;
  // un plan : de c0 à c1, en regardant de v0 à v1. Les hauteurs sont au-dessus du sol le plus haut du trajet
  const plan = (type, { c0, c1, v0, v1, f = 50 }) => ({ type, duree: DUREE, f, pose(t) { const k = min(1, max(0, t / DUREE)); return { c: [0, 1, 2].map(i => mel(c0[i], c1[i], k)), v: [0, 1, 2].map(i => mel(v0[i], v1[i], k)), f, r: 0 }; } });
  const haut = (a, b, h) => { let m = -1e9; for (let i = 0; i <= 12; i++) m = max(m, sol(mel(a[0], b[0], i / 12), mel(a[1], b[1], i / 12))); return m + h; };
  // la caméra passe-t-elle à l'écart de tout ? la vue est-elle dégagée sur les premiers mètres ?
  const passe = (q, m = 2.5, vue = 34) => { for (let i = 0; i <= 20; i++) { const p = q.pose(DUREE * i / 20); if (p.c[1] < sol(p.c[0], p.c[2]) + 1.6 || !libre(...p.c, m)) return false; } for (const u of [0, .5, 1]) { const p = q.pose(DUREE * u), D = [0, 1, 2].map(i => p.v[i] - p.c[i]), L = hypot(...D); for (const cote of [-.22, 0, .22]) for (let s = 3; s < min(vue, L * .8); s += 3) { const x = p.c[0] + (D[0] - D[2] * cote) / L * s, y = p.c[1] + D[1] / L * s, z = p.c[2] + (D[2] + D[0] * cote) / L * s; if (y < sol(x, z) + .5) break; if (!libre(x, y, z, .4)) return false; } } return true; };
  const versVille = (x, z, dx, dz) => { const a = M - x, b = M - z, l = hypot(a, b) || 1; return (a * dx + b * dz) / l; }; // 1 : la ville est droit devant

  // --- Autour de la ville : on essaie beaucoup de places, notées d'abord sans regarder les obstacles, puis on garde les meilleures qui passent
  const retient = (type, L, n = 3) => { L.sort((a, b) => b.note - a.note); const o = []; for (const q of L) { if (o.length >= n) break; if (o.some(p => hypot(p.c0[0] - q.c0[0], p.c0[2] - q.c0[2]) < (type === 'parc' ? 24 : 90))) continue; const p = plan(type, q); if (passe(p, 2.5, q.vue)) o.push(Object.assign(p, { c0: q.c0, note: q.note })); } return o; };
  const glisse = (x, z, a, d, long, h, hv, f) => { // une avancée de côté, en tournant autour du point visé (x, z)
    const n = [sin(a), cos(a)], t = [cos(a), -sin(a)], p0 = [x + n[0] * d - t[0] * long / 2, z + n[1] * d - t[1] * long / 2], p1 = [p0[0] + t[0] * long, p0[1] + t[1] * long], y = haut(p0, p1, h), w = sol(x, z) + hv; return { c0: [p0[0], y, p0[1]], c1: [p1[0], y, p1[1]], v0: [x - t[0] * long * .12, w, z - t[1] * long * .12], v1: [x + t[0] * long * .12, w, z + t[1] * long * .12], f };
  };
  function champs(P) {
    const C = P.campagne, L = []; if (!C) return L; const W = travaux(), H = etats(), haute = q => { const e = H?.[q.id]; return !e ? 1.2 : e[0] === 3 ? .7 + 1.1 * min(1, e[3] || 0) : .6; }; for (const D of C.domaines) {
      const F = D.champs.map(i => C.champs[i]).filter(Boolean); if (!F.length) continue; const S = (D.serres || []).map(i => P.batis[i] && P.batis[i].t === 2 ? P.batis[i] : null).filter(Boolean), pts = [...F.map(q => [q.x, q.z, haute(q)]), [D.x, D.z, 1.4], ...S.slice(0, 8).map(q => [q.x, q.z, .25]), ...W.map(q => [q[0], q[1], 1.6])];
      let cx = 0, cz = 0; for (const q of F) { cx += q.x / F.length; cz += q.z / F.length; } cx = mel(cx, D.x, .35); cz = mel(cz, D.z, .35);
      for (let i = 0; i < 24; i++) for (const d of [58, 82]) { const a = i / 24 * 2 * PI, q = glisse(cx, cz, a, d, 44, 13, 1, 52), dx = -sin(a), dz = -cos(a); let note = 1.3 * max(0, versVille(q.c0[0], q.c0[2], dx, dz)); for (const [x, z, p] of pts) { const u = x - (q.c0[0] + q.c1[0]) / 2, v = z - (q.c0[2] + q.c1[2]) / 2, l = hypot(u, v), k = (u * dx + v * dz) / l; if (l > 24 && l < 190 && k > .84) note += p * (l < 110 ? 1.25 : .8); } L.push({ ...q, note }); }
    } return L;
  }
  // la nature : une lisière ou une rive, des arbres sur plusieurs plans, l'horizon au-dessus et, si possible, la ville au loin
  function nature(P) {
    const plante = (x, z, r) => { let n = 0; P.autour(x, z, r, (a, b, q, t, s) => { if (t !== 4 && t !== 3 && s > .5) n++; }); return n; }, G = [], L = [];
    for (let i = 0; i < 48; i++) for (const e of [80, 150, 240, 360, 520]) { const b = (i + (e % 3) / 3) / 48 * 2 * PI, k = (M + e) / max(abs(sin(b)), abs(cos(b))), x = M + sin(b) * k, z = M + cos(b) * k; if (P.dist(x, z) < 40) continue; let o = 0; for (const [u, v] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) if (P.prof(x + u, z + v) > .2) o++; const bois = min(30, plante(x, z, 40)); if (bois > 3) G.push([x, z, bois * .1 + (o && o < 5 ? 2.2 : 0) - e / 500]); }
    G.sort((a, b) => b[2] - a[2]); for (const [x, z, g] of G.slice(0, 42)) for (let j = 0; j < 12; j++) {
      const a = j / 12 * 2 * PI + .1, dx = -sin(a), dz = -cos(a), cx = x - dx * 58, cz = z - dz * 58, h = sol(cx, cz), pente = abs(sol(x, z) - h) + abs(sol(x + dx * 60, z + dz * 60) - h) * .5; if (pente > 14) continue; let o = 0, w = 0;
      for (let s = 26; s <= 146; s += 24) for (const u of [-.4, 0, .4]) { const X = cx + (dx - dz * u) * s, Z = cz + (dz + dx * u) * s; if (P.prof(X, Z) > .15) o++; else w += min(4, plante(X, Z, 11)); } L.push({ q: [x, z, a], note: g + (o ? 1.5 + min(o, 7) * .25 - max(0, o - 9) * .5 : 0) + min(w, 26) * .13 + 1.8 * max(0, versVille(cx, cz, dx, dz)) - pente * .12 }); }
    return L.sort((a, b) => b.note - a.note).slice(0, 80).flatMap(({ q: [x, z, a], note }) => [[8, 0], [13, -.6]].map(([h, m]) => ({ ...glisse(x, z, a, 58, 40, h, 3.5, 54), note: note + m })));
  }
  // --- Le spaceport et sa zone de fret, dans leur repère ; le fret se lit dans le plan de base, que certains emplacements prennent en miroir
  const local = q => { const m = port.fret?.miroir, F = ([x, y, z], fret) => { const [a, b] = port.monde(fret && m ? 200 - x : x, z); return [a, y, b]; }; return Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? F(v, q.fret) : v])); };
  const PORT = [{ c0: [2, 17, 168], c1: [2, 14, 116], v0: [118, 3, 84], v1: [112, 5, 62], f: 52 }, { c0: [70, 27, 196], c1: [118, 24, 196], v0: [92, 3, 70], v1: [100, 3, 70], f: 54 }];
  const FRET = [{ fret: 1, c0: [188, 14, 285], c1: [142, 14, 285], v0: [160, 2, 222], v1: [144, 2, 222], f: 52 }, { fret: 1, c0: [70, 15, 286], c1: [118, 15, 286], v0: [88, 2, 222], v1: [112, 2, 222], f: 52 }];
  // --- En ville
  const parc = () => { // d'abord depuis la rue, au-dessus des arbres, puis de plus près, depuis un coin
    const p = parcs.find(q => q.grand) || parcs.slice().sort((a, b) => b.w * b.d - a.w * a.d)[0]; if (!p) return []; const L = [];
    for (let i = 0; i < 4; i++) { const a = i * PI / 2, r = (i % 2 ? p.w : p.d) / 2 + 9; L.push({ ...glisse(p.x, p.z, a, r, 34, 23, 2, 54), note: 3 - i * .01, vue: 40 }); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI + .13; L.push({ ...glisse(p.x, p.z, a, min(p.w, p.d) * .44, 26, 12.5, 2.5, 58), note: 2 + .3 * cos(a * 4 + PI) - i * .001, vue: 12 }); } return L; };
  // une rue droite de trois îlots, ouverte aux voitures, loin des lignes aériennes ; la caméra avance dans son axe, au-dessus des camions
  const aerien = (x, z) => { let m = 1e9; for (const L of voies) for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [e, f] = L[i], l = (e - a) ** 2 + (f - b) ** 2, t = l ? max(0, min(1, ((x - a) * (e - a) + (z - b) * (f - b)) / l)) : 0; m = min(m, hypot(a + (e - a) * t - x, b + (f - b) * t - z)); } return m; };
  const trafic = () => { const L = []; for (const v of [0, 1]) for (let i = 1; i < N; i++) { if (!v && i === axe) continue; for (let j = 0; j + 3 <= N; j++) { if ([0, 1, 2].some(k => v ? ferme(1, i, j + k) : ferme(0, j + k, i))) continue; for (const s of [1, -1]) { const w = v ? [0, s] : [s, 0], u = (s > 0 ? j : j + 3) * ILOT + s * 14, p = v ? [i * ILOT, u] : [u, i * ILOT], at = k => [p[0] + w[0] * k, p[1] + w[1] * k]; let bas = 1e9; for (let k = 0; k <= 160; k += 16) bas = min(bas, aerien(...at(k))); if (bas < 14) continue; const c = at(80), q = (k, y) => { const [x, z] = at(k); return [x, y, z]; };
    L.push({ c0: q(0, 7), c1: q(44, 7), v0: q(52, 2.5), v1: q(96, 2.5), f: 50, note: 4 - hypot(c[0] - M, c[1] - M) / M * 3 }); } } } return L; };

  function liste(type) {
    const P = pays(); if (type === 'champs' || type === 'nature') { if (!P?.pret) return []; const k = memo.get(type); if (k?.P === P) return k.L; const L = retient(type, type === 'champs' ? champs(P) : nature(P)); memo.set(type, { P, L }); return L; }
    if (memo.has(type)) return memo.get(type); const L = type === 'port' || type === 'fret' ? port ? (type === 'port' ? PORT : FRET).map(q => plan(type, local(q))) : [] : type === 'parc' ? retient(type, parc()) : type === 'trafic' ? retient(type, trafic()) : []; memo.set(type, L); return L;
  }
  // h : hasard entre 0 et 1, fourni par l'hôte ; il choisit entre les cadrages retenus. null : la ville n'a pas cet endroit
  // cote : où la page pose son texte, -1 à gauche, 1 à droite ; la caméra tourne un peu de ce côté, et le sujet glisse de l'autre
  return { liste, plan(type, h = 0, cote = 0) { const L = liste(type); if (!L.length) return null; const q = L[min(L.length - 1, floor(max(0, h) * L.length))], a = max(-1, min(1, +cote || 0)) * .21, c = cos(a), s = sin(a); return a ? { ...q, pose(t) { const p = q.pose(t), x = p.v[0] - p.c[0], z = p.v[2] - p.c[2]; return { ...p, v: [p.c[0] + x * c - z * s, p.v[1], p.c[2] + x * s + z * c] }; } } : q; } };
}
