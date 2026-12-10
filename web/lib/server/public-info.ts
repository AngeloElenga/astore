import 'server-only'
import { laravelUrl } from '@/lib/server/laravel'
import { FALLBACK_INFO, type PublicInfo } from '@/lib/public-info'

/** Informations publiques (coordonnées, règles, chiffres), rafraîchies toutes les 5 minutes. */
export async function getPublicInfo(): Promise<PublicInfo> {
  try {
    const response = await fetch(laravelUrl('/public/info'), { headers: { Accept: 'application/json' }, next: { revalidate: 300 } })
    if (!response.ok) return FALLBACK_INFO
    return (await response.json()) as PublicInfo
  } catch {
    return FALLBACK_INFO
  }
}
