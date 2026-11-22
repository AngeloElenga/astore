/** Code de parrainage reçu par lien (?parrain=CODE), gardé 30 jours jusqu'à l'inscription. */
const KEY = 'astore_referral'

export function captureReferral(search: string) {
  try {
    const code = new URLSearchParams(search).get('parrain')
    if (code && /^[A-Za-z0-9]{4,12}$/.test(code)) {
      localStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }))
    }
  } catch { /* stockage indisponible */ }
}

export function storedReferral(): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const { code, at } = JSON.parse(raw) as { code: string; at: number }
    return Date.now() - at < 30 * 86400000 ? code : null
  } catch {
    return null
  }
}

export function clearReferral() {
  try { localStorage.removeItem(KEY) } catch { /* rien */ }
}
