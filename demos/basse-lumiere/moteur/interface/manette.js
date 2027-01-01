// La manette, telle que les deux jeux la lisent : la reconnaître, remettre ses boutons dans l'ordre, doser les sticks, la faire vibrer.
// Ce que fait chaque bouton reste à chaque jeu (STT : ui/60-manette.js ; Basse-Lumière : pad.js, commandes.js).
// Boutons par position, dans l'ordre « standard » : 0 bas, 1 droite, 2 gauche, 3 haut, 4 L1, 5 R1, 6 L2, 7 R2, 8 gauche-centre, 9 droite-centre, 10-11 sticks, 12-15 croix.

// Le symbole de chaque bouton, par marque et par position
export const SYMBOLES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vue', 'Menu', 'LS', 'RS'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS'],
};

// 'xbox', 'ps' ou 'nin', d'après le nom que donne le navigateur ; une manette inconnue est lue comme une Xbox
export function marqueDe(id) {
  id = String(id || '');
  if (/054c|playstation|dualsense|dualshock|ps[345]|wireless controller/i.test(id) && !/xbox|microsoft/i.test(id)) return 'ps';
  return /057e|nintendo|switch|joy-?con/i.test(id) ? 'nin' : 'xbox';
}

// Un bouton, de 0 à 1 : le navigateur le donne en nombre ou en objet
export const valeur = b => b === undefined || b === null ? 0 : typeof b === 'number' ? b : b.value > 0 ? b.value : b.pressed ? 1 : 0;

// Un stick : rien sous le seuil, puis de 0 à 1 sans saut, dans la même direction. puissance : 1, réponse droite ; 1,5, plus douce au centre
export function zoneMorte(x, y, seuil, puissance = 1) {
  const l = Math.hypot(x, y); if (l < seuil || !l) return [0, 0];
  const k = Math.min(1, (l - seuil) / (1 - seuil)) ** puissance / l; return [x * k, y * k];
}

// La manette dans l'ordre standard : { l, r : les deux sticks, b : les boutons de 0 à 1 }.
// Firefox sous Linux et quelques adaptateurs n'annoncent pas cet ordre : on le reconstitue. croixAxe9 : lire la croix que certains pilotes rangent sur le dixième axe
export function disposition(g, marque = marqueDe(g.id), { croixAxe9 = false } = {}) {
  const a = [...(g.axes || [])], b = [...(g.buttons || [])].map(valeur), v = i => a[i] || 0;
  if (g.mapping === 'standard' || g.mapping === undefined || a.length < 6) {
    while (b.length < 16) b.push(0);
    if (croixAxe9 && a.length === 10) { const h = a[9], sens = h < 1.05 ? Math.round((h + 1) * 3.5) : -1; if (sens >= 0) { b[12] = +[7, 0, 1].includes(sens); b[15] = +[1, 2, 3].includes(sens); b[13] = +[3, 4, 5].includes(sens); b[14] = +[5, 6, 7].includes(sens); } }
    return { l: [v(0), v(1)], r: [v(2), v(3)], b };
  }
  const o = new Array(16).fill(0), de = (i, j) => { o[i] = b[j] || 0; }, gachette = q => Math.max(0, (q + 1) / 2), croix = (x, y) => { o[12] = +(y < -.5); o[13] = +(y > .5); o[14] = +(x < -.5); o[15] = +(x > .5); };
  de(0, 0); de(1, 1); if (marque === 'xbox') { de(2, 2); de(3, 3); } else { de(2, 3); de(3, 2); } de(4, 4); de(5, 5);
  if (marque === 'nin') { de(6, 6); de(7, 7); de(8, 8); de(9, 9); de(10, 11); de(11, 12); croix(v(4), v(5)); return { l: [v(0), v(1)], r: [v(2), v(3)], b: o }; }
  const q = marque === 'ps' ? 8 : 6; o[6] = gachette(a[2]); o[7] = gachette(a[5]); de(8, q); de(9, q + 1); de(10, q + 3); de(11, q + 4); croix(v(6), v(7));
  return { l: [v(0), v(1)], r: [v(3), v(4)], b: o };
}

// Les sticks que l'on enfonce : 'duo' quand les deux le sont, une seule fois ; 'L3' ou 'R3' quand un seul est relâché. st : { l, r, duo }, gardé d'une image à l'autre
export function sticksEnfonces(st, l, r) {
  let q = null;
  if (l && r) { if (!st.duo) { st.duo = true; q = 'duo'; } } else if (st.duo) { if (!l && !r) st.duo = false; } else if (st.l && !l) q = 'L3'; else if (st.r && !r) q = 'R3';
  st.l = l; st.r = r; return q;
}

// Une direction tenue dans un menu : tout de suite, puis après « premier » ms, puis toutes les « suivant » ms. sens : n'importe quel texte, ou null. st : { dir, next }
export function repete(st, sens, t, premier, suivant) {
  if (!sens) { st.dir = null; return null; }
  if (sens !== st.dir) { st.dir = sens; st.next = t + premier; return sens; }
  if (t >= st.next) { st.next = t + suivant; return sens; }
  return null;
}

// Une vibration, moteurs fort et faible de 0 à 1. Sans moteur, ou si le navigateur refuse : rien
export function vibre(g, fort, faible, ms) {
  try {
    const a = g?.vibrationActuator; if (a?.playEffect) a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: fort, weakMagnitude: faible })?.catch?.(() => { });
    else g?.hapticActuators?.[0]?.pulse?.(Math.max(fort, faible), ms); // Firefox
  } catch { /* manette sans moteur */ }
}
