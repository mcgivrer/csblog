// Basse-Lumière — le vent, la mer et la rivière, hors de la ville. Tout est synthétisé : un bruit filtré, dont le volume et le timbre respirent. Les oiseaux, les grillons et le clapotis viennent des ambiances enregistrées (ambiances.js).
export function makeSonPays(A) {
  let N = null, v0 = 0; const al = (a, b) => a + Math.random() * (b - a);
  function monte(c) { // une boucle de bruit rose de 7 s, lue à trois vitesses, un filtre et un volume par élément
    const n = Math.floor(c.sampleRate * 7), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let p = [0, 0, 0]; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p[0] = .997 * p[0] + .030 * w; p[1] = .963 * p[1] + .080 * w; p[2] = .570 * p[2] + .25 * w; d[i] = (p[0] * 2.2 + p[1] + p[2] + w * .05) * .32; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } // raccord de la boucle
    const S = A.canal('city'), piste = (type, f, q, vit, pan) => { const s = c.createBufferSource(), e = c.createBiquadFilter(), g = c.createGain(), o = c.createStereoPanner ? c.createStereoPanner() : null; s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; s.playbackRate.value = vit; e.type = type; e.frequency.value = f; e.Q.value = q; g.gain.value = 0; s.connect(e).connect(g); if (o) { o.pan.value = pan; g.connect(o).connect(S); } else g.connect(S); s.start(0, al(0, 5)); return { e, g }; };
    return { grave: piste('lowpass', 260, .4, .7, -.25), sifflant: piste('bandpass', 620, 1.6, 1, .35), houle: piste('lowpass', 420, .5, .55, -.1), ecume: piste('bandpass', 2300, .5, 1.1, .1), eau: piste('bandpass', 1250, .7, 1.25, .2), t: 0, vague: 0, raf: 0, but: .5 };
  }
  // e : ce que l'on entend ici (paysage-jeu.js, ecoute) ou null ; dedans : à l'abri d'un habitacle
  return (e, clim, dt, dedans) => {
    const c = A.ctx(); if (!A.ready || !c || c.state !== 'running') return; const on = e && e.k > .01 ? 1 : 0; if (!on && v0 < .002) return; if (!N) { if (!on) return; N = monte(c); } v0 += (on - v0) * Math.min(1, dt * 1.2); const t = c.currentTime, ab = dedans ? .3 : 1, V = Math.min(1, (clim.wind || 0) / 14);
    N.raf += (N.but - N.raf) * Math.min(1, dt * .7); if (Math.random() < dt * .35) N.but = al(.25, 1); const vent = v0 * (e?.vent || 0) * (.25 + .9 * V) * N.raf * ab, va = v0 * (e?.vagues || 0) * ab, h = .45 + .55 * V;
    N.vague += dt / (6.2 + 2.4 * Math.sin(t * .13)); const f = N.vague % 1, corps = Math.max(0, Math.sin(f * Math.PI * 2 - .6)) ** 1.6, mousse = f > .28 && f < .95 ? Math.exp(-(f - .28) * 5.2) * Math.min(1, (f - .28) * 14) : 0; // le rouleau gonfle, casse, puis se retire
    const pose = (p, v) => p.setTargetAtTime(v, t, .12); pose(N.grave.g.gain, vent * .62); pose(N.grave.e.frequency, 170 + 260 * N.raf * (.5 + V)); pose(N.sifflant.g.gain, vent * .16 * (.3 + V)); pose(N.sifflant.e.frequency, 420 + 520 * N.raf); pose(N.houle.g.gain, va * h * (.16 + .95 * corps)); pose(N.ecume.g.gain, va * h * (.025 + .34 * mousse)); pose(N.ecume.e.frequency, 1500 + 1700 * mousse); pose(N.eau.g.gain, v0 * (e?.riviere || 0) * .13 * ab * (.8 + .2 * Math.sin(t * 2.1) * Math.sin(t * .77)));
  };
}
