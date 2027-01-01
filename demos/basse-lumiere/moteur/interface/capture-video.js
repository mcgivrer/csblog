/* Exécution vidéo de la capture commune (SPEC-031 § 7, lot CAP1), appelée par la poignée de capture.js seulement.
   A : image par image (host.step), encodeur de CLIP · B : MediaRecorder sur la toile · C : encodeur de CLIP au rythme
   de l'horloge. Replis : A → B sans son, C → B. Au chargement, rien n'est créé ni écouté. */
import { CAPTURE } from './capture.js';
import { CLIP } from './clip.js';

const core = CAPTURE.core, FPS = 30, WARM = 3, STALL = 10000;   /* STALL : ms sans image avant de couper (chemin C) */
const WEBM = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], MP4 = ['video/mp4'];
let probed = null, known = null, job = null;

const recorderType = list => (window.MediaRecorder && list.find(m => MediaRecorder.isTypeSupported(m))) || '';
const ios = () => core.isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

/* ---------- ce que sait le navigateur ---------- */
async function probe(canvas){
  let webcodecs = null;
  if(CLIP && window.VideoEncoder && window.VideoFrame){
    webcodecs = { vp9: false, vp8: false };
    for(const [name, codec] of [['vp9', 'vp09.00.31.08'], ['vp8', 'vp8']]){
      try { const r = await VideoEncoder.isConfigSupported({ codec, width: 1280, height: 720, bitrate: 5e6, framerate: FPS }); webcodecs[name] = !!(r && r.supported); }
      catch(e){ /* configuration refusée */ }
    }
  }
  const webm = !!recorderType(WEBM), mp4 = !!recorderType(MP4);
  return (known = { webcodecs, recorder: webm || mp4 ? { webm, mp4 } : null, stream: !!canvas.captureStream });
}
const detect = canvas => probed || (probed = probe(canvas));

/* ---------- image : la toile, ou sa copie sous-titrée ---------- */
function caption(g, text, w, h){
  const size = Math.max(12, Math.round(h/22)), words = text.split(/\s+/), lines = [''];
  g.font = '600 ' + size + 'px system-ui,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineJoin = 'round';
  g.lineWidth = size/4; g.strokeStyle = '#000'; g.fillStyle = '#fff';
  words.forEach(word => {
    const last = lines[lines.length - 1], next = last ? last + ' ' + word : word;
    if(last && g.measureText(next).width > w*.9) lines.push(word); else lines[lines.length - 1] = next;
  });
  if(lines.length > 2){ lines.length = 2; lines[1] += '…'; }
  lines.forEach((line, i) => {
    const y = h - size*.8 - (lines.length - 1 - i)*size*1.25;
    g.strokeText(line, w/2, y, w*.96); g.fillText(line, w/2, y, w*.96);
  });
}
/* à appeler dans la tâche même du rendu : la toile 3D n'est pas conservée au-delà */
function source(J){
  if(!J.mix) return J.host.canvas;
  J.g.drawImage(J.host.canvas, 0, 0, J.w, J.h);
  const text = String(J.host.subtitle() || '').trim();
  if(text) caption(J.g, text, J.w, J.h);
  return J.mix;
}

/* ---------- fin ---------- */
/* l'hôte reprend sa taille et son son dès que les images sont prises, avant la fin de l'encodage */
function release(J){
  if(J.released) return;
  J.released = true; clearTimeout(J.timer); clearInterval(J.clock);
  if(J.onLost) J.host.canvas.removeEventListener('webglcontextlost', J.onLost);
  if(J.track) J.track.stop();
  try {
    if(J.begun && J.host.end) J.host.end('video');
    if(J.heard) J.host.audio(false);
  } catch(e){ console.error(e); }
}
function settle(J, result){
  release(J);
  if(job === J) job = null;
  J.resolve(result);
}
function fail(J, code){
  if(J.ending) return;
  J.ending = true;
  if(code) J.cap.note(code);
  if(J.enc) J.enc.abort();
  settle(J, null);
}
function result(J, blob, mime, frames, seconds){
  const ext = /mp4/.test(mime) ? 'mp4' : 'webm';
  return { blob, name: core.fileName(J.host.name, ext, new Date()), mime, bytes: blob.size, frames, seconds, path: J.path, audio: !!(J.path === 'B' && J.tracks.length) };
}
/* fin demandée (durée atteinte, arrêt, incident) : ce qui est filmé est gardé */
async function finish(J){
  if(J.ending) return;
  if(J.path === 'B'){
    if(!J.rec){ fail(J); return; }
    J.ending = true; clearTimeout(J.timer); clearInterval(J.clock);
    requestFrame(J);
    if(J.rec.state !== 'inactive') J.rec.stop();                  /* la suite dans onstop */
    return;
  }
  if(!J.n){ fail(J); return; }
  J.ending = true; release(J);
  try {
    const r = await J.enc.finish();
    settle(J, result(J, r.blob, r.mime, r.frames, r.frames/FPS));
  } catch(e){
    console.error(e); J.cap.note(e instanceof RangeError ? 'memory' : 'encoder');
    J.enc.abort(); settle(J, null);
  }
}

