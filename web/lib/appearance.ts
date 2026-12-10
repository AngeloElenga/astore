/** Couleurs de l'application, au choix de chaque personne. « rouge » est la couleur d'origine d'AStore. */
export const PALETTES = [
  { id: 'rouge', name: 'Rouge AStore', swatch: '#d0392a' },
  { id: 'bleu', name: 'Bleu', swatch: '#2563eb' },
  { id: 'vert', name: 'Vert', swatch: '#1c9a5c' },
  { id: 'violet', name: 'Violet', swatch: '#7c3aed' },
  { id: 'orange', name: 'Orange', swatch: '#e8761c' },
] as const

export type PaletteId = (typeof PALETTES)[number]['id']

export const PALETTE_KEY = 'astore_palette'
/** Posé quand la personne a fait son choix au premier passage (on ne le redemande plus) */
export const CHOSEN_KEY = 'astore_appearance_chosen'
export const DEFAULT_PALETTE: PaletteId = 'rouge'

export function isPalette(v: unknown): v is PaletteId {
  return PALETTES.some((p) => p.id === v)
}

/**
 * Exécuté dans <head> avant l'affichage : applique la couleur choisie tout de suite,
 * sans « flash » de la couleur par défaut.
 */
export const PALETTE_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem('${PALETTE_KEY}');if(${JSON.stringify(PALETTES.map((p) => p.id))}.indexOf(p)<0)p='${DEFAULT_PALETTE}';document.documentElement.setAttribute('data-palette',p);}catch(e){document.documentElement.setAttribute('data-palette','${DEFAULT_PALETTE}');}})();`

export function readPalette(): PaletteId {
  try {
    const v = localStorage.getItem(PALETTE_KEY)
    return isPalette(v) ? v : DEFAULT_PALETTE
  } catch {
    return DEFAULT_PALETTE
  }
}

export function storePalette(id: PaletteId) {
  try { localStorage.setItem(PALETTE_KEY, id) } catch { /* navigation privée */ }
  document.documentElement.setAttribute('data-palette', id)
}

export function hasChosenAppearance(): boolean {
  try { return localStorage.getItem(CHOSEN_KEY) === '1' } catch { return true }
}

export function markAppearanceChosen() {
  try { localStorage.setItem(CHOSEN_KEY, '1') } catch { /* ignoré */ }
}
