/* audio.js — ambiance sonore procédurale de la mise en scène (WebAudio). Aucun fichier son : tout est synthétisé.
   Moteur du véhicule joué, circulation et sirènes, boutiques, passants, météo, musique synthwave composée en temps réel.
   Le module ne connaît ni la ville ni le rendu : l'hôte lui donne, à chaque image, un instantané (update) et des événements (event).
   Il tourne aussi sur un OfflineAudioContext (tests, rendu de captures sonores) : voir opts.ctx. */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash01 = s => { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100003) / 100003; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export const CHANNELS = [
  ['music', 'Musique', 'composée en temps réel : la tension suit la vitesse et les accidents'],
  ['vehicle', 'Véhicule', 'moteur, pneus, freins, vent, portes, clignotants, klaxon'],
  ['traffic', 'Circulation', 'les autres véhicules, sirènes, klaxons, chocs lointains'],
  ['city', 'Ville', 'boutiques, enseignes néon, pluie, vent, tonnerre, fond urbain'],
  ['peds', 'Passants', 'conversations, foule, cris, pas'],
  ['ui', 'Interface', 'notifications et clics'],
];
export const DEFAULTS = { master: 0.7, music: 0.7, vehicle: 0.7, traffic: 0.7, city: 0.7, peds: 0.7, ui: 0.7, mute: false, mutes: {},
  hrtf: true, voices: 12, doppler: true, cabin: true, adaptive: true, reverb: true };

// moteur par gabarit : cyl = impulsions de combustion par tour, idle / max (tr/min), gears = rapports (part de la vitesse maximale par rapport),
// wave = mélange scie/carré/triangle, grit = saturation, cut = filtre (base, plage), am = profondeur des à-coups de combustion
const ENGINES = {
  'voiture:Fastback': { cyl: 3, idle: 950, max: 8200, gears: [0.16, 0.28, 0.42, 0.58, 0.77, 1], saw: 0.7, sq: 0.35, tri: 0.3, grit: 4, cut: [420, 5200], am: 0.08, whine: 0, pop: 1, gain: 0.95 },
  'voiture:Berline': { cyl: 2, idle: 820, max: 6400, gears: [0.15, 0.27, 0.41, 0.57, 0.76, 1], saw: 0.5, sq: 0.25, tri: 0.5, grit: 2, cut: [380, 3600], am: 0.1, whine: 0.18, pop: 0, gain: 0.85 },
  'voiture:Pick-up': { cyl: 4, idle: 680, max: 5200, gears: [0.14, 0.26, 0.4, 0.58, 1], saw: 0.55, sq: 0.45, tri: 0.35, grit: 5, cut: [300, 2800], am: 0.3, whine: 0, pop: 0.5, gain: 1.0 },
  'moto:Roadster': { cyl: 2, idle: 1300, max: 10800, gears: [0.19, 0.33, 0.5, 0.72, 1], saw: 0.55, sq: 0.55, tri: 0.2, grit: 6, cut: [500, 6200], am: 0.16, whine: 0, pop: 0.8, gain: 0.95 },
  'moto:Speeder': { cyl: 1, idle: 0, max: 0, gears: [1], saw: 0.25, sq: 0.05, tri: 0.2, grit: 1, cut: [900, 6000], am: 0, whine: 1, pop: 0, gain: 0.8, ev: true },
  'moto:Trail': { cyl: 1, idle: 1100, max: 8200, gears: [0.2, 0.36, 0.55, 0.78, 1], saw: 0.5, sq: 0.6, tri: 0.3, grit: 4, cut: [380, 3200], am: 0.5, whine: 0, pop: 0.9, gain: 1.0 },
  camion: { cyl: 3, idle: 620, max: 2600, gears: [0.08, 0.15, 0.24, 0.34, 0.47, 0.62, 0.8, 1], saw: 0.75, sq: 0.4, tri: 0.2, grit: 7, cut: [220, 1700], am: 0.42, whine: 0, pop: 0, gain: 1.05, turbo: 1, jake: 1, air: 1, beep: 1 },
  bus: { cyl: 3, idle: 600, max: 2500, gears: [0.1, 0.19, 0.3, 0.45, 0.65, 1], saw: 0.7, sq: 0.35, tri: 0.25, grit: 6, cut: [200, 1500], am: 0.36, whine: 0, pop: 0, gain: 1.0, turbo: 0.6, jake: 0.6, air: 1, beep: 1 },
};
const engineOf = (kind, variant) => ENGINES[kind + ':' + variant] || ENGINES[kind] || ENGINES['voiture:Berline'];

