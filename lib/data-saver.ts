/**
 * Mode économie de données : moins d'images, cartes chargées à la demande, rafraîchissements espacés.
 * « auto » suit le réglage du téléphone (Économiseur de données d'Android) ou une connexion 2G.
 */
export type SaverChoice = 'auto' | 'on' | 'off'

const KEY = 'astore_data_saver'

export function readSaverChoice(): SaverChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'on' || v === 'off' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function writeSaverChoice(choice: SaverChoice) {
  try { localStorage.setItem(KEY, choice) } catch { /* rien */ }
}

/** Le téléphone demande d'économiser les données, ou la connexion est très lente. */
export function networkAsksToSave(): boolean {
  if (typeof navigator === 'undefined') return false
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return Boolean(c?.saveData) || ['slow-2g', '2g'].includes(c?.effectiveType ?? '')
}

export function resolveSaver(choice: SaverChoice): boolean {
  return choice === 'on' || (choice === 'auto' && networkAsksToSave())
}

/** Mode actif en ce moment (lu sur la page : utilisable partout, même hors React). */
export function isSaving(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.saver === 'on'
}

/** Intervalle de rafraîchissement : trois fois plus espacé en mode économie. */
export function liveInterval(ms: number): number {
  return isSaving() ? ms * 3 : ms
}

/** Appliqué avant l'affichage : évite de télécharger les grandes images de l'accueil pour rien. */
export const SAVER_BOOT_SCRIPT = `(function(){try{var v=localStorage.getItem('${KEY}');var c=navigator.connection;var on=v==='on'||(v!=='off'&&c&&(c.saveData||c.effectiveType==='2g'||c.effectiveType==='slow-2g'));if(on)document.documentElement.dataset.saver='on'}catch(e){}})()`
