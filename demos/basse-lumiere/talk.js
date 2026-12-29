// Basse-Lumière — dialogues. Deux moteurs, mêmes faits : Gemini Nano (dans Chrome, en local) ou répliques écrites.
import { T, tel, langue, intention, nano as consignes } from './langues.js';
const LANG = () => ({ expectedInputs: [{ type: 'text', languages: [langue()] }], expectedOutputs: [{ type: 'text', languages: [langue()] }] }); // l'habitant lit et répond dans la langue choisie
export const framed = (() => { try { return self !== self.top; } catch { return true; } })();

// 'available' | 'downloadable' | 'downloading' | 'absent' (navigateur) | 'blocked' (cadre) | 'unavailable' (machine)
export async function nanoState() {
  if (!('LanguageModel' in self)) return framed && /Chrome\//.test(navigator.userAgent) ? 'blocked' : 'absent';
  try { const s = await LanguageModel.availability(LANG()); return s === 'unavailable' && framed ? 'blocked' : s; } catch { return framed ? 'blocked' : 'unavailable'; }
}
export const WHY = {
  absent: 'Gemini Nano demande Chrome sur ordinateur. Les habitants utilisent leurs répliques écrites.',
  blocked: 'Gemini Nano n\'est pas accessible quand le jeu est affiché dans Claude. Ouvert depuis sa propre adresse dans Chrome, il s\'active ici.',
  unavailable: 'Chrome n\'autorise pas Gemini Nano ici : machine incompatible, ou IA locale désactivée dans chrome://settings/ai. Les habitants utilisent leurs répliques écrites.',
};
export async function nanoDownload(on) { const s = await LanguageModel.create({ ...LANG(), monitor(m) { m.addEventListener('downloadprogress', e => on(e.loaded)); } }); s.destroy(); }

const pct = v => Math.round(v * 100), CL = ['très modeste', 'moyenne', 'aisée'];
export function facts(i, w) { // tout vient de la simulation, rien n'est inventé
  return [`Tu es ${i.name}, ${i.age} ans, ${i.job}. Condition ${CL[i.cls]}. Tu habites ${i.home}. Tu as ${i.money} crédits en poche.`, `En ce moment : ${i.now}.`, `Faim ${pct(i.hunger)} %, énergie ${pct(i.energy)} %, moral ${pct(i.fun)} %, soif ${pct(i.soif || 0)} %.${i.foyer ? ` Provisions à la maison : ${i.foyer.j < .5 ? 'presque rien' : Math.round(i.foyer.j) + ' jours'}.` : ''}${i.cand > 0 ? ` Tu cherches du travail, ${i.cand} entretiens passés.` : ''}`, `Proche : ${i.friend}.${i.hasJob ? ` Tu prends ton service à ${Math.floor(i.shift)} h.` : ''}`, `Il est ${w.clock}, temps : ${w.sky}. Lieu : ${w.where}.`, w.cut ? `Le réacteur 2 est en panne : ${w.cut} îlots sans courant, jamais la Couronne.` : 'Le courant est stable.', w.dry ? `${w.dry} restaurants sont en rupture de stock.` : 'Les restaurants sont ravitaillés.', w.met > 1 ? `Tu as déjà croisé cette personne ${w.met - 1} fois, confiance ${w.trust}/5.` : `Tu ne connais pas cette personne, un coursier qui porte ${w.habit}.`].join(' ');
}
const SYS = f => `Tu joues un habitant de Basse-Lumière, ville cyberpunk pluvieuse dominée par les tours de la Couronne. ${f}
Règles : réponds en français, à la première personne, en une ou deux phrases courtes, orales et concrètes. Reste ce personnage. Ton humeur suit ta faim, ta fatigue et ton argent. N'invente ni lieu ni prix. Si tu ignores une chose, dis-le simplement. Pas de guillemets, pas de didascalies.`;