export function createAudio(opts = {}) {
  const A = { cfg: null, ready: false, offline: !!opts.ctx };
  const KEY = opts.storageKey || 'stt-son';
  const readStore = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const saved = readStore() || {};
  const cfg = A.cfg = Object.assign({}, DEFAULTS, saved, opts.config || {});
  cfg.mutes = Object.assign({}, saved.mutes || {}, (opts.config || {}).mutes || {});
  const subs = new Set();
  const persist = () => { if (A.offline) return; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* stockage indisponible */ } };

  let ctx = null, master, limiter, extIn, extLP, extG, revIn, revConv, revOut, vehIn, NB = {}, BUS = {}, outAn;
  const later = (fn, s) => { if (!A.offline) setTimeout(fn, s * 1000); };
  const mk = {
    gain: v => { const n = ctx.createGain(); n.gain.value = v === undefined ? 1 : v; return n; },
    osc: (type, f, start = true) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (start) o.start(); return o; },
    bq: (type, f, q = 1) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; },
  };
  const tgt = (p, v, tc = 0.05) => p.setTargetAtTime(v, ctx.currentTime, tc);   // un réglage qui glisse, sans clic
  const dc = n => { try { n.disconnect(); } catch (e) { /* déjà détaché */ } };

  function noiseBuf(kind, secs) {
    const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    const f = Math.floor(ctx.sampleRate * 0.05);                   // boucle sans clic : la fin se fond dans le début
    for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    return b;
  }
  const noiseSrc = (kind, dest) => { const s = ctx.createBufferSource(); s.buffer = NB[kind]; s.loop = true; s.connect(dest); s.start(0, Math.random() * 3); return s; };
  function impulse(secs, decay) {
    const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 400 ? i / 400 : 1); }
    return b;
  }
  // enveloppe : montée linéaire puis chute exponentielle
  function env(p, t, a, peak, d, floor = 0.0001) { p.cancelScheduledValues(t); p.setValueAtTime(floor, t); p.linearRampToValueAtTime(Math.max(floor * 2, peak), t + a); p.exponentialRampToValueAtTime(floor, t + a + d); }
  // une note : oscillateur, enveloppe, glissando facultatif
  function tone(dest, o) {
    const t = o.t, a = o.a === undefined ? 0.005 : o.a, d = o.d === undefined ? 0.2 : o.d;
    const os = mk.osc(o.type || 'sine', o.f || 440, false), g = mk.gain(0);
    if (o.det) os.detune.value = o.det;
    if (o.f1) { os.frequency.setValueAtTime(o.f, t); os.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + a + d); }
    env(g.gain, t, a, o.v === undefined ? 0.3 : o.v, d);
    let n = os; if (o.lp) { const f = mk.bq('lowpass', o.lp, o.q || 0.7); if (o.lp1) { f.frequency.setValueAtTime(o.lp, t); f.frequency.exponentialRampToValueAtTime(o.lp1, t + a + d); } os.connect(f); n = f; }
    n.connect(g); g.connect(dest); os.start(t); os.stop(t + a + d + 0.05);
    os.onended = () => dc(g);
    return g;
  }
  // un souffle de bruit filtré
  function burst(dest, o) {
    const t = o.t, a = o.a === undefined ? 0.003 : o.a, d = o.d === undefined ? 0.15 : o.d;
    const s = ctx.createBufferSource(); s.buffer = NB[o.color || 'white']; s.loop = true;
    const f = mk.bq(o.ft || 'bandpass', o.f || 1000, o.q || 1), g = mk.gain(0);
    if (o.f1) { f.frequency.setValueAtTime(o.f, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + a + d); }
    env(g.gain, t, a, o.v === undefined ? 0.4 : o.v, d);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 3); s.stop(t + a + d + 0.05);
    s.onended = () => dc(g);
    return g;
  }
  // la source d'un son localisé : un panoramique 3D qu'on libère ensuite
  const SPATIAL = { engine: [5, 1.5], siren: [18, 1.0], shop: [2.5, 2.0], ped: [3, 1.8], hit: [7, 1.2], honk: [10, 1.2], hero: [9, 0.5] };
  function setPanner(p, kind) {
    const [ref, roll] = SPATIAL[kind] || SPATIAL.engine;
    p.panningModel = hrtfOn() ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 400;
    p.coneInnerAngle = 360; p.coneOuterAngle = 360;
  }
  function posP(p, x, y, z) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
  function panAt(dest, x, y, z, kind, life, flat) {
    const p = ctx.createPanner(); setPanner(p, kind); if (flat) p.panningModel = 'equalpower'; posP(p, x, y, z); p.connect(dest);
    later(() => dc(p), (life || 3) + 0.3);
    return p;
  }

  /* ───────── réglages : volumes, coupures, options ───────── */
  // calage mesuré (rendu hors ligne, voir tests) : à curseur égal, chaque canal arrive au niveau relatif voulu dans le mélange
  const TRIM = { music: 0.9, vehicle: 0.84, traffic: 0.68, city: 1.41, peds: 2.1, ui: 1 };
  function chanGain(id) { return cfg.mutes[id] ? 0 : cfg[id] * TRIM[id]; }
  function applyCfg() {
    if (!ctx) return;
    tgt(master.gain, cfg.mute ? 0 : cfg.master * voile, 0.04);
    for (const [id] of CHANNELS) tgt(BUS[id].g.gain, chanGain(id), 0.04);
    tgt(revIn.gain, reverbOn() ? 1 : 0, 0.1); for (const id in DIR) tgt(DIR[id].gain, chanGain(id), 0.04);
  }
  let voile = 1; A.voile = v => { voile = v; if (ctx) tgt(master.gain, cfg.mute ? 0 : cfg.master * v, 0.25); };   // mode photo : tout baisse d'un coup, sans toucher aux réglages
  A.get = () => cfg;
  A.set = patch => {
    for (const k in patch) { if (k === 'mutes') Object.assign(cfg.mutes, patch.mutes); else cfg[k] = patch[k]; }
    applyCfg(); persist(); for (const f of subs) f(cfg);
  };
  A.mute = v => A.set({ mute: v === undefined ? !cfg.mute : v });
  A.muteChannel = (id, v) => A.set({ mutes: { [id]: v === undefined ? !cfg.mutes[id] : v } });
  A.reset = () => { for (const k in DEFAULTS) cfg[k] = k === 'mutes' ? {} : DEFAULTS[k]; applyCfg(); persist(); for (const f of subs) f(cfg); };
  A.onChange = f => { subs.add(f); return () => subs.delete(f); };

  /* ───────── régulateur de charge ─────────
     Quand le fil audio ne suit plus, le navigateur coupe le son net (quelques secondes de silence sous Windows) : il compte ces décrochages
     (AudioContext.playbackStats, Chrome et Edge). Chaque nouveau décrochage allège le rendu d'un palier, 25 s sans décrochage le fait remonter d'un palier.
     Palier 0 : le mélange complet. Palier 1 : 8 voix 3D, 3 cris à la fois, pas de couches décoratives aux chocs. Palier 2 : 5 voix, stéréo simple, sans réverbération. */
  const ECO = { level: 0, ev: 0, t: -1, calm: 0, bump: -99, checked: -99, under: 0 }, ECO_VOICES = [Infinity, 8, 5];
  const hrtfOn = () => cfg.hrtf && ECO.level < 2, reverbOn = () => cfg.reverb && ECO.level < 2;
  A.govern = (st, now) => {                                         // st : { underrunEvents } (playbackStats) ; now : horloge murale en secondes
    if (!st) return ECO.level;
    const ev = st.underrunEvents | 0;
    if (ECO.t < 0) { ECO.ev = ev; ECO.t = now; ECO.calm = now; return ECO.level; }
    let moved = false;
    if (ev > ECO.ev) { ECO.under += ev - ECO.ev; ECO.ev = ev; ECO.calm = now; if (ECO.level < 2 && now - ECO.bump > 3) { ECO.level++; ECO.bump = now; moved = true; } }
    else if (ECO.level > 0 && now - ECO.calm > 25) { ECO.level--; ECO.calm = now; moved = true; }
    if (moved) applyCfg();
    return ECO.level;
  };

  /* ───────── graphe principal ───────── */
  function build(c) {
    ctx = c;
    master = mk.gain(0); limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9; limiter.knee.value = 10; limiter.ratio.value = 10; limiter.attack.value = 0.004; limiter.release.value = 0.22;
    master.connect(limiter); limiter.connect(ctx.destination);
    outAn = ctx.createAnalyser(); outAn.fftSize = 1024; limiter.connect(outAn);
    NB.white = noiseBuf('white', 3); NB.pink = noiseBuf('pink', 4); NB.brown = noiseBuf('brown', 4);
    // les canaux : l'extérieur (circulation, ville, passants) passe par un filtre qui étouffe l'habitacle fermé
    extIn = mk.gain(1); extLP = mk.bq('lowpass', Math.min(20000, ctx.sampleRate * 0.45), 0.6); extG = mk.gain(1); extIn.connect(extLP); extLP.connect(extG); extG.connect(master);
    revIn = mk.gain(1); revConv = ctx.createConvolver(); revConv.buffer = impulse(2.2, 2.4); revOut = mk.gain(0.5);
    const revHP = mk.bq('highpass', 220, 0.5), revLP = mk.bq('lowpass', 7000, 0.5);
    revIn.connect(revHP); revHP.connect(revConv); revConv.connect(revLP); revLP.connect(revOut); revOut.connect(master);
    for (const [id] of CHANNELS) {
      const g = mk.gain(chanGain(id)), an = ctx.createAnalyser(); an.fftSize = 256; g.connect(an);
      g.connect(id === 'traffic' || id === 'city' || id === 'peds' ? extIn : master);
      BUS[id] = { g, an, buf: new Float32Array(256), lvl: 0 };
    }
    applyCfg();
    for (const f of [initHero, initTraffic, initCity, initPeds, initMusic]) f();
    A.ready = true;
  }
  const send = (node, amt) => { const s = mk.gain(amt); node.connect(s); s.connect(revIn); return s; };

  A.attach = c => { if (!ctx) build(c); return A; };
  // les navigateurs n'autorisent le son qu'après un geste : l'hôte appelle unlock() sur la première touche, le premier clic, le premier bouton de manette
  A.unlock = () => {
    if (A.offline) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { build(new AC({ latencyHint: 'balanced' })); } catch (e) { console.warn('audio :', e); return; }
      document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else { ctx.resume(); ECO.t = -1; } });   // la reprise compte un décrochage : on refait la référence
      A.timer = setInterval(() => { if (ctx.state === 'running') pumpMusic(); }, 30);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  A.ctx = () => ctx;
  // ouverture pour des sons enregistrés : l'entrée d'un canal (dedans : sans l'étouffement de l'extérieur), une place dans l'espace, le palier de charge
  const DIR = {}; A.eco = () => ECO.level;
  A.canal = (id, dedans) => { if (!dedans || id === 'ui' || id === 'music' || id === 'vehicle') return BUS[id].g; if (!DIR[id]) { const g = DIR[id] = mk.gain(chanGain(id)); g.connect(master); g.connect(BUS[id].an); } return DIR[id]; };
  A.place = (dest, x, y, z, ref, roll) => { const p = ctx.createPanner(); setPanner(p, 'ped'); p.refDistance = ref; p.rolloffFactor = roll; posP(p, x, y, z); p.connect(dest); return p; };
  // la vidéo : le mélange final (après le limiteur) vers un flux que MediaRecorder enregistre avec l'image ; null tant que le son n'est pas démarré
  let tapDst = null;
  A.tap = () => {
    if (!ctx || !A.ready || typeof ctx.createMediaStreamDestination !== 'function') return null;
    if (!tapDst) { tapDst = ctx.createMediaStreamDestination(); limiter.connect(tapDst); }
    return tapDst.stream;
  };
  A.untap = () => { if (tapDst) { try { limiter.disconnect(tapDst); } catch (e) { /* déjà détaché */ } tapDst = null; } };
  A.levels = () => {                                             // niveaux par canal pour les jauges du dialogue (0 à 1)
    if (!ctx) return null;
    const o = {};
    for (const [id] of CHANNELS) { const b = BUS[id]; b.an.getFloatTimeDomainData(b.buf); let s = 0; for (let i = 0; i < b.buf.length; i++) s += b.buf[i] * b.buf[i]; o[id] = clamp(Math.sqrt(s / b.buf.length) * 3.2, 0, 1); }
    return o;
  };

  // l'oreille : la caméra
  const _v = { px: 0, py: 0, pz: 0, t: -1 };
  function listen(c, dt) {
    const L = ctx.listener;
    if (L.positionX) {
      L.positionX.value = c.x; L.positionY.value = c.y; L.positionZ.value = c.z;
      L.forwardX.value = c.fx; L.forwardY.value = c.fy; L.forwardZ.value = c.fz; L.upX.value = c.ux; L.upY.value = c.uy; L.upZ.value = c.uz;
    } else { L.setPosition(c.x, c.y, c.z); L.setOrientation(c.fx, c.fy, c.fz, c.ux, c.uy, c.uz); }
    if (_v.t >= 0 && dt > 0) { A.lv = [(c.x - _v.px) / dt, (c.y - _v.py) / dt, (c.z - _v.pz) / dt]; }
    _v.px = c.x; _v.py = c.y; _v.pz = c.z; _v.t = 1;
  }
  A.lv = [0, 0, 0];

  /* ───────── sons de l'interface ───────── */
  A.ui = (name, kind) => {
    if (!ctx) return;
    const t = ctx.currentTime + 0.01, d = BUS.ui.g;
    if (name === 'click') { tone(d, { type: 'square', f: 1800, t, a: 0.002, d: 0.03, v: 0.07, lp: 4000 }); }
    else if (name === 'toggle') { tone(d, { type: 'triangle', f: kind ? 880 : 520, f1: kind ? 1320 : 380, t, a: 0.004, d: 0.09, v: 0.16 }); }
    else if (name === 'note') { tone(d, { type: 'sine', f: 1320, t, a: 0.004, d: 0.12, v: 0.12 }); tone(d, { type: 'sine', f: 1980, t: t + 0.06, a: 0.004, d: 0.14, v: 0.09 }); }
    else if (name === 'warn') { tone(d, { type: 'square', f: 440, t, a: 0.004, d: 0.12, v: 0.1, lp: 2400 }); tone(d, { type: 'square', f: 330, t: t + 0.13, a: 0.004, d: 0.18, v: 0.1, lp: 2400 }); }
    else if (name === 'test') { for (let i = 0; i < 3; i++) tone(d, { type: 'sine', f: [660, 880, 1320][i], t: t + i * 0.11, a: 0.005, d: 0.22, v: 0.2 }); }
  };

  /* ───────── le véhicule qu'on conduit (ou qu'on suit) : moteur à rapports, pneus, vent, freins, portes, clignotants, klaxon ───────── */
  const SATC = {};
  const satCurve = k => SATC[k] || (SATC[k] = (() => { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * (1 + k)) / Math.tanh(1 + k); } return c; })());
  let H = null;
  function initHero() {
    const hv = mk.gain(1), pan = ctx.createPanner(); setPanner(pan, 'hero'); hv.connect(pan); pan.connect(BUS.vehicle.g);
    H = { hv, pan, key: '', E: ENGINES['voiture:Berline'], g: 0, rpmN: 0, load: 0, shift: 0, shiftDir: 0, cab: 0, thrPrev: 0, bpPrev: 0, handPrev: false, blinkPrev: false, tick: 0,
      pv: { door: 0, win: 0, bus: 0, canopy: 0, up: 0 }, openedDoor: false, stepAcc: 0, stepSide: 0, beepT: 0, sparkT: 0, hornOn: false, hornG: 0, squealWob: 0, creakT: 0, phiPrev: 0, run: 0 };
    // le moteur : trois oscillateurs de timbre, des à-coups de combustion, une saturation, un filtre ; plus un sifflement (électrique, turbo)
    const e = H.e = {};
    e.saw = mk.osc('sawtooth', 50); e.sq = mk.osc('square', 100); e.tri = mk.osc('triangle', 25); e.whine = mk.osc('sine', 300); e.whine2 = mk.osc('sawtooth', 600);
    e.gs = mk.gain(0.5); e.gq = mk.gain(0.3); e.gt = mk.gain(0.3); e.gw = mk.gain(0); e.gw2 = mk.gain(0);
    e.mix = mk.gain(1); e.am = mk.gain(1); e.lfo = mk.osc('sine', 20); e.lfoG = mk.gain(0); e.lfo.connect(e.lfoG); e.lfoG.connect(e.am.gain);
    e.sh = ctx.createWaveShaper(); e.sh.curve = satCurve(3); e.sh.oversample = '2x';
    e.lp = mk.bq('lowpass', 800, 1.1); e.g = mk.gain(0);
    e.saw.connect(e.gs); e.sq.connect(e.gq); e.tri.connect(e.gt); e.gs.connect(e.mix); e.gq.connect(e.mix); e.gt.connect(e.mix);
    e.mix.connect(e.am); e.am.connect(e.sh); e.sh.connect(e.lp); e.lp.connect(e.g); e.g.connect(hv);
    e.whine.connect(e.gw); e.whine2.connect(e.gw2); e.gw.connect(hv); e.gw2.connect(e.lp);
    e.ibp = mk.bq('bandpass', 900, 0.8); e.ig = mk.gain(0); noiseSrc('pink', e.ibp); e.ibp.connect(e.ig); e.ig.connect(hv);        // admission
    e.turbo = mk.osc('sine', 1800); e.tg = mk.gain(0); e.turbo.connect(e.tg); e.tg.connect(hv);                                       // turbo
    e.jbp = mk.bq('bandpass', 110, 2.5); e.jg = mk.gain(0); noiseSrc('brown', e.jbp); e.jbp.connect(e.jg); e.jg.connect(hv);          // frein moteur
    e.beep = mk.osc('square', 1000); e.bg = mk.gain(0); e.beep.connect(e.bg); e.bg.connect(hv);                                       // alarme de recul
    // les pneus, le vent, les freins
    const t = H.t = {};
    t.rbp = mk.bq('bandpass', 800, 0.6); t.rg = mk.gain(0); noiseSrc('pink', t.rbp); t.rbp.connect(t.rg); t.rg.connect(hv);
    t.wf = mk.bq('highpass', 2800, 0.5); t.wg = mk.gain(0); noiseSrc('white', t.wf); t.wf.connect(t.wg); t.wg.connect(hv);
    t.s1 = mk.osc('square', 900); t.s2 = mk.osc('sawtooth', 1130); t.sf = mk.bq('bandpass', 1000, 7); t.sg = mk.gain(0); t.s1.connect(t.sf); t.s2.connect(t.sf); t.sf.connect(t.sg); t.sg.connect(hv);
    t.scp = mk.bq('bandpass', 260, 1.4); t.scg = mk.gain(0); noiseSrc('brown', t.scp); t.scp.connect(t.scg); t.scg.connect(hv);
    t.scp2 = mk.bq('bandpass', 2200, 2); t.scg2 = mk.gain(0); noiseSrc('white', t.scp2); t.scp2.connect(t.scg2); t.scg2.connect(hv);
    t.wlp = mk.bq('lowpass', 900, 0.5); t.windg = mk.gain(0); noiseSrc('pink', t.wlp); t.wlp.connect(t.windg); t.windg.connect(hv);
    t.bq = mk.osc('sine', 3300); t.bqg = mk.gain(0); t.bq.connect(t.bqg); t.bqg.connect(hv);
    // le klaxon : deux fréquences, plus ou moins graves selon le gabarit
    const hn = H.horn = {};
    hn.a = mk.osc('sawtooth', 415); hn.b = mk.osc('sawtooth', 550); hn.f = mk.bq('lowpass', 2200, 1); hn.g = mk.gain(0); hn.a.connect(hn.f); hn.b.connect(hn.f); hn.f.connect(hn.g); hn.g.connect(hv);
  }
  function setEngine(key, kind) {
    const E = engineOf(kind, key.split(':')[1]), e = H.e;
    H.key = key; H.E = E; H.g = 0; H.rpmN = 0;
    tgt(e.gs.gain, E.saw, 0.05); tgt(e.gq.gain, E.sq, 0.05); tgt(e.gt.gain, E.tri, 0.05);
    e.sh.curve = satCurve(E.grit);
    tgt(e.lfoG.gain, E.am * 0.5, 0.1); e.am.gain.value = 1 - E.am * 0.5;
    const hn = H.horn;
    const [fa, fb, cut] = kind === 'camion' || kind === 'bus' ? [172, 218, 1300] : kind === 'moto' ? [520, 690, 3400] : [415, 550, 2400];
    hn.a.frequency.value = fa; hn.b.frequency.value = fb; hn.f.frequency.value = cut;
  }
  A.horn = on => { if (H) H.hornOn = !!on; };

  const near2 = (x, y, z) => {                                     // un son tout contre la caméra : on le recule un peu devant elle, pour que le panoramique reste sain
    const c = A.cam; if (!c) return [x, y, z];
    const d = Math.hypot(x - c.x, y - c.y, z - c.z);
    return d < 2.2 ? [c.x + c.fx * 1.2, c.y + c.fy * 1.2, c.z + c.fz * 1.2] : [x, y, z];
  };
  const busOf = ours => ours ? BUS.vehicle.g : BUS.traffic.g;

  function hero(dt, S) {
    const h = S.hero, t = ctx.currentTime, hv = H.hv;
    if (!h || !h.running) { tgt(H.e.g.gain, 0, 0.12); for (const k of ['ig', 'tg', 'jg', 'bg', 'gw', 'gw2']) tgt(H.e[k].gain, 0, 0.1); for (const k of ['rg', 'wg', 'sg', 'scg', 'scg2', 'windg', 'bqg']) tgt(H.t[k].gain, 0, 0.1); tgt(H.horn.g.gain, 0, 0.03); heroParts(S, h); heroBlink(S, h); return; }
    const key = h.kind === 'voiture' || h.kind === 'moto' ? h.kind + ':' + h.variant : h.kind;
    if (H.key !== key) setEngine(key, h.kind);
    const E = H.E, e = H.e, T = H.t, v = Math.abs(h.v), vtop = Math.max(5, h.vmax) * 1.03, n = E.gears.length;
    // charge : l'accélérateur ; au ralenti ou en roue libre, très peu
    const loadT = h.thr > 0.02 ? 0.2 + 0.8 * h.thr : (v > 1.5 ? 0.06 : 0.12);
    H.load += (loadT - H.load) * (1 - Math.exp(-dt / 0.09));
    const load = H.load;
    let rpmT;
    if (E.ev) { rpmT = clamp(v / vtop, 0, 1.1) * 0.92 + 0.04 + 0.1 * h.thr * (v < 3 ? 1 : 0); }
    else {
      const raw = g => clamp(v / (vtop * E.gears[g]), 0, 1.25);
      let g = H.g;
      if (v < 0.6) g = 0;
      else {
        for (let i = 0; i < 4; i++) {
          if (g < n - 1 && raw(g) > 0.88) { g++; H.shift = 0.24; H.shiftDir = 1; }
          else if (g > 0 && raw(g) < 0.34) { g--; H.shift = 0.2; H.shiftDir = -1; }
          else break;
        }
      }
      H.g = g;
      rpmT = v < 0.6 ? 0.03 + 0.5 * h.thr : 0.07 + 0.93 * raw(g);
    }
    H.shift = Math.max(0, H.shift - dt);
    const sp = H.shift > 0 ? Math.sin(Math.PI * (1 - H.shift / 0.24)) : 0;                       // creux au passage de rapport
    rpmT *= 1 - 0.2 * sp * H.shiftDir;
    H.rpmN += (rpmT - H.rpmN) * (1 - Math.exp(-dt / (h.thr > 0.4 ? 0.05 : 0.09)));
    const rpmN = clamp(H.rpmN, 0, 1.1);
    // le timbre
    let f, fw = 0;
    if (E.ev) { f = 85 + 560 * rpmN; fw = f * 4; }
    else { f = (E.idle + rpmN * (E.max - E.idle)) / 60 * E.cyl; }
    const cabin = H.cab;
    tgt(e.saw.frequency, f, 0.03); tgt(e.sq.frequency, f * 2, 0.03); tgt(e.tri.frequency, f * 0.5, 0.03); tgt(e.lfo.frequency, Math.max(3, f * 0.5), 0.05);
    if (E.whine) { tgt(e.whine.frequency, fw || f * 6, 0.03); tgt(e.whine2.frequency, (fw || f * 6) * 0.5, 0.03); tgt(e.gw.gain, 0.05 * E.whine * (0.25 + 0.75 * clamp(v / vtop * 1.4, 0, 1)) * (0.5 + load), 0.05); tgt(e.gw2.gain, E.ev ? 0.1 * E.whine : 0.02, 0.05); }
    else { tgt(e.gw.gain, 0, 0.05); tgt(e.gw2.gain, 0, 0.05); }
    const cutHz = E.cut[0] + E.cut[1] * (0.18 + 0.82 * load) * (0.3 + 0.7 * rpmN);
    tgt(e.lp.frequency, cutHz * (1 - 0.35 * cabin), 0.05);
    const eg = E.gain * (0.4 + 0.6 * load) * (0.6 + 0.4 * Math.min(1, rpmN * 1.2)) * (1 - 0.6 * sp) * (1 - 0.18 * cabin) * (E.ev ? 0.85 : 1);
    tgt(e.g.gain, eg * 0.55, 0.04);
    tgt(e.ig.gain, E.ev ? 0.01 : 0.05 * load * rpmN * E.gain, 0.05); tgt(e.ibp.frequency, 500 + 2600 * rpmN, 0.06);
    // turbo, frein moteur, alarme de recul
    if (E.turbo) { tgt(e.turbo.frequency, 1500 + rpmN * 2700, 0.06); tgt(e.tg.gain, 0.022 * E.turbo * sstep(0.25, 0.8, load) * sstep(0.2, 0.6, rpmN), 0.08); }
    if (E.jake) { tgt(e.jg.gain, 0.5 * E.jake * (h.thr < 0.05 && v > 7 ? clamp((v - 7) / 9, 0, 1) : 0) * (1 - 0.4 * cabin), 0.12); tgt(e.jbp.frequency, Math.max(70, f * 1.5), 0.1); }
    if (E.beep) { const on = h.v < -0.5 && Math.floor(t * 2) % 2 === 0; tgt(e.bg.gain, on ? 0.05 : 0, 0.004); } else tgt(e.bg.gain, 0, 0.05);
    // à la remise des gaz : pétarades des moteurs sportifs
    if (E.pop && H.thrPrev > 0.6 && h.thr < 0.15 && rpmN > 0.45) {
      const dst = BUS.vehicle.g, c = 3 + Math.floor(Math.random() * 3 * E.pop);
      for (let i = 0; i < c; i++) burst(dst, { color: 'white', t: t + 0.03 + i * rnd(0.06, 0.16), a: 0.002, d: 0.05, v: 0.09 * E.pop, f: rnd(220, 480), q: 1.2 });
    }
    H.thrPrev = h.thr;

    // pneus : roulement, route mouillée, crissement (glissade, freinage bloqué, virage à la limite, frein à main), vent
    const wet = S.rain || 0, vn = clamp(v / 30, 0, 1);
    tgt(T.rg.gain, 0.26 * Math.pow(vn, 0.9) * (1 + 0.45 * wet) * (1 - 0.55 * cabin), 0.08); tgt(T.rbp.frequency, 450 + 1100 * vn, 0.1);
    tgt(T.wg.gain, 0.2 * wet * clamp(v / 22, 0, 1) * (1 - 0.6 * cabin), 0.1);
    const prof = S.profile || 'assistee';
    const sA = clamp((Math.abs(h.vl || 0) - 0.8) / 4, 0, 1);
    const sB = prof === 'realiste' ? sstep(0.8, 0.97, h.bp) * sstep(7, 15, v) : prof === 'assistee' ? sstep(0.92, 1, h.bp) * sstep(12, 24, v) * 0.5 : 0;
    const sT = sstep(0.78, 1.12, Math.abs(h.yawRate * v) / Math.max(4, h.aLat || 8)) * sstep(3, 8, v);
    const sH = h.hand && v > 5 ? clamp((v - 5) / 8, 0, 1) : 0;
    const sq = Math.max(sA, sB, sT, sH) * (v > 2 ? 1 : 0) * (h.fallen ? 0 : 1);
    const heavy = h.kind === 'camion' || h.kind === 'bus', moto = h.kind === 'moto';
    H.squealWob += dt * 17;
    const sf = (780 + v * 13 + 120 * Math.sin(H.squealWob)) * (heavy ? 0.66 : moto ? 1.1 : 1) * (1 + 0.15 * sT);
    tgt(T.s1.frequency, sf, 0.04); tgt(T.s2.frequency, sf * 1.27, 0.04); tgt(T.sf.frequency, sf * 1.1, 0.04);
    tgt(T.sg.gain, 0.1 * sq * (heavy ? 0.6 : 1) * (1 - 0.5 * cabin), 0.05);
    // la moto couchée racle la chaussée
    const sc = h.fallen && v > 1.2 ? clamp(v / 12, 0.25, 1) : 0;
    tgt(T.scg.gain, 0.5 * sc, 0.06); tgt(T.scg2.gain, 0.16 * sc, 0.06); tgt(T.scp.frequency, 160 + 120 * sc, 0.1);
    if (sc && (H.sparkT -= dt) <= 0) { H.sparkT = rnd(0.03, 0.12); burst(BUS.vehicle.g, { color: 'white', t, a: 0.001, d: 0.02, v: 0.06, f: rnd(3500, 7000), q: 2 }); }
    // vent
    const open = moto ? (h.closed ? 0.55 : 1.25) : 1;
    tgt(T.windg.gain, 0.42 * Math.pow(clamp(v / 45, 0, 1.3), 2) * open * (1 - 0.8 * cabin) * (S.cockpit || h.driving ? 1 : 0.5), 0.1); tgt(T.wlp.frequency, 380 + 1700 * clamp(v / 45, 0, 1), 0.1);
    // freins : grincement à basse vitesse, soupape à air des poids lourds au relâchement, ratchet du frein à main
    tgt(T.bqg.gain, 0.022 * sstep(0.3, 0.8, h.bp) * (v > 0.3 && v < 4.5 ? 1 : 0), 0.04); tgt(T.bq.frequency, 3300 - 400 * (1 - clamp(v / 4.5, 0, 1)), 0.05);
    if (E.air && H.bpPrev > 0.45 && h.bp < 0.12) burst(BUS.vehicle.g, { color: 'white', t, a: 0.01, d: 0.55, v: 0.28, f: 6000, f1: 2500, q: 0.7 });
    H.bpPrev = h.bp;
    if (h.hand && !H.handPrev) for (let i = 0; i < 5; i++) tone(BUS.vehicle.g, { type: 'square', f: 1700 - i * 60, t: t + i * 0.028, a: 0.001, d: 0.012, v: 0.05, lp: 3500 });
    H.handPrev = !!h.hand;
    // bus articulé : le soufflet grince quand l'articulation travaille
    if (h.articulated) {
      const dphi = Math.abs((h.phi || 0) - H.phiPrev) / Math.max(dt, 0.001); H.phiPrev = h.phi || 0;
      if (dphi > 0.12 && v > 0.5 && (H.creakT -= dt) <= 0) { H.creakT = rnd(0.2, 0.5); tone(BUS.vehicle.g, { type: 'sawtooth', f: rnd(380, 520), f1: rnd(300, 640), t, a: 0.03, d: rnd(0.12, 0.25), v: 0.018, lp: 1400 }); }
    }
    // klaxon
    tgt(H.horn.g.gain, H.hornOn ? 0.16 : 0, H.hornOn ? 0.012 : 0.03);
    heroParts(S, h); heroBlink(S, h);
    // l'habitacle : la vue cockpit d'un véhicule fermé
    const cabT = cfg.cabin && S.cockpit && h.closed ? 1 : 0;
    H.cab += (cabT - H.cab) * (1 - Math.exp(-dt / 0.15));
    // placé dans l'espace, ou tout contre la caméra
    const p = near2(h.x, h.y + 0.7, h.z); posP(H.pan, p[0], p[1], p[2]);
    tgt(hv.gain, 1, 0.1);
  }
  // portes, vitres, verrière, béquille : les mouvements du modèle donnent les sons
  function heroParts(S, h) {
    if (!h) return;
    const p = h.parts || {}, pv = H.pv, t = ctx.currentTime, d = BUS.vehicle.g, kind = h.kind;
    const x = near2(h.x, h.y + 0.8, h.z), mkp = life => panAt(d, x[0], x[1], x[2], 'hit', life);
    if (p.door !== undefined) {
      if (pv.door < 0.1 && p.door >= 0.1 && p.door > pv.door) { H.openedDoor = true; const o = mkp(1); burst(o, { t, a: 0.001, d: 0.012, v: 0.2, f: 2600, q: 2 }); burst(o, { t: t + 0.04, a: 0.001, d: 0.02, v: 0.16, f: 1700, q: 2 }); tone(o, { type: 'sawtooth', f: 260, f1: 340, t: t + 0.05, a: 0.04, d: 0.3, v: 0.03, lp: 900 }); }
      if (H.openedDoor && pv.door > 0.06 && p.door <= 0.06) { H.openedDoor = false; const o = mkp(1); const heavy = kind === 'camion'; tone(o, { type: 'sine', f: heavy ? 90 : 120, f1: 45, t, a: 0.002, d: 0.16, v: heavy ? 0.6 : 0.45 }); burst(o, { color: 'pink', t, a: 0.001, d: 0.07, v: 0.3, f: heavy ? 500 : 800, q: 0.8 }); burst(o, { t: t + 0.01, a: 0.001, d: 0.012, v: 0.14, f: 3200, q: 3 }); }
    }
    if (p.bus !== undefined) {                                      // la porte coulissante du bus : soupape, moteur, butée
      if (pv.bus < 0.1 && p.bus >= 0.1 && p.bus > pv.bus) { const o = mkp(2); burst(o, { t, a: 0.01, d: 0.5, v: 0.26, f: 5200, f1: 2400, q: 0.6 }); tone(o, { type: 'sawtooth', f: 150, f1: 220, t: t + 0.08, a: 0.06, d: 0.45, v: 0.035, lp: 700 }); }
      if (pv.bus > 0.9 && p.bus <= 0.9 && p.bus < pv.bus) { const o = mkp(2); burst(o, { t, a: 0.01, d: 0.45, v: 0.22, f: 5200, f1: 2200, q: 0.6 }); tone(o, { type: 'sine', f: 110, f1: 55, t: t + 0.45, a: 0.002, d: 0.14, v: 0.5 }); }
    }
    if (p.canopy !== undefined) {
      if (pv.canopy < 0.1 && p.canopy >= 0.1 && p.canopy > pv.canopy) { const o = mkp(2); tone(o, { type: 'sawtooth', f: 180, f1: 300, t, a: 0.05, d: 0.5, v: 0.05, lp: 1200 }); burst(o, { t, a: 0.002, d: 0.02, v: 0.12, f: 2200, q: 2 }); }
      if (pv.canopy > 0.9 && p.canopy <= 0.9 && p.canopy < pv.canopy) { const o = mkp(2); tone(o, { type: 'sawtooth', f: 300, f1: 170, t, a: 0.05, d: 0.5, v: 0.05, lp: 1200 }); tone(o, { type: 'sine', f: 100, f1: 50, t: t + 0.5, a: 0.002, d: 0.1, v: 0.35 }); }
    }
    if (p.win !== undefined && Math.abs(p.win - pv.win) > 0.02) { const o = mkp(1); tone(o, { type: 'sawtooth', f: 520, t, a: 0.01, d: 0.09, v: 0.012, lp: 1500 }); }
    if (p.up !== undefined && p.up > 0.9 && pv.up <= 0.9) { const o = mkp(1); tone(o, { type: 'sine', f: 100, f1: 50, t, a: 0.002, d: 0.12, v: 0.4 }); burst(o, { color: 'pink', t, a: 0.001, d: 0.05, v: 0.2, f: 700 }); }
    for (const k in pv) if (p[k] !== undefined) pv[k] = p[k];
  }
  // clignotants : tic-tac au rythme de l'affichage
  function heroBlink(S, h) {
    if (!h || !h.blink) { H.blinkPrev = !!(h && h.blinkOn); return; }
    const on = !!h.blinkOn;
    if (on !== H.blinkPrev) {
      const t = ctx.currentTime, v = S.cockpit ? 0.13 : (h.driving ? 0.07 : 0.03), hi = on;
      const d = BUS.vehicle.g; burst(d, { t, a: 0.001, d: 0.008, v: v * 1.5, f: hi ? 3300 : 2300, q: 3 }); tone(d, { type: 'sine', f: hi ? 1500 : 1050, t, a: 0.001, d: 0.025, v: v });
    }
    H.blinkPrev = on;
  }
  // pas du conducteur à pied
  function footsteps(dt, S) {
    const f = S.foot; if (!f || !f.on) { H.stepAcc = 0; return; }
    H.stepAcc += f.v * dt; const stride = f.run ? 1.5 : 0.78;
    while (H.stepAcc > stride) {
      H.stepAcc -= stride; H.stepSide ^= 1; const t = ctx.currentTime + Math.random() * 0.01, o = panAt(BUS.peds.g, f.x, f.y || 0, f.z, 'ped', 0.6), pa = H.stepSide ? 1 : 0.88, w = S.rain || 0;
      burst(o, { color: 'pink', t, a: 0.002, d: 0.06, v: (f.run ? 0.28 : 0.18), f: 900 * pa, q: 0.9 });
      tone(o, { type: 'sine', f: 120 * pa, f1: 65, t, a: 0.002, d: 0.07, v: f.run ? 0.22 : 0.14 });
      if (w > 0.3) burst(o, { t: t + 0.01, a: 0.004, d: 0.07, v: 0.07 * w, f: 4200, ft: 'highpass', q: 0.5 });
    }
  }

  /* ───────── événements ponctuels : chocs, piétons, démarrage ───────── */
  const shoutEnds = [], crashAt = [];
  const EV = {
    crash(d) {                                                     // d : x y z, closing (m/s), mass (kg), ours
      const sev = clamp((d.closing || 3) / 15, 0.08, 1), t = ctx.currentTime + 0.005, p = near2(d.x, d.y === undefined ? 0.6 : d.y, d.z);
      const dst = busOf(d.ours), o = panAt(dst, p[0], p[1], p[2], 'hit', 2.5), big = (d.mass || 1500) > 5000;
      const crowded = ECO.level > 0 || crashAt.filter(x => x > t - 0.7).length >= 3; crashAt.push(t); if (crashAt.length > 8) crashAt.shift();     // 4e choc en 0,7 s : le corps du choc seul
      tone(o, { type: 'sine', f: big ? 70 : 95, f1: 30, t, a: 0.002, d: 0.22 + 0.3 * sev, v: 0.9 * Math.pow(sev, 0.6) });
      burst(o, { color: 'white', t, a: 0.002, d: 0.1 + 0.18 * sev, v: 0.7 * Math.pow(sev, 0.7), f: 1100, f1: 420, q: 0.8 });
      burst(o, { color: 'pink', t, a: 0.001, d: 0.06, v: 0.5 * sev, f: 3200, q: 1.4 });
      if (!crowded) for (let i = 0; i < 3; i++) tone(o, { type: 'square', f: rnd(420, 1500), t: t + rnd(0, 0.03), a: 0.001, d: 0.25 + 0.5 * sev, v: 0.07 * sev, lp: 3000 });   // la tôle qui vibre
      if (d.closing > 9 && !crowded) for (let i = 0; i < 6 + Math.floor(sev * 10); i++) tone(o, { type: 'sine', f: rnd(4200, 9000), t: t + rnd(0.04, 0.6), a: 0.001, d: 0.02, v: rnd(0.03, 0.07) });   // le verre
      if (d.closing > 5 && reverbOn()) send(o, 0.35);
      if (d.ours && sev > 0.3 && H) { tgt(H.e.g.gain, 0, 0.01); }  // le moteur hoquette
    },
    pedhit(d) {
      const t = ctx.currentTime + 0.005, p = near2(d.x, 0.8, d.z), o = panAt(BUS.peds.g, p[0], p[1], p[2], 'hit', 2);
      tone(o, { type: 'sine', f: 130, f1: 50, t, a: 0.002, d: 0.2, v: 0.8 }); burst(o, { color: 'pink', t, a: 0.002, d: 0.12, v: 0.45, f: 520, q: 0.7 });
      EV.shout({ x: d.x, z: d.z, kid: false, t: t + 0.04, sev: 1 });
    },
    shout(d) {                                                     // un cri : voyelle « a » qui monte, vibrato, souffle
      const now = ctx.currentTime, t = d.t || now + 0.005, kid = !!d.kid, f0 = kid ? rnd(420, 560) : rnd(150, 300), sev = d.sev || 0.7, p = near2(d.x, 1.4, d.z), dur = kid ? 0.55 : 0.7;
      while (shoutEnds.length && shoutEnds[0] < now) shoutEnds.shift();
      if (shoutEnds.length >= (ECO.level ? 3 : 6) && sev < 1) return;                // une foule qui hurle : au-delà de 6 cris à la fois on ne les distingue plus (le coup du piéton passe toujours)
      shoutEnds.push(t + dur + 0.05); shoutEnds.sort((a, b) => a - b);
      const o = panAt(BUS.peds.g, p[0], p[1], p[2], 'ped', 2, shoutEnds.length > 3);
      const s = mk.osc('sawtooth', f0, false), vib = mk.osc('sine', 6.2, false), vg = mk.gain(f0 * 0.03), g = mk.gain(0), f1 = mk.bq('bandpass', 800, 5), f2 = mk.bq('bandpass', 1250, 7), mx = mk.gain(1);
      vib.connect(vg); vg.connect(s.frequency); s.frequency.setValueAtTime(f0, t); s.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur * 0.35); s.frequency.linearRampToValueAtTime(f0 * 1.25, t + dur);
      s.connect(f1); s.connect(f2); f1.connect(mx); f2.connect(mx); mx.connect(g); g.connect(o);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * sev, t + 0.05); g.gain.setValueAtTime(0.5 * sev, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.start(t); vib.start(t); s.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); s.onended = () => dc(g);
    },
    pedflee(d) { EV.shout({ x: d.x, z: d.z, kid: d.kid, sev: 0.55, t: ctx.currentTime + (d.delay || 0.05) }); },
    honk(d) {                                                      // un klaxon de la circulation : une, deux ou trois fois
      const t = ctx.currentTime + 0.01, p = d.x === undefined ? null : [d.x, 1, d.z], big = d.big, n = d.n || 1, o = p ? panAt(BUS.traffic.g, p[0], p[1], p[2], 'honk', 2.5) : BUS.traffic.g;
      for (let i = 0; i < n; i++) { const t0 = t + i * (0.34 + rnd(0, 0.06)), du = d.long ? 0.7 : 0.22 + rnd(0, 0.08); for (const f of big ? [172, 218] : [d.f || rnd(380, 450), (d.f || 400) * 1.33 + rnd(-10, 10)]) tone(o, { type: 'sawtooth', f, t: t0, a: 0.012, d: du, v: 0.09, lp: big ? 1300 : 2300 }); }
    },
    ignite(d) {                                                    // contact : démarreur et prise du moteur, ou montée d'un moteur électrique
      const t = ctx.currentTime + 0.02, dst = BUS.vehicle.g, ev = d.ev;
      if (ev) { tone(dst, { type: 'sine', f: 180, f1: 760, t, a: 0.05, d: 0.5, v: 0.12 }); tone(dst, { type: 'sine', f: 90, f1: 380, t, a: 0.05, d: 0.5, v: 0.1 }); }
      else { tone(dst, { type: 'sawtooth', f: 62, f1: 95, t, a: 0.06, d: 0.42, v: 0.09, lp: 700 }); for (let i = 0; i < 6; i++) burst(dst, { t: t + i * 0.07, a: 0.002, d: 0.04, v: 0.09, f: 240, q: 1.5 }); tone(dst, { type: 'sine', f: 55, f1: 35, t: t + 0.4, a: 0.01, d: 0.22, v: 0.3 }); }
    },
    eject(d) {                                                     // le pilote éjecté : un choc sourd, un souffle
      const t = ctx.currentTime + 0.01, p = near2(d.x, 0.8, d.z), o = panAt(BUS.vehicle.g, p[0], p[1], p[2], 'hit', 2);
      burst(o, { color: 'pink', t, a: 0.01, d: 0.3, v: 0.22, f: 1500, f1: 400, q: 0.6 }); tone(o, { type: 'sine', f: 100, f1: 42, t: t + 0.55, a: 0.002, d: 0.2, v: 0.55 }); burst(o, { color: 'pink', t: t + 0.55, a: 0.002, d: 0.12, v: 0.3, f: 600 });
    },
    thunder(d) {                                                   // d.delay : la distance de l'éclair
      const t = ctx.currentTime + (d.delay || 0), far = d.far === undefined ? 0.5 : d.far, dst = BUS.city.g;
      if (far < 0.4) burst(dst, { color: 'white', t, a: 0.002, d: 0.18, v: 0.5, f: 2400, f1: 900, q: 0.6 });
      const g = burst(dst, { color: 'brown', t: t + 0.05 + far * 0.3, a: 0.25 + 0.6 * far, d: 1.6 + 2.2 * far, v: 0.9 - 0.3 * far, ft: 'lowpass', f: 420, f1: 55, q: 0.7 });
      if (reverbOn()) send(g, 0.4);
    },
  };
  A.event = (name, d = {}) => { if (!ctx || !A.ready) return; const f = EV[name]; if (f) f(d); musicEvent(name, d); };

  /* ───────── voix localisées : circulation, sirènes, boutiques, conversations ─────────
     Un budget de voix (réglage « Voix 3D », 12 par défaut) : à chaque 0,2 s, toutes les sources candidates sont classées par un score
     (intensité / distance) ; seules les meilleures jouent, chacune sur un panoramique 3D (HRTF, ou stéréo simple). Une voix garde sa source
     tant qu'elle reste dans le classement, pour que rien ne saute. */
  const CARV = [
    { cyl: 2, idle: 780, max: 5800, span: 7, gears: 6, gain: 0.8, lp: 2400, road: 1 },                   // berline
    { cyl: 2, idle: 900, max: 6800, span: 6, gears: 5, gain: 0.7, lp: 2800, road: 0.9 },                 // citadine
    { cyl: 3, idle: 700, max: 5200, span: 7.5, gears: 6, gain: 0.9, lp: 2000, road: 1.1 },               // SUV
    { cyl: 2, idle: 700, max: 3800, span: 6.5, gears: 5, gain: 1.0, lp: 1500, road: 1.1 },               // utilitaire
    { cyl: 2, idle: 800, max: 5800, span: 7, gears: 6, gain: 0.8, lp: 2400, road: 1 },                   // taxi
    { cyl: 3, idle: 600, max: 2500, span: 8.5, gears: 6, gain: 1.15, lp: 1200, road: 1.3 },              // bus
    { cyl: 3, idle: 800, max: 6600, span: 8, gears: 6, gain: 0.95, lp: 3000, road: 1 },                  // police
    { cyl: 3, idle: 600, max: 2500, span: 9, gears: 6, gain: 1.2, lp: 1200, road: 1.3 },                 // pompiers
    { cyl: 2, idle: 700, max: 4000, span: 7, gears: 5, gain: 1.0, lp: 1500, road: 1.1 },                 // ambulance
  ];
  const SHOPT = {                                                  // les commerces du plan (états 1 à 8 : café, épicerie de nuit, vêtements, électronique, pharmacie, ramen, laverie, librairie)
    1: { mur: 0.5, clink: 1, hiss: 1 }, 2: { mur: 0.1, hum: 0.35, beep: 1, chime: 1 }, 3: { mur: 0.15, pad: 0.7 }, 4: { mur: 0.08, hum: 0.12, bleep: 1 },
    5: { mur: 0.05, hum: 0.3, chime: 0.6 }, 6: { mur: 0.5, sizzle: 1, clink: 0.6 }, 7: { hum: 0.08, drum: 1 }, 8: { mur: 0.05, page: 1 },
    11: { mur: 0.6, clink: 1, pad: 0.4 }, 12: { mur: 0.6, beat: 1, clink: 0.5 }, 14: { hum: 0.1, boom: 1 }, 15: { mur: 0.1, applause: 1 },
  };
  const VOW = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840], [660, 1720]];
  const POOLS = { eng: [], sir: [], shop: [], talk: [] };
  const ALLV = [];
  const POOLBUS = { eng: 'traffic', sir: 'traffic', shop: 'city', talk: 'peds' };
  function mkVoice(pool, kind) {
    const inn = mk.gain(0), pan = ctx.createPanner(); setPanner(pan, kind); inn.connect(pan);
    const v = { pool, in: inn, pan, on: false, id: null, off: 0, src: null, kind };
    ALLV.push(v); POOLS[pool].push(v); return v;
  }
  function voiceOn(v, id) {
    if (!v.on) { v.pan.connect(BUS[POOLBUS[v.pool]].g); v.on = true; v.off = 0; v.in.gain.cancelScheduledValues(ctx.currentTime); v.in.gain.value = 0; tgt(v.in.gain, 1, 0.12); }
    v.id = id; v.fresh = true;
  }
  function voiceOff(v) { if (!v.on) return; tgt(v.in.gain, 0, 0.06); v.on = false; v.id = null; v.src = null; v.off = ctx.currentTime + 0.5; }
  function initTraffic() {
    for (let i = 0; i < 12; i++) {                                 // moteurs des autres véhicules
      const v = mkVoice('eng', 'engine');
      v.o1 = mk.osc('sawtooth', 60); v.o2 = mk.osc('square', 120); v.g2 = mk.gain(0.35); v.lp = mk.bq('lowpass', 900, 0.9); v.eg = mk.gain(0);
      v.o1.connect(v.lp); v.o2.connect(v.g2); v.g2.connect(v.lp); v.lp.connect(v.eg); v.eg.connect(v.in);
      v.rb = mk.bq('bandpass', 900, 0.7); v.rg = mk.gain(0); noiseSrc('pink', v.rb); v.rb.connect(v.rg); v.roadOn = false;      // le bruit de roulage ne se branche qu'à l'arrivée d'un véhicule en mouvement (voir driveVoice)
    }
    for (let i = 0; i < 3; i++) {                                  // sirènes
      const v = mkVoice('sir', 'siren');
      v.o1 = mk.osc('square', 800); v.o2 = mk.osc('sawtooth', 1200); v.g2 = mk.gain(0.25); v.bp = mk.bq('bandpass', 1500, 0.55); v.lp = mk.bq('lowpass', 3600, 0.7); v.sg = mk.gain(0.5);
      v.o1.connect(v.bp); v.o2.connect(v.g2); v.g2.connect(v.bp); v.bp.connect(v.lp); v.lp.connect(v.sg); v.sg.connect(v.in);
      v.hn = mk.osc('sawtooth', 172); v.hg = mk.gain(0); v.hn.connect(v.hg); v.hg.connect(v.lp);                // le klaxon à air des pompiers
    }
    for (let i = 0; i < 4; i++) {                                  // boutiques
      const v = mkVoice('shop', 'shop');
      v.lp = mk.bq('lowpass', 2600, 0.6); v.lp.connect(v.in);       // à travers la vitrine
      v.mb = mk.bq('bandpass', 700, 0.6); v.am = mk.gain(0.6); v.mg = mk.gain(0); noiseSrc('pink', v.mb); v.mb.connect(v.am); v.am.connect(v.mg);
      v.lfo = mk.osc('sine', 3.7); v.lfoG = mk.gain(0.35); v.lfo.connect(v.lfoG); v.lfoG.connect(v.am.gain);
      v.hum = mk.osc('sawtooth', 100); v.hf = mk.bq('lowpass', 420, 0.8); v.hg = mk.gain(0); v.hum.connect(v.hf); v.hf.connect(v.hg);
      v.neon = mk.osc('sawtooth', 100.3); v.nf = mk.bq('bandpass', 340, 3); v.ng = mk.gain(0); v.neon.connect(v.nf); v.nf.connect(v.ng);   // le néon de l'enseigne (branché à la fin du bloc)
      v.pads = [mk.osc('sine', 261), mk.osc('sine', 329), mk.osc('sine', 392)]; v.pg = mk.gain(0); for (const o of v.pads) o.connect(v.pg);
      v.sz = mk.bq('highpass', 4200, 0.5); v.szg = mk.gain(0); noiseSrc('white', v.sz); v.sz.connect(v.szg);
      v.dr = mk.bq('bandpass', 95, 2); v.drg = mk.gain(0); noiseSrc('brown', v.dr); v.dr.connect(v.drg); v.drl = mk.osc('sine', 1.9); v.drlG = mk.gain(0); v.drl.connect(v.drlG); v.drlG.connect(v.drg.gain);
      v.bl = mk.bq('lowpass', 170, 0.8); v.bl.connect(v.lp);        // la musique du bar : on n'entend que les basses
      // les circuits d'un commerce ne sont branchés à la sortie que si son type les emploie (shopChains) : une source reliée à rien n'est pas calculée
      v.ch = { mur: v.mg, hum: v.hg, pad: v.pg, sizzle: v.szg, drum: v.drg }; v.chOn = {}; v.ng.connect(v.lp);
    }
    for (let i = 0; i < 4; i++) {                                  // conversations
      const v = mkVoice('talk', 'ped');
      v.s = mk.osc('sawtooth', 130); v.f1 = mk.bq('bandpass', 700, 6); v.f2 = mk.bq('bandpass', 1200, 8); v.eg = mk.gain(0); v.mx = mk.gain(1); v.br = mk.gain(0.25);
      v.s.connect(v.f1); v.s.connect(v.f2); v.f1.connect(v.mx); v.f2.connect(v.mx); v.mx.connect(v.eg); v.eg.connect(v.in);
      v.nz = mk.bq('bandpass', 2600, 1.5); noiseSrc('white', v.nz); v.ng = mk.gain(0); v.nz.connect(v.ng); v.ng.connect(v.in);   // le souffle des consonnes
      v.nextSyl = 0; v.left = 0; v.pausing = true;
    }
  }
  const SHOP_NEEDS = { mur: T => !!T.mur, hum: T => !!T.hum, pad: T => !!T.pad, sizzle: T => !!T.sizzle, drum: T => !!T.drum };
  function shopChains(v, st) {                                     // branche les circuits utiles au type du commerce, débranche les autres
    const T = SHOPT[st] || {};
    for (const k in v.ch) {
      const want = SHOP_NEEDS[k](T);
      if (want && !v.chOn[k]) { v.ch[k].connect(v.lp); v.chOn[k] = true; }
      else if (!want && v.chOn[k]) { try { v.ch[k].disconnect(v.lp); } catch (e) { /* déjà détaché */ } v.chOn[k] = false; }
    }
  }
  const fx = o => o.ref ? o.ref.x + (o.ref.hox || 0) : o.x, fz = o => o.ref ? o.ref.z + (o.ref.hoz || 0) : o.z;

  let asgT = 0, shopT = 0, shopList = [], A_cars30 = 0, A_peds30 = 0;
  function gatherShops(S) {
    const c = S.cam, out = [];
    if (!S.chunks) return out;
    for (const ch of S.chunks.values()) {
      const L = ch.layout; if (!L || !L.dN) continue;
      for (let k = 0; k < L.dN; k++) {
        const st = L.dSt[k]; if (!SHOPT[st]) continue;
        const dx = L.dX[k] - c.x, dz = L.dZ[k] - c.z, d2 = dx * dx + dz * dz; if (d2 > 2025) continue;
        if (S.doorOpen && !S.doorOpen(st)) continue;
        out.push({ id: Math.round(L.dX[k] * 2) + ':' + Math.round(L.dZ[k] * 2), x: L.dX[k], y: 1.4, z: L.dZ[k], st, d: Math.sqrt(d2) });
      }
    }
    return out;
  }
  function assign(S) {
    const c = S.cam, cand = [];
    A_cars30 = 0;
    for (const car of S.cars || []) {
      if (!car.live || car.dying || car.fade < 0.2 || car.id === S.followId) continue;
      const d = Math.hypot(car.x - c.x, car.z - c.z);
      if (d < 30) A_cars30++;
      if (car.ty >= 6 && car.ty <= 8 && car.resp && d < 320) cand.push({ pool: 'sir', id: 's' + car.id, src: car, score: 2.4 / (1 + d / 70) });
      if (d > 120 || car.crashed) continue;
      const P = CARV[car.ty] || CARV[0];
      cand.push({ pool: 'eng', id: 'c' + car.id, src: car, score: P.gain * (0.3 + 0.7 * Math.min(1, Math.abs(car.v) / 12)) / (1 + d / 9) });
    }
    if ((shopT -= 0.2) <= 0) { shopT = 0.6; shopList = gatherShops(S); }
    for (const s of shopList) { const d = Math.hypot(s.x - c.x, s.z - c.z); cand.push({ pool: 'shop', id: 'sh' + s.id, src: s, score: 0.55 / (1 + d / 6) }); }
    A_peds30 = 0;
    for (const p of S.peds || []) {
      const d = Math.hypot(fx(p) - c.x, fz(p) - c.z); if (d < 30) A_peds30++;
      const key = p.ref ? 'w' + p.ref.id : p.key;
      if (!S.muets && d < 20 && hash01(key + 'talk') < 0.42) cand.push({ pool: 'talk', id: 't' + key, src: p, score: 0.34 / (1 + d / 4), key });
    }
    cand.sort((a, b) => b.score - a.score);
    const budget = Math.max(2, Math.min(cfg.voices | 0, ECO_VOICES[ECO.level])), chosen = [], cnt = {};
    for (const k of cand) { if (chosen.length >= budget) break; cnt[k.pool] = (cnt[k.pool] || 0) + 1; if (cnt[k.pool] > POOLS[k.pool].length) continue; chosen.push(k); }
    const want = new Set(chosen.map(k => k.pool + k.id));
    for (const v of ALLV) if (v.on && !want.has(v.pool + v.id)) voiceOff(v);
    for (const k of chosen) {
      const pool = POOLS[k.pool]; let v = pool.find(x => x.on && x.id === k.id);
      if (!v) { v = pool.find(x => !x.on); if (!v) continue; voiceOn(v, k.id); }
      v.src = k.src; v.key = k.key;
      if (v.pool === 'shop' && v.fresh) shopChains(v, k.src.st);
    }
  }
  const dop = (src, vx, vz, x, y, z) => {                          // Doppler : le décalage de hauteur d'une source qui s'approche ou s'éloigne
    if (!cfg.doppler) return 1;
    const c = A.cam, rx = x - c.x, ry = y - c.y, rz = z - c.z, d = Math.hypot(rx, ry, rz) || 1;
    const vr = ((vx - A.lv[0]) * rx + (0 - A.lv[1]) * ry + (vz - A.lv[2]) * rz) / d;
    return 1 / (1 + clamp(vr, -55, 55) / 343);
  };
  function driveVoice(v, dt, S) {
    const t = ctx.currentTime, s = v.src; if (!s) return;
    if (v.pool === 'eng') {
      const P = CARV[s.ty] || CARV[0], vv = Math.abs(s.v), g = Math.min(P.gears - 1, Math.floor(vv / P.span)), within = clamp((vv - g * P.span) / P.span, 0, 1.1);
      const rpmN = vv < 0.4 ? 0.04 : 0.16 + 0.72 * within, f = (P.idle + rpmN * (P.max - P.idle)) / 60 * P.cyl;
      const dp = dop(s, s.hx * s.v, s.hz * s.v, s.x, 0.7, s.z), load = s.acc > 0.4 ? 1 : s.acc > -0.3 ? 0.42 : 0.14;
      tgt(v.o1.frequency, f * dp, 0.05); tgt(v.o2.frequency, f * 2 * dp, 0.05);
      tgt(v.lp.frequency, 260 + P.lp * (0.2 + 0.8 * load) * (0.35 + 0.65 * rpmN), 0.08);
      tgt(v.eg.gain, P.gain * 0.5 * (0.2 + 0.8 * load) * clamp(s.fade, 0, 1), 0.08);
      const rolling = vv > 1.2 || (v.roadOn && vv > 0.6);            // bruit de roulage : branché en mouvement, débranché à l'arrêt (son niveau y est déjà inaudible)
      if (rolling && !v.roadOn) { v.rg.connect(v.in); v.roadOn = true; } else if (!rolling && v.roadOn) { try { v.rg.disconnect(v.in); } catch (e) { /* déjà détaché */ } v.roadOn = false; }
      tgt(v.rg.gain, 0.34 * P.road * Math.pow(clamp(vv / 25, 0, 1), 1.2) * (1 + 0.4 * (S.rain || 0)), 0.1); tgt(v.rb.frequency, 420 + 1000 * clamp(vv / 25, 0, 1), 0.12);
      posP(v.pan, s.x, 0.7, s.z);
      // klaxons : les véhicules arrêtés devant un obstacle, paniqués ou accidentés s'énervent
      if (s.hold > 0 || s.panic || s.crashed || (s.v < 0.3 && s.stopT > 6)) {
        v.hk = (v.hk === undefined ? rnd(0.5, 3) : v.hk) - dt;
        if (v.hk <= 0) { v.hk = rnd(2.5, 8); EV.honk({ x: s.x, z: s.z, big: s.ty === 5 || s.ty === 7, n: pick([1, 1, 2, 3]), f: rnd(380, 460) }); }
      }
    } else if (v.pool === 'sir') {
      const ty = s.ty, dp = dop(s, s.hx * s.v, s.hz * s.v, s.x, 1.5, s.z); let f;
      if (ty === 6) f = 640 + 880 * ((t * 3.4) % 1);                                         // police : yelp
      else if (ty === 8) f = Math.floor(t * 1.7) % 2 ? 960 : 720;                            // ambulance : deux tons
      else f = 420 + 560 * (0.5 + 0.5 * Math.sin(t * 1.8));                                  // pompiers : hurlement lent
      tgt(v.o1.frequency, f * dp, 0.012); tgt(v.o2.frequency, f * dp * 1.5, 0.012); tgt(v.bp.frequency, f * dp * 1.15, 0.02);
      const horn = ty === 7 && Math.floor(t / 5) % 3 === 0 && (t % 5) < 1.2;
      tgt(v.hg.gain, horn ? 0.4 : 0, 0.02); tgt(v.hn.frequency, 172 * dp, 0.05);
      posP(v.pan, s.x, 2.2, s.z);
    } else if (v.pool === 'shop') {
      const T = SHOPT[s.st] || {}, night = S.night === undefined ? 1 : S.night;
      if (v.fresh) { v.t1 = t + rnd(0.2, 1.5); v.t2 = t + rnd(1, 4); v.t3 = t + rnd(2, 8); v.tb = t + 0.1; v.fresh = false; v.padT = 0; }
      tgt(v.mg.gain, (T.mur || 0) * 0.42, 0.3); tgt(v.mb.frequency, 520 + 300 * hash01(v.id), 0.3);
      tgt(v.hg.gain, (T.hum || 0) * 0.35, 0.3); tgt(v.hum.frequency, 100, 0.3);
      tgt(v.ng.gain, 0.045 * (0.35 + 0.65 * night), 0.3);                                   // le néon bourdonne surtout la nuit
      tgt(v.szg.gain, (T.sizzle || 0) * 0.06, 0.3); tgt(v.drg.gain, (T.drum || 0) * 0.3, 0.3); tgt(v.drlG.gain, (T.drum || 0) * 0.28, 0.3); tgt(v.drl.frequency, 1.8, 0.3);
      tgt(v.pg.gain, (T.pad || 0) * 0.05, 0.5);
      if (T.pad && t > v.padT) { v.padT = t + 4; const ch = pick([[261, 329, 392], [220, 277, 330], [233, 294, 349], [196, 247, 294]]); v.pads.forEach((o, i) => tgt(o.frequency, ch[i] * (hash01(v.id) < 0.5 ? 1 : 0.5), 0.6)); }
      // des bruits d'activité, au hasard, par commerce
      if (T.clink && t > v.t1) { v.t1 = t + rnd(0.7, 2.6) / T.clink; const f = rnd(2900, 5200); tone(v.lp, { type: 'sine', f, t, a: 0.001, d: 0.12, v: 0.045 }); tone(v.lp, { type: 'sine', f: f * 1.5, t, a: 0.001, d: 0.07, v: 0.02 }); }
      if (T.hiss && t > v.t2) { v.t2 = t + rnd(9, 18); burst(v.lp, { t, a: 0.05, d: 1.4, v: 0.08, f: 5200, f1: 3000, q: 0.7 }); }
      if (T.bleep && t > v.t1) { v.t1 = t + rnd(0.25, 1.1); tone(v.lp, { type: 'square', f: pick([880, 1175, 1320, 1760, 2093]), t, a: 0.002, d: 0.06, v: 0.035, lp: 4000 }); }
      if (T.beep && t > v.t3) { v.t3 = t + rnd(4, 9); tone(v.lp, { type: 'square', f: 2100, t, a: 0.001, d: 0.08, v: 0.04, lp: 3600 }); }
      if (T.chime && t > v.t2) { v.t2 = t + rnd(10, 26); tone(v.lp, { type: 'sine', f: 1318, t, a: 0.004, d: 0.7, v: 0.07 }); tone(v.lp, { type: 'sine', f: 1046, t: t + 0.18, a: 0.004, d: 0.9, v: 0.07 }); }
      if (T.page && t > v.t1) { v.t1 = t + rnd(4, 10); burst(v.lp, { color: 'pink', t, a: 0.03, d: 0.18, v: 0.05, f: 3200, q: 0.8 }); }
      if (T.boom && t > v.t1) { v.t1 = t + rnd(5, 12); burst(v.lp, { color: 'brown', t, a: 0.02, d: 0.9, v: 0.35, ft: 'lowpass', f: 150, f1: 50 }); }
      if (T.applause && t > v.t3) { v.t3 = t + rnd(18, 34); burst(v.lp, { color: 'pink', t, a: 0.6, d: 2.8, v: 0.1, f: 1900, q: 0.5 }); }
      if (T.sizzle && t > v.t3) { v.t3 = t + rnd(0.04, 0.2); burst(v.lp, { t, a: 0.001, d: 0.02, v: 0.05, f: rnd(3000, 7000), q: 2 }); }
      if (T.beat) {                                                                           // un bar : un kick et une basse, étouffés par les murs
        while (v.tb < t + 0.2) { const b = 60 / 122, k = Math.round((v.tb - t) / b * 2) | 0; tone(v.bl, { type: 'sine', f: 120, f1: 44, t: Math.max(v.tb, t), a: 0.002, d: 0.16, v: 0.6 }); tone(v.bl, { type: 'sine', f: 55, t: Math.max(v.tb, t) + b / 2, a: 0.01, d: b * 0.4, v: 0.3 }); v.tb += b; }
      }
      posP(v.pan, s.x, s.y, s.z);
    } else if (v.pool === 'talk') {
      const p = s, kid = p.ht < 0.85, fem = hash01(v.key + 'g') < 0.5, base = kid ? 330 : fem ? 205 : 118;
      if (v.fresh) { v.nextSyl = t + rnd(0, 1.5); v.left = 0; v.pausing = true; v.fresh = false; v.f0 = base * rnd(0.9, 1.12); }
      if (t >= v.nextSyl) {
        if (v.left <= 0) {
          if (!v.pausing) { v.pausing = true; v.nextSyl = t + rnd(1.2, 4.5); }
          else { v.pausing = false; v.left = 3 + Math.floor(rnd(0, 8)); v.f0 = base * rnd(0.9, 1.12); }
        }
        if (!v.pausing && v.left > 0) {
          const vw = pick(VOW), du = rnd(0.1, 0.21), k = kid ? 1.22 : fem ? 1.1 : 1;
          v.s.frequency.setValueAtTime(v.f0 * rnd(0.88, 1.22), t); v.f1.frequency.setValueAtTime(vw[0] * k, t); v.f2.frequency.setValueAtTime(vw[1] * k, t);
          env(v.eg.gain, t, 0.025, 0.4, du); env(v.ng.gain, t, 0.004, 0.05, 0.03); v.left--; v.nextSyl = t + du * rnd(1.05, 1.45);
        }
      }
      posP(v.pan, fx(p), (p.ht || 1.7) * 0.9, fz(p));
    }
  }
  function spatial(dt, S) {
    if ((asgT -= dt) <= 0) { asgT = 0.2; assign(S); }
    const t = ctx.currentTime;
    for (const v of ALLV) {
      if (v.on) driveVoice(v, dt, S);
      else if (v.off && t > v.off) { dc(v.pan); v.off = 0; }
    }
    for (const v of ALLV) if (v.pan && v.pan.panningModel !== (hrtfOn() ? 'HRTF' : 'equalpower')) v.pan.panningModel = hrtfOn() ? 'HRTF' : 'equalpower';
  }

  /* ───────── la ville : fond sonore, météo, tonnerre ───────── */
  let CT = null, rainA = 0, windA = 0, strikesPrev = -1, thunderT = 8;
  function initCity() {
    const C = CT = {};
    C.b1 = mk.bq('lowpass', 150, 0.6); C.g1 = mk.gain(0); noiseSrc('brown', C.b1); C.b1.connect(C.g1); C.g1.connect(BUS.city.g);                 // grondement grave
    C.b2 = mk.bq('bandpass', 650, 0.5); C.g2 = mk.gain(0); noiseSrc('pink', C.b2); C.b2.connect(C.g2); C.g2.connect(BUS.city.g);                  // circulation lointaine
    C.hu = mk.osc('sawtooth', 50); C.hf = mk.bq('lowpass', 210, 0.9); C.hg = mk.gain(0); C.hu.connect(C.hf); C.hf.connect(C.hg); C.hg.connect(BUS.city.g);   // transformateurs
    C.wb = mk.bq('bandpass', 500, 0.8); C.wg = mk.gain(0); noiseSrc('pink', C.wb); C.wb.connect(C.wg); C.wg.connect(BUS.city.g);                   // vent
    C.wl = mk.osc('sine', 0.11); C.wlg = mk.gain(260); C.wl.connect(C.wlg); C.wlg.connect(C.wb.frequency);
    C.wm = mk.osc('sine', 0.17); C.wmg = mk.gain(0); C.wm.connect(C.wmg); C.wmg.connect(C.wg.gain);
    C.hw = mk.bq('bandpass', 760, 9); C.hwg = mk.gain(0); noiseSrc('white', C.hw); C.hw.connect(C.hwg); C.hwg.connect(BUS.city.g);                // sifflement du blizzard
    C.hl = mk.osc('sine', 0.23); C.hlg = mk.gain(220); C.hl.connect(C.hlg); C.hlg.connect(C.hw.frequency);
    C.r1 = mk.bq('highpass', 1900, 0.5); C.rg1 = mk.gain(0); noiseSrc('white', C.r1); C.r1.connect(C.rg1); C.rg1.connect(BUS.city.g);              // pluie : crépitement
    C.r2 = mk.bq('bandpass', 750, 0.5); C.rg2 = mk.gain(0); noiseSrc('pink', C.r2); C.r2.connect(C.rg2); C.rg2.connect(BUS.city.g);                // pluie : nappe
    C.nz = mk.osc('sawtooth', 100.2); C.nf = mk.bq('bandpass', 330, 3); C.ng = mk.gain(0); C.nz.connect(C.nf); C.nf.connect(C.ng); C.ng.connect(BUS.city.g);   // les enseignes, partout
    C.nt = 0;
  }
  const WX_RAIN = { sec: 0, pluie: 0.55, orage: 0.95, neige: 0, blizzard: 0 }, WX_WIND = { sec: 0, pluie: 0.1, orage: 0.45, neige: 0.05, blizzard: 0.85 }, WX_SNOW = { neige: 0.5, blizzard: 1 };
  const WIND_LV = { calme: 0.12, brise: 0.4, tempete: 0.85 };
  function cityBed(dt, S) {
    const C = CT, wx = S.weather || 'sec', night = S.night === undefined ? 1 : S.night;
    rainA += ((WX_RAIN[wx] || 0) - rainA) * (1 - Math.exp(-dt / 2.5)); A.rain = rainA;
    const wT = clamp((WIND_LV[S.wind] || 0.12) + (WX_WIND[wx] || 0), 0, 1); windA += (wT - windA) * (1 - Math.exp(-dt / 2.5));
    const dens = clamp((S.density === undefined ? 60 : S.density) / 100, 0, 1), cars = sstep(0, 14, A_cars30);
    tgt(C.g1.gain, 0.2 + 0.1 * dens, 0.5); tgt(C.g2.gain, 0.26 * cars * (0.5 + 0.5 * dens) + 0.03, 0.5);
    tgt(C.hg.gain, 0.025 * (0.4 + 0.6 * night), 0.5); tgt(C.ng.gain, 0.02 * (0.3 + 0.7 * night), 0.5);
    tgt(C.wg.gain, 0.3 * windA * windA + 0.015, 0.4); tgt(C.wmg.gain, 0.1 * windA, 0.4); tgt(C.hwg.gain, 0.2 * sstep(0.6, 1, windA) * (wx === 'blizzard' ? 1 : 0.3), 0.6);
    tgt(C.rg1.gain, 0.2 * rainA, 0.4); tgt(C.rg2.gain, 0.28 * rainA, 0.4);
    // les éclairs de la ville donnent le tonnerre, avec le retard de leur distance ; sans eux, un tirage au hasard sous l'orage
    const st = S.strikes;
    if (st !== undefined) { if (strikesPrev >= 0 && st > strikesPrev) A.event('thunder', { delay: rnd(0.15, 2.4), far: rnd(0.15, 0.85) }); strikesPrev = st; }
    else if (wx === 'orage' && (thunderT -= dt) <= 0) { thunderT = rnd(7, 22); A.event('thunder', { delay: rnd(0.1, 1.8), far: rnd(0.2, 0.9) }); }
    // la neige étouffe tout
    A.snow += ((WX_SNOW[wx] || 0) - A.snow) * (1 - Math.exp(-dt / 3));
  }
  A.snow = 0; A.rain = 0;

  /* ───────── la foule, les cris des passants en panique ───────── */
  let CR = null, panicT = 0, shoutT = 0;
  function initPeds() {
    const C = CR = {};
    C.a = mk.bq('bandpass', 520, 0.8); C.ag = mk.gain(0); noiseSrc('pink', C.a); C.a.connect(C.ag);
    C.b = mk.bq('bandpass', 1500, 1.1); C.bg = mk.gain(0); noiseSrc('pink', C.b); C.b.connect(C.bg);
    C.m = mk.gain(1); C.ag.connect(C.m); C.bg.connect(C.m); C.m.connect(BUS.peds.g);
    C.l1 = mk.osc('sine', 0.37); C.l1g = mk.gain(0.0); C.l1.connect(C.l1g); C.l1g.connect(C.ag.gain);
    C.l2 = mk.osc('sine', 0.23); C.l2g = mk.gain(0.0); C.l2.connect(C.l2g); C.l2g.connect(C.bg.gain);
  }
  function crowd(dt, S) {
    const C = CR, n = S.muets ? 0 : sstep(0, 26, A_peds30), pan = clamp(panicT / 10, 0, 1), rain = A.rain;
    const lvl = (0.32 * n + 0.1 * pan) * (1 - 0.45 * rain) * (0.75 + 0.25 * (S.night === undefined ? 1 : 1 - S.night * 0.5));
    tgt(C.ag.gain, lvl * 0.75, 0.4); tgt(C.bg.gain, lvl * 0.5, 0.4); tgt(C.l1g.gain, lvl * 0.3, 0.4); tgt(C.l2g.gain, lvl * 0.2, 0.4);
    tgt(C.b.frequency, 1300 + 700 * pan, 0.4);
    panicT = Math.max(0, panicT - dt);
    if (panicT > 0 && S.peds && S.peds.length && (shoutT -= dt) <= 0) {                // la panique : des cris au hasard autour de l'accident
      shoutT = rnd(0.3, 1.0) * (1.6 - pan);
      const p = pick(S.peds); EV.shout({ x: fx(p), z: fz(p), kid: p.ht < 0.85, sev: 0.4 + 0.4 * pan });
    }
  }

  /* ───────── musique adaptative : synthwave composée en temps réel ─────────
     Un séquenceur à double horloge (un minuteur qui prépare les notes 0,14 s à l'avance sur l'horloge audio, donc sans dérive) joue la
     grille de doubles-croches. La tension (0 à 1, lissée) ouvre les couches aux limites de mesure : nappe → basse → arpège → kick →
     charleston → caisse claire → mélodie ; le tempo monte de 92 à 122 bpm, par paliers de 4 à chaque mesure. Les événements (choc, piéton,
     freinage violent, frôlement, vitesse franchie) sont mis en file et jouent à la prochaine double-croche ou au prochain temps : ils tombent
     toujours sur la grille. Un choc grave coupe le groupe de nappes (sidechain), joue un cluster dissonant et ouvre une « cassure » de deux
     mesures : plus de batterie ni d'arpège, une basse tenue, un cœur qui bat ; puis la musique repart sur un crash. */
  const PROG_A = [{ r: 33, c: [57, 60, 64], n: 'Am' }, { r: 29, c: [57, 60, 65], n: 'F' }, { r: 36, c: [55, 60, 64], n: 'C' }, { r: 31, c: [55, 59, 62], n: 'G' }];
  const PROG_B = [{ r: 33, c: [57, 60, 64], n: 'Am' }, { r: 29, c: [57, 60, 65], n: 'F' }, { r: 31, c: [55, 59, 62], n: 'G' }, { r: 28, c: [56, 59, 64], n: 'E' }];
  const BREAK_CH = { r: 35, c: [59, 62, 65, 68], n: 'B°7' };
  const BASS8 = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
  const HAT16 = [0.9, 0.35, 0.6, 0.35, 0.8, 0.35, 0.6, 0.4, 0.9, 0.35, 0.6, 0.35, 0.8, 0.4, 0.65, 0.5];
  const ARP_LO = [0, -1, 2, -1, 1, -1, 2, -1, 0, -1, 2, -1, 1, -1, 3, -1];
  const ARP_HI = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 4, 3, 2, 4, 5];
  const LEAD = [                                                   // [pas, degré de la gamme de la mineur, durée en pas], une phrase par accord
    [[0, 0, 3], [4, 2, 2], [6, 4, 2], [8, 2, 4], [12, 1, 3]],
    [[0, 3, 3], [4, 5, 2], [6, 3, 2], [8, 2, 4], [12, 0, 3]],
    [[0, 4, 3], [4, 2, 2], [6, 0, 2], [8, 2, 4], [12, 4, 3]],
    [[0, 1, 3], [4, 3, 2], [6, 4, 2], [8, 6, 4], [12, 4, 3]]];
  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  const M = { bpm: 94, step: 0, bar: -1, nextT: 0, T: 0.12, Tinc: 0, Tbar: 0.12, brk: 0, bigT: -9, inBreak: false, reentry: false, level: 0, queue: [], cur: PROG_A[0], n: null, on: false, speedLv: 0, bpPrev: 0, nearT: 0 };
  function initMusic() {
    const n = M.n = {};
    n.out = mk.gain(0.86); n.out.connect(BUS.music.g);                  // la musique s'étoffe avec la tension : +3 dB entre calme et poursuite
    n.duck = mk.gain(1); n.duck.connect(n.out);
    n.pad = mk.gain(1.0); n.arp = mk.gain(1.0); n.lead = mk.gain(0.8); n.bass = mk.gain(0.5); n.drum = mk.gain(0.9);
    n.pad.connect(n.duck); n.arp.connect(n.duck); n.lead.connect(n.duck); n.bass.connect(n.out); n.drum.connect(n.out);
    n.dl = ctx.createDelay(1.5); n.dl.delayTime.value = 0.48; n.fb = mk.gain(0.38); n.dlf = mk.bq('lowpass', 2800, 0.6); n.dlIn = mk.gain(1);
    n.dlIn.connect(n.dl); n.dl.connect(n.dlf); n.dlf.connect(n.fb); n.fb.connect(n.dl); n.dlf.connect(n.duck);
    const dsend = (node, a) => { const g = mk.gain(a); node.connect(g); g.connect(n.dlIn); };
    dsend(n.arp, 0.4); dsend(n.lead, 0.45);
    send(n.pad, 0.32); send(n.arp, 0.16); send(n.drum, 0.14); send(n.lead, 0.3);
    M.nextT = ctx.currentTime + 0.15; M.on = true;
  }
  // une note : oscillateur + filtre + enveloppe (attaque a, chute d vers s, relâchement r)
  function mNote(dst, type, midi, t, dur, vel, o = {}) {
    const f = mtof(midi), os = mk.osc(type, f, false), g = mk.gain(0), lp = mk.bq('lowpass', o.c0 || 1500, o.q || 1), a = o.a === undefined ? 0.004 : o.a, r = o.r === undefined ? 0.06 : o.r;
    if (o.det) os.detune.value = o.det;
    if (o.gl) { os.frequency.setValueAtTime(mtof(o.gl), t); os.frequency.exponentialRampToValueAtTime(f, t + 0.04); }
    if (o.c1) { lp.frequency.setValueAtTime(o.c0 || 1500, t); lp.frequency.exponentialRampToValueAtTime(Math.max(80, o.c1), t + (o.cd || dur)); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + a);
    g.gain.setTargetAtTime(vel * (o.s === undefined ? 0.6 : o.s), t + a, (o.d || 0.06) / 3); g.gain.setTargetAtTime(0.0001, t + dur, r / 3);
    os.connect(lp); let out = g; lp.connect(g);
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    if (o.vib) { const l = mk.osc('sine', 5.4, false), lg = mk.gain(0); l.connect(lg); lg.connect(os.detune); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + 0.25); l.start(t); l.stop(t + dur + r + 0.1); }
    out.connect(dst); os.start(t); os.stop(t + dur + r + 0.12); os.onended = () => dc(out);
  }
  const duck = (t, depth) => { const p = M.n.duck.gain; p.cancelScheduledValues(t); p.setValueAtTime(1 - depth, t); p.linearRampToValueAtTime(1, t + 0.2); };
  const mKick = (t, v) => { tone(M.n.drum, { type: 'sine', f: 165, f1: 42, t, a: 0.002, d: 0.17, v: 0.95 * v }); burst(M.n.drum, { t, a: 0.001, d: 0.02, v: 0.22 * v, f: 3200, q: 1 }); duck(t, (0.3 + 0.3 * M.Tbar) * v); };
  const mSnare = (t, v) => { burst(M.n.drum, { t, a: 0.001, d: 0.17, v: 0.5 * v, f: 1900, q: 0.8 }); tone(M.n.drum, { type: 'triangle', f: 210, f1: 140, t, a: 0.001, d: 0.1, v: 0.3 * v }); for (let i = 0; i < 3; i++) burst(M.n.drum, { t: t + i * 0.011, a: 0.001, d: 0.012, v: 0.18 * v, f: 1500, q: 1.2 }); };
  const mHat = (t, v, open) => burst(M.n.drum, { t, a: 0.001, d: open ? 0.22 : 0.035, v: 0.55 * v, ft: 'highpass', f: 7600, q: 0.6 });
  const mTom = (t, f, v) => { tone(M.n.drum, { type: 'sine', f, f1: f * 0.55, t, a: 0.002, d: 0.26, v: 0.6 * v }); burst(M.n.drum, { color: 'pink', t, a: 0.001, d: 0.04, v: 0.12 * v, f: 900 }); };
  const mCymbal = (t, v, d = 1.4) => { burst(M.n.drum, { t, a: 0.002, d, v: 0.3 * v, ft: 'highpass', f: 5200, q: 0.5 }); burst(M.n.drum, { t, a: 0.002, d: d * 0.7, v: 0.16 * v, f: 9000, q: 0.8 }); };
  const mRiser = (t, secs, v) => { burst(M.n.pad, { t, a: secs * 0.95, d: 0.05, v: 0.2 * v, f: 400, f1: 7000, q: 1.2 }); };

  function barStart(t, barDur) {
    M.bar++;
    const target = Math.round((92 + 30 * M.T) / 2) * 2;                              // tempo : suit la tension, par paliers
    M.bpm += clamp(target - M.bpm, -4, 4); M.n.dl.delayTime.setTargetAtTime(60 / M.bpm * 0.75, t, 0.05);
    M.Tbar = M.T;
    if (M.brk > 0) { M.inBreak = true; M.brk--; }
    else if (M.inBreak) { M.inBreak = false; M.reentry = true; }
    const T = M.Tbar, idx = M.bar % 4, ch = M.inBreak ? BREAK_CH : (T > 0.75 ? PROG_B : PROG_A)[idx];
    M.cur = ch;
    // nappe : l'accord de la mesure, deux scies désaccordées par note
    ch.c.forEach((m, i) => { for (const det of [-9, 9]) mNote(M.n.pad, 'sawtooth', m, t, barDur, 0.075, { det, a: 0.5, s: 1, r: 0.7, c0: M.inBreak ? 420 : 520 + 2500 * T, q: 0.6, pan: (i - 1) * 0.45 }); });
    // changement de palier : un crash à la barre
    const lev = Math.floor(T * 4);
    if ((lev > M.level && M.bar > 0 && !M.inBreak) || M.reentry) { mCymbal(t, M.reentry ? 1 : 0.7, 2); if (M.reentry) { mKick(t, 1); mTom(t, 120, 0.8); } }
    M.level = lev; M.reentry = false;
    if (M.inBreak) mNote(M.n.bass, 'sine', ch.r, t, barDur, 0.7, { a: 0.3, s: 1, r: 0.6, c0: 400 });                // basse tenue
  }
  function stepAt(t) {
    const s = M.step % 16, sd = 60 / M.bpm / 4;
    if (s === 0) barStart(t, sd * 16);
    const T = M.Tbar, ch = M.cur, inB = M.inBreak, bar = M.bar;
    for (let i = M.queue.length - 1; i >= 0; i--) {                                 // les événements tombent sur la grille
      const q = M.queue[i];
      if (q.quant === 's' || (q.quant === 'b' && s % 4 === 0)) { M.queue.splice(i, 1); fireStinger(q, t); }
    }
    if (inB) {                                                                       // cassure : un cœur qui bat, rien d'autre
      if (s === 0 || s === 6) { tone(M.n.drum, { type: 'sine', f: 70, f1: 38, t, a: 0.003, d: 0.28, v: 0.55 }); }
      if (M.brk === 0 && s === 12) mRiser(t, sd * 4, 0.9);
      return;
    }
    // basse
    if (T >= 0.12 && T < 0.3 && s === 0) { mNote(M.n.bass, 'sine', ch.r + 12, t, sd * 15, 0.5, { a: 0.1, s: 1, r: 0.3, c0: 600 }); mNote(M.n.bass, 'sine', ch.r, t, sd * 15, 0.12, { a: 0.2, s: 1, r: 0.3, c0: 300 }); }
    if (T >= 0.3 && T < 0.58 && BASS8[s]) mBass(t, ch.r + (s === 11 || s === 13 ? 12 : 0), sd * 1.7, 0.8 + 0.2 * (s === 0), T);
    if (T >= 0.58) mBass(t, ch.r + ((s % 8 === 3 || s % 8 === 7) ? 12 : 0), sd * 0.9, s % 4 === 0 ? 1 : 0.72, T);
    // arpège
    if (T >= 0.34) {
      const tones = [ch.c[0], ch.c[1], ch.c[2], ch.c[0] + 12, ch.c[1] + 12, ch.c[2] + 12], k = (T >= 0.6 ? ARP_HI : ARP_LO)[s];
      if (k >= 0) mNote(M.n.arp, T > 0.55 ? 'sawtooth' : 'square', tones[k] + 12 + (T > 0.85 && s % 8 >= 4 ? 12 : 0), t, sd * 0.9, 0.32 * (0.7 + 0.3 * (s % 4 === 0 ? 1 : 0.6)), { c0: 700 + 4200 * T, c1: 380, cd: 0.2, q: 4, a: 0.002, s: 0.0, d: 0.09, r: 0.05, pan: (s % 3 - 1) * 0.35 });
    }
    // batterie
    if (T >= 0.3 && (s % 4 === 0 || (T >= 0.7 && s === 10) || (T >= 0.86 && s === 7))) mKick(t, s % 4 === 0 ? 1 : 0.7);
    if (T >= 0.45 && (s === 4 || s === 12)) mSnare(t, 1); else if (T >= 0.8 && s === 15) mSnare(t, 0.4);
    if (T >= 0.32 && T < 0.62 && s % 2 === 0) mHat(t, s % 4 === 2 ? 1 : 0.55, false);
    if (T >= 0.62) mHat(t, HAT16[s], false);
    if (T >= 0.5 && (s === 6 || s === 14)) mHat(t, 0.9, true);
    if (T >= 0.72 && bar % 4 === 3 && s >= 12) mTom(t, [220, 180, 150, 120][s - 12], 0.9);       // roulement à la fin de la phrase
    // mélodie
    if (T >= 0.7) for (const [ps, deg, len] of LEAD[bar % 4]) if (ps === s) { const o = Math.floor(deg / 7), m = 69 + MINOR[deg % 7] + o * 12; mNote(M.n.lead, 'sawtooth', m, t, sd * len * 0.95, 0.16, { det: 6, a: 0.015, s: 0.8, d: 0.2, r: 0.12, c0: 2600, q: 1.2, vib: 14, gl: m - 2 }); mNote(M.n.lead, 'square', m, t, sd * len * 0.95, 0.07, { det: -7, a: 0.015, s: 0.8, d: 0.2, r: 0.12, c0: 2000, q: 1 }); }
  }
  function mBass(t, midi, dur, vel, T) {
    mNote(M.n.bass, 'sawtooth', midi, t, dur, 0.34 * vel, { c0: 280 + 2400 * T * vel, c1: 130, cd: dur, q: 3, a: 0.003, s: 0.55, d: 0.1, r: 0.04 });
    mNote(M.n.bass, 'sine', midi, t, dur, 0.5 * vel, { a: 0.004, s: 0.8, r: 0.05, c0: 500 });
  }
  function fireStinger(q, t) {
    if (A.trace) A.trace.push({ name: q.name, tEvent: q.tEv, tPlay: t, step: M.step % 16, bpm: M.bpm, sd: 60 / M.bpm / 4 });
    const sev = clamp(q.sev === undefined ? 1 : q.sev, 0.15, 1);
    if (q.name === 'crash' || q.name === 'pedhit') {
      if (t - M.bigT < 0.8) return;                                                 // une rafale de chocs : un seul coup de grosse caisse, de cluster et de cymbale
      M.bigT = t; const big = q.name === 'pedhit' || sev > 0.45;
      M.n.duck.gain.cancelScheduledValues(t); M.n.duck.gain.setValueAtTime(0.2, t); M.n.duck.gain.linearRampToValueAtTime(1, t + (big ? 1.6 : 0.5));   // les nappes plongent
      tone(M.n.drum, { type: 'sine', f: 78, f1: 26, t, a: 0.003, d: 0.5 + 0.7 * sev, v: 0.95 * sev });                                      // le coup de grosse caisse
      for (const m of [45, 46, 52, 53]) mNote(M.n.lead, 'sawtooth', m + 12, t, 0.2, 0.14 * sev, { a: 0.002, s: 0.4, d: 0.5, r: 0.9, c0: 3200, c1: 500, cd: 1.0, q: 1 });    // cluster dissonant
      mCymbal(t, sev, 1.8);
      if (q.name === 'pedhit') { for (let i = 0; i < 3; i++) tone(M.n.drum, { type: 'sine', f: 62, f1: 36, t: t + 0.55 + i * 0.5, a: 0.004, d: 0.25, v: 0.5 }); }
      if (big) M.brk = Math.max(M.brk, q.name === 'pedhit' ? 3 : 2);
    } else if (q.name === 'brake') { mTom(t, 170, 0.9); burst(M.n.drum, { t, a: 0.01, d: 0.4, v: 0.18, f: 4200, f1: 700, q: 0.8 }); }
    else if (q.name === 'near') { mSnare(t, 0.9); mRiser(t - 0.0, 0.35, 0.6); tone(M.n.lead, { type: 'square', f: 880, f1: 1760, t, a: 0.005, d: 0.3, v: 0.05, lp: 3000 }); }
    else if (q.name === 'speed') { mCymbal(t, 0.55, 1.6); for (let i = 0; i < 3; i++) mTom(t + i * 0.075, [260, 210, 170][i], 0.6); }
    else if (q.name === 'mount') { M.cur.c.forEach(m => mNote(M.n.pad, 'sawtooth', m + 12, t, 0.3, 0.07, { det: 8, a: 0.12, s: 1, r: 1.8, c0: 3000, q: 0.5 })); }
  }
  function pumpMusic() {
    if (!ctx || !M.on) return;
    const now = ctx.currentTime;
    if (M.nextT < now - 0.05) M.nextT = now + 0.04;                                  // après un blocage : on se recale
    while (M.nextT < now + 0.14) { stepAt(M.nextT); M.nextT += 60 / M.bpm / 4; M.step++; }
  }
  function musicEvent(name, d) {
    if (!M.on) return;
    if (name === 'crash') { const sev = clamp((d.closing || 3) / 15, 0, 1), cc = A.cam, near = d.ours || !cc || Math.hypot(d.x - cc.x, d.z - cc.z) < 45; if (d.closing > 3.5 && near) { M.queue.push({ name: 'crash', sev, quant: 's', tEv: ctx.currentTime }); M.Tinc = Math.max(M.Tinc, clamp(0.5 + d.closing / 25, 0.6, 1)); } panicEvent(name, d); }
    else if (name === 'pedhit') { if (!M.queue.some(q => q.name === 'pedhit')) M.queue.push({ name: 'pedhit', sev: 1, quant: 's', tEv: ctx.currentTime }); M.Tinc = 1; panicEvent(name, d); }
    else if (name === 'pedflee') panicEvent(name, d);
    else if (name === 'brake') M.queue.push({ name: 'brake', sev: d.sev, quant: 's', tEv: ctx.currentTime });
    else if (name === 'near') { M.queue.push({ name: 'near', quant: 's', tEv: ctx.currentTime }); M.Tinc = Math.max(M.Tinc, 0.55); }
    else if (name === 'speed') M.queue.push({ name: 'speed', quant: 'b', tEv: ctx.currentTime });
    else if (name === 'mount') M.queue.push({ name: 'mount', quant: 'b', tEv: ctx.currentTime });
    if (M.queue.length > 6) M.queue.shift();
  }
  const panicEvent = (name, d) => { if (name === 'pedhit') panicT = Math.max(panicT, 14); else if (name === 'crash' && d.closing > 6) panicT = Math.max(panicT, 8); else if (name === 'pedflee') panicT = Math.max(panicT, 3); };
  // la tension visée, à partir de ce que fait le joueur
  function musicUpdate(dt, S) {
    const h = S.hero; let Tt = 0.12;
    if (cfg.adaptive) {
      const v = h && h.running ? Math.abs(h.v) : 0, kmh = v * 3.6, sp = 0.5 * sstep(30, 150, kmh) + 0.3 * sstep(0.3, 1.0, v / Math.max(10, h ? h.vmax : 30));
      if (S.mode === 'drive') {
        Tt = 0.14 + 0.72 * sp;
        const gap = S.gap === undefined ? Infinity : S.gap;
        if (gap < 14 && kmh > 30) Tt += 0.2 * (1 - gap / 14);                          // collé à la voiture de devant
        if (A.sirenNear) Tt += 0.12;
        if ((S.weather === 'orage' || S.weather === 'blizzard')) Tt += 0.06;
        // événements dérivés de la conduite : freinage violent, frôlement, vitesses franchies
        if (h) {
          if (h.bp > 0.92 && M.bpPrev <= 0.92 && v > 14) A.event('brake', { sev: clamp(v / 30, 0.3, 1) });
          M.bpPrev = h.bp;
          if (gap < 3.2 && v > 9 && (M.nearT -= dt) <= 0) { M.nearT = 4; A.event('near', {}); } else if (gap >= 3.2) M.nearT = Math.max(0, M.nearT - dt);
          const lv = kmh > 160 ? 3 : kmh > 120 ? 2 : kmh > 80 ? 1 : 0;
          if (lv > M.speedLv) A.event('speed', { level: lv }); M.speedLv = lv;
        }
      } else if (S.mode === 'auto') Tt = 0.1 + 0.3 * sp;
      else Tt = 0.1;
    } else Tt = 0.34;
    M.Tinc = Math.max(0, M.Tinc - dt / 16);
    Tt = clamp(Math.max(Tt, M.Tinc), 0, 1);
    M.T += (Tt - M.T) * (1 - Math.exp(-dt / (Tt > M.T ? 0.9 : 4.5)));
    tgt(M.n.pad.gain, 1.0 - 0.3 * M.T, 0.5); tgt(M.n.out.gain, 0.8 + 0.45 * M.T, 0.4);
  }
  A.music = () => ({ T: M.T, Tt: M.Tbar, bpm: M.bpm, chord: M.cur.n, bar: M.bar, brk: M.inBreak, queue: M.queue.length });
  A.info = () => ({ state: ctx ? ctx.state : 'inactif', voices: ALLV.filter(v => v.on).length, budget: cfg.voices, rain: A.rain, music: A.music(), sampleRate: ctx ? ctx.sampleRate : 0, latency: ctx ? (ctx.baseLatency || 0) : 0, eco: ECO.level, underruns: ECO.under });
  A.pump = pumpMusic;

  /* ───────── mise à jour par image ───────── */
  A.update = (dt, S) => {
    if (!ctx || !A.ready || !S || !S.cam) return;
    if (!A.offline && ctx.state !== 'running') return;
    A.cam = S.cam; listen(S.cam, dt);
    let siren = false; for (const v of POOLS.sir) if (v.on) siren = true; A.sirenNear = siren;
    cityBed(dt, S); S.rain = A.rain;
    const cabT = Math.max(S.dedans || 0, cfg.cabin && S.cockpit && S.hero && S.hero.running && S.hero.closed ? 1 : 0);   // dedans : dans une pièce ou une rame
    H.cab += (cabT - H.cab) * (1 - Math.exp(-dt / 0.15));                               // l'habitacle fermé étouffe l'extérieur
    tgt(extLP.frequency, Math.min(20000, ctx.sampleRate * 0.45) * Math.pow(0.075, H.cab) * (1 - 0.55 * A.snow), 0.08); tgt(extG.gain, 1 - 0.3 * H.cab, 0.08);
    hero(dt, S); footsteps(dt, S);
    spatial(dt, S); crowd(dt, S);
    musicUpdate(dt, S); pumpMusic();
    if (!A.offline) { const w = performance.now() / 1000; if (w - ECO.checked > 0.5) { ECO.checked = w; A.govern(ctx.playbackStats, w); } }
  };
  A.test = name => {
    if (!ctx) return;
    const c = A.cam || { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 }, p = [c.x + c.fx * 6 + 3, c.y, c.z + c.fz * 6];
    if (name === 'horn') EV.honk({ x: p[0], z: p[2], n: 2 });
    else if (name === 'crash') EV.crash({ x: p[0], y: 0.6, z: p[2], closing: 11, mass: 1500, ours: false });
    else if (name === 'thunder') EV.thunder({ delay: 0.1, far: 0.4 });
    else if (name === 'shout') EV.shout({ x: p[0], z: p[2], kid: false, sev: 0.8 });
    else A.ui('test');
  };
  A.dispose = () => { if (A.timer) clearInterval(A.timer); if (ctx && !A.offline) ctx.close(); ctx = null; A.ready = false; };
  if (opts.ctx) build(opts.ctx);
  return A;
}