/* ---------- B : MediaRecorder ---------- */
const requestFrame = J => { if(J.track && J.track.requestFrame) try { J.track.requestFrame(); } catch(e){ /* les images viennent du rendu */ } };
function record(J, tracks){
  const stream = source(J).captureStream(FPS);
  J.track = stream.getVideoTracks()[0];
  tracks.forEach(t => stream.addTrack(t));
  const ext = core.videoPath({ recorder: known.recorder, stream: true, ios: ios() }, { kind: 'live' }).ext;
  const mimeType = recorderType(ext === 'mp4' ? MP4 : WEBM), rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: core.bitrate(J.w, J.h) });
  const parts = [];
  rec.ondataavailable = e => { if(e.data && e.data.size) parts.push(e.data); };
  rec.onerror = e => { console.error(e.error || e); J.cap.note('encoder'); finish(J); };
  rec.onstop = () => {
    J.ending = true;
    const mime = rec.mimeType || mimeType, blob = new Blob(parts, { type: mime.split(';')[0] });
    if(!blob.size) J.cap.note('encoder');
    settle(J, blob.size ? result(J, blob, mime, J.n, (performance.now() - J.t0)/1000) : null);
  };
  rec.start();                                                    /* d'un seul bloc, comme CLIP */
  J.rec = rec;
}
function startRecorder(J){
  try { record(J, J.tracks); }
  catch(e){
    if(!J.tracks.length) throw e;
    console.error(e); J.tracks = []; J.track.stop(); J.cap.note('audioDead');
    record(J, J.tracks);                                          /* la piste son est refusée : sans elle */
  }
  requestFrame(J);
}
/* prise en temps réel : départ après les images de chauffe, arrêt à l'horloge */
function go(J){
  J.t0 = performance.now();
  const limit = J.max/FPS;
  if(J.path === 'B') startRecorder(J); else add(J, 1);
  /* C s'arrête au compte d'images dans after() ; la minuterie ne sert que si l'hôte ne rend plus (réarmée à chaque image) */
  J.timer = setTimeout(() => finish(J), limit*1000 + (J.path === 'B' ? 0 : STALL));
  J.clock = setInterval(() => J.cap.progress((performance.now() - J.t0)/1000, J.total), 200);
}
/* l'image courante à la case n − 1 (30 i/s) ; J.n compte les cases, encodées ou sautées */
function add(J, n){ J.enc.add(source(J), n - 1); J.n = n; }

