// Basse-Lumière — astronomie et climat d'une planète de type Terre, sans rendu ni DOM.
// Astronomie reprise de STT (« Ciel, jour et saisons ») : déclinaison δ = asin(sin ε · sin λ), hauteur du soleil selon la latitude,
// saisons en retard d'un mois sur l'ensoleillement. Le climat est continental : grande amplitude, étés orageux, hivers secs et neigeux.
export const TILT = 23.44, YEAR = 365.25, MOON = 29.53, RAD = Math.PI / 180;
export const PLACES = [
  { id: 'boreale', n: 'Boréale', lat: 62, d: 'hivers longs, nuits blanches en juin' }, { id: 'temperee', n: 'Tempérée', lat: 48.86, d: 'quatre saisons marquées' },
  { id: 'subtropicale', n: 'Subtropicale', lat: 29, d: 'sèche et brûlante' }, { id: 'equatoriale', n: 'Équatoriale', lat: 2, d: 'chaude, orages quotidiens' }, { id: 'australe', n: 'Australe', lat: -42, d: 'saisons inversées' },
];
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const lambda = doy => (doy / YEAR - .218) * Math.PI * 2; // 0 à l'équinoxe de mars
export const decl = doy => Math.asin(Math.sin(TILT * RAD) * Math.sin(lambda(doy)));
// direction locale (x est, y haut, z sud) d'un astre de déclinaison dec et d'angle horaire H
export function dirOf(dec, H, lat) { const f = lat * RAD, e = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(f) - Math.cos(dec) * Math.cos(H) * Math.sin(f), u = Math.sin(dec) * Math.sin(f) + Math.cos(dec) * Math.cos(H) * Math.cos(f); return [e, u, -n]; }
export const sunDir = (lat, doy, hour) => dirOf(decl(doy), (hour / 24 - .5) * Math.PI * 2, lat);
export function moon(lat, doy, hour) { // phase 0 nouvelle, .5 pleine
  const phase = (doy / MOON + .37) % 1, l = lambda(doy) + phase * Math.PI * 2, dec = Math.asin(Math.sin(TILT * RAD) * Math.sin(l)); return { phase, dir: dirOf(dec, (hour / 24 - .5 - phase) * Math.PI * 2, lat), light: .5 - .5 * Math.cos(phase * Math.PI * 2) };
}
export function daylight(lat, doy) { const c = -Math.tan(lat * RAD) * Math.tan(decl(doy)); return c <= -1 ? 24 : c >= 1 ? 0 : 24 * Math.acos(c) / Math.PI; }
export function riseSet(lat, doy) { const d = daylight(lat, doy); if (d >= 24) return 'jour polaire'; if (d <= 0) return 'nuit polaire'; const f = h => { const m = Math.round(h * 60); return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }; return `lever ${f(12 - d / 2)}, coucher ${f(12 + d / 2)}`; }
const MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], MN = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export function dateOf(doy) { let d = Math.floor(((doy % YEAR) + YEAR) % YEAR), k = 0; while (k < 11 && d >= MD[k]) d -= MD[k++]; return `${d + 1}${d ? '' : 'er'} ${MN[k]}`; }
export const enNoel = doy => ((doy % YEAR) + YEAR) % YEAR >= 334; // décembre
export function seasonName(lat, doy) { if (Math.abs(lat) < 10) return 'équateur'; const l = ((lambda(doy) + (lat < 0 ? Math.PI : 0)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return ['printemps', 'été', 'automne', 'hiver'][Math.floor(l / (Math.PI / 2)) % 4]; }
// végétation, comme uSeason de STT : feuillage, couleur d'automne, sécheresse, hiver
export function foliage(lat, doy) { const amp = ss(12, 32, Math.abs(lat)), sf = ((lambda(doy) - .52 + (lat < 0 ? Math.PI : 0)) / (Math.PI * 2) % 1 + 1) % 1, leaves = sf < .7 ? ss(-.12, .08, sf) * (1 - ss(.43, .56, sf)) : ss(.9, 1.08, sf), aut = ss(.36, .46, sf) * (1 - ss(.57, .64, sf)), dry = Math.max(ss(.2, .31, sf) * (1 - ss(.36, .43, sf)) * .7, aut * .5), win = ss(.55, .67, sf) * (1 - ss(.88, .97, sf)); return [1 + (leaves - 1) * amp, aut * amp, dry * amp, win * amp]; }

// Température moyenne d'une année et écart entre l'été et l'hiver ; dT : ce que l'étoile, la distance et l'altitude ajoutent
export const annuel = (lat, dT = 0) => { const a = Math.abs(lat); return { m: 27 - .0068 * a * a + (dT || 0), amp: 17 * Math.sin(a * RAD) * (1 + .6 * ss(48, 66, a)) }; };

export class Climate {
  constructor(lat = 48.86, doy = 285, rate = 8, R = Math.random) { Object.assign(this, { lat, doy, rate, R, front: .2, conv: 0, push: 0, cover: .5, rain: 0, snow: 0, storm: 0, fog: 0, wind: 3, wet: .3, depth: 0, ice: 0, force: 'auto', T: 10, Td: 5 }); this.hour = 12; this.step(0); }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.R())) * Math.cos(6.2832 * this.R()); }
  mean() { return { ...annuel(this.lat, this.dT), s: Math.sin(lambda(this.doy) - .52) * Math.sign(this.lat || 1) }; } // dT : ce que l'étoile, la distance et l'altitude ajoutent à la température d'une Terre
  setPlace(lat, dT = this.dT) { this.lat = lat; this.dT = dT || 0; this.depth = 0; this.step(0); const { m, s, amp } = this.mean(); if (m + s * amp < -2) this.depth = 18; }
  step(min) { // min : minutes de jeu écoulées
    const R = this.R, h = this.hour, a = Math.abs(this.lat), k = min / 60;
    this.doy = (this.doy + min / 1440 * this.rate) % YEAR;
    const o = this.front; this.front += -this.front * k / 9 + Math.sqrt(2 * k / 9) * this.gauss(); this.conv += -this.conv * k / 3 + Math.sqrt(2 * k / 3) * this.gauss(); this.push += ((min ? Math.abs(this.front - o) / k : 0) - this.push) * Math.min(1, k * 1.5);
    const { m, s, amp } = this.mean(), sun = sunDir(this.lat, this.doy, h)[1], day = ss(-.05, .5, sun);
    // humidité de saison : pluies d'été sur le continent, mousson sous le soleil au zénith, ceinture sèche vers 28°
    const mois = (a > 18 ? .15 * s : .75 * ss(26, 4, Math.abs(decl(this.doy) / RAD - this.lat))) - 1.5 * ss(9, 0, Math.abs(a - 28)) + .1, F = this.force, heat = ss(17, 27, this.T), aft = Math.exp(-(((h - 16.5) / 3) ** 2));
    let cover = 1 / (1 + Math.exp(-((this.front + mois) * 2.1 + heat * aft * 1.1))), rate = ss(.70, .93, cover) * ss(-.7, .5, this.conv + heat * aft * .8), storm = heat * ss(.35, .7, rate) * ss(0, .7, this.conv + aft), wind = 1.5 + 1.6 * Math.min(4, this.push) + 9 * storm + 1.5 * day, cold = m + s * amp;
    let T = cold + (sun > -.2 ? 1 : .8) * (4.6 + a * .02) * Math.cos((h - 15) / 24 * Math.PI * 2) * (1 - .65 * cover) * (.5 + .5 * ss(0, 14, daylight(this.lat, this.doy))) - 2.6 * this.front * (a > 18 ? 1 : .25) - 3.5 * storm;
    let fog = ss(.75, .3, cover) * ss(6.5, 3, wind) * ss(11, 7.5, h) * ss(1, 4.5, h) * ss(.04, .3, this.wet + .3 * ss(.2, -.6, s) * (a > 30 ? 1 : 0)) * ss(19, 10, T) * 1.4; fog = Math.min(1, fog);
    if (F !== 'auto') { const f = { clair: [.06, 0, 0, 0], nuageux: [.72, 0, 0, 0], pluie: [.95, .65, 0, 0], orage: [1, 1, 1, 0], neige: [.96, .7, 0, 0], brouillard: [.45, 0, 0, 1] }[F]; [cover, rate, storm, fog] = f; if (F === 'neige') T = Math.min(T, -2); if (F === 'orage' || F === 'pluie') T = Math.max(T, 4); wind = F === 'orage' ? 13 : F === 'brouillard' ? 1 : wind; }
    const e = min ? 1 - Math.exp(-min / (F === 'auto' ? 22 : 5)) : 1, z = (n, v) => { this[n] += (v - this[n]) * e; }, sn = ss(1.6, -.4, this.T);
    z('T', T); z('cover', cover); z('rain', rate * (1 - sn)); z('snow', rate * sn); z('storm', storm); z('fog', fog); z('wind', wind);
    // sol : eau, neige (cm), verglas
    this.depth = cl(this.depth + this.snow * 2.6 * k - (Math.max(0, this.T) * .16 + this.rain * 1.2 + (this.T > -4 ? day * (1 - this.cover) * .35 : 0)) * k, 0, 45);
    const melt = this.depth > .1 && this.T > 0 ? .35 : 0; this.wet = cl(this.wet + (this.rain * 5 + melt - (.10 + .022 * Math.max(0, this.T) + .02 * this.wind) * (this.T > 0 ? 1 : .25)) * k, 0, 1); this.ice = cl(this.ice + ((this.T < -.5 && this.wet > .15 ? .6 : 0) - (this.T > .5 ? 1.5 : .05)) * k, 0, 1);
  }
  get grip() { return 1 - .30 * this.rain - .42 * Math.min(1, this.depth / 9) - .35 * this.ice * (1 - Math.min(1, this.depth / 9)) - .12 * this.wet; }
  label() { return this.storm > .35 ? 'orage' : this.snow > .45 ? (this.wind > 8 ? 'tempête de neige' : 'neige') : this.snow > .08 ? 'quelques flocons' : this.rain > .5 ? 'forte pluie' : this.rain > .06 ? 'pluie' : this.fog > .35 ? 'brouillard' : this.cover > .8 ? 'couvert' : this.cover > .4 ? 'nuageux' : 'ciel dégagé'; }
  state() { return { lat: this.lat, doy: this.doy, rate: this.rate, T: this.T, cover: this.cover, rain: this.rain, snow: this.snow, storm: this.storm, fog: this.fog, wind: this.wind, wet: this.wet, depth: this.depth, ice: this.ice, label: this.label(), force: this.force }; }
}
