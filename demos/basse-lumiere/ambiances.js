// Basse-Lumière — bande-son enregistrée : bruitages, ambiances et voix du dossier audio/, réglés par ce que la simulation montre vraiment.
// Le moteur cyber/audio.js garde les canaux, le limiteur et la place dans l'espace ; index.json décrit chaque son. Un fichier absent n'arrête rien :
// la synthèse du moteur continue à sa place, et les conversations passent par la voix du navigateur.
import { T, langue, quand } from './langues.js';
import { PARCS, RUES, pelouses, genre, usage, dansParc, cour, allee } from './quartiers.js';
const P = 64, cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, h1 = v => { v = Math.sin(v * 12.9898) * 43758.5453; return v - Math.floor(v); }, al = (a = 0, b = 1) => a + Math.random() * (b - a), un = L => L[Math.random() * L.length | 0];
const ESPECE = ['chien', 'chat', 'lumia', 'quadros', 'hautcol', 'pigeon', 'canard', 'rat', 'nouk', 'vitrelin'], NOMS = ['Chien', 'Chat', 'Lumia', 'Quadros', 'Hautcol', 'Pigeon', 'Canard', 'Rat', 'Nouk', 'Vitrelin'];
const CRI = { chien: ['chien-aboie', 30, 34], chat: ['chat-miaule', 14, 40], lumia: ['lumia', 18, 16], quadros: ['quadros', 16, 20], hautcol: ['hautcol', 40, 60], pigeon: ['pigeon-roucoule', 9, 45], canard: ['canard', 26, 15], rat: ['rat', 7, 22], nouk: ['nouk', 12, 30], vache: ['vache-meugle', 90, 70], mouton: ['mouton-bele', 60, 26], chevre: ['chevre-bele', 60, 30], cheval: ['cheval-renacle', 28, 45], toufar: ['toufar', 60, 60], brouteciel: ['brouteciel', 110, 50] }; // son, portée (m), attente moyenne par animal (s)
const PORTEE = { ped: [3, 1.6], jeu: [6, 1.3], tram: [9, 1.1], feu: [5, 1.3], loin: [16, 1], porteur: [22, 1.05] }, lieu = (e, o) => [e, o.x, o.y ?? 1.2, o.z, ...PORTEE[o.genre || 'ped']]; // distance de référence et décroissance
const PIECE = { shop: 'amb-restaurant', bar: 'amb-bar', magasin: 'amb-boutique', home: 'amb-logement', cine: 'amb-salle', theatre: 'amb-salle' };
const FEMMES = /am[ée]lie|audrey|aur[ée]lie|marie|julie|hortense|denise|[ée]lo[iï]se|virginie|c[ée]line|google|samantha|victoria|zira|jenny|aria|karen|moira|susan|hazel|anna|katja|hedda|petra|helena|vicki|m[óo]nica|laura|elvira|sabina|paulina|marisol/i, HOMMES = /thomas|henri|paul|nicolas|claude|r[ée]my|daniel|alain|gilles|alex|david|mark|guy|george|ryan|fred|stefan|markus|conrad|yannick|jorge|pablo|[áa]lvaro|diego|juan|enrique/i;

