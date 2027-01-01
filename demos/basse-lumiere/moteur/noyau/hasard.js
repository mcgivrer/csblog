// Le hasard du moteur : des suites de nombres tirées d'un texte ou d'un entier, toujours les mêmes pour la même graine.
// Une seule règle : ne rien changer ici. Un bit de différence, et tous les mondes des joueurs changent (essais : moteur/essais/hasard.test.mjs).

// Un texte devient une suite d'entiers de 32 bits
export function xmur3(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return h >>> 0; };
}

// Un entier devient une suite de nombres entre 0 et 1
export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Le même, qui dit où il en est : une partie enregistrée reprend sa suite là où elle l'avait laissée, avec mulberrySuivi(etat)
export function mulberrySuivi(a) {
  const f = function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.etat = () => a | 0; return f;
}

// La suite d'une étiquette : « graine:star:0:1:-2 »
export const rngFor = etiquette => mulberry32(xmur3(etiquette)());

// Un texte devient un entier de 32 bits (FNV-1a), ou un nombre entre 0 et 1
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export const hashUnite = s => hashStr(s) / 4294967296;
