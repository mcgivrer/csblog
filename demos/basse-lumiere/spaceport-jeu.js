// Basse-Lumière — le spaceport du côté du joueur : ce qu'on y fait, le tableau et la fiche des vols, les courses qui y mènent, le dessin sur le plan.
import { PLAN, AXE, COMPTOIRS, VILLES, CIES } from './spaceport.js';
import { barre } from './icones.js';
import { E } from './ville.js';
const deux = v => String(v).padStart(2, '0'), heure = m => { m = Math.round(m); return `${deux(Math.floor(m / 60) % 24)}:${deux((m % 60 + 60) % 60)}`; };
const DIT = { heure: 'à l\'heure', appel: 'embarquement', ferme: 'porte fermée', parti: 'parti', approche: 'en approche', pose: 'arrivé', orage: 'attend la fin de l\'orage' };
export function makePortJeu(X) { // X : { port, b, me, P_, vols, mis, finir, prendre, dire, esc, kilo, libre, temps, ouvrir }
  const { port, b, me, esc } = X, R = port.R; if (!R || !b) return { nom: '', contexte: () => null, evenement() { }, html: () => '', resume: () => '', dessine() { }, vivant() { }, cadre: null };
  const etat = q => q.e === 'retard' ? `prévu à ${heure(q.t + q.q)}` : DIT[q.e], liste = (a, n) => (X.vols()?.L || []).filter(q => q.a === a && (a ? q.e !== 'parti' : true)).slice(0, n), table = (a, n, court) => { const L = liste(a, n); return L.length ? `<table class="tb">${L.map(q => `<tr><td><b style="background:${CIES[q.co].c[1]}">${heure(q.t)}</b></td><td>${esc(VILLES[q.v])}${court ? '' : `, ${q.vol}`}, poste ${PLAN.postes[q.p].n}</td><td>${etat(q)}</td></tr>`).join('')}</table>` : '<p>Aucun vol annoncé.</p>'; };
  const resume = () => { const V = X.vols(), q = liste(0, 9).find(q => q.e !== 'parti' && q.e !== 'ferme'); return !V ? 'Navettes vers les autres villes' : q ? `Prochain départ : ${VILLES[q.v]} à ${heure(q.t)}, ${etat(q)}` : 'Plus de départ aujourd\'hui'; };
  const html = (n, court) => `<h3>Départs</h3>${table(0, n, court)}<h3>Arrivées</h3>${table(1, n, court)}`; // court : sans le numéro du vol, pour la fiche du plan
  function panneau() { const V = X.vols(), j = V?.j, e = X.ouvrir(); e.innerHTML = `${barre(esc(b.name), 'spaceport')}${html(7)}${V ? `<h3>Aujourd'hui</h3><p>${j.dep} voyageur${j.dep > 1 ? 's' : ''} parti${j.dep > 1 ? 's' : ''}, ${j.arr} arrivé${j.arr > 1 ? 's' : ''}. ${V.hall} personne${V.hall > 1 ? 's attendent' : ' attend'} dans le hall. ${V.abs} habitants sont en voyage.</p>` : ''}`; e.scrollTop = 0; }
  const ici = () => R.local(me.x, me.z), pres = c => { const o = X.P_.get(c); return o ? Math.hypot(o.b[0] - me.x, o.b[2] - me.z) : 99; };
  return {
    nom: b.name, html, resume, panneau,
    contexte() { // l'action possible là où l'on se tient
      if (me.mode !== 'walk' || me.in || me.y || me.plat || !port.dans(me.x, me.z)) return null; const [x, z] = ici(), T = PLAN.term, m = X.mis(), hall = z > T.z0 && z < T.z1;
      if (m && m.stage === 1 && m.k === 'pli' && m.to === b.id && z > -24) { const d = pres(m.c); if (d < 2.6) return { t: `Remettre le pli à ${m.who}`, f() { const p = m.pay; me.money += p; me.runs++; X.finir(m.c); X.dire(`${m.who} glisse le pli dans son bagage : ${p} cr.`, 'good'); } }; if (hall) return { t: d < 60 ? `${m.who} attend dans le hall, à ${Math.round(d)} m` : `${m.who} n'est pas encore arrivé dans le hall` }; }
      if (!hall) return null;
      if (z > 28.4 && z < 31.4 && x > COMPTOIRS[0][0] - 2 && x < COMPTOIRS[4][0] + 2) { if (m && m.stage === 0 && m.from === b.id) return { t: `Retirer le colis, ${X.kilo(m.kg || 0)} kg`, f() { if ((m.kg || 0) > X.libre() + 1e-6) return X.dire(`Trop lourd : ${X.kilo(m.kg)} kg. Videz le sac ou achetez-en un plus grand.`, 'bad'); X.prendre(m); } }; return { t: 'Demander les horaires', f: panneau }; }
      if (x > 129 && z > 24.4 && z < 27.2) return { t: 'Un café, 3 cr', f() { if (me.money < 3) return X.dire('Il vous manque quelques crédits.', 'bad'); me.money -= 3; me.rest = Math.min(1, me.rest + .07); X.dire('Un café. Il est chaud, c\'est déjà ça.', 'good'); } };
      if (Math.abs(x - PLAN.monte) < 2.2 && z > PLAN.pied - 3.4) return X.abord ? { t: 'Remonter à bord', f: X.abord } : { t: 'Zone des voyageurs : il faut un billet' };
      if (Math.abs(x - AXE) < 8 && z > 22 && z < 35) return { t: 'Lire le tableau des vols', f: panneau }; return null;
    },
    evenement(e) { const m = X.mis(); if (e.k === 'vol' && m && m.k === 'pli' && m.n === e.n) { X.finir(-1, true); X.dire(`Trop tard : la navette de ${m.who} a fermé sa porte.`, 'bad'); } },
    // --- Plan : tarmac, terminal, aires, tour
    cadre: (() => { const P = [[0, -30], [200, -30], [0, 200], [200, 200]].map(q => R.monde(...q)); return [Math.min(-60, ...P.map(q => q[0])), Math.max(E + 60, ...P.map(q => q[0])), Math.min(-60, ...P.map(q => q[1])), Math.max(E + 60, ...P.map(q => q[1]))]; })(),
    dessine(g, z) {
      const r = (x0, z0, x1, z1, c) => { const [a, d] = R.monde(x0, z0), [e, f] = R.monde(x1, z1); g.fillStyle = c; g.fillRect(Math.min(a, e), Math.min(d, f), Math.abs(e - a), Math.abs(f - d)); }, l = (L, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); L.forEach((q, i) => { const p = R.monde(...q); i ? g.lineTo(...p) : g.moveTo(...p); }); g.stroke(); }, T = PLAN.term, C = PLAN.clos;
      r(28, -23, 150, T.z0, '#1b2a45'); r(C[0], T.z0, C[1], C[2], '#22314c'); l([[20, 44], [20, 180], [180, 180], [180, 20], [156, 20]], 'rgba(190,205,225,.55)', Math.max(.7, 1 / z)); l([[30, 100], [172, 100]], '#c89a3c', 1.1); for (const s of PLAN.postes.slice(0, 4)) l([[s.x, 100], [s.x, 56]], '#c89a3c', .9); for (const [x, y, q] of [[146, 140, 20], [50, 140, 16], [92, 140, 16]]) { const [a, d] = R.monde(x, y); g.strokeStyle = 'rgba(232,237,245,.8)'; g.lineWidth = 1.2; g.beginPath(); g.arc(a, d, q, 0, 7); g.stroke(); g.beginPath(); g.arc(a, d, q * .55, 0, 7); g.stroke(); }
      r(T.x0, T.z0, T.x1, T.z1, '#3a7ea0'); r(T.x0, T.z0, T.x1, T.z0 + 1.4, '#5eead4'); r(PLAN.depot.x0, PLAN.depot.z0, PLAN.depot.x1, PLAN.depot.z1, '#4c5a72'); { const [a, d] = R.monde(PLAN.tour.x, PLAN.tour.z); g.fillStyle = '#8fb3c9'; g.beginPath(); g.arc(a, d, 6, 0, 7); g.fill(); }
    },
    vivant(g, z) { for (const e of port.navettes || []) { g.save(); g.translate(e.x, e.z); g.rotate(-e.h); const s = Math.max(1, .8 / z); g.scale(s, s); g.fillStyle = '#eafcff'; g.strokeStyle = '#0b1220'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, -9); g.lineTo(2.6, -3); g.lineTo(2.6, 5); g.lineTo(4.6, 8.5); g.lineTo(-4.6, 8.5); g.lineTo(-2.6, 5); g.lineTo(-2.6, -3); g.closePath(); g.fill(); g.stroke(); g.restore(); } },
  };
}
