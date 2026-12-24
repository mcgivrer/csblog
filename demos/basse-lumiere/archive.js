// Basse-Lumière — archive : range un graphe d'objets (références croisées, tableaux typés, Map, Set, tirages) dans un bloc d'octets, et l'inverse.
// Une valeur tient telle quelle, ou [n] : renvoi à l'objet n, ou ['u'|'n'|'i'|'j'] : indéfini, NaN, infinis. Aucun code n'est lu ni exécuté.
const TY = { Float32Array, Float64Array, Uint8Array, Int8Array, Uint16Array, Int16Array, Int32Array, Uint32Array };
export function pack(root, classes = {}) { // classes : { nom: constructeur }
  const ids = new Map(), out = [], bin = []; let len = 0; const name = new Map(Object.entries(classes).map(([k, C]) => [C.prototype, k]));
  const val = v => { switch (typeof v) {
    case 'number': return Number.isFinite(v) ? v : [Number.isNaN(v) ? 'n' : v > 0 ? 'i' : 'j']; case 'string': case 'boolean': return v; case 'undefined': return ['u'];
    case 'function': if (!v.etat) throw new Error('archive : fonction inattendue ' + v.name); case 'object': if (v === null) return null; { let i = ids.get(v); if (i === undefined) { ids.set(v, i = out.length); out.push(null); todo.push(v); } return [i]; } default: throw new Error('archive : ' + typeof v); } };
  const todo = []; val(root);
  for (let q = 0; q < todo.length; q++) { const v = todo[q]; let r;
    if (typeof v === 'function') r = ['R', v.etat()]; else if (ArrayBuffer.isView(v)) { r = ['T', v.constructor.name, len, v.length]; bin.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); len += v.byteLength; }
    else if (Array.isArray(v)) r = ['A', Array.from(v, val)]; else if (v instanceof Map) r = ['M', [...v].map(([a, b]) => [val(a), val(b)])]; else if (v instanceof Set) r = ['S', [...v].map(val)];
    else { const p = Object.getPrototypeOf(v), c = name.get(p); if (p !== Object.prototype && !c) throw new Error('archive : classe inconnue ' + p?.constructor?.name); r = ['O', c || '', ...Object.keys(v).flatMap(k => [k, val(v[k])])]; } out[ids.get(v)] = r; }
  const head = new TextEncoder().encode(JSON.stringify(out)), b = new Uint8Array(4 + head.length + len); new DataView(b.buffer).setUint32(0, head.length, true); b.set(head, 4); let o = 4 + head.length; for (const x of bin) { b.set(x, o); o += x.length; } return b;
}
export function unpack(b, classes = {}, rng) {
  const n = new DataView(b.buffer, b.byteOffset, 4).getUint32(0, true), L = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), base = 4 + n;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), O = L.map(r => { switch (r[0]) { case 'R': return rng(r[1]); case 'A': return []; case 'M': return new Map(); case 'S': return new Set(); case 'O': if (r[1] && !own(classes, r[1])) throw new Error('archive : classe ' + r[1]); return r[1] ? Object.create(classes[r[1]].prototype) : {};
    case 'T': { if (!own(TY, r[1])) throw new Error('archive : tableau ' + r[1]); const C = TY[r[1]], s = base + r[2], w = r[3] * C.BYTES_PER_ELEMENT; if (s + w > b.length) throw new Error('archive incomplète'); return new C(b.slice(s, s + w).buffer); } default: throw new Error('archive illisible'); } });
  const X = { u: undefined, n: NaN, i: Infinity, j: -Infinity }, val = v => Array.isArray(v) ? typeof v[0] === 'number' ? O[v[0]] : X[v[0]] : v;
  L.forEach((r, i) => { const o = O[i]; if (r[0] === 'A') for (const v of r[1]) o.push(val(v)); else if (r[0] === 'M') for (const [a, c] of r[1]) o.set(val(a), val(c)); else if (r[0] === 'S') for (const v of r[1]) o.add(val(v)); else if (r[0] === 'O') for (let k = 2; k < r.length; k += 2) if (r[k] !== '__proto__') o[r[k]] = val(r[k + 1]); });
  return O[0];
}
const flux = async (b, T) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(T)).arrayBuffer());
export const gz = b => flux(b, new CompressionStream('gzip')), ungz = b => flux(b, new DecompressionStream('gzip'));
