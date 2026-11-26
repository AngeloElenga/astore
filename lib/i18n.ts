/** Langues du site. Le français est la langue source ; les autres sont dans locales/<code>.json (modifiables à la main). */
export const LANGS = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'ln', label: 'Lingala', short: 'LN' },
  { code: 'sw', label: 'Kiswahili', short: 'SW' },
] as const

export type Lang = (typeof LANGS)[number]['code']

export const LANG_COOKIE = 'astore_lang'

export function isLang(value: unknown): value is Lang {
  return LANGS.some((l) => l.code === value)
}

export function readLangCookie(): Lang {
  if (typeof document === 'undefined') return 'fr'
  const match = document.cookie.match(/(?:^|;\s*)astore_lang=([a-z]{2})/)
  return match && isLang(match[1]) ? match[1] : 'fr'
}

/** Aucune langue choisie sur cet appareil (première visite ou nouvel appareil). */
export function hasLangCookie(): boolean {
  return typeof document !== 'undefined' && /(?:^|;\s*)astore_lang=/.test(document.cookie)
}

export function writeLangCookie(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
}

/** Clé de dictionnaire : espaces regroupés, apostrophes droites. */
export const normalizeText = (s: string) => s.replace(/[’‘]/g, "'").replace(/ /g, ' ').replace(/\s+/g, ' ').trim()

/** Script exécuté avant l'affichage : évite de voir le français une fraction de seconde. */
export const LANG_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)astore_lang=(ln|sw)/);if(m){var d=document.documentElement;d.lang=m[1];d.setAttribute('data-i18n-pending','');setTimeout(function(){d.removeAttribute('data-i18n-pending')},1500)}}catch(e){}})()`