export class Talk {
  constructor(i, world) { this.i = i; this.w = world; this.n = 0; this.s = null; this.used = new Set(); this.last = ''; }
  async nano() { this.ac = new AbortController(); const N = consignes(); this.s = await LanguageModel.create({ ...LANG(), initialPrompts: [{ role: 'system', content: N ? N.consigne(N.faits(this.i, { ...this.w, pct }, T)) : SYS(facts(this.i, this.w)) }, { role: 'user', content: N?.bonsoir || 'Bonsoir.' }, { role: 'assistant', content: T(this.pick('salut')) }] }); }
  close() { this.shut = true; try { this.ac?.abort(); this.s?.destroy(); } catch { } this.s = null; }
  async reply(text, topic, extra, on) { // topic : action choisie ; extra : fait vérifié renvoyé par la simulation
    this.n++; const t = topic || intent(text);
    if (this.s) try {
      const q = text + (extra ? consignes()?.glisser(T(extra)) || `\n(Fait exact à glisser dans ta réponse : ${extra})` : ''), to = setTimeout(() => this.ac.abort(), 25000); let out = '';
      for await (const c of this.s.promptStreaming(q, { signal: this.ac.signal })) { out += c; if (this.shut) break; on(tel(clean(out))); if (out.length > 420) break; } clearTimeout(to);
      if (this.shut) return; out = clean(out); if (out) { this.last = t; on(tel(out), true); return; }
    } catch { if (this.shut) return; this.ac = new AbortController(); }
    const a = this.pick(t, extra); this.last = t; await new Promise(r => setTimeout(r, 350 + Math.random() * 500)); if (!this.shut) on(a, true);
  }
  pick(t, extra) { const L = LINES[t](this.i, this.w, extra, this).filter(Boolean), k = L.filter(l => !this.used.has(l)), a = (k.length ? k : L)[Math.floor(Math.random() * (k.length || L.length))]; this.used.add(a); return a; }
}
const clean = s => { s = s.replace(/\*[^*]*\*/g, '').replace(/^[\s«"“]+|[\s»"”]+$/g, '').replace(/\s+/g, ' '); if (s.length > 320) { const k = s.lastIndexOf('.', 320); s = s.slice(0, k > 60 ? k + 1 : 320); } return s; };
const RULES = [['adieu', /au revoir|adieu|bonne (nuit|soir)|à plus|salut !?$|je (file|m'en vais)/i], ['merci', /merci/i], ['manger', /mang|faim|bouffe|resto|restaurant|ramen|bol\b|soupe/i], ['course', /coursier|colis|livr|course|du (travail|boulot) pour moi/i], ['metier', /travail|boulot|métier|job|emploi|service|patron/i], ['trajet', /où (allez|vas|vous all)|vas-tu|allez-vous|destination|pressé|que faites|tu fais quoi|vous faites/i], ['argent', /argent|crédit|loyer|cher|payer|pauvre|riche|salaire/i], ['courant', /courant|panne|lumière|électri|réacteur|noir|délest/i], ['couronne', /couronne|corpo|hélion|tour|puissant|élite|injust/i], ['ami', /ami|famille|proche|seul|copain|copine|mari|femme|enfant/i], ['maison', /habit|log|maison|appart|chez (vous|toi)|quartier/i], ['pluie', /pluie|pleut|temps|météo|ciel|neige|froid|chaud|saison|hiver|été\b/i], ['nom', /nom|qui (êtes|es)|appel|âge/i], ['arbre', /arbre|hologramme|plante|nature|forêt/i], ['humeur', /ça va|comment (allez|vas)|fatigu|moral|heureu|triste|dormi/i], ['ville', /ville|basse|vivre|monde|futur|ici/i], ['salut', /bonjour|bonsoir|salut|hey|coucou/i], ['insulte', /idiot|con\b|connard|imbécile|débile|dégage|merde/i]];
const intent = s => intention(s) || (RULES.find(([, r]) => r.test(s)) || ['autre'])[0];
const poor = i => i.money < 40, tired = i => i.energy < .32, hungry = i => i.hunger > .55;
const LINES = {
  salut: (i, w) => w.met > 1 ? [w.trust > 2 ? w.jaune ? 'Ah, le ciré jaune ! Ça fait plaisir.' : 'Ah, vous revoilà ! Ça fait plaisir.' : 'Encore vous.', w.jaune ? 'On s\'est déjà croisés, non ? Je n\'oublie pas un ciré pareil.' : 'On s\'est déjà croisés, non ? Je n\'oublie pas un visage.', `${w.trust > 2 ? 'Tiens, mon coursier préféré' : 'Tiens, le coursier'}. Quoi de neuf ?`] : [tired(i) && 'Hm ? Pardon, je dormais debout.', hungry(i) && 'Faites vite, j\'ai l\'estomac dans les bottes.', i.cls === 2 ? 'Oui ? Vous avez une livraison pour moi ?' : 'Bonsoir. Vous cherchez quelqu\'un ?', w.rain ? 'Bonsoir. Collez-vous au mur, ça mouille moins.' : 'Bonsoir. Enfin un peu de temps sec.', 'On se connaît ?'],
  manger: (i, w, x) => x ? [`Allez là : ${x}.`, `Franchement ? ${x}. Et ne traînez pas, ça part vite.`, `Moi j'irais à cette adresse : ${x}.`] : [hungry(i) ? 'Ne m\'en parlez pas, je mangerais mon écharpe.' : 'J\'ai mangé il n\'y a pas longtemps, merci.', w.dry ? `${w.dry} cuisines à sec ce soir. Les camions n'avancent pas.` : 'Tant que les camions des Forges passent, on mange.'],
  course: (i, w, x) => x ? [`Justement, j'attends quelque chose : ${x}.`, `Vous tombez bien, j'ai ${x}. Faites attention, c'est fragile.`] : ['Rien pour vous ce soir, désolé.', poor(i) ? 'Je n\'ai pas de quoi payer un coursier, vous pensez bien.' : 'J\'ai déjà quelqu\'un pour ça.', 'Repassez quand on se connaîtra mieux.'],
  donner: i => [poor(i) ? 'Vous êtes sérieux ? … Merci. Vraiment, merci.' : 'C\'est gentil, mais gardez-en pour vous.', poor(i) ? 'Avec ça, je mange ce soir. Je ne l\'oublierai pas.' : 'Les gens ne font plus ça, ici. Merci.'],
  metier: i => i.hasJob ? [`Moi ? ${i.job[0].toUpperCase() + i.job.slice(1)}. Service à ${Math.floor(i.shift)} h, huit heures et demie debout.`, i.cls === 0 ? 'Neuf crédits de l\'heure. Faites le calcul avec le loyer.' : i.cls === 2 ? 'Le poste paie bien. Il coûte le reste.' : 'C\'est un travail. Ça paie la chambre, pas la vue.', 'Tant que la machine ne sait pas le faire mieux que moi, j\'ai une place.'] : i.age >= 68 ? ['À mon âge ? J\'ai assez donné. Maintenant, je regarde passer les autres.', 'Retraite. Un bien grand mot pour une petite somme.'] : ['Je cherche. Les Forges n\'embauchent plus, ou pas des gens comme moi.', 'Sans emploi. Dites-le moins fort, voulez-vous.'],
  trajet: i => [`${i.now}. Voilà, vous savez tout.`, `Moi ? ${i.now}.`],
  argent: i => [i.cls === 2 ? 'L\'argent n\'est pas le problème. Le temps, si.' : `Il me reste ${i.money} crédits. Et le loyer tombe à six heures.`, poor(i) ? 'On en reparle le jour où j\'en ai.' : 'Je m\'en sors. Ne me demandez pas comment.', i.cls === 0 && 'Trente-huit crédits par jour pour douze mètres carrés. Et l\'eau est en option.'],
  courant: (i, w) => w.cut ? [`${w.cut} îlots dans le noir. Et là-haut, la Couronne clignote comme un sapin.`, 'Le réacteur 2, encore. Ils coupent Bas-Port en premier, toujours.'] : ['Ce soir, ça tient. Touchez du bois. Enfin, du plastique.', 'Quand ça coupe, on sort les bougies. C\'est presque joli.'],
  couronne: i => i.cls === 2 ? ['La Couronne nourrit cette ville, quoi qu\'on en dise.', 'Vous idéalisez. Là-haut aussi, on dort mal.'] : ['La Couronne ? Je la vois tous les jours. Elle ne m\'a jamais vu.', 'Ils ont la lumière, on a le reflet. Regardez par terre.', 'Je préfère ne pas parler des tours dans la rue.'],
  ami: i => [`Il y a ${i.friend}. On se retrouve quand nos horaires veulent bien.`, `Sans ${i.friend}, j'aurais quitté la ville depuis longtemps.`],
  maison: i => [`${i.home}. Les murs sont fins, mais je connais les voisins.`, `J'habite ${i.home}. On s'y fait.`],
  pluie: (i, w) => w.snow ? ['Elle est grise avant de toucher le sol. Mais les gosses s\'en moquent.', 'Les camions patinent, les rayons se vident. Voilà ce que c\'est, la neige.'] : w.T > 28 ? ['Trente degrés à l\'ombre des tours. Et encore, on a de l\'ombre.', 'La clim, c\'est pour la Couronne.'] : w.T < -3 ? ['On gèle. Ne restez pas immobile.', 'À cette température, même les néons grésillent.'] : w.rain ? ['Elle a un goût de métal, vous avez remarqué ?', 'Sans la pluie, on verrait la crasse. Alors je dis merci.', 'Trois jours que mes chaussures ne sèchent plus.'] : ['Profitez-en, ça ne dure jamais.', 'Pas une goutte. C\'en est inquiétant.'],
  nom: (i, w) => [`${i.name}. ${i.age} ans, à ce qu'on m'a dit.`, w.capuche ? `Je m'appelle ${i.name.split(' ')[0]}. Et vous, sous la capuche ?` : `Je m'appelle ${i.name.split(' ')[0]}. Et vous ?`],
  arbre: () => ['L\'Arbre ? Il ne perd jamais ses feuilles, lui. Ceux du trottoir font ce qu\'ils peuvent.', 'Je passe devant chaque soir. C\'est de la lumière, mais ça repose.'],
  humeur: i => [tired(i) ? 'Je tiens debout par habitude.' : hungry(i) ? 'J\'ai faim, donc non, ça ne va pas fort.' : i.fun < .4 ? 'Bof. Il faudrait que je sorte un peu.' : 'Ça va. Mieux que la moyenne, je crois.', i.fun > .7 && 'Bonne soirée, pour une fois.', poor(i) && 'Demandez-moi après le loyer.'],
  ville: () => ['On ne l\'aime pas, cette ville. On y revient, c\'est différent.', 'Ici, tout le monde court. Je n\'ai jamais su après quoi.', 'La nuit, avec les reflets, on pourrait presque croire que c\'est fait exprès.'],
  merci: (i, w) => [w.trust > 2 ? 'Entre nous, c\'est normal.' : 'De rien.', 'Pas de quoi. Faites attention sur la route.'],
  adieu: () => ['Bonne route. Et restez au sec.', 'À un de ces soirs.', 'Allez, filez avant le prochain feu.'],
  insulte: () => ['Charmant. Bonne soirée à vous aussi.', 'J\'ai entendu pire, et par des gens mieux habillés.'],
  autre: (i, w, x, t) => ['Je n\'y ai jamais réfléchi, tiens.', 'Vous posez de drôles de questions, pour un coursier.', tired(i) ? 'Pardon, je décroche. Longue journée.' : 'Possible. Moi, je m\'occupe de mes affaires.', 'Ça, il faudrait le demander à quelqu\'un de la Couronne.', `Je n'en sais rien. Demandez-moi plutôt ${i.hasJob ? 'mon métier' : 'où manger'}.`, i.say],
};
