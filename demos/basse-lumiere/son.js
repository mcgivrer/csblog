// Basse-Lumière — son. Le moteur sonore est celui de la démo cyber-cars (cyber/audio.js, ouvert à des sons enregistrés) : moteurs, circulation,
// météo et musique sont synthétisés. Les bruitages, les ambiances et les voix viennent du dossier audio/ (ambiances.js). Ici : la description de la scène.
import { createAudio, CHANNELS } from './cyber/audio.js';
import { makeAmbiances } from './ambiances.js';
export { CHANNELS };
const HERO = { 'C-SPORT 720': 'Fastback', 'C-HATCH 320': 'Fastback', 'C-PICKUP 550': 'Pick-up', 'C-CROSS 280': 'Pick-up', 'LTV-JEEP 220': 'Pick-up', 'M-CYBER 350': 'Roadster' }; // moteur le plus proche de chaque modèle
export function makeSon() {
  const A = createAudio({ storageKey: 'basse-lumiere-son', config: {} }), snap = { hero: null, foot: { on: false }, strikes: 0, chunks: new Map(), peds: [], cars: [] }; let mode = 'auto', shT = 0, bang = null, hornT = 0;
  for (const k of ['bandeson', 'voix', 'navig']) A.cfg[k] ??= true; const amb = makeAmbiances(A);
  const shops = { dN: 0, dX: [], dZ: [], dSt: [] }; snap.chunks.set(0, { layout: shops });
  const out = () => { const c = A.ctx(); if (!c) return null; if (!bang) { bang = c.createGain(); bang.gain.value = .71; bang.connect(A.canal('city')); } return c; }; // par le canal Ville, donc par le limiteur
  return {
    A, amb, unlock: () => A.unlock(), event(n, d) { if (d && 'x' in d && !Number.isFinite(d.x + d.z)) return; /* sans lieu connu, pas de son : la Web Audio refuse la valeur et arrêterait l'image */ A.event(n, d); if (n === 'crash') amb.choc((d.closing || 0) / 15); },
    relie: m => amb.relie(m), dit: (c, t, conv) => amb.dit(c, t, conv), note: (t, c) => amb.note(t, c),
    mute() { A.unlock(); A.mute(); return A.cfg.mute; },
    horn() { hornT = .45; },
    blast(k, d, x, z, genre) { // déflagration : souffle grave, amorti et retardé par la distance, si l'enregistrement n'est pas prêt
      if (amb.blast(k, d, x, z, genre)) return; const c = out(), v = k / (1 + d / 28); if (!c || v < .01 || c.state !== 'running') return; const t = c.currentTime + d / 340, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate), a = b.getChannelData(0), f = c.createBiquadFilter(), g = c.createGain(); let l = 0;
      for (let i = 0; i < a.length; i++) { l = l * .93 + (Math.random() * 2 - 1) * .3; a[i] = l * Math.exp(-i / c.sampleRate * (6 - 3 * k)) * 1.6; } n.buffer = b; f.type = 'lowpass'; f.frequency.value = 260 + 2600 * Math.exp(-d / 60); g.gain.value = v * 1.2; n.connect(f).connect(g).connect(bang); n.onended = () => g.disconnect(); n.start(t);
    },
    // w : { cam, dt, day, clim, ride, inp, inside, foot, cars, peds, places, pow, mode, speed }
    update(w) {
      if (!A.ready) return; const S = snap, c = w.clim; if (hornT > 0) { hornT -= w.dt; A.horn(true); } else A.horn(false);
      if ((shT -= w.dt) <= 0) { shT = 1; let n = 0; for (const b of w.places) { if (w.pow && !w.pow[b.block]) continue; const D = b.door; if (Math.abs(D.x - w.cam.x) > 60 || Math.abs(D.z - w.cam.z) > 60) continue; shops.dX[n] = D.x; shops.dZ[n] = D.z; shops.dSt[n++] = b.sub === 'cine' ? 14 : b.sub === 'theatre' ? 15 : b.type === 3 ? 12 : [6, 6, 1, 2][b.id % 4]; } shops.dN = n; }
      S.cam = w.cam; S.cars = w.cars; S.peds = w.peds; S.night = 1 - w.day; S.density = 70; S.mode = w.mode; S.followId = -1; S.gap = Infinity; S.profile = 'assistee';
      S.weather = c.storm > .35 ? 'orage' : c.snow > .35 && c.wind > 8 ? 'blizzard' : c.snow > .06 ? 'neige' : c.rain > .06 ? 'pluie' : 'sec'; S.wind = c.wind > 10 ? 'tempete' : c.wind > 4.5 ? 'brise' : 'calme';
      S.cockpit = w.inside; S.foot = w.foot; const r = w.ride; if (!r) S.hero = null; else {
        const h = S.hero ||= { parts: {} }, k = r.kind, s = r.s, v = r.vx * Math.sin(r.h) + r.vz * Math.cos(r.h), fly = !!s.fly; h.kind = fly ? 'moto' : s.track || k === 1 ? 'camion' : k === 4 ? 'bus' : k === 3 ? 'moto' : 'voiture'; h.variant = s.variante || (fly ? 'Speeder' : k === 3 ? HERO[r.name] || 'Speeder' : k === 2 ? 'Pick-up' : HERO[r.name] || 'Berline');
        h.x = r.x; h.y = r.y + .6; h.z = r.z; h.acc = w.dt > 0 ? (v - (h.v ?? v)) / w.dt : 0; h.v = v; h.vl = fly ? 0 : r.slip || 0; h.thr = Math.min(1, Math.abs(w.inp.th > 0 || v < .5 ? w.inp.th : 0) + (w.inp.up ? .6 : 0)); h.bp = w.inp.th < 0 && v > .5 ? -w.inp.th : 0; h.hand = !!w.inp.hb && !fly; h.steer = r.st; h.yawRate = fly ? 0 : r.yaw || 0; h.vmax = s.vm; h.aLat = 9.81 * s.mu; h.running = true; h.driving = true; h.closed = k !== 3; h.blink = 0; h.fallen = false; h.articulated = !!r.remorque;
      }
      S.clim = w.clim; S.jour = w.day; S.dedans = 0; S.muets = false; amb.update(w.dt, S); A.update(w.dt, S);
    },
    pause(on) { const c = A.ctx(); if (c) on ? c.suspend() : c.resume(); },
  };
}
