// Basse-Lumière — où en est la ville pendant qu'on la fabrique : quatre travaux, chacun avec sa part et son avancement réel. La page de visite en fait une jauge.
export const TRAVAUX = [['code', 12, 'Les rues et les immeubles se dessinent'], ['sim', 40, 'La ville vit sa journée'], ['gens', 38, 'Les habitants s\'habillent'], ['betes', 10, 'Les animaux arrivent']];
export function makeAvance() {
  const V = { code: 0, sim: 0, gens: 0, betes: 0 }, E = new Set(); let fini = false; const dit = () => { for (const f of E) f(o); };
  const o = {
    pose(k, v) { v = Math.min(1, Math.max(0, +v || 0)); if (V[k] === v) return; V[k] = v; if (k === 'sim' && v < 1) fini = false; dit(); }, // la simulation recommence quand on change l'heure de départ
    fin() { for (const k in V) V[k] = 1; fini = true; dit(); },
    get p() { return fini ? 1 : Math.min(.99, TRAVAUX.reduce((s, [k, n]) => s + n * V[k], 0) / 100); }, get fini() { return fini; },
    get etape() { return (TRAVAUX.find(([k]) => V[k] < 1) || TRAVAUX.at(-1))[2]; }, // le premier travail qui n'est pas terminé
    ecoute(f) { E.add(f); f(o); return () => E.delete(f); },
  }; return o;
}
export const avance = makeAvance();
