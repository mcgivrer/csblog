// Basse-Lumière — manettes Xbox, PlayStation et Nintendo : lecture, symboles, navigation dans les menus, vibrations.
// Boutons par position (disposition standard) : 0 bas, 1 droite, 2 gauche, 3 haut, 4 L1, 5 R1, 6 L2, 7 R2, 8 gauche-centre, 9 droite-centre, 10-11 sticks, 12-15 croix.
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vue', 'Menu', 'LS', 'RS'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'], nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS'],
};
export const brandOf = id => /054c|playstation|dualsense|dualshock|ps[345]|wireless controller/i.test(id) && !/xbox|microsoft/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-?con/i.test(id) ? 'nin' : 'xbox';
const dz = (x, y, d = .16) => { const l = Math.hypot(x, y); if (l < d) return [0, 0]; const k = Math.min(1, (l - d) / (1 - d)) / l; return [x * k, y * k]; }, V = b => b === undefined ? 0 : typeof b === 'number' ? b : b.value || (b.pressed ? 1 : 0);
// Firefox sous Linux et quelques adaptateurs n'annoncent pas la disposition standard : on la reconstitue
export function normal(g, brand = brandOf(g.id)) {
  const a = [...g.axes], b = [...g.buttons].map(V); if (g.mapping === 'standard' || a.length < 6) { while (b.length < 16) b.push(0); if (a.length === 10) { const h = a[9], hat = h < 1.05 ? Math.round((h + 1) * 3.5) : -1; if (hat >= 0) { b[12] = +[7, 0, 1].includes(hat); b[15] = +[1, 2, 3].includes(hat); b[13] = +[3, 4, 5].includes(hat); b[14] = +[5, 6, 7].includes(hat); } } return { l: [a[0] || 0, a[1] || 0], r: [a[2] || 0, a[3] || 0], b }; }
  const t = v => Math.max(0, (v + 1) / 2), ps = brand === 'ps', o = new Array(16).fill(0), hx = a[6] || 0, hy = a[7] || 0; o[0] = b[0]; o[1] = b[1]; if (brand === 'xbox') { o[2] = b[2]; o[3] = b[3]; } else { o[2] = b[3]; o[3] = b[2]; } o[4] = b[4]; o[5] = b[5]; if (brand === 'nin') { o[6] = b[6]; o[7] = b[7]; o[8] = b[8]; o[9] = b[9]; o[10] = b[11]; o[11] = b[12]; return { l: [a[0], a[1]], r: [a[2], a[3]], b: hat(o, a[4] || 0, a[5] || 0) }; }
  o[6] = t(a[2]); o[7] = t(a[5]); const q = ps ? 8 : 6; o[8] = b[q]; o[9] = b[q + 1]; o[10] = b[q + 3]; o[11] = b[q + 4]; return { l: [a[0], a[1]], r: [a[3], a[4]], b: hat(o, hx, hy) };
}
const hat = (o, x, y) => { o[12] = +(y < -.5); o[13] = +(y > .5); o[14] = +(x < -.5); o[15] = +(x > .5); return o; };

