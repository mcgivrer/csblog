// Basse-Lumière — à bord : conducteurs, motards et voyageurs sont les personnages de la rue, assis aux places des modèles. Celui qui monte garde son visage et ses vêtements.
import * as THREE from 'three';
import { mat, inst, mesh, ROT } from './world.js';
import { BUS, DEVANT, RAME, PAR_CAISSE, PORTES_BUS, PORTES_RAME, SEUIL, SOL_BUS, SOL_RAME } from './places.js';
const tour = a => a - Math.round(a / 6.283185) * 6.283185, POLICE = 9, ARMEE = 8, MED = 7, FEU = 6;
export function makeBord() {
  const P = new Map(); let moi = null, dt = 0, body = null, G = null, der = null, nc = 0; const MAXC = 90, A = new Float32Array(MAXC * 4), C = new Float32Array(MAXC * 4);
  // Casque intégral : coque, visière sombre, liseré
  const g0 = new THREE.SphereGeometry(1, 20, 14).scale(.134, .152, .162), g = inst(g0, { aP: [4, A, true], aC: [4, C, true] }, 0), casques = mesh(g, mat(`attribute vec4 aP,aC;varying vec3 vW,vN,vL;varying vec4 vC;${ROT}void main(){vL=position/vec3(.134,.152,.162);vec3 p=position;p.y+=p.y<0.?p.y*.12:0.;p.z+=vL.y<-.05?.022*max(0.,vL.z):0.;vC=aC;vN=ry(normalize(position/vec3(.01796,.0231,.02624)),aP.w);vW=ry(p,aP.w)+aP.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    'varying vec3 vW,vN,vL;varying vec4 vC;void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition);float vi=step(.18,vL.z)*smoothstep(.34,.30,abs(vL.y-.06)),bo=step(.12,vL.z)*smoothstep(.41,.37,abs(vL.y-.06))*(1.-vi);vec3 b=mix(vC.rgb,vec3(.012,.014,.018),max(vi,bo));float nb=smoothstep(.05,.03,abs(abs(vL.x)-.30))*step(vL.z,.10)*step(.1,vL.y);vec3 r=reflect(v,n);float f=(.05+.95*pow(1.-clamp(dot(-v,n),0.,1.),4.))*mix(.45,1.,vi);vec3 c=b*(amb(n)*1.7+lamps(vW+n*.4))+sky(r)*f*.7+lamps(vW+r*3.)*f+nb*vec3(.35,.9,1.)*vC.a;gl_FragColor=vec4(fogged(c,vW),1.);}')); casques.visible = false;
  // Un habitant à sa place. v : véhicule { x, y, z, h, pi } ; q : place { x, y, z, h, assis, … } ; ori : d'où il vient, en repère monde
  function pose(c, v, q, id = c, s = c % 9973 / 7 + .01) {
    const sn = Math.sin(v.h), cs = Math.cos(v.h); let e = P.get(c); const neuf = !e || e.k !== v.k && !(e.k >= 5e6 || v.k >= 5e6); if (!e || e.k !== v.k && !(e.k >= 5e6 || v.k >= 5e6)) { const o = der?.get(c); e = { x: q.x, y: q.y, z: q.z, h: q.h || 0, w: 0, ph: c % 6, as: q.assis ? 1 : 0 }; if (o) { const dx = o[0] - v.x, dz = o[1] - v.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < 2.4 && Math.abs(lz) < 7) { e.x = lx; e.z = lz; e.as = q.auto ? 1 : 0; e.h = lx > 0 ? -1.57 : 1.57; } } P.set(c, e); } e.k = v.k; e.vu = 1;
    const lent = q.auto || !q.plancher, sg = q.assis && !lent, [fx, fz] = sg ? DEVANT(q.tram, q.x, q.z, q.h) : [q.x, q.z], dx = fx - e.x, dz = fz - e.z, d = Math.hypot(dx, dz); let but = q.h || 0, va = 0; if (neuf && sg && e.as) e.S = { x: q.x, z: q.z, fx, fz, h: q.h };
    if (lent) { if (d > .03) { const m = Math.min(d, dt * .9); e.x += dx / d * m; e.z += dz / d * m; } if (q.assis && d < .12 && Math.abs(tour(but - e.h)) < .7) e.as = Math.min(1, e.as + dt * 1.9); }
    else { if (!e.S && sg && d < .07 && Math.abs(tour(but - e.h)) < .7) e.S = { x: q.x, z: q.z, fx, fz, h: q.h };
      if (e.S) { const S = e.S, reste = sg && S.x === q.x && S.z === q.z; e.as = Math.max(0, Math.min(1, e.as + (reste ? dt : -dt) * 1.6)); e.x = S.fx + (S.x - S.fx) * e.as; e.z = S.fz + (S.z - S.fz) * e.as; but = S.h; if (!reste && !e.as) e.S = null; } // il recule vers son siège en s'asseyant, il avance en se levant : personne ne se tient debout dans une banquette
      else if (d > .03) { let tx = fx, tz = fz; if (Math.abs(dz) > .22) { if (Math.abs(e.x) > .14 && Math.abs(dz) > .35) { tx = 0; tz = e.z; } else { tx = e.x * .5; } } const ux = tx - e.x, uz = tz - e.z, l = Math.hypot(ux, uz), m = Math.min(l, dt * 1.15); if (l > .01) { e.x += ux / l * m; e.z += uz / l * m; if (d > .25) but = Math.atan2(ux, uz); e.ph += m * 3.7; va = 1; } } } // à pied dans l'allée : on rejoint le milieu, on longe, on prend sa place
    e.w += (va - e.w) * Math.min(1, dt * 8); e.h += tour(but - e.h) * Math.min(1, dt * 7); e.y += (q.y - e.y) * Math.min(1, dt * 6);
    const X = e.X = v.x + cs * e.x + sn * e.z, Z = e.Z = v.z - sn * e.x + cs * e.z, Y = v.y + e.y + e.z * (v.pi || 0); body(X, Y, Z, v.h + e.h, s, e.ph, e.w, e.as >= 1 ? 2 : e.as > 0 ? 10 + e.as : q.pose || 0, id, q.siege || LIBRE); return e;
  }
  const LIBRE = { bord: 1 };
  // Debout dans l'allée, on s'écarte un peu pour laisser passer le coursier
  const ecarte = (k, q, m) => { if (!moi || moi.k !== k) return; const dz = Math.abs(q.z - moi.z), dx = q.x - moi.x; if (dz > .75 || Math.abs(dx) > .52) return; const s = Math.abs(dx) > .06 ? Math.sign(dx) : q.x >= 0 ? 1 : -1; q.x = Math.max(-m, Math.min(m, q.x + s * (.52 - Math.abs(dx)) * Math.min(1, (.75 - dz) * 3))); };
  return { o: [casques], P, set moi(v) { moi = v; },
    debut(d, b, gens, dernier) { dt = d; body = b; G = gens; der = dernier; nc = 0; for (const e of P.values()) e.vu = 0; },
    pose, qui: c => P.get(c),
    // Équipage d'un véhicule. m : modèle, avec ses places ; L : [habitant, place] envoyés par la simulation ; moi : place du joueur, ou -1
    equipage(id, v, m, { c, L, moi = -1, tenue, seul }) {
      const S = m.places || []; if (m.kind === 4) return this.bus(id, v, S[0], L, moi); const pris = new Map(); if (L) for (const [q, i] of L) pris.set(i, q); if (c !== undefined && c >= 0) pris.set(0, c);
      S.forEach((q, i) => { const eux = pris.get(i), j = moi === i; if (i && !j && eux === undefined && (seul || c !== undefined && c >= 0 || L)) return; const w = j ? -3 : eux ?? 20000 + (id * 37 + i * 1711 >>> 0) % 9000; if (!j && tenue) G?.habille(w, tenue); const t = q.guidon ? v.roule || 0 : 0, siege = t ? { ...q.siege, roule: t } : q.siege, place = { x: q.x - Math.sin(t) * q.y, y: q.y * Math.cos(t) - .535, z: q.z, h: 0, assis: 1, auto: 1, siege };
        if (q.guidon && !j) G?.vise(w); pose(w, v, place, w, j ? -3 : undefined); if (q.guidon && !j && nc < MAXC) { const T = G?.casque(w); if (T) { const k = nc++ * 4, r = (id * 16807 % 97) / 97; A.set([T[0], T[1] + .030, T[2], v.h], k); C.set(r < .3 ? [.03, .035, .04, .8] : r < .55 ? [.55, .55, .56, .5] : r < .75 ? [.42, .04, .05, .6] : r < .9 ? [.03, .16, .24, .9] : [.5, .24, .02, .6], k); } } });
    },
    bus(id, v, q0, L, moi) { if (q0) { const c = moi === 0 ? -3 : 20000 + (id * 37 >>> 0) % 9000; pose(c, v, { x: q0.x, y: q0.y - .535, z: q0.z, h: 0, assis: 1, auto: 1, siege: q0.siege }, c, moi === 0 ? -3 : undefined); } for (const [c, s] of L || []) this.voyageur(c, v, s, 0); },
    // Voyageur debout ou assis ; tram : caisses de 9,6 m
    voyageur(c, v, s, tram) { const w = c === -2 ? -3 : c, sol = tram ? SOL_RAME : SOL_BUS; let q; if (s >= SEUIL) { const d = s - SEUIL, z = tram ? PORTES_RAME[d & 1] : PORTES_BUS[d]; q = { x: (Math.abs(c) % 3 - 1) * .24 - (v.cote || (tram ? 0 : 1)) * .45, y: sol, z: z + (Math.abs(c) % 5 - 2) * .13, h: -(v.cote || 1) * 1.57, plancher: 1 }; } else { const [x, z, a, h] = (tram ? RAME[s % PAR_CAISSE] : BUS[s]) || RAME[20]; q = { x, y: a ? tram ? .42 : .435 : sol, z, h, assis: a, tram, plancher: 1 }; if (!a) ecarte(v.k, q, tram ? .52 : .40); } pose(w, v, q, w, w === -3 ? -3 : undefined); },
    fin() { for (const [c, e] of P) if (!e.vu && ++e.abs > 3) P.delete(c); else if (e.vu) e.abs = 0; casques.visible = nc > 0; g.instanceCount = nc; if (nc) g.attributes.aP.needsUpdate = g.attributes.aC.needsUpdate = true; } , TENUES: { POLICE, ARMEE, MED, FEU } };
}
