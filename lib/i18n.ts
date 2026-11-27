/**
 * Langues du site. Le français est la langue source ; les autres sont dans locales/<code>.json (modifiables à la main).
 * L'anglais, le portugais et l'espagnol ne sont proposés que si l'admin les a allumés (interrupteurs lang_en, lang_pt, lang_es).
 */
export const LANGS = [
  { code: 'fr', label: 'Français', short: 'FR', feature: null },
  { code: 'ln', label: 'Lingala', short: 'LN', feature: null },
  { code: 'sw', label: 'Kiswahili', short: 'SW', feature: null },
  { code: 'en', label: 'English', short: 'EN', feature: 'lang_en' },
  { code: 'pt', label: 'Português', short: 'PT', feature: 'lang_pt' },
  { code: 'es', label: 'Español', short: 'ES', feature: 'lang_es' },
] as const

export type Lang = (typeof LANGS)[number]['code']

/** Langues proposées en ce moment, selon les interrupteurs de l'admin. */
export function availableLangs(features: Record<string, boolean>) {
  return LANGS.filter((l) => l.feature === null || features[l.feature] === true)
}

/**
 * Première langue ouverte parmi celles réglées sur le téléphone ou le navigateur (« pt-AO », « en-US »…).
 * Le lingala et le swahili ne sont pas choisis automatiquement : beaucoup de téléphones à Kinshasa sont réglés
 * en français ou en anglais, et la personne les choisit elle-même si elle le souhaite.
 */
export function detectLang(features: Record<string, boolean>, preferred: readonly string[] = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])): Lang | null {
  const open = availableLangs(features).map((l) => l.code as string)
  for (const tag of preferred) {
    const code = String(tag ?? '').slice(0, 2).toLowerCase()
    if (code === 'fr') return 'fr'
    if (['en', 'pt', 'es'].includes(code) && open.includes(code)) return code as Lang
  }
  return null
}

export const LANG_COOKIE = 'astore_lang'

export function isLang(value: unknown): value is Lang {
  return LANGS.some((l) => l.code === value)
}

export function readLangCookie(): Lang {
  if (typeof document === 'undefined') return 'fr'
  const match = document.cookie.match(/(?:^|;\s*)astore_lang=([a-z]{2})/)
  return match && isLang(match[1]) ? match[1] : 'fr'
}

/** Une langue a été choisie à la main sur cet appareil (une langue détectée automatiquement ne compte pas). */
export function hasLangCookie(): boolean {
  return typeof document !== 'undefined' && /(?:^|;\s*)astore_lang=/.test(document.cookie) && !/(?:^|;\s*)astore_lang_auto=1/.test(document.cookie)
}

/** Aucune langue enregistrée sur cet appareil, ni choisie ni détectée (première visite). */
export function hasAnyLangCookie(): boolean {
  return typeof document !== 'undefined' && /(?:^|;\s*)astore_lang=/.test(document.cookie)
}

/** Enregistre la langue. auto = détectée d'après le téléphone : un choix fait à la main (ou celui du compte) passera avant. */
export function writeLangCookie(lang: Lang, auto = false) {
  const year = 60 * 60 * 24 * 365
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${year}; samesite=lax`
  document.cookie = `astore_lang_auto=1; path=/; max-age=${auto ? year : 0}; samesite=lax`
}

/** Clé de dictionnaire : espaces regroupés, apostrophes droites. */
export const normalizeText = (s: string) => s.replace(/[’‘]/g, "'").replace(/ /g, ' ').replace(/\s+/g, ' ').trim()

/** Script exécuté avant l'affichage : évite de voir le français une fraction de seconde. */
export const LANG_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)astore_lang=(ln|sw|en|pt|es)/);if(m){var d=document.documentElement;d.lang=m[1];d.setAttribute('data-i18n-pending','');setTimeout(function(){d.removeAttribute('data-i18n-pending')},1500)}}catch(e){}})()`
