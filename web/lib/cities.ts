/** Ville choisie par le visiteur (couverture nationale). Kinshasa tant qu'aucune autre ville n'est ouverte. */
export const DEFAULT_CITY = 'Kinshasa'
export const CITY_COOKIE = 'astore_city'

export function readCityCookie(): string {
  if (typeof document === 'undefined') return DEFAULT_CITY
  const match = document.cookie.match(/(?:^|;\s*)astore_city=([^;]+)/)
  if (!match) return DEFAULT_CITY
  try {
    return decodeURIComponent(match[1]) || DEFAULT_CITY
  } catch {
    return DEFAULT_CITY
  }
}

export function writeCityCookie(city: string) {
  document.cookie = `${CITY_COOKIE}=${encodeURIComponent(city)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
}

/** Valeur du cookie lue côté serveur (en-tête Cookie brut), pour l'en-tête X-City envoyé à Laravel. */
export function cityFromCookieHeader(cookie: string | null | undefined): string | null {
  const match = cookie?.match(/(?:^|;\s*)astore_city=([^;]+)/)
  if (!match) return null
  try {
    const value = decodeURIComponent(match[1]).trim()
    return /^[\p{L} '-]{2,40}$/u.test(value) ? value : null
  } catch {
    return null
  }
}
