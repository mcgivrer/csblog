// Les noms des étoiles, des planètes et des villes : deux racines de langues différentes, parfois un nombre.
export const LANG_BANKS = {
  grec:      ['thal','xan','ory','phe','kass','iot','nyx','ther','poly','aster','dora','krys','helio','sel'],
  latin:     ['sol','lux','via','nova','terra','ignis','stel','magna','fer','rex','aqua','umbra','ventus','ferox'],
  hindi:     ['chandra','tara','veer','anant','surya','maya','indra','shakti','deva','loka','ratna','megha'],
  chinois:   ['xing','tian','long','yun','hai','feng','jing','ming','hua','shan','lan','yue'],
  francais:  ['etoile','ombre','lune','ciel','feu','vent','noir','clair','riviere','songe','brume','aube'],
  anglais:   ['star','drift','shadow','edge','far','deep','light','wander','void','dawn','frost','ash'],
  russe:     ['zvezda','nebo','ogon','burya','tumana','svet','krasny','volna','strannik','zima'],
  espagnol:  ['estrella','sombra','fuego','cielo','luna','viento','lejano','claro','niebla','alba'],
  portugais: ['estrela','nevoa','fogo','ceu','lua','vento','distante','bruma','aurora']
};
export const LANG_KEYS = Object.keys(LANG_BANKS);
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ROMAINS = ['I','II','III','IV','V','VI','VII','VIII'];
export const toRoman = n => ROMAINS[n - 1] || String(n); // le rang d'une planète, plus lisible que b, c, d
export function generateName(rng){
  const l1 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)];
  let l2 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)], guard = 0;
  while(l2 === l1 && guard < 5){ l2 = LANG_KEYS[Math.floor(rng()*LANG_KEYS.length)]; guard++; }
  const b1 = LANG_BANKS[l1], b2 = LANG_BANKS[l2];
  const p1 = cap(b1[Math.floor(rng()*b1.length)]), p2 = b2[Math.floor(rng()*b2.length)];
  const joiner = rng() < 0.45 ? '-' : ' ';
  let name = p1 + joiner + cap(p2);
  if(rng() < 0.55) name += ' ' + Math.floor(rng()*899 + 100);
  return name;
}
