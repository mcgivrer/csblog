// Ce que le navigateur garde d'une visite à l'autre : les réglages. Il peut le refuser (navigation privée, cadre isolé, disque plein) : on lit alors la valeur par défaut, et rien ne s'arrête.
// Chaque jeu garde ses clés, ses listes et ses valeurs par défaut. Les parties enregistrées ont leur propre format, ailleurs.
// ou : 'localStorage' (d'une visite à l'autre) ou 'sessionStorage' (le temps de l'onglet)

export function lis(cle, defaut = null, ou = 'localStorage') { try { const v = globalThis[ou].getItem(cle); return v === null ? defaut : v; } catch { return defaut; } }

// Rend faux si le navigateur a refusé : le réglage dure alors le temps de la page
export function garde(cle, valeur, ou = 'localStorage') { try { globalThis[ou].setItem(cle, String(valeur)); return true; } catch { return false; } }

export function oublie(cle, ou = 'localStorage') { try { globalThis[ou].removeItem(cle); return true; } catch { return false; } }

// Un enregistrement (JSON), ou null s'il manque ou ne se lit pas
export function lisObjet(cle, ou) { try { const o = JSON.parse(lis(cle, 'null', ou)); return o && typeof o === 'object' ? o : null; } catch { return null; } }

// Les valeurs par défaut, remplacées une à une par celles qui ont été gardées et qui sont du même genre : un réglage ajouté depuis prend sa valeur par défaut, un réglage abîmé aussi
export function complete(defauts, garde) {
  const o = { ...defauts }; for (const k in defauts) { const v = garde?.[k]; if (typeof v === typeof defauts[k] && (typeof v !== 'number' || Number.isFinite(v))) o[k] = v; } return o;
}
