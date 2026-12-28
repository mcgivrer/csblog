// Basse-Lumière — qui fait quoi : une seule table pour la manette, l'écran tactile, le clavier et l'aide (H).
// Boutons par rôle : ok A, no B, veh X, top Y, lb, rb, lt, rt, stick, view, menu. Chaque entrée : [effet, action, touches du clavier].
// L'action est un code de touche, 'horn' ou 'fire' ; sans action, le bouton se tient enfoncé et la conduite le lit elle-même.
const VUE = ['Passer de la vue extérieure à la vue intérieure', 'KeyB', 'B'], LB = ['Observer un passant ou un véhicule', 'KeyF', 'F'], RB = ['Prendre une course, ou l\'abandonner', 'KeyJ', 'J'], SUI = ['Suivre la personne observée', 'KeyG', 'G'], VUEB = ['Changer de vue : derrière vous, par vos yeux, du dehors', 'KeyB', 'B'], SIEGE = ['S\'asseoir, se lever ; à l\'arrêt, descendre', 'KeyE', 'E'], STOP = ['Demander l\'arrêt', 'KeyR', 'R'], PAR = ['Parler à la personne devant vous', 'KeyR', 'R'], SORT = ['Descendre du véhicule', 'KeyX', 'X'];
const GAZ = { rt: ['Accélérer', null, 'Z'], lt: ['Freiner, puis reculer', null, 'S'] }, VOL = { rt: ['Avancer', null, 'Z'], lt: ['Ralentir, puis reculer', null, 'S'], stick: ['Diriger', null, 'Q D'], ok: ['Monter', null, 'Espace'], no: ['Descendre en altitude', null, 'Maj'], veh: ['Quitter l\'appareil, une fois posé', 'KeyX', 'X'], top: VUE };
export const CMD = {
  pied: { nom: 'À pied', stick: ['Marcher ; poussé à fond, courir', null, 'ZQSD'], rt: ['Courir', null, 'Maj'], ok: ['Agir : entrer, ramasser, livrer', 'KeyE', 'E'], veh: ['Monter dans un véhicule, ou lui faire signe', 'KeyX', 'X'], top: PAR, no: SUI, lb: LB, rb: RB },
  salle: { nom: 'Dans un lieu', stick: ['Marcher', null, 'ZQSD'], ok: ['Agir : commander, s\'asseoir, sortir', 'KeyE', 'E'], top: PAR, no: SUI, lb: LB, rb: RB },
  quai: { nom: 'Sur un quai', stick: ['Marcher', null, 'ZQSD'], ok: ['Monter dans la rame, ou reprendre l\'ascenseur', 'KeyE', 'E'], top: PAR, no: SUI, lb: LB, rb: RB },
  route: { nom: 'Voiture, van', ...GAZ, stick: ['Diriger', null, 'Q D'], ok: ['Frein à main', null, 'Espace'], no: ['Klaxon', 'horn', 'K'], veh: SORT, top: VUE },
  lourd: { nom: 'Camion, bus', ...GAZ, stick: ['Diriger : prendre large', null, 'Q D'], ok: ['Frein à main', null, 'Espace'], no: ['Avertisseur', 'horn', 'K'], veh: SORT, top: VUE },
  moto: { nom: 'Moto', ...GAZ, stick: ['Pencher et tourner', null, 'Q D'], ok: ['Bloquer la roue arrière', null, 'Espace'], no: ['Klaxon', 'horn', 'K'], veh: SORT, top: VUE },
  navette: { nom: 'Navette', ...VOL, lb: ['Avertisseur', 'horn', 'K'] },
  arme: { nom: 'Blindé, char', ...GAZ, stick: ['Diriger ; le char pivote sur place', null, 'Q D'], rb: ['Tirer', 'fire', 'Clic, K ou Espace'], ok: ['Frein à main', null, 'Espace'], no: ['Avertisseur', 'horn', ''], veh: SORT, top: VUE },
  canon: { nom: 'Canonnière', ...VOL, rb: ['Tirer', 'fire', 'Clic ou K'], lb: ['Avertisseur', 'horn', ''] },
  tram: { nom: 'Passager du tram', stick: ['Marcher dans la rame', null, 'ZQSD'], ok: SIEGE, no: STOP, veh: ['Prendre les commandes', 'KeyX', 'X'], top: VUEB },
  rame: { nom: 'Aux commandes du tram', rt: ['Avancer', null, 'Z'], lt: ['Freiner', null, 'S'], ok: ['À quai, descendre', 'KeyE', 'E'], no: ['Avertisseur', 'KeyK', 'K'], veh: ['Rendre les commandes', 'KeyX', 'X'], top: VUE },
  bus: { nom: 'Passager du bus', stick: ['Marcher dans le bus', null, 'ZQSD'], ok: SIEGE, no: STOP, veh: ['Prendre le volant', 'KeyX', 'X'], top: VUEB },
  taxi: { nom: 'En taxi, en aérotaxi', top: VUE },
  toit: { nom: 'Sur un toit', stick: ['Marcher', null, 'ZQSD'], ok: ['Monter dans l\'aérotaxi, ou redescendre dans la rue', 'KeyE', 'E'] },
  lit: { nom: 'Endormi', ok: ['Se réveiller', 'KeyE', 'E'] },
  rien: { nom: 'Un instant' },
};
export const LISTE = ['pied', 'salle', 'quai', 'route', 'lourd', 'moto', 'navette', 'arme', 'canon', 'tram', 'rame', 'bus', 'taxi', 'toit'], ORDRE = ['stick', 'rt', 'lt', 'ok', 'no', 'veh', 'top', 'lb', 'rb'];
export const TOUJOURS = { view: ['Plan et GPS', 'KeyM', 'M'], photo: ['Mode photo', 'F8', 'F8'], menu: ['Menu : sac, aide, factions, ville, ciel, taxi, réglages', 'menu', 'I, H, L, C, V, T, O'] };
export function situation(me, ride) {
  if (me.mode === 'drive') return ride.s.fly ? ride.s.gun ? 'canon' : 'navette' : ride.s.gun ? 'arme' : ride.kind === 3 ? 'moto' : ride.kind === 1 || ride.kind === 4 ? 'lourd' : 'route';
  if (me.mode === 'train') return me.bus ? 'bus' : me.man !== undefined ? 'rame' : 'tram'; if (me.mode === 'taxi') return 'taxi'; if (me.mode === 'sleep') return 'lit'; if (me.mode !== 'walk') return 'rien'; return me.toit !== undefined ? 'toit' : me.plat ? 'quai' : me.in ? 'salle' : 'pied';
}
