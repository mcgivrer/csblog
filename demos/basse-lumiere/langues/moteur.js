// Basse-Lumière — moteur de traduction, sans page : un dictionnaire, une fonction. Sert au jeu (langues.js) et au relevé des textes (outils/textes.mjs).
//   'Se lever': 'Stand up'                              texte entier
//   'Monter : {x} (2 cr)': 'Board: {x} (2 cr)'          {x}, {a}… : un morceau quelconque, traduit à son tour (un nom propre reste tel quel)
//   '{n} voyageurs': '{n} {n|passenger|passengers}'     {n}, {n2}… : un nombre, écrit au format de la langue ; {n|un|plusieurs} : accord
//   'Il est {h}': 'It is {h}'                           {h}, {h2}… : une heure, « 19:20 », « 6 h » ou « 17 h 05 »
//   '{a} vous renie.': '{a^} has disowned you.'         {a^} commence par une majuscule, {a~} perd celle de son article (the Guard), {a!} n'est pas traduit
//   'Temps@ciel': 'Weather'                             seulement dans l'élément d'identifiant « ciel »
// Une phrase inconnue est découpée (phrases, points-virgules, deux-points, virgules) et chaque morceau connu est traduit ; le reste demeure en français.
const ARTICLE = { en: /^The /, de: /^(Die|Der|Das) /, es: /^(El|La) / };
const PARLER = { en: 'en-US', de: 'de-DE', es: 'es-ES' }, SIGNE = String.raw`(?<![\p{L}\d,.-])`;
const NB = String.raw`-?\d+(?: \d{3})*(?:,\d+)?`, HR = String.raw`\d{1,2} h(?: \d\d)?(?![\d\p{L}])|\d{1,2}:\d\d(?!\d)`, SEULS = new RegExp(`^(?:(${HR})|(${NB}))$`, 'u'), JETONS = new RegExp(`${SIGNE}(?:(${HR})|(${NB}))`, 'gu'), CHIFFRES = new RegExp(SIGNE + NB, 'gu'), CLES = new RegExp(`\\u0001|\\u0002|${SIGNE}${NB}`, 'gu');
export const norme = s => s.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/’/g, '\'').replace(/\s+/g, ' ').trim(), plie = s => s.toLowerCase();
const TROU = /\{([a-z]\w*)\}/g, estNombre = n => /^n\d*$/.test(n), estHeure = n => /^h\d*$/.test(n), nue = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), maj = s => s.charAt(0).toUpperCase() + s.slice(1), min = s => s.charAt(0).toLowerCase() + s.slice(1);
const COUPES = [/(?<=[.!?…]) (?=[^\p{Ll}])/u, / ; /, / · /, / : (.*)/s, / → /, /, /], JOINT = [' ', '; ', ' · ', ': ', ' → ', ', '];

