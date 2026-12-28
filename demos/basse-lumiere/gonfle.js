// Basse-Lumière — décompression « deflate » (zlib, RFC 1950 et 1951), pour les navigateurs sans DecompressionStream (Safari avant la version 16.4). taille : nombre d'octets attendus.
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], ORDRE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const arbre = l => { const n = new Uint16Array(16), o = new Uint16Array(16), s = new Uint16Array(l.length); for (const x of l) n[x]++; n[0] = 0; for (let i = 1; i < 16; i++) o[i] = o[i - 1] + n[i - 1]; l.forEach((x, i) => { if (x) s[o[x]++] = i; }); return { n, s }; };
export function gonfle(b, taille) {
  const out = new Uint8Array(taille); let i = 2, tampon = 0, reste = 0, o = 0; // deux octets d'en-tête zlib
  const bits = n => { while (reste < n) { if (i >= b.length) throw new Error('données coupées'); tampon |= b[i++] << reste; reste += 8; } const v = tampon & (1 << n) - 1; tampon >>>= n; reste -= n; return v; };
  const signe = A => { let code = 0, premier = 0, rang = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = A.n[l]; if (code - c < premier) return A.s[rang + code - premier]; rang += c; premier = premier + c << 1; code <<= 1; } throw new Error('code inconnu'); };
  const fixe = [arbre(Array.from({ length: 288 }, (_, k) => k < 144 ? 8 : k < 256 ? 9 : k < 280 ? 7 : 8)), arbre(Array(30).fill(5))];
  for (let fin = 0; !fin;) { fin = bits(1); const genre = bits(2); let A = fixe;
    if (!genre) { tampon = reste = 0; const n = b[i] | b[i + 1] << 8; i += 4; out.set(b.subarray(i, i + n), o); i += n; o += n; continue; } if (genre === 3) throw new Error('bloc inconnu');
    if (genre === 2) { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = Array(19).fill(0); for (let k = 0; k < nc; k++) c[ORDRE[k]] = bits(3); const C = arbre(c), L = []; while (L.length < nl + nd) { const s = signe(C); if (s < 16) L.push(s); else { const v = s === 16 ? L[L.length - 1] : 0; for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k > 0; k--) L.push(v); } } A = [arbre(L.slice(0, nl)), arbre(L.slice(nl))]; }
    for (;;) { const s = signe(A[0]); if (s < 256) { out[o++] = s; continue; } if (s === 256) break; const n = LB[s - 257] + bits(LX[s - 257]), d = signe(A[1]), r = DB[d] + bits(DX[d]); for (let k = 0; k < n; k++, o++) out[o] = out[o - r]; } }
  if (o !== taille) throw new Error('taille inattendue'); return out;
}