/* ---------- départ ---------- */
/* repli vers l'enregistreur du navigateur, sans son */
function toRecorder(J){
  if(!known.recorder || !J.host.canvas.captureStream) return false;
  J.path = 'B'; J.tracks = [];
  return true;
}
async function setup(J, o){
  const { host, cap } = J, canvas = host.canvas;
  await detect(canvas);
  if(o.audio && host.audio){
    J.heard = true;
    let a = null;
    try { a = await host.audio(true); } catch(e){ console.error(e); }
    J.tracks = a && a.stream ? a.stream.getAudioTracks() : [];
    if(a && a.note) cap.note(a.note); else if(!J.tracks.length) cap.note('audioDead');
  }
  if(J.stopped) return fail(J);
  if(host.begin){
    const aspect = typeof host.aspect === 'function' ? host.aspect() : host.aspect;
    const d = core.dims(o.width, cap.view(), host.maxSize, { aspect, even: true });
    if(host.begin('video', { width: d.w, height: d.h, path: J.path }) === false) return fail(J, 'refused');
    J.begun = true;
  }
  J.w = canvas.width; J.h = canvas.height;
  if(o.subs && host.subtitle){
    J.mix = document.createElement('canvas'); J.mix.width = J.w; J.mix.height = J.h;
    J.g = J.mix.getContext('2d');
  }
  J.onLost = () => { cap.note('lost'); finish(J); };
  canvas.addEventListener('webglcontextlost', J.onLost);
  if(J.path !== 'B'){
    try {
      J.enc = await CLIP.create(canvas).encoder({ width: J.w - J.w % 2, height: J.h - J.h % 2, bitrate: core.bitrate(J.w, J.h), fps: FPS, auteur: J.host.auteur });
    } catch(e){
      console.error(e);
      if(!toRecorder(J)) return fail(J, 'encoder');
    }
    if(J.ending){ if(J.enc) J.enc.abort(); return; }              /* perdu pendant la préparation */
  }
  if(J.stopped) return fail(J);
  const limit = o.seconds || core.FREE_MAX[J.path];
  J.total = o.seconds; J.max = Math.max(1, Math.round(limit*FPS));
  J.ready = true;
}
function start(cap, o){
  if(job){ cap.note('busy'); return Promise.resolve(null); }
  const J = job = { cap, host: cap.host, path: o.path, tracks: [], n: 0, warm: WARM, ready: false };
  return new Promise(resolve => {
    J.resolve = resolve;
    setup(J, o).catch(e => { console.error(e); fail(J, 'encoder'); });
  });
}
function stop(){
  const J = job; if(!J) return;
  J.stopped = true;
  if(J.ready) finish(J);
}

/* ---------- boucle de l'hôte ---------- */
/* A seulement : le module avance le temps et rend ; vrai = l'hôte ne rend pas */
function frame(){
  const J = job;
  if(!J || !J.ready || J.ending || J.path !== 'A') return false;
  if(J.enc.queue > 8) return true;                                /* l'encodeur suit d'abord */
  try {
    /* l'instant est posé, puis rendu quand tout est là : une partie de l'image peut venir d'ailleurs (la ville, dans son cadre) */
    if(!J.pose && J.warm <= 0){ if(J.host.step(1/FPS) === false){ finish(J); return false; } J.pose = true; }
    if(J.host.attend && J.host.attend()) return true;
    if(J.pose){ J.pose = false; J.drawn = true; } else J.warm--;
    const c = J.host.canvas;
    J.host.render({ jitter: [0, 0], aperture: [0, 0], focus: J.host.focusAuto ? J.host.focusAuto() : 100, width: c.width, height: c.height, read: false });
  } catch(e){ console.error(e); J.cap.note('lost'); finish(J); }
  return true;
}
function after(){
  const J = job;
  if(!J || !J.ready || J.ending) return;
  try {
    const c = J.host.canvas;
    if(c.width !== J.w || c.height !== J.h){ J.cap.note('sizeChanged'); finish(J); return; }
    if(J.path === 'A'){
      if(!J.drawn) return;
      J.drawn = false; add(J, J.n + 1);
      J.cap.progress(J.n/FPS, J.total);
    } else if(J.warm > 0){
      if(--J.warm === 0) go(J);
      return;
    } else if(J.path === 'C'){
      /* 30 i/s à l'horloge : en avance, l'image est sautée ; en retard, elle est datée de sa case. Encodeur
         débordé (file > 8) : sautée aussi, sauf la dernière, pour que l'arrêt reste court et la durée juste */
      const due = Math.min(J.max, Math.floor((performance.now() - J.t0)*FPS/1000) + 1);
      if(due > J.n && (J.enc.queue <= 8 || due === J.max)) add(J, due);
      clearTimeout(J.timer); J.timer = setTimeout(() => finish(J), Math.max(0, J.max*1000/FPS - (performance.now() - J.t0)) + STALL);
    } else {
      source(J); requestFrame(J); J.n++;
      return;
    }
    if(J.n >= J.max) finish(J);
  } catch(e){ console.error(e); J.cap.note('encoder'); finish(J); }
}

CAPTURE.video = { detect, start, frame, after, stop };
