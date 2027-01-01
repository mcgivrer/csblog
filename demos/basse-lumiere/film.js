// Basse-Lumière — vidéo (Maj+F8) : la partie est filmée pendant que l'on joue, sans le bandeau, avec le son du jeu. L'enregistrement est celui du moteur commun avec STT (moteur/interface/capture-video.js) :
// avec le son, par l'enregistreur du navigateur ; sans le son, image par image vers un fichier WebM. Rien n'est chargé avant le premier film.
const MOTS = { noApi: 'Ce navigateur ne sait pas enregistrer de vidéo.', noStream: 'Ce navigateur ne sait pas filmer l\'image.', audioDead: 'Le son n\'a pas pu être pris : film muet.', memory: 'Mémoire insuffisante.', sizeChanged: 'La fenêtre a changé de taille : le film s\'arrête là.', encoder: 'L\'enregistrement a échoué.', lost: 'L\'affichage 3D a été perdu.', busy: 'Un film est déjà en cours.' };
export function makeFilm({ ren, son, nom, avance, mot }) { // avance(secondes, durée) ; mot(texte) : incident à dire
  let L = null, caps = null, on = false, vignette = null;
  const lib = async () => { if (!L) { await import('./moteur/interface/capture-video.js'); L = (await import('./moteur/interface/capture.js')).CAPTURE; } caps ??= await L.video.detect(ren.domElement); return L; };
  const chemin = async avecSon => { const { core } = await lib(), n = navigator; return core.videoPath({ ...caps, step: false, audio: true, ios: core.isIOS(n.userAgent, n.platform, n.maxTouchPoints) }, { kind: 'live', audio: avecSon }); };
  return {
    get on() { return on; }, chemin, raison: k => MOTS[k] || '',
    // Rend { blob, nom, bytes, seconds, image } ou rien. s : durée en secondes, 0 pour filmer jusqu'à l'arrêt
    async filme({ s = 0, avecSon = true }) {
      if (on) return null; on = true; vignette = null; try { const p = await chemin(avecSon); if (!p.path) { mot(MOTS[p.reason] || MOTS.noApi); return null; } const c = ren.domElement, cap = { host: { canvas: c, name: 'film', auteur: 'basse-lumiere', maxSize: 4096, audio: v => v ? { stream: son.A.tap() } : (son.A.untap(), {}) }, view: () => ({ w: c.clientWidth, h: c.clientHeight, pr: 1 }), progress: avance, note: k => MOTS[k] && mot(MOTS[k]) };
        const r = await L.video.start(cap, { path: p.path, ext: p.ext, mime: p.mime, audio: p.audio, seconds: s, width: 0, subs: false, kind: 'live' }); return r && r.blob ? { ...r, nom: nom() + (/mp4/.test(r.mime) ? '.mp4' : '.webm'), image: vignette } : null; } catch (e) { console.warn('Film :', e); mot(MOTS.encoder); return null; } finally { on = false; }
    },
    arrete() { if (on) L?.video.stop(); },
    apres() { if (!on || !L) return; if (!vignette && ren.domElement.width) { const s = ren.domElement, k = Math.min(1, 560 / s.width), c = document.createElement('canvas'); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k); try { c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); vignette = c; } catch { } } L.video.after(); }, // juste après le rendu, tant que l'image est sur la toile
  };
}
