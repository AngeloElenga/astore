import 'server-only'
import { headers } from 'next/headers'

/**
 * Adresse publique du site, telle que le visiteur la voit.
 * Indispensable pour les aperçus WhatsApp / Facebook : l'image doit être sur une adresse joignable
 * depuis internet (le tunnel Cloudflare, puis le vrai domaine), jamais « localhost ».
 */
export async function siteUrl(): Promise<URL> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  if (configured && !/localhost|127\.0\.0\.1/.test(configured)) return new URL(configured)

  try {
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    if (host) {
      const local = /^(localhost|127\.|192\.168\.|10\.)/.test(host)
      const proto = h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')
      return new URL(`${proto.split(',')[0]}://${host}`)
    }
  } catch {
    // hors requête (génération statique) : valeur de secours ci-dessous
  }

  return new URL(configured || 'http://localhost:3000')
}
