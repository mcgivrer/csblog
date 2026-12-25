// Notifications. Au clavier : une pile de trois, au-dessus des consignes. Au doigt : un seul panneau en haut au centre, deux lignes au plus,
// qui défile quand d'autres messages arrivent. Un message poussé par un autre reste d'abord le temps d'être lu (1,2 s, plus 18 ms par lettre ; moitié moins si beaucoup attendent). Seul, il reste 5,2 s.
const LU = 1200, LETTRE = 18, VIE = 5200, LARGE = 340, MARGE = 8;
export function makeNotifs(boite) {
  const vue = document.createElement('div'), flux = document.createElement('div'); vue.className = 'vue'; flux.className = 'flux'; vue.append(flux);
  let L = [], passe = 0, horloge = 0, bouge = 0, place = '';                       // messages, lignes déjà passées, dernier mouvement
  const doigt = () => document.body.classList.contains('t'), haut = () => parseFloat(getComputedStyle(flux).lineHeight) || 17;
  // l'intervalle libre en haut de l'écran, entre ce qui est ouvert à gauche et à droite
  function placer() {
    const w = innerWidth, y0 = MARGE, y1 = MARGE + haut() * 2 + 10; let a = MARGE, b = w - MARGE;
    for (const e of document.querySelectorAll('#me,#gps,#mis,#map,#dash,#city,#sky,#talk,#big aside,#pick .bt h2>span,#pick .bt .x')) { if (!e.checkVisibility({ visibilityProperty: true })) continue; const r = e.getBoundingClientRect(); if (r.bottom <= y0 || r.top >= y1) continue; if (r.left + r.right < w) a = Math.max(a, r.right + MARGE); else b = Math.min(b, r.left - MARGE); }
    const l = Math.round(Math.min(LARGE, b - a)), g = Math.round(Math.max(a, Math.min(b - l, (w - l) / 2))), k = l + ' ' + g; if (k === place) return; place = k; boite.style.width = l + 'px'; boite.style.left = g + 'px'; for (const m of L) m.n = 0; }
  const mesurer = h => { for (const m of L) m.n ||= Math.max(1, Math.round(m.e.offsetHeight / h)); };
  function dessiner(h, total) { boite.classList.toggle('on', total > passe); vue.style.height = Math.min(2, total - passe) * h + 'px'; flux.style.transform = `translateY(${-passe * h}px)`; }
  function battre() {
    if (!doigt()) return vider(); placer(); const h = haut(), t = performance.now(); mesurer(h);
    while (L.length && passe >= L[0].n && t - bouge > 320) { passe -= L[0].n; L.shift().e.remove(); flux.style.transition = 'none'; flux.style.transform = `translateY(${-passe * h}px)`; flux.offsetHeight; flux.style.transition = ''; }  // sortis par le haut
    let total = 0, debut = 0; for (const m of L) total += m.n; if (total <= passe) { dessiner(h, total); if (!L.length) { clearInterval(horloge); horloge = 0; } return; }
    let i = 0; while (debut + L[i].n <= passe) debut += L[i++].n; const reste = debut + L[i].n - passe, attend = total - passe - 2;      // premier message visible, lignes qui attendent dessous
    for (let k = i, y = debut; k < L.length && y < passe + 2; y += L[k++].n) if (k === i || y + L[k].n <= passe + 2) L[k].vu ||= t;   // vu : affiché en entier
    const age = Math.min(t - L[i].vu, reste < L[i].n ? t - bouge : 1e9); const lu = (LU + LETTRE * L[i].texte.length) * (attend > 3 ? .55 : 1); if (age > (attend > 0 ? Math.min(lu, VIE) : VIE)) { passe += reste > 2 ? 1 : reste; bouge = t; }
    dessiner(h, total); }
  function vider() { clearInterval(horloge); horloge = 0; L = []; passe = 0; place = ''; flux.replaceChildren(); vue.remove(); boite.classList.remove('on'); boite.style.width = boite.style.left = ''; }
  return function dire(texte, classe = '') {
    texte = texte.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');                          // pas de deux-points en début de ligne
    if (!doigt()) { if (vue.isConnected) vider(); const p = document.createElement('p'), d = document.createElement('div'); d.textContent = texte; d.className = classe; p.append(d); boite.append(p); while (boite.children.length > 3) boite.firstChild.remove(); setTimeout(() => p.remove(), VIE); return; }
    if (!vue.isConnected) boite.replaceChildren(vue);
    const der = L.at(-1); if (der && der.texte === texte) { der.fois++; der.e.textContent = `${texte} (×${der.fois})`; der.n = 0; if (der.vu) der.vu = performance.now(); }
    else { const e = document.createElement('div'); e.textContent = texte; e.className = 'n ' + classe; flux.append(e); L.push({ e, texte, fois: 1, n: 0, vu: 0 }); }
    battre(); if (!horloge) horloge = setInterval(battre, 200); }; }