// X : { ui() → panneau ouvert ou null, back(), press(action), plan }. ui() rend { el, plan } ou { el, cam } : cam reçoit les sticks et les gâchettes (mode photo), la croix reste au panneau
export function makePad(X) {
  const S = { on: false, brand: 'xbox', lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, hold: {}, name: '', error: '' }; let prev = [], idx = -1, rep = 0, held = null, focus = null, fk = null, box = null, ghost = false, duo = 0;
  // rôles : valider et annuler suivent l'usage de chaque marque (sur Nintendo, A est à droite)
  const role = () => S.on && S.brand === 'nin' ? { ok: 1, no: 0, veh: 2, top: 3 } : { ok: 0, no: 1, veh: 2, top: 3 };
  S.label = r => NAMES[S.on ? S.brand : 'xbox'][{ ...role(), lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, ls: 10, rs: 11 }[r]] ?? r;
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
  S.rumble = (k, ms = 160) => { if (!S.on || idx < 0) return; try { const g = navigator.getGamepads()[idx], h = g?.vibrationActuator; if (h?.playEffect) h.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * .7) }).catch(() => { }); else g?.hapticActuators?.[0]?.pulse?.(Math.min(1, k), ms); } catch { } };
  // écran tactile : mêmes boutons, mêmes rôles que la manette Xbox
  const T = {}; S.touche = (r, v) => { T[r] = v; if (v && !S.on && !X.ui()) X.press(r); }; S.lache = () => { for (const k in T) T[k] = 0; };
  S.poll = (now, dt) => { lire(now, dt); if (S.on) return; if (X.ui()) S.lache(); Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: T.lt ? 1 : 0, rt: T.rt ? 1 : 0 }); S.hold = { ok: !!T.ok, no: !!T.no, lb: !!T.lb, rb: !!T.rb }; };
  const lire = (now, dt) => {
    let L; try { L = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; } catch { S.error = 'La page n\'autorise pas les manettes ici.'; return; } if (!L.length) { if (idx >= 0) { idx = -1; Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, hold: {} }); X.lost?.(); wake(false); } return; }
    // la manette active est la dernière manipulée
    let g = L.find(q => q.index === idx); for (const q of L) if (q !== g && (q.buttons.some(b => V(b) > .5))) g = q; g ||= L[0]; if (g.index !== idx) { idx = g.index; S.name = g.id; S.brand = brandOf(g.id); prev = normal(g, S.brand).b.map(v => v > .5); X.found?.(S); X.changed?.(); }
    const n = normal(g, S.brand), [lx, ly] = dz(...n.l), [rx, ry] = dz(...n.r, .13), b = n.b, act = Math.hypot(lx, ly) > .2 || Math.hypot(rx, ry) > .2 || b.some(v => v > .4); if (act) wake(true); if (!S.on) { prev = b.map(v => v > .5); return; }
    const R = role(), down = i => b[i] > .5, hit = i => down(i) && !prev[i], ui = X.ui(); Object.assign(S, { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 }); S.hold = {};
    if (ui) { // menus : croix ou stick gauche pour se déplacer, valider, annuler, stick droit pour défiler
      ghost = true; const c = ui.el; keep(c); const map = ui.plan || ui.cam, ax = (down(15) ? 1 : 0) - (down(14) ? 1 : 0) || (map ? 0 : Math.abs(lx) > .55 && Math.abs(lx) > Math.abs(ly) ? Math.sign(lx) : 0), ay = (down(13) ? 1 : 0) - (down(12) ? 1 : 0) || (map ? 0 : Math.abs(ly) > .55 && Math.abs(ly) >= Math.abs(lx) ? Math.sign(ly) : 0), k = ax + ',' + ay;
      if (ax || ay) { if (held !== k) { held = k; rep = now + 340; move(c, ax, ay); } else if (now > rep) { rep = now + 85; move(c, ax, ay); } } else held = null;
      if (ui.cam) ui.cam({ lx, ly, rx, ry, lt: b[6], rt: b[7], lb: down(4), rb: down(5), veh: hit(R.veh), top: hit(R.top), ls: hit(10), rs: hit(11) }); else if (map) { map.pad((Math.abs(lx) > .02 ? lx : 0) * dt, (Math.abs(ly) > .02 ? ly : 0) * dt, (b[7] - b[6]) * dt); if (hit(R.veh)) { map.padPick(); const d = c.querySelector('#bd button'); if (d) show(d); } const l = document.getElementById('bl'); if (l && Math.abs(ry) > .1) l.scrollTop += ry * 900 * dt; } else if (Math.abs(ry) > .1) for (const e of [c, ...c.querySelectorAll('#log,.gdef')]) e.scrollTop += ry * 900 * dt;
      if (hit(R.ok) && focus) { const e = focus; e.click(); } else if (hit(R.no)) X.back(); else if (ui.plan && hit(8)) X.back(); else if (hit(9)) X.back();
    } else {
      if (focus) { focus.classList.remove('pf'); focus = null; } box = null; if (ghost) { ghost = b.some(v => v > .5); } // ne pas réutiliser l'appui qui a fermé le menu
      S.lx = lx; S.ly = -ly; S.rx = rx; S.ry = ry; S.lt = b[6]; S.rt = b[7]; if (!ghost) { S.hold = { ok: down(R.ok), no: down(R.no), lb: down(4), rb: down(5) }; for (const [q, i] of Object.entries({ ok: R.ok, no: R.no, veh: R.veh, top: R.top, lb: 4, rb: 5, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 })) if (hit(i)) X.press(q); { const a = down(10), b2 = down(11); if (a && b2) { if (!duo) { duo = 1; X.press('photo'); } } else if (duo) { if (!a && !b2) duo = 0; } else for (const [i, q] of [[10, 'ls'], [11, 'rs']]) if (prev[i] && !down(i)) X.press(q); } } // un stick enfoncé agit au relâcher : les deux ensemble ouvrent le mode photo
    }
    prev = b.map(v => v > .5);
  };
  return S;
}