export function makeMoteur(textes, code) { // textes : l'objet du dictionnaire
  const P = [], E = new Map(), C = new Map(), manques = new Set(); // P : modèles à trous, E : textes entiers rangés sans chiffres ni majuscules, C : textes propres à un endroit de la page
  for (const [cle, v] of Object.entries(textes)) {
    const [, k0, lieu] = /^(.*?)(?:@([a-z]+))?$/s.exec(cle), k = norme(k0), trous = [...k.matchAll(TROU)].map(m => m[1]); if (lieu) { (C.get(plie(k)) || C.set(plie(k), []).get(plie(k))).push([lieu, v]); continue; }
    if (trous.every(n => estNombre(n) || estHeure(n))) { const t = [...trous], lit = [], f = plie(k.replace(TROU, (_, n) => estHeure(n) ? '\u0001' : '\u0002').replace(CLES, m => { const q = m === '\u0001' || m === '\u0002'; lit.push(q ? [t.shift()] : m); return q ? m : '\u0002'; })); (E.get(f) || E.set(f, []).get(f)).push({ k, v, lit }); } // un nombre écrit dans la clé doit être celui du texte
    else { const L = k.split(TROU); let r = '^', frag = '', l = 0; L.forEach((x, i) => { if (i % 2) r += estNombre(x) ? `(${NB})` : estHeure(x) ? `(${HR})` : i === L.length - 2 && !L[i + 1] ? '(.+)' : '(.+?)'; else { r += nue(x); l += x.length; if (x.length > frag.length) frag = x; } }); P.push({ k, v, trous, r: r + '$', re: null, frag: plie(frag), l }); }
  }
  P.sort((a, b) => b.l - a.l);
  const ecrit = [0, 1, 2, 3].map(d => new Intl.NumberFormat(PARLER[code], { minimumFractionDigits: d, maximumFractionDigits: d })), accord = new Intl.PluralRules(PARLER[code]);
  const nombre = s => { if (!/[ ,]/.test(s)) return s; const [, g, v] = /^(-?)(.*)$/.exec(s), d = (v.split(',')[1] || '').length; return d > 3 ? s : g + ecrit[d].format(+v.replace(/ /g, '').replace(',', '.')); };
  const heure = s => { const [, h, m] = /^(\d{1,2})(?: h ?|:)(\d\d)?/.exec(s), H = +h, p = s.includes(':'); return code === 'en' ? `${H % 12 || 12}${p || m && m !== '00' ? ':' + m : ''} ${H % 24 < 12 ? 'am' : 'pm'}` : m ? `${p ? h : H}:${m}` : code === 'de' ? `${H} Uhr` : `${H}:00`; };
  const manque = s => { if (manques.size < 4000 && /\p{L}{3}/u.test(s)) manques.add(s); return s; };
  const remplir = (v, o, prof) => v.replace(/\{([a-z]\w*)([~^!]?)(?:\|([^{}]*))?\}/g, (_, n, mod, choix) => { // pose les morceaux dans la traduction
    const x = o[n]; if (x === undefined) return ''; if (choix !== undefined) { const L = choix.split('|'); return accord.select(Math.abs(+x.replace(/[ -]/g, '').replace(',', '.'))) === 'one' ? L[0] : L[1]; }
    if (estNombre(n)) return nombre(x); if (estHeure(n)) return heure(x); if (mod === '!') return x; const t = chercher(x, prof + 1) ?? manque(x); return mod === '^' ? maj(t) : mod === '~' && ARTICLE[code].test(t) ? min(t) : t; }).replace(/ (de|a) el (?=\p{Lu})/gu, (m, p) => p === 'de' ? ' del ' : ' al ');
  const casse = (n, k, t) => { // la traduction suit les capitales de l'original ; en allemand, un nom garde la sienne
    if (n.length > 2 && n === n.toUpperCase() && k !== k.toUpperCase()) return t.toUpperCase(); const a = n.charAt(0), b = k.charAt(0); if (a === b || b === '{') return t; return a !== a.toLowerCase() ? maj(t) : code === 'de' || a === a.toUpperCase() ? t : min(t); };
  function entier(n) { // le texte lui-même, aux nombres près
    for (const h of [1, 0]) { const vus = [], f = plie(h ? n.replace(JETONS, (m, q) => { vus.push(m); return q ? '\u0001' : '\u0002'; }) : n.replace(CHIFFRES, m => { vus.push(m); return '\u0002'; })), L = E.get(f); let b = null;
      if (L) for (const e of L) if (e.lit.every((q, i) => typeof q !== 'string' || q === vus[i]) && (!b || e.k.charAt(0) === n.charAt(0))) b = e; if (b) { const o = {}; b.lit.forEach((q, i) => { if (typeof q !== 'string') o[q[0]] = vus[i]; }); return casse(n, b.k, typeof b.v === 'function' ? b.v(o) : remplir(b.v, o, 0)); } if (!vus.length) break; }
    return null; }
  function chercher(n, prof = 0) { // la traduction, ou null si rien n'est connu
    const s = SEULS.exec(n); if (s) return s[1] ? heure(s[1]) : nombre(s[2]); if (!/\p{L}/u.test(n)) { const t = n.replace(JETONS, (m, h) => h ? heure(m) : nombre(m)); return code === 'en' ? t.replace(/(\d) %/g, '$1%') : t; }
    const e = entier(n); if (e !== null) return e; let m = /^([^.!?…]+)([.…!?])$/.exec(n); const fini = t => (code === 'es' ? { '!': '¡', '?': '¿' }[m[2]] || '' : '') + t + m[2]; if (m) { const t = entier(m[1].trimEnd()); if (t !== null) return fini(t); } /* le même texte, suivi d'un point */ if (prof > 5) return null; const f = plie(n);
    for (const p of P) { if (!f.includes(p.frag)) continue; const m = (p.re ??= new RegExp(p.r, 'isu')).exec(n); if (!m) continue; const o = {}; p.trous.forEach((q, i) => { o[q] = m[i + 1]; }); return casse(n, p.k, typeof p.v === 'function' ? p.v(o) : remplir(p.v, o, prof)); }
    m = /^« (.+) »$/.exec(n); if (m) { const t = chercher(m[1], prof + 1); return code === 'en' ? `“${t ?? manque(m[1])}”` : code === 'de' ? `„${t ?? manque(m[1])}“` : `«${t ?? manque(m[1])}»`; }
    m = /^(.+?) \(([^()]+)\)$/.exec(n); if (m) { const a = chercher(m[1], prof + 1), b = chercher(m[2], prof + 1); if (a !== null || b !== null) return `${a ?? manque(m[1])} (${b ?? manque(m[2])})`; }
    m = /^([^.!?…]+)([.…!?])$/.exec(n); if (m) { const t = chercher(m[1].trimEnd(), prof + 1); if (t !== null) return fini(t); }
    for (let i = 0; i < COUPES.length; i++) { const L = n.split(COUPES[i]).filter(Boolean); if (L.length < 2) continue; const R = L.map(x => chercher(x, prof + 1)); if (R.some((x, j) => x !== null && x !== L[j] || x !== null && /\p{L}/u.test(L[j]))) return R.map((x, j) => x ?? manque(L[j])).join(JOINT[i]); }
    return null; }
  // mémoire : le bandeau est réécrit cinq fois par seconde, presque toujours avec les mêmes textes
  let mem = new Map(); const T = s => { const c = mem.get(s); if (c !== undefined) return c; const n = norme(s); if (!n || n.length < 2 && !/\d/.test(n)) return s; const t = chercher(n) ?? manque(n), r = t === n ? s : /^\s*/.exec(s)[0] + t + /\s*$/.exec(s)[0]; if (mem.size > 8000) mem = new Map(); mem.set(s, r); mem.set(r, r); return r; }; // un texte déjà traduit repasse sans changer
  return { T, C, manques, tel(s) { mem.set(s, s); }, get taille() { return mem.size; } };
}
