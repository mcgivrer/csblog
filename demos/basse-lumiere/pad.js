// Basse-Lumière — manettes Xbox, PlayStation et Nintendo : rôles, navigation dans les menus, vibrations.
// La lecture (marque, ordre des boutons, sticks, symboles) est celle du moteur commun avec STT : moteur/interface/manette.js, où l'ordre des boutons est écrit.
import { SYMBOLES, marqueDe, valeur as V, zoneMorte, disposition, sticksEnfonces, repete, vibre } from './moteur/interface/manette.js';
const ZM = .16, ZM_VUE = .13, REPETE = [340, 85]; // zones mortes des sticks gauche et droit ; une direction tenue dans un menu, en ms

// X : { ui() → panneau ouvert ou null, back(), press(action), plan }. ui() rend { el, plan } ou { el, cam } : cam reçoit les sticks et les gâchettes (mode photo), la croix reste au panneau
export function makePad(X) {
  const S = { on: false, brand: 'xbox', lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, hold: {}, name: '', error: '' }; let prev = [], idx = -1, focus = null, fk = null, box = null, ghost = false; const sticks = { duo: false }, tenue = { dir: null, next: 0 };
  // rôles : valider et annuler suivent l'usage de chaque marque (sur Nintendo, A est à droite)
  const role = () => S.on && S.brand === 'nin' ? { ok: 1, no: 0, veh: 2, top: 3 } : { ok: 0, no: 1, veh: 2, top: 3 };
  S.label = r => SYMBOLES[S.on ? S.brand : 'xbox'][{ ...role(), lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, ls: 10, rs: 11 }[r]] ?? r;
  const items = c => [...c.querySelectorAll('button,input[type=range],canvas#kg')].filter(e => !e.disabled && e.offsetParent !== null && e.id !== 'kg'), show = e => { if (focus && focus !== e) focus.classList.remove('pf'); focus = e; if (e) { e.classList.add('pf'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.dispatchEvent(new Event('vise', { bubbles: true })); } };
  const keep = c => { const L = items(c); if (box !== c) { box = c; fk = null; const d = c.querySelector('[data-pf]') || c.querySelector('#go') || c.querySelector('#bd button') || c.querySelector('#chips button') || L.find(e => e.classList.contains('on')) || L.find(e => !e.classList.contains('x')) || L[0]; if (d && d.offsetParent !== null) { show(d); fk = L.indexOf(d); } return L; } if (!focus || !focus.isConnected || focus.offsetParent === null) show(L[Math.max(0, Math.min(L.length - 1, fk ?? 0))] || null); else { fk = L.indexOf(focus); focus.classList.add('pf'); } return L; };
  function move(c, dx, dy) { // élément le plus proche dans la direction demandée
    const L = keep(c); if (!focus) return; if (focus.type === 'range' && dx) { focus.value = +focus.value + dx * Math.max(+focus.step || 1, (focus.max - focus.min) / 60); focus.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const r = focus.getBoundingClientRect(), X0 = r.left + r.width / 2, Y0 = r.top + r.height / 2; let b = null, bd = 1e9; for (const e of L) { if (e === focus) continue; const q = e.getBoundingClientRect(), ax = q.left + q.width / 2 - X0, ay = q.top + q.height / 2 - Y0, f = dx * ax + dy * ay; if (f < 4) continue; const gapX = Math.max(0, q.left - r.right, r.left - q.right), gapY = Math.max(0, q.top - r.bottom, r.top - q.bottom), side = dx ? gapY : gapX, along = dx ? Math.max(0, gapX) : Math.max(0, gapY), d = along + side * 3 + f * .15 + Math.abs(dx ? ay : ax) * .12; if (dx && gapY > 0) continue; if (d < bd) { bd = d; b = e; } }
    if (b) { show(b); fk = L.indexOf(b); }
  }
  const wake = v => { if (S.on !== v) { S.on = v; document.body.classList.toggle('pad', v); if (!v && focus) { focus.classList.remove('pf'); focus = null; box = null; } X.changed?.(); } };
  for (const e of ['keydown', 'pointerdown', 'wheel']) addEventListener(e, () => wake(false), { capture: true, passive: true }); let mv = 0; addEventListener('mousemove', e => { mv = Math.abs(e.movementX) + Math.abs(e.movementY) > 6 ? mv + 1 : 0; if (mv > 3) wake(false); }, { capture: true, passive: true });
  S.vers = e => { if (S.on && e && box) { show(e); fk = items(box).indexOf(e); } }; // un écran place lui-même le curseur
  S.rumble = (k, ms = 160) => { if (!S.on || idx < 0) return; let g = null; try { g = navigator.getGamepads()[idx]; } catch { } vibre(g, Math.min(1, k), Math.min(1, k * .7), ms); };
  // écran tactile : mêmes boutons, mêmes rôles que la manette Xbox
  const T = {}; S.touche = (r, v) => { T[r] = v; if (v && !S.on && !X.ui()) X.press(r); }; S.lache = () => { for (const k in T) T[k] = 0; };
  S.poll = (now, dt) => { lire(now, dt); if (S.on) return; if (X.ui()) S.lache(); Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: T.lt ? 1 : 0, rt: T.rt ? 1 : 0 }); S.hold = { ok: !!T.ok, no: !!T.no, lb: !!T.lb, rb: !!T.rb }; };
  const lit = g => disposition(g, S.brand, { croixAxe9: true }), lire = (now, dt) => {
    let L; try { L = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; } catch { S.error = 'La page n\'autorise pas les manettes ici.'; return; } if (!L.length) { if (idx >= 0) { idx = -1; Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, hold: {} }); X.lost?.(); wake(false); } return; }
    // la manette active est la dernière manipulée
    let g = L.find(q => q.index === idx); for (const q of L) if (q !== g && (q.buttons.some(b => V(b) > .5))) g = q; g ||= L[0]; if (g.index !== idx) { idx = g.index; S.name = g.id; S.brand = marqueDe(g.id); prev = lit(g).b.map(v => v > .5); X.found?.(S); X.changed?.(); }
    const n = lit(g), [lx, ly] = zoneMorte(...n.l, ZM), [rx, ry] = zoneMorte(...n.r, ZM_VUE), b = n.b, act = Math.hypot(lx, ly) > .2 || Math.hypot(rx, ry) > .2 || b.some(v => v > .4); if (act) wake(true); if (!S.on) { prev = b.map(v => v > .5); return; }
    const R = role(), down = i => b[i] > .5, hit = i => down(i) && !prev[i], ui = X.ui(); Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 }); S.hold = {};
    if (ui) { // menus : croix ou stick gauche pour se déplacer, valider, annuler, stick droit pour défiler
      ghost = true; const c = ui.el; keep(c); const map = ui.plan || ui.cam, ax = (down(15) ? 1 : 0) - (down(14) ? 1 : 0) || (map ? 0 : Math.abs(lx) > .55 && Math.abs(lx) > Math.abs(ly) ? Math.sign(lx) : 0), ay = (down(13) ? 1 : 0) - (down(12) ? 1 : 0) || (map ? 0 : Math.abs(ly) > .55 && Math.abs(ly) >= Math.abs(lx) ? Math.sign(ly) : 0);
      if (repete(tenue, ax || ay ? ax + ',' + ay : null, now, ...REPETE)) move(c, ax, ay);
      if (ui.cam) ui.cam({ lx, ly, rx, ry, lt: b[6], rt: b[7], lb: down(4), rb: down(5), veh: hit(R.veh), top: hit(R.top), ls: hit(10), rs: hit(11) }); else if (map) { map.pad((Math.abs(lx) > .02 ? lx : 0) * dt, (Math.abs(ly) > .02 ? ly : 0) * dt, (b[7] - b[6]) * dt); if (hit(R.veh)) { map.padPick(); const d = c.querySelector('#bd button'); if (d) show(d); } const l = document.getElementById('bl'); if (l && Math.abs(ry) > .1) l.scrollTop += ry * 900 * dt; } else if (Math.abs(ry) > .1) for (const e of [c, ...c.querySelectorAll('#log,.gdef')]) e.scrollTop += ry * 900 * dt;
      if (hit(R.ok) && focus) { const e = focus; e.click(); } else if (hit(R.no)) X.back(); else if (ui.plan && hit(8)) X.back(); else if (hit(9)) X.back();
    } else {
      if (focus) { focus.classList.remove('pf'); focus = null; } box = null; if (ghost) { ghost = b.some(v => v > .5); } // ne pas réutiliser l'appui qui a fermé le menu
      S.lx = lx; S.ly = -ly; S.rx = rx; S.ry = ry; S.lt = b[6]; S.rt = b[7]; if (!ghost) { S.hold = { ok: down(R.ok), no: down(R.no), lb: down(4), rb: down(5) }; for (const [q, i] of Object.entries({ ok: R.ok, no: R.no, veh: R.veh, top: R.top, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 })) if (hit(i)) X.press(q); { Object.assign(sticks, { l: prev[10], r: prev[11] }); const q = sticksEnfonces(sticks, down(10), down(11)); if (q) X.press({ duo: 'photo', L3: 'ls', R3: 'rs' }[q]); } } // un stick enfoncé agit au relâcher : les deux ensemble ouvrent le mode photo
    }
    prev = b.map(v => v > .5);
  };
  return S;
}
