// Basse-Lumière — copie de shared/capture.js du dépôt STT (capture commune, SPEC-031) : seul son noyau sert ici, le panneau est celui de mode-photo.js. Chargée au premier film.
/* @provides __CAPTURE */
/* Capture photo et vidéo commune (SPEC-031, lot CAP1) : noyau pur, panneau, photo ; l'exécution vidéo est dans capture-video.js.
   Le rendu reste à l'hôte (objet passé à attach) : ni moteur 3D ni hasard ici. Au chargement, rien n'est créé ni écouté. */
(function(){
'use strict';

/*@CORE@*/
const DUR = [3, 5, 8, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300], FOCUS = [2, 50000];
const FREE_MAX = { A: 300, B: 600, C: 300 };            /* secondes : le muxeur garde tout en mémoire */
const REASONS = ['noApi', 'noStream', 'busy', 'refused', 'audioDead', 'musicFile', 'memory', 'sizeChanged', 'encoder', 'lost'];

const KEYS = ('label|title|photo|video|look|std|n|images|size|screen|dof|none|focus|auto|go|cancel|save|share|close|ready|dev|saved|notSaved|noSave|hint|limited|mem|' +
  'kind|frames|live|mode|fixed|free|dur|audio|subs|file|rec|stop|recording|noteA|noteB|noteC|noteFree|' + REASONS.join('|')).split('|');
const table = s => { const v = s.split('|'), o = {}; KEYS.forEach((k, i) => { o[k] = v[i]; }); return o; };
const TXT = {
  fr: table('Capture|CAPTURE|Photo|Vidéo|Ambiance|Standard|Qualité|images|Résolution|Écran|Flou d\'arrière-plan|aucun|Mise au point|Point sur le sujet|Développer|Annuler|Enregistrer PNG|Partager|Fermer|prête|développement…|enregistrée|non enregistrée|enregistrement impossible ici|' +
    'Glisser : tourner · molette : distance · Échap : fermer|limité par la carte|Mo|Prise|Image par image|Temps réel|Durée|Fixe|Libre|Secondes|Avec le son|Sous-titres|Fichier|Enregistrer|Arrêter|enregistrement…|' +
    'Image calculée une à une, sans son.|Temps réel, enregistreur du navigateur.|Temps réel, encodage direct, sans son.|Durée libre : {s} s au plus.|' +
    'Ce navigateur ne sait pas enregistrer de vidéo.|Ce navigateur ne sait pas filmer l\'image.|Une autre capture est en cours.|Capture refusée.|Son indisponible.|Musique non enregistrable depuis un fichier local.|Mémoire insuffisante.|La taille de l\'image a changé : arrêt.|L\'encodeur vidéo a échoué.|L\'affichage 3D a été perdu.'),
  en: table('Capture|CAPTURE|Photo|Video|Look|Standard|Quality|frames|Resolution|Screen|Background blur|none|Focus|Focus on subject|Develop|Cancel|Save PNG|Share|Close|ready|developing…|saved|not saved|cannot save here|' +
    'Drag: orbit · wheel: distance · Esc: close|limited by the GPU|MB|Take|Frame by frame|Real time|Duration|Fixed|Free|Seconds|With sound|Subtitles|File|Record|Stop|recording…|' +
    'Computed one frame at a time, without sound.|Real time, browser recorder.|Real time, direct encoding, without sound.|Free duration: {s} s at most.|' +
    'This browser cannot record video.|This browser cannot film the image.|Another capture is running.|Capture refused.|Sound unavailable.|The music cannot be recorded from a local file.|Not enough memory.|The image size changed: stopped.|The video encoder failed.|The 3D display was lost.'),
  es: table('Captura|CAPTURA|Foto|Vídeo|Estilo|Estándar|Calidad|imágenes|Resolución|Pantalla|Desenfoque de fondo|ninguno|Enfoque|Enfocar el sujeto|Revelar|Cancelar|Guardar PNG|Compartir|Cerrar|lista|revelando…|guardada|no guardada|no se puede guardar aquí|' +
    'Arrastrar: girar · rueda: distancia · Esc: cerrar|limitado por la GPU|MB|Toma|Imagen por imagen|Tiempo real|Duración|Fija|Libre|Segundos|Con sonido|Subtítulos|Archivo|Grabar|Parar|grabando…|' +
    'Imagen a imagen, sin sonido.|Tiempo real, grabadora del navegador.|Tiempo real, codificación directa, sin sonido.|Duración libre: {s} s como máximo.|' +
    'Este navegador no puede grabar vídeo.|Este navegador no puede filmar la imagen.|Hay otra captura en curso.|Captura rechazada.|Sonido no disponible.|La música no se puede grabar desde un archivo local.|Memoria insuficiente.|El tamaño de la imagen cambió: parada.|El codificador de vídeo ha fallado.|Se perdió la pantalla 3D.'),
  de: table('Aufnahme|AUFNAHME|Foto|Video|Stil|Standard|Qualität|Bilder|Auflösung|Bildschirm|Hintergrundunschärfe|keine|Fokus|Fokus auf Motiv|Entwickeln|Abbrechen|PNG speichern|Teilen|Schließen|bereit|Entwicklung…|gespeichert|nicht gespeichert|Speichern hier nicht möglich|' +
    'Ziehen: drehen · Rad: Abstand · Esc: schließen|durch die GPU begrenzt|MB|Dreh|Bild für Bild|Echtzeit|Dauer|Fest|Frei|Sekunden|Mit Ton|Untertitel|Datei|Aufnehmen|Stopp|Aufnahme läuft…|' +
    'Bild für Bild berechnet, ohne Ton.|Echtzeit, Rekorder des Browsers.|Echtzeit, direkte Kodierung, ohne Ton.|Freie Dauer: höchstens {s} s.|' +
    'Dieser Browser kann keine Videos aufnehmen.|Dieser Browser kann das Bild nicht filmen.|Eine andere Aufnahme läuft.|Aufnahme abgelehnt.|Kein Ton verfügbar.|Die Musik kann aus einer lokalen Datei nicht aufgenommen werden.|Nicht genug Speicher.|Die Bildgröße hat sich geändert: Stopp.|Der Videokodierer ist ausgefallen.|Die 3D-Anzeige ging verloren.')
};
function t(lang, key, vars){
  let s = (TXT[lang] || TXT.fr)[key] || TXT.fr[key] || key;
  for(const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function halton(i, b){ let f = 1, r = 0; while(i > 0){ f /= b; r += f*(i % b); i = Math.floor(i/b); } return r; }
/* image i de N : décalage sous le pixel (Halton) et point de l'ouverture (spirale de Vogel), en mètres */
function sample(i, N, dof, focus){
  const r = Math.sqrt((i + .5)/N)*(dof*focus*.012), th = i*2.399963;
  return { jitter: [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5], aperture: [Math.cos(th)*r || 0, Math.sin(th)*r || 0] };
}
const rotate = ([x, y, z, w], [a, b, c]) => {
  const u = 2*(y*c - z*b), v = 2*(z*a - x*c), s = 2*(x*b - y*a);
  return [a + w*u + y*s - z*v, b + w*v + z*u - x*s, c + w*s + x*v - y*u];
};
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const unit = a => { const n = Math.hypot(...a) || 1; return a.map(v => v/n); };
/* quaternion de la rotation donnée par les colonnes x, y, z */
function fromBasis([a, d, g], [b, e, h], [c, f, i]){
  const tr = a + e + i;
  let s;
  if(tr > 0){ s = .5/Math.sqrt(tr + 1); return [(h - f)*s, (c - g)*s, (d - b)*s, .25/s]; }
  if(a > e && a > i){ s = 2*Math.sqrt(1 + a - e - i); return [.25*s, (b + d)/s, (c + g)/s, (h - f)/s]; }
  if(e > i){ s = 2*Math.sqrt(1 + e - a - i); return [(b + d)/s, .25*s, (f + h)/s, (c - g)/s]; }
  s = 2*Math.sqrt(1 + i - a - e); return [(c + g)/s, (f + h)/s, .25*s, (d - b)/s];
}
/* point de vue décalé sur l'ouverture, qui vise le point de mise au point */
function pose(p, q, [u, v], focus){
  if(!u && !v) return { p: p.slice(), q: q.slice() };
  const f = rotate(q, [0, 0, -1]), r = rotate(q, [1, 0, 0]), up = rotate(q, [0, 1, 0]);
  const e = p.map((c, k) => c + r[k]*u + up[k]*v), z = unit(e.map((c, k) => c - (p[k] + f[k]*focus))), x = unit(cross(up, z));
  return { p: e, q: fromBasis(x, cross(z, x), z) };
}
const focusAt = (v, [a, b] = FOCUS) => a*Math.pow(b/a, v/100);
const focusSlider = (m, [a, b] = FOCUS) => 100*Math.log(clamp(m, a, b)/a)/Math.log(b/a);
/* taille du tampon : largeur choisie (0 = écran), bornée par la carte ; o.even (vidéo) : côtés pairs, 4 096 au plus */
function dims(sel, view, maxSize, o = {}){
  const W = view.w, H = o.aspect ? W/o.aspect : view.h, max = o.even ? Math.min(maxSize, 4096) : maxSize;
  let pr = sel ? sel/W : view.pr, clamped = false;
  if(Math.max(W, H)*pr > max){ pr = max/Math.max(W, H); clamped = true; }
  pr = Math.max(.5, pr);
  let w = Math.round(W*pr), h = Math.round(H*pr);
  if(o.even){ w -= w % 2; h -= h % 2; }
  return { w, h, pr, clamped };
}
function accumulate(acc, rgba, px){ for(let i = 0, o = 0, m = 0; i < px; i++, o += 3, m += 4){ acc[o] += rgba[m]; acc[o + 1] += rgba[m + 1]; acc[o + 2] += rgba[m + 2]; } }
/* moyenne, lignes retournées (la carte lit de bas en haut), opaque */
function average(acc, N, w, h, out){
  const d = out || new Uint8ClampedArray(w*h*4);
  for(let y = 0; y < h; y++){
    let o = (h - 1 - y)*w*3, m = y*w*4;
    for(let x = 0; x < w; x++, o += 3, m += 4){ d[m] = acc[o]/N + .5; d[m + 1] = acc[o + 1]/N + .5; d[m + 2] = acc[o + 2]/N + .5; d[m + 3] = 255; }
  }
  return d;
}
const bitrate = (w, h) => Math.round(clamp(12e6*w*h/2.07e6, 6e6, 45e6));
/* chemin vidéo (SPEC-031 § 7) : A image par image, B enregistreur du navigateur, C encodage en temps réel */
function videoPath(caps, want){
  const wc = caps.webcodecs || {}, codec = wc.vp9 ? 'vp9' : wc.vp8 ? 'vp8' : null, rec = caps.recorder || {}, any = !!(rec.webm || rec.mp4);
  const B = any && !!caps.stream, frames = want.kind === 'frames' && !!caps.step, sound = !frames && !!(want.audio && caps.audio);
  const res = (path, ext, mime, audio, reason = null) => ({ path, ext, mime, audio, reason });
  const b = () => { const mp4 = !!rec.mp4 && (!!caps.ios || !rec.webm); return res('B', mp4 ? 'mp4' : 'webm', mp4 ? 'video/mp4' : 'video/webm', sound); };
  const wcp = path => res(path, 'webm', 'video/webm;codecs=' + codec, false);
  if(B && caps.ios && rec.mp4) return b();
  if(codec && (frames || !sound)) return wcp(frames ? 'A' : 'C');
  if(B) return b();
  if(codec) return wcp('C');                                    /* son demandé sans enregistreur : muet */
  return res(null, null, null, false, any && !caps.stream ? 'noStream' : 'noApi');
}
const isIOS = (ua, platform, touchPoints) => /iPad|iPhone|iPod/.test(ua || '') || (platform === 'MacIntel' && touchPoints > 1);
function fileName(base, ext, date){
  const two = x => String(x).padStart(2, '0');
  const stem = String(base || 'capture').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'capture';
  return stem + '-' + date.getFullYear() + two(date.getMonth() + 1) + two(date.getDate()) + '-' + two(date.getHours()) + two(date.getMinutes()) + two(date.getSeconds()) + '.' + ext;
}
const core = { halton, sample, pose, focusAt, focusSlider, dims, accumulate, average, bitrate, DUR, FREE_MAX, FOCUS, videoPath, isIOS, fileName, TXT, t, REASONS };
/*@/CORE@*/

/* ---------- panneau et photo ---------- */
const P_ = '#capture ', CSS = '#capture{position:fixed;top:12px;right:12px;z-index:2147483000;width:min(330px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:12px;background:#0a0e16f0;color:#e8eef7;border:1px solid #3a475c;border-radius:6px;font:13px/1.35 system-ui,sans-serif;text-align:left}' +
  '#capture[hidden],#capture [hidden],#photo-view[hidden],#recbadge[hidden]{display:none!important}' +
  [['.g', 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0'], ['.r', 'display:grid;grid-template-columns:38% minmax(0,1fr) auto;gap:6px;align-items:center;margin:6px 0'],
   ['button,' + P_ + 'select', 'font:inherit;color:inherit;background:#18202e;border:1px solid #3a475c;border-radius:4px;padding:5px 9px;cursor:pointer'], ['button:disabled', 'opacity:.4;cursor:default'],
   ['[aria-selected=true],' + P_ + '[aria-pressed=true]', 'border-color:#ffb347;color:#ffb347'], ['[type=checkbox]', 'justify-self:start'], ['[type=range],' + P_ + 'progress', 'width:100%'],
   ['.s', 'font-size:12px;color:#9fb0c8;margin:4px 0']].map(([s, c]) => P_ + s + '{' + c + '}').join('') +
  '#photo-view{position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:2147482999;cursor:zoom-out}' +
  '#recbadge{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483001;font:600 13px monospace;color:#fff;background:#b3261e;border:0;border-radius:14px;padding:5px 14px;cursor:pointer}' +
  '#recbadge i{display:block;height:2px;background:#fff;width:0}';
const SIZES = [[0], [1280, 'HD 1 280'], [1920, 'Full HD 1 920'], [2560, 'QHD 2 560'], [3840, '4K 3 840'], [5120, '5K 5 120']];
let current = null, downloads = null;

const on = (node, type, fn, opt) => node.addEventListener(type, fn, opt);
function el(tag, parent, attrs, cls){
  const e = document.createElement(tag);
  if(cls) e.className = cls;
  for(const k in attrs){ if(k.indexOf('-') > 0 || k === 'role') e.setAttribute(k, attrs[k]); else e[k] = attrs[k]; }
  if(parent) parent.appendChild(e);
  return e;
}
const opts = (select, list) => { const v = select.value; select.textContent = ''; list.forEach(([value, label]) => el('option', select, { value, textContent: label })); select.value = v; };
/* en artifact claude.ai, la page ne peut pas télécharger seule : capacité « downloads » ; ailleurs, un lien */
async function deliver(blob, name){
  const C = window.claude;
  if(!downloads) downloads = C && typeof C.use === 'function' ? C.use('downloads').catch(() => null) : Promise.resolve(null);
  const dl = await downloads;
  if(dl){ try { await dl.save({ filename: name, data: blob }); return 'saved'; } catch(e){ return e && e.code === 'declined' ? 'declined' : 'error'; } }
  const a = el('a', null, { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
const ios = () => isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
/* « Partager » : iPhone et iPad, quand le navigateur accepte le fichier */
function shareable(blob, name){
  if(!ios() || !navigator.canShare || typeof File !== 'function') return null;
  const file = new File([blob], name, { type: blob.type });
  return navigator.canShare({ files: [file] }) ? file : null;
}
const share = file => { if(file) navigator.share({ files: [file] }).catch(() => {}); };

function attach(host){
  if(current) current.detach();
  const canvas = host.canvas, E = {}, extras = [], pointers = new Map();
  const S = { open: false, tab: 'photo', frozen: false, job: null, done: false, shots: 0, last: null, recording: false, caps: null, path: null, subs: false };
  let shot = null, clip = null, orbiting = false, detached = false, running = false, seen = null, seenR = false, noteKey = null, prefs = {};
  try { prefs = JSON.parse(window.localStorage.getItem('stt.capture')) || {}; } catch(e){ /* stockage refusé */ }

  const lang = () => host.lang() || 'fr';
  const tx = (k, v) => t(lang(), k, v);
  const isProd = () => !!(typeof host.prod === 'function' ? host.prod() : host.prod);
  const view = () => { const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight; return { w, h, pr: canvas.width/w }; };
  const sizeFor = sel => dims(sel, view(), host.maxSize, { aspect: typeof host.aspect === 'function' ? host.aspect() : host.aspect });
  const focusM = () => E.focus ? focusAt(+E.focus.value, host.focusRange) : 100;

  const button = el('button', null, { type: 'button', id: 'capture-btn' });
  on(button, 'click', () => { if(S.open) close(); else open('photo'); });
  function syncButton(){
    const off = isProd();
    button.hidden = off; button.style.display = off ? 'none' : '';
    button.textContent = tx('label'); button.title = tx('label') + ' (F8)';
  }

  /* ---------- construction, à la première ouverture ---------- */
  function row(parent, key, control, id){
    const r = el('div', parent, id && { id }, 'r'), l = el('label', r, key && { 'data-t': key });
    if(control.id) l.htmlFor = control.id;
    r.appendChild(control);
    return r;
  }
  const btn = (parent, id, key) => el('button', parent, { type: 'button', id, 'data-t': key });
  const select = (parent, key, id) => { const s = el('select', null, { id }); row(parent, key, s); return s; };
  const check = (parent, key, id, checked) => { const c = el('input', null, { id, type: 'checkbox', checked }); row(parent, key, c); return c; };
  function segment(parent, key, id, attr, keys){
    const box = el('div', null, { id, role: 'group' }, 'g');
    keys.forEach(k => on(el('button', box, { type: 'button', 'data-t': k, ['data-' + attr]: k }), 'click', () => { box.dataset.value = k; videoUi(); keep(); }));
    row(parent, key, box);
    return box;
  }
  function slider(parent, key, id, max){
    const input = el('input', null, { id, type: 'range', min: 0, max, step: 1 });
    E[id] = el('output', row(parent, key, input, id === 'rec-dur' && 'rec-dur-row'), { id: id + '-v' });
    return input;
  }
  function addExtra(x){
    const type = x.type === 'select' ? 'select' : 'input', c = el(type, null, { id: x.id });
    if(x.type === 'check') c.type = 'checkbox';
    else if(type === 'input') Object.assign(c, { type: 'range', min: x.min, max: x.max, step: x.step || 1 });
    const line = row(x.tab === 'video' ? E.extraVideo : E.extraPhoto, null, c), item = { x, c, label: line.firstChild, out: el('output', line, { id: x.id + '-v' }) };
    on(c, x.type === 'range' ? 'input' : 'change', () => { x.set(x.type === 'check' ? c.checked : x.type === 'range' ? +c.value : c.value); extraUi(item); changed(); });
    extras.push(item);
  }
  function build(){
    if(E.panel) return;
    if(!document.getElementById('capture-css')) el('style', document.head, { id: 'capture-css', textContent: CSS });
    const P = E.panel = el('div', document.body, { id: 'capture', role: 'dialog', 'aria-labelledby': 'capture-title', hidden: true });
    const head = el('div', P, null, 'g');
    el('strong', head, { id: 'capture-title', 'data-t': 'title' }).style.flex = '1';
    E.close = el('button', head, { type: 'button', id: 'photo-close', textContent: '×' });
    const tabs = el('div', P, { role: 'tablist' }, 'g');
    ['photo', 'video'].forEach(n => { E[n + 'Tab'] = el('button', tabs, { type: 'button', id: 'capture-tab-' + n, role: 'tab', 'data-t': n }); on(E[n + 'Tab'], 'click', () => open(n)); });
    const F = E.photo = el('div', P, { id: 'photo', role: 'tabpanel' }), V = E.video = el('div', P, { id: 'video', role: 'tabpanel', hidden: true });

    E.look = el('select', null, { id: 'photo-look' }); E.lookRow = row(F, 'look', E.look);
    E.n = select(F, 'n', 'photo-n');
    E.size = select(F, 'size', 'photo-size');
    E.dims = el('div', F, { id: 'photo-dims' }, 's');
    E.extraPhoto = el('div', F);
    E.dof = slider(F, 'dof', 'photo-dof', 100);
    E.focus = slider(F, 'focus', 'photo-focus', 100);
    const b = el('div', F, null, 'g');
    E.go = btn(b, 'photo-go', 'go'); E.auto = btn(b, 'photo-auto', 'auto'); E.save = btn(b, 'photo-save', 'save'); E.share = btn(b, 'photo-share', 'share');
    E.save.disabled = E.share.hidden = true;
    E.prog = el('progress', F, { id: 'photo-prog', max: 1, value: 0, hidden: true });
    E.state = el('div', F, { id: 'photo-state', 'aria-live': 'polite' }, 's');
    el('div', F, { 'data-t': 'hint' }, 's');

    const r = prefs.rec || {};
    E.kind = segment(V, 'kind', 'rec-kind', 'k', ['frames', 'live']);
    E.kind.dataset.value = host.step && r.kind !== 'live' ? 'frames' : 'live';
    E.mode = segment(V, 'mode', 'rec-mode', 'r', ['fixed', 'free']);
    E.mode.dataset.value = r.mode === 'free' ? 'free' : 'fixed';
    E.dur = slider(V, 'dur', 'rec-dur', DUR.length - 1);
    E.dur.value = DUR.indexOf(DUR.includes(r.dur) ? r.dur : 10);
    E.vsize = select(V, 'size', 'rec-size');
    E.audio = check(V, 'audio', 'rec-audio', !!r.audio);
    E.subs = check(V, 'subs', 'rec-subs', r.subs !== false); E.subs.parentNode.hidden = !host.subtitle;
    E.extraVideo = el('div', V);
    E.path = el('output', null, { id: 'rec-path' }); row(V, 'file', E.path);
    const vb = el('div', V, null, 'g');
    E.rec = btn(vb, 'rec-go', 'rec'); E.vshare = btn(vb, 'rec-share', 'share'); E.vshare.hidden = true;
    E.rstate = el('div', V, { id: 'rec-state', 'aria-live': 'polite' }, 's');
    E.note = el('div', V, { id: 'rec-note' }, 's');

    E.view = el('canvas', document.body, { id: 'photo-view', hidden: true });
    E.badge = el('button', document.body, { type: 'button', id: 'recbadge', hidden: true });
    el('span', E.badge, { textContent: '● REC ' }); E.recT = el('span', E.badge, { id: 'rec-t' }); E.recBar = el('i', E.badge, { id: 'rec-bar' });

    (host.extras || []).forEach(addExtra);
    opts(E.n, [16, 32, 64, 128].map(n => [n, n])); E.n.value = prefs.n || 32;
    applyLanguage();
    E.size.value = (host.begin && prefs.size) || 0; E.vsize.value = (host.begin && r.size) || 0; E.dof.value = prefs.dof >= 0 ? prefs.dof : 0; E.focus.value = 50;

    on(E.close, 'click', () => close());
    on(E.look, 'change', () => { if(host.look) host.look(E.look.value || null); changed(); });
    [E.n, E.size, E.dof, E.focus].forEach(c => on(c, c.type === 'range' ? 'input' : 'change', () => { changed(); keep(); }));
    [E.dur, E.vsize, E.audio, E.subs].forEach(c => on(c, c === E.dur ? 'input' : 'change', () => { videoUi(); keep(); }));
    on(E.auto, 'click', () => { autoFocus(); changed(); });
    on(E.go, 'click', () => { if(S.job) cancel(); else develop(); });
    on(E.save, 'click', save);
    on(E.share, 'click', () => share(shot && shot.file));
    on(E.vshare, 'click', () => share(clip));
    on(E.view, 'click', () => { clearView(); setState('ready'); });
    on(E.rec, 'click', () => { if(S.recording) stop(); else record(panelTake()); });
    on(E.badge, 'click', () => stop());
  }
  function keep(){
    prefs = { n: +E.n.value, size: +E.size.value, dof: +E.dof.value, rec: { kind: E.kind.dataset.value, mode: E.mode.dataset.value, dur: DUR[+E.dur.value], size: +E.vsize.value, audio: E.audio.checked, subs: E.subs.checked } };
    try { window.localStorage.setItem('stt.capture', JSON.stringify(prefs)); } catch(e){ /* les réglages durent la visite */ }
  }

  /* ---------- textes et valeurs ---------- */
  function extraUi({ x, c, out }){
    const v = x.get();
    if(x.type === 'check') c.checked = !!v; else c.value = v;
    out.textContent = x.fmt ? x.fmt(v, lang()) : x.type === 'range' ? String(v) : '';
  }
  function applyLanguage(){
    if(!E.panel) return;
    [E.panel, E.badge].forEach(root => root.querySelectorAll('[data-t]').forEach(e => { e.textContent = tx(e.getAttribute('data-t')); }));
    E.close.setAttribute('aria-label', tx('close'));
    if(host.focusLabel) E.auto.textContent = host.focusLabel(lang());
    const sizes = list => (host.begin ? list : list.slice(0, 1)).map(([v, l]) => [v, v ? l : tx('screen')]);
    opts(E.size, sizes(SIZES));
    opts(E.vsize, sizes(SIZES.filter(s => s[0] <= 4096)));
    Array.from(E.n.options).forEach(o => { o.textContent = o.value + ' ' + tx('images'); });
    const looks = host.looks && host.looks();
    E.lookRow.hidden = !looks;
    if(looks) opts(E.look, [['', tx('std')]].concat(looks.list.filter(l => l[0] !== 'standard')));
    extras.forEach(item => {
      const x = item.x; item.label.textContent = x.label[lang()] || x.label.fr;
      if(x.type === 'select') opts(item.c, x.options.map(o => Array.isArray(o) ? o : [o, o]));
      extraUi(item);
    });
    ui();
  }
  function ui(){
    if(!E.panel) return;
    ['photo', 'video'].forEach(n => { E[n + 'Tab'].setAttribute('aria-selected', S.tab === n); E[n].hidden = S.tab !== n; });
    E.auto.hidden = !host.focusAuto;
    if(!S.job){
      const d = host.begin ? sizeFor(+E.size.value) : { w: canvas.width, h: canvas.height }, mp = d.w*d.h/1e6;
      E.dims.textContent = '→ ' + d.w + ' × ' + d.h + ' px · ' + mp.toFixed(1) + ' Mpx · ≈ ' + Math.round(mp*10) + ' ' + tx('mem') + (d.clamped ? ' · ' + tx('limited') + ' (' + host.maxSize + ' px)' : '');
    }
    const f = +E.dof.value, m = focusM();
    E['photo-dof'].textContent = f ? f + ' %' : tx('none');
    E['photo-focus'].textContent = m >= 1000 ? (m/1000).toFixed(m >= 10000 ? 0 : 1) + ' km' : Math.round(m) + ' m';
    E.go.textContent = tx(S.job ? 'cancel' : 'go');
    videoUi();
  }
  function videoUi(){
    if(!E.panel) return;
    const kind = E.kind.dataset.value, free = E.mode.dataset.value === 'free';
    E.kind.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.getAttribute('data-k') === kind); b.hidden = b.getAttribute('data-k') === 'frames' && !host.step; });
    E.mode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.getAttribute('data-r') === E.mode.dataset.value));
    E.dur.parentNode.hidden = free;
    E['rec-dur'].textContent = DUR[+E.dur.value] + ' s';
    E.audio.disabled = !host.audio || kind === 'frames';
    const plan = planFor(kind, E.audio.checked && !E.audio.disabled);
    S.path = plan.path; S.subs = !!(host.subtitle && E.subs.checked);
    E.path.textContent = !plan.path ? '—' : (plan.ext === 'mp4' ? 'MP4' : 'WebM') + ' · ' + (plan.path === 'B' ? 'MediaRecorder' : 'WebCodecs ' + plan.mime.split('=')[1].toUpperCase());
    E.note.textContent = noteKey ? tx(noteKey) : !plan.path ? (plan.reason ? tx(plan.reason) : '') : tx('note' + plan.path) + (free ? ' ' + tx('noteFree', { s: FREE_MAX[plan.path] }) : '');
    E.rec.textContent = tx(S.recording ? 'stop' : 'rec');
    E.rec.disabled = !S.recording && (!plan.path || !!S.job);
  }
  function setState(k, text){ if(E.state) E.state.textContent = text || tx(k); }
  function changed(){ if(S.done){ clearView(); setState('ready'); } ui(); }
  function autoFocus(){ if(host.focusAuto) E.focus.value = Math.round(focusSlider(host.focusAuto(), host.focusRange)); }
  function clearView(){ if(!E.view) return; E.view.hidden = true; S.done = false; shot = null; E.save.disabled = E.share.hidden = true; }

  /* ---------- cadrage à la souris ou au doigt ---------- */
  const spread = () => { const [a, b] = Array.from(pointers.values()); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const onDown = e => { pointers.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch(err){ /* déjà relâché */ } };
  const onUp = e => { pointers.delete(e.pointerId); };
  function onMove(e){
    const p = pointers.get(e.pointerId); if(!p) return;
    const before = pointers.size > 1 ? spread() : 0, dx = e.clientX - p[0], dy = e.clientY - p[1];
    p[0] = e.clientX; p[1] = e.clientY;
    if(S.job) return;
    if(pointers.size > 1) host.orbit(0, 0, (before - spread())*3); else host.orbit(dx, dy, 0);
  }
  const onWheel = e => { e.preventDefault(); if(!S.job) host.orbit(0, 0, e.deltaY); };
  function orbitListeners(active){
    if(!host.orbit || active === orbiting) return;
    orbiting = active; pointers.clear();
    const f = (active ? 'add' : 'remove') + 'EventListener';
    [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['wheel', onWheel]].forEach(([type, fn]) => canvas[f](type, fn, { passive: false }));
    canvas.style.touchAction = active ? 'none' : '';
  }

  /* ---------- ouverture et fermeture ---------- */
  function enterPhoto(){
    if(S.frozen) return;
    S.frozen = true; host.freeze(true); host.hideUi(true); orbitListeners(true);
    autoFocus(); setState('ready');
    const looks = host.looks && host.looks();
    if(looks){ E.look.value = looks.list.some(l => l[0] === looks.current && l[0] !== 'standard') ? looks.current : ''; if(host.look) host.look(E.look.value || null); }
  }
  function leavePhoto(){
    if(!S.frozen) return;
    cancel(); clearView(); orbitListeners(false);
    S.frozen = false; if(host.look) host.look(undefined); host.hideUi(false); host.freeze(false);
  }
  function open(tab){
    tab = tab === 'video' ? 'video' : 'photo';
    if(detached || isProd() || (tab === 'photo' && S.recording)) return false;
    if(!S.open && host.canOpen && !host.canOpen()) return false;
    build();
    S.open = true; S.tab = tab; E.panel.hidden = false;
    if(tab === 'video') leavePhoto();
    applyLanguage();
    if(tab === 'photo') enterPhoto(); else detect();
    ui();
    return true;
  }
  function close(){
    if(!S.open) return;
    leavePhoto();
    S.open = false; E.panel.hidden = true;
  }

  /* ---------- développement de la photo ---------- */
  const onLost = () => fail('lost');
  const frameAt = (J, jitter, aperture, read) => host.render({ jitter, aperture, focus: J ? J.focus : focusM(), width: (J && J.w) || canvas.width, height: (J && J.h) || canvas.height, read });
  function develop(){
    if(S.job) return S.job.promise;
    if(!(S.open && S.tab === 'photo') && !open('photo')) return Promise.resolve(null);
    clearView(); setState('dev');
    const J = { N: +E.n.value, n: 0, warm: 3, w: 0, h: 0, acc: null, t0: performance.now(), focus: focusM(), dof: +E.dof.value/100, begun: false };
    if(host.begin){
      const d = sizeFor(+E.size.value);
      if(host.begin('photo', { width: d.w, height: d.h, path: null }) === false){ setState('refused'); return Promise.resolve(null); }
      J.begun = true;
    }
    J.promise = new Promise(resolve => { J.resolve = resolve; });
    S.job = J; on(canvas, 'webglcontextlost', onLost);
    E.prog.hidden = false; E.prog.value = 0; ui();
    return J.promise;
  }
  /* fin du travail, réussi ou non : l'hôte reprend sa taille */
  function release(){
    const J = S.job; if(!J) return null;
    S.job = null; canvas.removeEventListener('webglcontextlost', onLost);
    if(J.begun && host.end) host.end('photo');
    E.prog.hidden = true;
    return J;
  }
  function fail(reason){ const J = release(); if(!J) return; setState(reason); ui(); J.resolve(null); }
  const cancel = () => fail('cancel');
  function step(){
    const J = S.job;
    try {
      if(J.warm > 0){ frameAt(J, [0, 0], [0, 0], false); J.warm--; return; }    /* les tampons prennent la taille */
      const t0 = performance.now(); let k = 0;
      while(J.n < J.N && (k === 0 || performance.now() - t0 < 60) && k < 8){
        const s = sample(J.n, J.N, J.dof, J.focus), r = frameAt(J, s.jitter, s.aperture, true);
        if(!r) return fail('lost');
        if(!J.acc){
          J.w = r.width; J.h = r.height;
          try { J.acc = new Uint16Array(J.w*J.h*3); } catch(e){ return fail('memory'); }
        } else if(r.width !== J.w || r.height !== J.h) return fail('sizeChanged');
        accumulate(J.acc, r.data, J.w*J.h);
        J.n++; k++;
      }
      E.prog.value = J.n/J.N; setState('dev', J.n + ' / ' + J.N);
      if(J.n >= J.N) finish();
    } catch(e){ console.error(e); fail('lost'); }
  }
  function finish(){
    const J = S.job, v = E.view;
    try {
      v.width = J.w; v.height = J.h;
      const g = v.getContext('2d'), im = g.createImageData(J.w, J.h);
      average(J.acc, J.N, J.w, J.h, im.data); g.putImageData(im, 0, 0);
    } catch(e){ return fail('memory'); }
    release();
    v.hidden = false; S.done = true; S.shots++; S.last = { w: J.w, h: J.h, n: J.N, ms: Math.round(performance.now() - J.t0) };
    /* le PNG est prêt d'avance : « Partager » exige d'agir dans le geste même */
    const mine = shot = { name: fileName(host.name, 'png', new Date()), file: null, blob: new Promise(resolve => v.toBlob(resolve, 'image/png')) };
    mine.blob.then(b => { if(b && shot === mine){ mine.file = shareable(b, mine.name); E.share.hidden = !mine.file; } });
    E.save.disabled = false;
    setState('ready', J.w + ' × ' + J.h + ' · ' + (S.last.ms/1000).toFixed(1) + ' s');
    ui(); J.resolve(S.last);
  }
  async function save(){
    const mine = shot; if(!mine) return 'error';
    let r = 'error';
    try { const b = await mine.blob; if(b) r = await deliver(b, mine.name); } catch(e){ console.error(e); }
    setState(r === 'saved' ? 'saved' : r === 'declined' ? 'notSaved' : 'noSave');
    return r;
  }

  /* ---------- vidéo : le chemin est choisi ici, l'exécution est dans __CAPTURE.video ---------- */
  const fullCaps = () => Object.assign({ webcodecs: null, recorder: null, stream: false }, S.caps, { step: !!host.step, audio: !!host.audio, ios: ios() });
  function planFor(kind, audio){
    if(!window.__CAPTURE.video) return { path: null, reason: 'noApi' };
    return S.caps ? videoPath(fullCaps(), { kind, audio }) : { path: null };
  }
  async function detect(){
    const V = window.__CAPTURE.video;
    if(V && !S.caps){
      try { S.caps = await V.detect(canvas); } catch(e){ console.error(e); S.caps = {}; }
      videoUi();
    }
  }
  const panelTake = () => ({ kind: E.kind.dataset.value, seconds: E.mode.dataset.value === 'free' ? 0 : DUR[+E.dur.value], width: +E.vsize.value, audio: E.audio.checked && !E.audio.disabled, subs: S.subs });
  function progress(seconds, total){
    if(!E.badge) return;
    E.recT.textContent = Math.floor(seconds) + ' s';
    E.recBar.style.width = total ? Math.min(100, 100*seconds/total) + '%' : '0';
  }
  function note(code){ noteKey = code || null; videoUi(); }
  async function record(o){
    const V = window.__CAPTURE.video;
    o = Object.assign({ kind: host.step ? 'frames' : 'live', seconds: 0, width: 0, audio: false, subs: false }, o);
    if(!V || detached || isProd()) return null;
    if(S.job || S.recording){ note('busy'); return null; }
    build(); leavePhoto();
    S.recording = true; noteKey = null; clip = null; E.vshare.hidden = true;
    let result = null;
    try {
      await detect();
      const plan = planFor(o.kind, o.audio);
      if(!plan.path) noteKey = plan.reason;
      else if(S.recording){                                   /* pas arrêté pendant la détection */
        E.badge.hidden = false; progress(0, o.seconds); E.rstate.textContent = tx('recording'); videoUi();
        running = true;
        result = await V.start(cap, Object.assign(o, { path: plan.path, ext: plan.ext, mime: plan.mime, audio: plan.audio }));
      }
    } catch(e){ console.error(e); noteKey = 'encoder'; }
    S.recording = running = false; E.badge.hidden = true; E.rstate.textContent = '';
    if(result && result.blob){
      clip = shareable(result.blob, result.name); E.vshare.hidden = !clip;
      E.rstate.textContent = result.name + ' · ' + (result.bytes/1e6).toFixed(1) + ' ' + tx('mem');
      if(o.download !== false) await deliver(result.blob, result.name);
    }
    videoUi();
    return result;
  }
  function stop(){
    cancel();
    if(!S.recording) return;
    if(running) window.__CAPTURE.video.stop(); else S.recording = false;      /* pas encore lancé : abandon */
  }

  /* ---------- boucle de l'hôte ---------- */
  function frame(dt){
    if(S.recording) return !!window.__CAPTURE.video.frame(dt);
    if(!S.open || S.tab !== 'photo') return false;
    if(S.job) step(); else if(!S.done) frameAt(null, [0, 0], [0, 0], false);
    return true;
  }
  function after(){ if(S.recording) window.__CAPTURE.video.after(); }

  /* ---------- clavier : F8, Maj+F8, alias, Échap ---------- */
  function handle(e){
    if(isProd()) return false;
    const tg = e.target, inside = !!(E.panel && tg && tg.nodeType && E.panel.contains(tg));   /* window n'est pas un nœud */
    const typing = !inside && !!tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || !!tg.isContentEditable);
    const eat = prevent => { if(prevent) e.preventDefault(); e.stopImmediatePropagation(); return true; };
    if(e.code === 'Escape' && S.open){ close(); return eat(true); }
    const f8 = e.code === 'F8';
    if((f8 || (!e.shiftKey && (host.alias || []).includes(e.code))) && !typing && !e.ctrlKey && !e.metaKey && !e.altKey){
      let done = true;
      if(!e.repeat){
        if(f8 && e.shiftKey){
          if(S.recording) stop(); else if(S.open && S.tab === 'video') record(panelTake()); else done = open('video');
        } else if(S.open && (S.tab === 'photo' || S.recording)) close();
        else done = open(S.recording ? 'video' : 'photo');
      }
      return done && eat(true);
    }
    if(!S.open || /^(Tab|F\d+)$/.test(e.code)) return false;
    return !inside && !typing && S.tab === 'photo' && eat(false);   /* hors du panneau, le produit ne reçoit pas ces touches */
  }
  /* un hôte peut aiguiller lui-même le clavier : un même événement n'est traité qu'une fois */
  function key(e){ if(e !== seen){ seen = e; seenR = handle(e); } return seenR; }

  const onResize = () => { if(S.open) ui(); };
  function refresh(){
    syncButton();
    if(isProd()){ stop(); close(); return; }
    applyLanguage();
  }
  function detach(){
    if(detached) return;
    stop(); close(); detached = true;
    window.removeEventListener('keydown', key, true); window.removeEventListener('resize', onResize);
    [button, E.panel, E.view, E.badge].forEach(n => { if(n) n.remove(); });
    if(current === cap) current = null;
  }

  const cap = {
    open, close, isOpen: () => S.open, button, frame, after, develop, save, record, stop, key, refresh, detach,
    state: () => ({ open: S.open, tab: S.tab, frozen: S.frozen, busy: !!S.job, recording: S.recording, done: S.done, shots: S.shots, last: S.last, path: S.path, caps: S.caps && fullCaps(), subs: S.subs }),
    /* pour __CAPTURE.video : hôte, taille affichée, avancement du badge, raison d'un échec (code de core.REASONS) */
    host, view, progress, note
  };
  on(window, 'keydown', key, true);
  on(window, 'resize', onResize);
  syncButton();
  current = cap;
  return cap;
}

window.__CAPTURE = { core, attach, version: '1.0.0' };
})();