export function makeAmbiances(A, base = new URL('./audio/', import.meta.url).href) {
  const telephone = matchMedia('(pointer:coarse)').matches, PLAFOND = (telephone ? 40 : 78) * 1e6, C = A.cfg;
  let X = null, M = null, ext = '', etape = 0, horloge = 0, scanT = 0, poids = 0, actifs = 0, voixN = 0, dernier = {}, W = { gens: [], dedans: false, vite: false }; // X : index, M : le monde du jeu, W : dernier relevé
  const son = new Map(), parTexte = new Map(), parUsage = new Map(), tampons = new Map(), file = [], couches = new Map(), points = new Set(), N = { points: 0, voix: 0, parole: 0, charges: 0, echecs: 0, jetes: 0, sons: {} };
  // ───────── chargement : rien avant le premier geste, deux fichiers à la fois, les plus anciens libérés au-delà du plafond
  async function ouvrir() {
    etape = 1; try { X = await (await fetch(base + 'index.json')).json(); } catch { etape = -1; return; }
    for (const s of X.sons) son.set(s.id, s); for (const p of X.phrases || []) { parTexte.set(p.texte, p); (parUsage.get(p.usage) || parUsage.set(p.usage, []).get(p.usage)).push(p); }
    ext = X.formats?.ogg ? '.ogg' : '.mp3'; if (!await tirer(X.essai)) { ext = '.mp3'; if (!await tirer(X.essai)) { etape = -1; return; } } // un petit fichier dit si ce navigateur lit l'Opus ; sinon, MP3
    etape = 2; for (const f of X.dabord || []) demander(f); if (!telephone) setTimeout(alerte, 9000);
  }
  const alerte = () => { for (const s of X.sons) if (s.famille === 'combat' || s.famille === 'degats') demander(s.fichier); }; // sur ordinateur, d'avance ; sur téléphone, au premier coup entendu
  const chemin = f => base + (ext === '.mp3' ? f.replace(/\.ogg$/, '.mp3') : f);
  function tirer(f) { const t = tampons.get(f) || { etat: 0, u: 0, n: 0 }; tampons.set(f, t); t.etat = 1; return t.p = lireFichier(f, t); }
  async function lireFichier(f, t) {
    try { const r = await fetch(chemin(f)); if (!r.ok) throw 0; const b = await A.ctx().decodeAudioData(await r.arrayBuffer()); t.b = b; t.o = b.length * b.numberOfChannels * 4; t.etat = 2; t.u = horloge; poids += t.o; N.charges++; purger(); return true; } catch { t.etat = -1; N.echecs++; return false; }
  }
  let enCours = 0; function demander(f, vite) { const t = tampons.get(f); if (t && t.etat) return; if (!t) tampons.set(f, { etat: 0, u: 0, n: 0 }); if (!file.includes(f)) vite ? file.unshift(f) : file.push(f); suite(); }
  function suite() { while (enCours < 2 && file.length) { const f = file.shift(); if (tampons.get(f)?.etat) continue; enCours++; tirer(f).finally(() => { enCours--; suite(); }); } }
  function purger() { if (poids <= PLAFOND) return; for (const [f, t] of [...tampons].filter(([, t]) => t.etat === 2 && !t.n).sort((a, b) => a[1].u - b[1].u)) { if (poids <= PLAFOND) return; poids -= t.o; N.jetes++; tampons.delete(f); } }
  const pret = id => { const s = son.get(id); if (!s) return null; const t = tampons.get(s.fichier); if (!t || t.etat === 0) { demander(s.fichier); return null; } if (t.etat !== 2) return null; t.u = horloge; return t; };
  // ───────── lecture : un son ponctuel, placé ou non
  const budget = () => [Math.min(12, Math.max(4, C.voices)), 6, 4][A.eco()];
  function jouer(id, o = {}) { // o : { x, y, z, g, d (débit), dedans, genre, quand, force, eq, fin, part (début et fin dans la prise, de 0 à 1) }
    const s = son.get(id), t = s && pret(id), c = A.ctx(); if (s && !t && !o.tard && !s.boucle) { const h = horloge; tirer2(s.fichier).then(ok => ok && horloge - h < 1.6 && jouer(id, { ...o, tard: 1 })); return null; } if (!t || !A.ready || !A.offline && c.state !== 'running') return null; if (!o.force && actifs >= budget()) return null;
    const [r0, rd] = o.prise ? s.regions[o.prise(s.regions.length)] : un(s.regions), [p0, p1] = o.part || [0, 1], t0 = r0 + rd * p0, du = rd * (p1 - p0), n = c.createBufferSource(), g = c.createGain(), d = o.d || 1, q = { n, g, id, fin: horloge + du / d + .1, suivi: o.suivi }; let e = A.canal(s.canal, o.dedans); n.buffer = t.b; n.playbackRate.value = d; g.gain.value = s.gain * (o.g ?? 1); n.connect(g); let k = g;
    if (o.eq) { const f = c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = o.eq[0]; f.gain.value = o.eq[1]; f.Q.value = .8; k.connect(f); k = f; }
    if (o.x !== undefined) { q.p = A.place(...lieu(e, o)); k.connect(q.p); } else k.connect(e);
    n.start(c.currentTime + (o.quand || 0), t0, du); t.n++; actifs++; points.add(q); N.points++; N.sons[id] = (N.sons[id] || 0) + 1; n.onended = () => { t.n--; actifs--; points.delete(q); (q.p || k).disconnect(); g.disconnect(); q.apres?.(); }; return q;
  }
  // ───────── couches continues : le volume glisse vers sa cible en une seconde environ, et la source s'arrête quand elle ne sert plus
  function couche(cle, id, v, o = {}) { // o : { x, y, z, dedans, d, genre, large }
    let q = couches.get(cle); if (q && q.id !== id) { q.v = 0; couches.delete(cle); couches.set(cle + '*' + horloge, q); q = null; } if (!q) { if (v < .01) return false; const t = pret(id), c = A.ctx(); if (!t) return false; const s = son.get(id), [t0, du] = s.regions[0]; q = { id, s, t, g: c.createGain(), n: [], vide: 0 }; q.g.gain.value = 0; const e = A.canal(s.canal, o.dedans);
      if (o.x !== undefined) { q.p = A.place(...lieu(e, o)); q.g.connect(q.p); } else q.g.connect(e);
      const deux = o.large && c.createStereoPanner ? [-.7, .7] : [0]; for (const pan of deux) { const n = c.createBufferSource(); n.buffer = t.b; n.loop = true; n.loopStart = t0; n.loopEnd = t0 + du; n.playbackRate.value = o.d || 1; if (pan) { const r = c.createStereoPanner(), a = c.createGain(); r.pan.value = pan; a.gain.value = .72; n.connect(a).connect(r).connect(q.g); } else n.connect(q.g); n.start(0, t0 + (pan > 0 ? du * .47 : al(0, du * .4))); q.n.push(n); } t.n++; couches.set(cle, q); N.sons[id] = (N.sons[id] || 0) + 1; }
    q.v = v; q.vu = horloge; if (q.p && o.x !== undefined) { q.p.positionX.value = o.x; q.p.positionY.value = o.y ?? 1.2; q.p.positionZ.value = o.z; } if (o.d) for (const n of q.n) n.playbackRate.setTargetAtTime(o.d, A.ctx().currentTime, .3); return true;
  }
  function glisser() { const t = A.ctx().currentTime; for (const [k, q] of couches) { if (horloge - (q.vu ?? 0) > .6) q.v = 0; q.g.gain.setTargetAtTime(q.v * q.s.gain, t, q.v ? .45 : .3); q.vide = q.v < .004 ? q.vide + .25 : 0; q.t.u = horloge; if (q.vide > 2.2) { for (const n of q.n) n.stop(); q.g.disconnect(); q.p?.disconnect(); q.t.n--; couches.delete(k); } } }
  // ───────── voix : le timbre dépend de l'habitant et ne change jamais pour une même personne
  const age = c => M.age?.(c) || 30, femme = c => M.femme?.(c) ?? h1(c + .3) < .5;
  function timbre(c, enfantin) { const a = age(c), f = femme(c), u = h1(c * .731 + 5), v = h1(c * 1.37 + 2), petit = a < 14; return { petit, f, d: petit ? (enfantin ? 1.44 - (a - 4) * .022 : 1.27 - (a - 4) * .012) * (.97 + .06 * u) : a < 18 ? (enfantin ? 1.17 : 1.07) + .05 * u : a < 60 ? .925 + .15 * u : .87 + .09 * u, eq: [700 + 2300 * v, (h1(c * 2.11) - .5) * 9], h: petit ? 1.55 + .3 * u : f ? 1.0 + .25 * u : .75 + .25 * u }; }
  const fichierVoix = (p, c) => { const t = timbre(c, p.voix === 'e'), q = p.voix === 'e' ? 'enfant' : p.voix === 'a' ? 'annonce' : t.petit || t.f ? 'femme' : 'homme', k = X?.timbres?.[q] || 0, id = `voix/${q}${k ? 1 + Math.floor(h1(c * 2.73 + 7) * k) : ''}/${p.id}`; return son.has(id) ? [id, t] : null; }; // chaque habitant garde l'une des trois voix de son sexe
  const demande = new Map(), parole = new Map(); // qui parle en ce moment : habitant → lecture
  function phrase(p, c, x, z, o = {}) { // joue une phrase ; le fichier se charge à la demande, donc un court retard la première fois
    const r = fichierVoix(p, c); if (!r) return false; const [id, t] = r, s = son.get(id), lancer = n => { const q = jouer(id, { x, y: (M.sol?.() || 0) + (t.petit ? 1.1 : 1.6), z, d: t.d, eq: t.eq, g: o.g ?? 1, dedans: o.dedans, genre: 'ped', force: o.force, suivi: c }); if (!q) return; parole.get(c)?.n.stop(); parole.set(c, q); N.voix++; voixN++; q.apres = () => { voixN--; if (parole.get(c) === q) parole.delete(c); }; if (o.bulle) M.bulle?.(c, p.texte); };
    demande.set(c, id); const t0 = horloge; if (pret(id)) lancer(); else tirer2(s.fichier).then(ok => ok && demande.get(c) === id && horloge - t0 < (o.force ? 5 : 1.5) && lancer()); return true;
  }
  const tirer2 = f => { const t = tampons.get(f); if (t?.etat === 2) return Promise.resolve(true); if (t?.etat) return t.etat === 1 ? t.p : Promise.resolve(false); const i = file.indexOf(f); if (i >= 0) file.splice(i, 1); return tirer(f); };
  let nav = null, parlant = -1; const choisir = () => { const L = (self.speechSynthesis?.getVoices() || []).filter(v => v.lang.toLowerCase().startsWith(langue())); nav = L.length ? { f: L.find(v => FEMMES.test(v.name)) || L[0], h: L.find(v => HOMMES.test(v.name) && !FEMMES.test(v.name)) || L[L.length - 1] } : null; }; if (self.speechSynthesis) { choisir(); speechSynthesis.addEventListener?.('voiceschanged', choisir); quand(choisir); }
  function dicter(c, texte) { // phrase improvisée ou sans fichier : la voix du navigateur, en conversation seulement
    if (!nav && self.speechSynthesis) choisir(); if (C.navig === false || !nav || C.mute || C.mutes.peds) return false; const t = timbre(c), u = new SpeechSynthesisUtterance(texte.replace(/[«»"]/g, '')); u.voice = t.f || t.petit ? nav.f : nav.h; u.lang = u.voice.lang; u.pitch = cl(t.h, .5, 2); u.rate = age(c) >= 60 ? .92 : 1 + .1 * h1(c + 9); u.volume = cl(C.master * C.peds * 1.8, 0, 1); speechSynthesis.cancel(); speechSynthesis.speak(u); parlant = c; N.parole++; return true;
  }
  const taire = c => { demande.delete(c); const q = parole.get(c); if (q) { q.g.gain.setTargetAtTime(0, A.ctx().currentTime, .04); q.n.stop(A.ctx().currentTime + .2); } if (parlant >= 0) { speechSynthesis.cancel(); parlant = -1; } };
  // ───────── répliques spontanées : seulement si la voix existe, et la bulle affiche le même texte
  const attente = (k, s) => { if (horloge < (dernier[k] || 0)) return false; dernier[k] = horloge + s; return true; };
  const recentes = []; function lancer(us, c, x, z, o = {}) { if (C.voix === false || W.vite || M.parle() >= 0 || voixN >= (o.max || 2)) return false; const L = (parUsage.get(us) || []).filter(p => fichierVoix(p, c) && !recentes.includes(p.id) && (!o.filtre || o.filtre.test(p.texte))); if (!L.length) return false; const p = un(L); recentes.push(p.id); if (recentes.length > 5) recentes.shift(); return phrase(p, c, x, z, { bulle: true, dedans: W.dedans, ...o }); }
  const proches = (r, f) => W.gens.filter(q => q.d < r && (!f || f(q)));

  // ───────── relevé de la scène, quatre fois par seconde
  const eq = PARCS.filter(p => p.eau), jeuxB = PARCS.flatMap(p => pelouses(p).map(([x, z], g) => [x, z, genre(p, g), Math.min(7.5, p.w * .14)])), balls = [...jeuxB.filter(q => q[2] === 0), ...RUES.map(r => [r.x + (r.v ? 0 : -10), r.z + (r.v ? -10 : 0), 0, 4])], coup = new Map(), envol = new WeakSet(); let trV = [], ouvert = [], avant = {}, salve = -999, feux = [];
  const dRect = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
  function releve(dt, S) {
    const c = S.cam, me = M.me, W_ = W = { gens: [], ad: 0, enf: 0, ex: 0, ez: 0, cour: 0, dedans: !!me.in && !!M.room?.(), vite: M.vitesse() > 1 || me.mode === 'sleep', jour: S.jour, h: M.heure() };
    for (const [id, x, z] of M.folk()) { const d = Math.hypot(x - c.x, z - c.z); if (d > 46) continue; const a = age(id), en = W_.dedans && M.crowd().has(id); if (!en && W_.dedans && d > 30) continue; const q = { c: id, x, z, d: Math.hypot(x - me.x, z - me.z), a, en }; W_.gens.push(q); if (d < 26 && a >= 14 && !W_.dedans) W_.ad++; if (a < 14 && !en) { const y = dansCour(x, z), j = y || dansParc(x, z, 2) || RUES.some(r => Math.abs(x - r.x) < r.w / 2 + 2 && Math.abs(z - r.z) < r.d / 2 + 2); if (j) { q.joue = 1; W_.enf++; W_.ex += x; W_.ez += z; if (y) W_.cour++; } } }
    if (W_.enf) { W_.ex /= W_.enf; W_.ez /= W_.enf; }
  }
  let cours = null; const dansCour = (x, z) => { cours ||= (M.ecoles || []).map(cour); return cours.some(q => Math.abs(x - q.x) < q.w / 2 + 2 && Math.abs(z - q.z) < q.d / 2 + 2); };
  const surface = (me, k) => { if (W.dedans) return M.room().kind === 'home' ? 'pas-bois' : 'pas-carrelage'; const mouille = () => k.wet > .5 || k.rain > .1 ? k.rain > .25 && Math.random() < .2 ? 'pas-eau' : 'pas-mouille' : null; if (me.y > 1) return !me.plat && mouille() || 'pas-trottoir'; if (k.depth > 1) return 'pas-neige'; const sp = M.solPays?.(me.x, me.z); if (sp) return sp === 'route' ? mouille() || 'pas-route' : sp; if (usage(Math.floor(me.x / P), Math.floor(me.z / P)) === 'friche' || M.ruine?.(me.x, me.z, 5)) return 'pas-gravats'; const p = dansParc(me.x, me.z, -1); if (p) { const ex = (me.x - p.x) / (p.w / 2 - 9), ez = (me.z - p.z) / (p.d / 2 - 9), r = Math.hypot(ex, ez); if (Math.abs(r - 1) * Math.min(p.w, p.d) / 2 > 2.2) return 'pas-herbe'; } const axe = v => Math.abs(v - Math.round(v / P) * P); return mouille() || (!p && Math.min(axe(me.x), axe(me.z)) < 7.3 ? 'pas-route' : 'pas-trottoir'); }; // la chaussée s'arrête à 7,3 m de l'axe

  function scene(dt, S) { // couches et événements, d'après le relevé
    const c = S.cam, me = M.me, k = S.clim, W_ = W, R = W_.dedans ? M.room() : null, sec = 1 - cl(k.rain * 1.4, 0, 1), courant = R ? M.courant(R.b) : true, vite = W_.vite;
    // lieux
    let parc = 0, eau = 0, fr = 0; if (!R) { for (const p of PARCS) parc = Math.max(parc, 1 - dRect(p, c.x, c.z) / 60); for (const p of eq) eau = Math.max(eau, 1 - Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - p.eau) / 30); if (usage(Math.floor(c.x / P), Math.floor(c.z / P)) === 'friche') fr = 1; const r = M.ruine?.(c.x, c.z, 45); if (r) fr = Math.max(fr, .8); }
    const pa = R ? null : M.pays?.(c.x, c.y, c.z), vi = pa ? pa.ville : 1; /* hors de la ville : oiseaux, grillons et eau, et la rumeur des rues s'éloigne */ if (pa) eau = Math.max(eau, pa.riviere * .7); parc = Math.max(0, parc) ** 1.5; const nat = Math.max(parc, pa?.nature || 0); eau = Math.max(0, eau) ** 1.3; const froid = k.T < 2 || k.depth > 1 ? .25 : 1, haut = cl(1 - (c.y - 12) / 60, .25, 1), L = { large: true };
    couche('jour', 'amb-parc-jour', nat * W_.jour * sec * froid * haut, L); couche('nuit', 'amb-parc-nuit', nat * (1 - W_.jour) * sec * (k.T > 8 ? 1 : 0) * haut, L); couche('eau', 'amb-etang', eau * (k.ice > .3 ? 0 : 1) * haut, L); couche('friche', 'amb-friche', fr * haut * (.6 + .4 * cl(k.wind / 10, 0, 1)), L);
    couche('rueJ', 'amb-rue-jour', R ? .5 * W_.jour : vi * W_.jour * (1 - .6 * parc) * (1 - .4 * k.rain), L); couche('rueN', 'amb-rue-nuit', (R ? .5 : vi * (1 - .4 * parc)) * (1 - W_.jour), L);
    if (R) { const n = M.crowd().size, id = PIECE[R.kind]; if (id) couche('piece', courant || id === 'amb-logement' ? id : 'amb-logement', R.kind === 'home' ? 1 : id === 'amb-boutique' ? 1 : id === 'amb-salle' ? .9 : .3 + .7 * ss(0, 9, n), { ...L, dedans: true }); }
    // foule et enfants : le nombre réel
    couche('foule', 'foule', vite ? 0 : ss(6, 34, W_.ad) * (1 - .45 * k.rain), L); S.muets = tampons.get(son.get('foule')?.fichier)?.etat === 2 && !!pret('murmure-femme') && !!pret('murmure-homme');
    const recre = W_.cour >= 8, bruit = vite ? 0 : ss(1.5, 12, W_.enf); if (W_.enf > 2) couche('enfants', recre ? 'cour-recreation' : 'enfants-jeu', bruit, { x: W_.ex, y: 1.2, z: W_.ez, genre: 'jeu' });
    // trams et navettes
    const T = M.trains(); if (T) { const [a, b, g] = T, n = a.length / 18, L_ = []; for (let i = 0; i < n; i++) { const o = i * 18 + 6, x = a[o], y = a[o + 1], z = a[o + 2], d = Math.hypot(x - c.x, y - c.y, z - c.z), v0 = b && b.length === a.length ? Math.hypot(a[o] - b[o], a[o + 2] - b[o + 2]) / g * 1000 : 0, v = v0 > 60 ? trV[i] || 0 : v0, p = trV[i] || 0, bord = me.mode === 'train' && me.train === i; trV[i] = p + (v - p) * .5;
          const op = !!a[o + 5], was = ouvert[i]; ouvert[i] = op; if (d > 95 && !bord) continue; L_.push([bord ? 0 : d, i, x, y, z, v]); if (vite) continue; const pos = bord ? {} : { x, y, z, genre: 'tram' };
          if (v < 6.5 && p >= 6.5 && !bord && !op && attente('ta' + i, 15)) jouer('tram-arrivee', pos); if (was === true && !op && !bord && attente('td' + i, 15)) jouer('tram-depart', { ...pos, quand: .6 }); if (was !== undefined && was !== op && (bord || d < 25)) { jouer('portes-rame', { ...pos, force: bord, dedans: bord }); if (!op && bord) annonce('Attention à la fermeture des portes.'); }
        } L_.sort((p, q) => p[0] - q[0]); for (let i = 0; i < 2; i++) { const q = L_[i]; if (q) couche('tram' + q[1], 'tram-boucle', vite ? 0 : ss(1.5, 15, q[5]) * .9, q[0] ? { x: q[2], y: q[3], z: q[4], genre: 'tram', d: .72 + q[5] / 60 } : { dedans: true, d: .72 + q[5] / 60 }); } }
    if (me.mode === 'train' && me.rd && !vite) { const q = me.rd; if (!q.open && q.next !== avant.next && q.v > 2) { avant.next = q.next; jouer('carillon-annonce', { dedans: true, force: true }); annonce(`Prochain arrêt : ${M.arret(q.next)}.`, .9); } if (me.bus && q.open !== avant.open && avant.open !== undefined) jouer('portes-rame', { dedans: true, force: true }); avant.open = q.open; } else avant.next = avant.open = undefined;
    { let i = 0; for (const [id, x, y, z, v] of M.navettes(c, 80)) if (i++ < 2) couche('nav' + id, 'navette-boucle', vite ? 0 : .5 + .5 * cl(v / 20, 0, 1), { x, y, z, genre: 'tram', d: .9 + .2 * cl(v / 25, 0, 1) }); }
    const gz = M.gaz?.()?.moteurs; if (gz) { // au spaceport : grondement des propulseurs au décollage et à la pose ; au sol, moteurs arrêtés, on n'entend que le tracteur
      if (gz.p > .01 && gz.d < 700) couche('moteurs', 'navette-moteurs', vite ? 0 : .12 + .88 * gz.p, { x: gz.x, y: gz.y, z: gz.z, genre: 'porteur', d: .82 + .26 * gz.p });
      if (gz.tr) couche('tracteur', 'tram-boucle', vite ? 0 : .30, { x: gz.tr[0], y: .8, z: gz.tr[1], genre: 'tram', d: .62 + gz.tr[2] / 24 }); if (gz.coup && gz.coup.n !== avant.coup) { if (avant.coup !== undefined && !vite) jouer('porte-immeuble', { x: gz.coup.x, y: gz.coup.y, z: gz.coup.z, genre: 'porteur', d: al(.52, .62), g: 1.6 }); avant.coup = gz.coup.n; } }
    { let i = 0; for (const [id, k, x, y, z, v] of M.porteurs(c, 190)) if (!gz?.muettes.has(id) && i++ < 2) couche('pt' + id, 'navette-boucle', vite ? 0 : k === 2 ? .35 : 1.5, { x, y, z, genre: 'porteur', d: k === 2 ? .42 : k ? .50 : .60 }); }
    { let i = 0; for (const [id, x, y, z, v] of M.drones(c, 45)) if (i++ < 2) couche('dr' + id, 'drone-boucle', vite ? 0 : 1, { x, y, z, genre: 'tram', d: .92 + .16 * cl(v / 16, 0, 1) }); }
    // feux : véhicules et immeubles
    feux = M.feux(c, 90).slice(0, 2); feux.forEach((q, i) => couche('feu' + i, 'feu-boucle', vite ? 0 : cl(q[3], .3, 1), { x: q[0], y: q[1], z: q[2], genre: 'feu' })); if (feux.length > (avant.feux || 0) && !vite) jouer('feu-depart', { x: feux[0][0], y: feux[0][1], z: feux[0][2], genre: 'feu' }); avant.feux = feux.length;
    // portes, sac, plan
    if (avant.dedans !== undefined && avant.dedans !== W_.dedans) { const r = R || avant.R; jouer(r?.kind === 'home' ? 'porte-immeuble' : 'porte-boutique', { force: true, dedans: true }); if (R) dernier.accueil = horloge + 1.1; } avant.dedans = W_.dedans; if (R) avant.R = R;
    const vue = M.vue(); if (vue !== avant.vue) { if (vue === 'frigo') jouer('frigo-ouvre', { force: true }); else if (avant.vue === 'frigo') jouer('frigo-ferme', { force: true }); else if (vue === 'sac' || vue === 'placard' || avant.vue === 'sac' || avant.vue === 'placard') jouer('sac', { force: true }); avant.vue = vue; } if (vue === 'magasin' && me.money < avant.cr - .5) { jouer('caisse', { force: true }); const q = commis(); if (q && Math.random() < .6) lancer('boutique', q.c, q.x, q.z, { filtre: /merci/ }); } avant.cr = me.money; const pl = M.plan(); if (pl !== avant.plan && avant.plan !== undefined) jouer(pl ? 'ui-ouvre' : 'ui-ferme', { force: true }); avant.plan = pl;
    if (M.parle() !== avant.parle) { if (avant.parle >= 0 && avant.parle !== undefined) taire(avant.parle); avant.parle = M.parle(); }
    if (vite) { avant.h = W_.h; return; }
    // école : la sonnerie aux vraies heures
    if (avant.h !== undefined) for (const t of [10, 10.6, 12.2, 13.6, 15.1, 15.6]) if (avant.h < t && W_.h >= t && W_.h - avant.h < .5) for (const e of M.ecoles) if (Math.hypot(e.x - c.x, e.z - c.z) < 140) jouer('ecole-sonnette', { x: e.x, y: 6, z: e.z, genre: 'loin' }); avant.h = W_.h;
    // jeux : le ballon part au même instant que celui qu'on voit (animaux.js, 0,42 passe par seconde)
    if (!R) { const T_ = performance.now() / 1000 * .42, i = Math.floor(T_); balls.forEach(([x, z, , r], b) => { if (coup.get(b) === i) return; coup.set(b, i); if (Math.hypot(x - c.x, z - c.z) > 40) return; if (W_.gens.filter(q => Math.hypot(q.x - x, q.z - z) < r + 2).length < 2) return; const a = h1(i * 1.7 + x) * 6.28, e = Math.sqrt(h1(i * 2.9 + z)) * r * .85; jouer('ballon', { x: x + Math.cos(a) * e, y: .2, z: z + Math.sin(a) * e, g: al(.7, 1), d: al(.94, 1.07) }); }); }
    if (!R && attente('bal', 2.7)) for (const [x, z, g] of jeuxB) if (g === 1 && Math.hypot(x + 3 - c.x, z + 8.4 - c.z) < 35 && W_.gens.some(q => q.joue && Math.hypot(q.x - x, q.z - z) < 14)) { jouer('balancoire', { x: x + 3, y: 2, z: z + 8.4 }); break; }
    betail(dt, c, me); voisins(c, me, R); humains(me, R, k);
  }
  const commis = () => { for (const [c, q] of M.crowd()) if (q.a === 2) return { c, x: q.x, z: q.z }; return null; };
  function betail(dt, c, me) { // animaux : au plus trois à la fois, chacun à son rythme
    let n = 0, vol = 0, vx = 0, vz = 0; for (const q of points) if (q.bete) n++; const cri = (e, x, z, y, mv) => { const [id, r, w] = CRI[e] || [], d = Math.hypot(x - c.x, z - c.z); if (!(d <= r) || n >= 3) return; let p = .25 / w; if (e === 'chien' && me.v > 4 && Math.hypot(x - me.x, z - me.z) < 8) p *= 9; if (e === 'chat' && mv < .1 && Math.hypot(x - me.x, z - me.z) < 2.5 && attente('ron', 6)) { const q = jouer('chat-ronronne', { x, y: .3, z }); if (q) { q.bete = 1; n++; } return; } if (Math.random() < p) { const q = jouer(id, { x, y, z, d: al(.93, 1.08), g: al(.75, 1), genre: e === 'hautcol' || e === 'chien' ? 'jeu' : 'ped' }); if (q) { q.bete = 1; n++; } } };
    if (W.dedans) return; for (const q of M.betes.L) { if (Math.abs(q.x - c.x) > 42 || Math.abs(q.z - c.z) > 42) continue; if (q.k === 5) { if (q.e) { if (!envol.has(q)) { envol.add(q); if (Math.hypot(q.x - c.x, q.z - c.z) < 25) { vol++; vx += q.x; vz += q.z; } } continue; } envol.delete(q); } cri(ESPECE[q.k], q.x, q.z, q.k === 4 ? 1.6 : .4, q.v); } if (vol >= 3) jouer('pigeons-envol', { x: vx / vol, y: 2, z: vz / vol, genre: 'jeu' });
    for (const q of M.troup?.autour(c.x, c.z, 110) || []) { cri(q.f, q.x, q.z, (q.y || 0) + (q.f === 'brouteciel' ? 3.2 : q.f === 'toufar' ? 1 : .9), q.v); const d = Math.hypot(q.x - c.x, q.z - c.z);
      if ((q.f === 'vache' || q.f === 'mouton' || q.f === 'chevre') && q.v > .3 && d < 55 && h1(q.n * 1.3) < .3 && n < 3 && Math.random() < .3) { const b = jouer('cloche-troupeau', { x: q.x, y: (q.y || 0) + .9, z: q.z, d: al(.92, 1.1), g: al(.5, .9) }); if (b) { b.bete = 1; n++; } } // une bête sur trois porte une cloche : on l'entend quand elle marche
      if (q.f === 'arpenteur' && q.v > .1) { const p = Math.floor(q.ph * 6); if (q.pas_ !== undefined && q.pas_ !== p && d < 90) jouer('arpenteur-pas', { x: q.x, y: q.y || 0, z: q.z, d: al(.9, 1.06), genre: 'jeu' }); q.pas_ = p; } }
    for (const [id, q] of M.betes.suite) { const e = NOMS.indexOf(M.betes.nomDe(id)); if (e >= 0) cri(ESPECE[e], q.x, q.z, .5, q.v); }
  }
  let souffle = null; function voisins(c, me, R) { // deux passants proches murmurent, au plus ; les autres sont dans la rumeur
    const L = W.gens.filter(q => q.d < 9 && q.a >= 14 && !parole.has(q.c) && h1(q.c * 3.3) < .5 && (!R || q.en)).sort((a, b) => (couches.has('m' + b.c) - couches.has('m' + a.c)) || a.d - b.d).slice(0, A.eco() ? 1 : 2); for (const q of L) { const t = timbre(q.c); couche('m' + q.c, t.f ? 'murmure-femme' : 'murmure-homme', M.parle() >= 0 ? .4 : 1, { x: q.x, y: (M.sol?.() || 0) + 1.6, z: q.z, d: t.d, dedans: q.en }); }
    const m = souffle && horloge < souffle.fin && W.gens.find(q => q.c === souffle.c); if (m) { const t = timbre(m.c); couche('m' + m.c, t.f || t.petit ? 'murmure-femme' : 'murmure-homme', 1.2, { x: m.x, y: (M.sol?.() || 0) + 1.6, z: m.z, d: t.d, dedans: m.en }); } // l'interlocuteur marmonne le temps de sa réplique, faute de voix dans la langue du joueur
  }
  function humains(me, R, k) { // répliques : bousculade, commerces, quai, animaux tenus en laisse, enfants, après un combat
    if (R && dernier.accueil && horloge > dernier.accueil) { const q = commis(); if (q || horloge > dernier.accueil + 6) dernier.accueil = 0; if (q) { if (R.kind === 'magasin') lancer('boutique', q.c, q.x, q.z, { filtre: W.h > 7 && W.h < 18 ? /Bonjour/ : /Bonsoir/ }); if (R.kind === 'bar') lancer('bar', q.c, q.x, q.z, { filtre: /sers/ }); } }
    if (R && (R.kind === 'bar' || R.kind === 'shop') && W.gens.length > 2 && attente('piece', al(14, 28))) { const q = un(proches(12, q => q.en && q.a >= 18)); if (q) lancer(R.kind === 'bar' ? 'bar' : 'restaurant', q.c, q.x, q.z, { filtre: R.kind === 'bar' ? /même|tournée|musique/ : /sent bon/ }); }
    if (me.v > 1.5 && !me.pose) { const q = proches(.85, q => !q.en || W.dedans)[0]; if (q && attente('b' + q.c, 60) && attente('bous', 5)) lancer('bousculade', q.c, q.x, q.z, { max: 3 }); }
    if (me.plat && attente('quai', al(15, 28))) { const q = un(proches(12, q => q.a >= 14)); if (q) lancer('quai', q.c, q.x, q.z); }
    if (!R && !me.plat) { const J = W.gens.filter(q => q.joue && q.d < 24); if (J.length && attente('jeu', al(4.5, 10) / Math.min(2, .6 + J.length / 8))) { const q = un(J); lancer('jeu', q.c, q.x, q.z, { bulle: q.d < 9 && !M.bulleVue?.() }); }
      const m = proches(4, q => M.betes.promene(q.c) && q.a >= 14)[0]; if (m && attente('l' + m.c, 120) && attente('laisse', 20)) lancer('animal', m.c, m.x, m.z, { filtre: /Lumia|Hautcol/.test(M.betes.nomDe(m.c)) ? /viens/ : /./ });
      if (horloge - salve < 200 && attente('fac', al(22, 38))) { const q = un(proches(9, q => q.a >= 18)); if (q) lancer('faction', q.c, q.x, q.z); }
      if (feux.length && Math.hypot(feux[0][0] - me.x, feux[0][2] - me.z) < 38 && attente('crieFeu', al(10, 18))) { const q = un(proches(20, q => q.a >= 14)); if (q) lancer('feu', q.c, q.x, q.z, { max: 3 }); } }
  }
  function annonce(texte, quand = 0) { const p = parTexte.get(texte); if (!p) return; const id = `voix/annonce/${p.id}`, s = son.get(id); if (!s || C.voix === false) return; tirer2(s.fichier).then(ok => ok && jouer(id, { dedans: true, force: true, quand })); }
  // chaque talon qui se pose donne un son : la foulée dessinée pose un pied à chaque demi-tour de sa phase (gens.js). Jamais deux fois de suite le même enregistrement
  let talon = null, posT = -9; const recents = [], prise = n => { let j, k = 9; do j = Math.random() * n | 0; while (recents.includes(j) && --k); recents.push(j); if (recents.length > 3) recents.shift(); return j; };
  function marche(dt, S) { // les pas du joueur, selon le sol ; la synthèse du moteur se tait dès que la planche est prête
    const me = M.me, f = S.foot, on = f && f.on; if (!pret('pas-trottoir')) return; S.foot = { on: false }; if (!on || W.vite) { talon = null; return; } const k = Math.floor(f.ph / Math.PI); if (talon === null) { talon = k; return; } if (k === talon || horloge - posT < .15) return; talon = k; posT = horloge; const id = surface(me, S.clim); jouer(id, { x: f.x, y: f.y || 0, z: f.z, g: (f.run ? 1.35 : 1) * al(.78, 1.08), d: (k & 1 ? 1 : .965) * (f.run ? 1.05 : 1) * al(.97, 1.03), dedans: W.dedans, force: true, prise });
  }

  const api = {
    N, get memoire() { return poids; }, get etape() { return etape; }, get index() { return X; }, get actifs() { return actifs; }, get couches() { return [...couches].map(([k, q]) => [k, q.id, +q.v.toFixed(2)]); }, get releve() { return W; }, pret, jouer, demander, timbre,
    relie(m) { M = m; },
    // S : { cam, clim, jour, foot }. Rend vrai quand les sons enregistrés remplacent ceux du moteur.
    update(dt, S) {
      if (!A.ready || !M) return; if (C.bandeson === false) { for (const q of couches.values()) q.v = 0; if (couches.size && (scanT -= dt) <= 0) { scanT = .25; glisser(); } return; } if (!etape) ouvrir(); if (etape < 2) return; horloge += dt; for (const q of points) if (q.suivi !== undefined && q.p && (q.vuT = (q.vuT || 0) + dt) > .1) { q.vuT = 0; const g = W.gens?.find(g => g.c === q.suivi); if (g) { q.p.positionX.value = g.x; q.p.positionZ.value = g.z; } }
      S.dedans = M.me.in ? 1.15 : M.me.mode === 'train' || M.me.mode === 'taxi' ? .7 : 0; if ((scanT -= dt) <= 0) { scanT = .25; releve(.25, S); scene(.25, S); glisser(); purger(); } if (W.gens) marche(dt, S);
      const g = M.gaz?.(); if (g?.n && g.d < 170 && !W.vite && attente('rcs', .06)) jouer('navette-rcs', { x: g.x, y: g.y, z: g.z, genre: 'porteur', d: al(.92, 1.1), g: Math.min(1.5, .8 + .2 * g.n) }); // une buse de navette s'ouvre
    },
    // une phrase prononcée par un habitant ; conv : en conversation, la voix du navigateur prend le relais si le fichier n'existe pas
    dit(c, texte, conv) { if (C.voix === false || !M || C.mute || C.mutes.peds) return false; const vf = langue() === 'fr', p = (vf || !conv) && etape === 2 && C.bandeson !== false && parTexte.get(texte), f = M.ou(c); /* hors du français : en conversation, la voix du navigateur dans la langue du joueur, sinon un murmure ; dans la rue, la voix reste française et la bulle la traduit, comme au cinéma */ if (conv) taire(c); if (p && f && !W.vite && phrase(p, c, f[1], f[2], { dedans: W.dedans, force: !!conv, g: conv ? 1.25 : 1 })) return true; if (!conv) return false; if (dicter(c, T(texte))) return true; if (!vf) souffle = { c, fin: horloge + .8 + texte.length * .055 }; return false; },
    // déflagration : vrai si un enregistrement l'a prise en charge. x, z facultatifs ; g : 'tir', 'canon', 'explosion', 'chute'
    blast(k, d, x, z, g = 'explosion') {
      if (etape < 2 || !M || W.vite || C.bandeson === false) return false; if (g !== 'chute') { if (d > 2) salve = horloge; if (d < 130 && attente('peur', 9)) { const L = proches(26, q => q.a >= 10 && !q.en).sort(() => Math.random() - .5).slice(0, 2); L.forEach((q, i) => setTimeout(() => lancer('peur', q.c, q.x, q.z, { max: 3 }), 350 + i * 900 + Math.random() * 500)); } }
      const id = g === 'tir' ? d < 40 ? 'tir-proche' : 'tir-lointain' : g === 'canon' ? d < 60 ? 'canon-proche' : 'canon-lointain' : g === 'chute' ? 'effondrement' : d < 90 ? un(['explosion-a', 'explosion-b']) : 'explosion-lointaine'; if (!pret(id)) { alerte(); return false; } if (g === 'chute' && !attente('chute', 7)) return true; const o = { quand: Math.min(1.4, d / 340), g: Math.min(1.1, .55 + .5 * k) / (1 + d / (g === 'tir' ? 60 : 120)) * (g === 'tir' ? 1 : 1.1), d: al(.93, 1.06), force: true, genre: 'loin' };
      if (x !== undefined && d > 3) { const c = A.cam || M.me, a = Math.atan2(x - c.x, z - c.z); o.x = c.x + Math.sin(a) * 9; o.y = c.y; o.z = c.z + Math.cos(a) * 9; } jouer(id, o); if (g === 'explosion' && d < 45 && k > .4) jouer('verre-bris', { quand: .12 + d / 340, g: .7 }); if (g === 'chute') setTimeout(() => jouer('gravats-chute', { g: .8 }), 7600); return true;
    },
    choc(s) { if (C.bandeson === false) return; if (etape === 2 && s > .3) jouer('tole-froissee', { g: Math.min(1, s), d: al(.85, 1.1) }); if (etape === 2 && s > .6) jouer('verre-bris', { g: s * .8, quand: .04 }); },
    note(t, cls) { // messages du jeu
      if (etape < 2 || C.bandeson === false) return; if (/bol brûlant/.test(t)) { jouer('bol-pose', { force: true, dedans: true }); const q = commis(); if (q) lancer('restaurant', q.c, q.x, q.z, { filtre: /un bol/ }); return; } if (/^Un verre/.test(t)) { jouer('verre-pose', { force: true, dedans: true }); const q = commis(); if (q) lancer('bar', q.c, q.x, q.z, { filtre: /votre verre/ }); return; } if (/^Vous lisez/.test(t)) return jouer('page', { force: true });
      if (cls === 'good') { if (attente('note', .6)) jouer('ui-succes', { force: true }); } else if (cls === 'bad') { if (attente('note', .6)) jouer('ui-alerte', { force: true }); } else if (attente('note', 2)) jouer('ui-note', { force: true });
    },
    credits: () => X?.credits || [],
  };
  return api;
}
