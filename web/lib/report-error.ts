/** Envoie une erreur d'affichage au serveur (journal + Sentry côté Laravel). Ne plante jamais. */
export function reportClientError(error: Error & { digest?: string }, where: string) {
  try {
    const body = JSON.stringify({
      message: String(error?.message ?? 'Erreur inconnue').slice(0, 500),
      digest: error?.digest ?? null,
      stack: String(error?.stack ?? '').slice(0, 3000),
      url: typeof window !== 'undefined' ? window.location.href.slice(0, 500) : null,
      where,
    })
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/bff/client-errors', new Blob([body], { type: 'application/json' }))
    } else {
      fetch('/bff/client-errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
    }
  } catch {
    /* rien */
  }
}
