import 'server-only'
import { cityFromCookieHeader } from '@/lib/cities'
import { isLang } from '@/lib/i18n'
import { cookies, headers as requestHeaders } from 'next/headers'

export const TOKEN_COOKIE = 'astore_token'
export const ROLE_COOKIE = 'astore_role'

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8000/api'

export const COOKIE_OPTIONS = {
  httpOnly: true,                                   // illisible par le JavaScript du navigateur
  sameSite: 'lax' as const,                         // non envoyé par les formulaires d'autres sites
  secure: process.env.NODE_ENV === 'production',    // HTTPS obligatoire en production
  path: '/',
  maxAge: 60 * 60 * 24 * 30,                        // 30 jours
}

export function laravelUrl(path: string): string {
  return `${API_URL}${path}`
}

/** En-têtes transmis du navigateur à Laravel. Jamais les cookies, l'hôte ni la taille (recalculée par fetch). */
const FORWARDED = ['content-type', 'accept-language', 'user-agent', 'x-forwarded-for', 'x-real-ip']

export function forwardHeaders(incoming: Headers, token?: string): Headers {
  const headers = new Headers({ Accept: 'application/json' })

  for (const name of FORWARDED) {
    const value = incoming.get(name)
    if (value) headers.set(name, value)
  }

  if (token) headers.set('Authorization', `Bearer ${token}`)

  // Langue choisie sur le site : Laravel envoie notifications, SMS et e-mails dans cette langue
  const lang = incoming.get('cookie')?.match(/(?:^|;\s*)astore_lang=(fr|ln|sw|en|pt|es)\b/)?.[1]
  if (lang) headers.set('X-Locale', lang)
  // Ville choisie (couverture nationale) : les listes de produits et de boutiques sont celles de cette ville
  const city = cityFromCookieHeader(incoming.get('cookie'))
  if (city) headers.set('X-City', city)

  return headers
}

/** Refuse les requêtes qui modifient des données si elles viennent d'un autre site. */
export function isForeignOrigin(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false

  const origin = request.headers.get('origin')
  if (!origin) return false

  // Derrière un tunnel ou un hébergeur, l'adresse publique arrive dans x-forwarded-host
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')

  return new URL(origin).host !== host
}

/** Pour les composants serveur : appel direct à Laravel avec le token du cookie. */
export async function laravelFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const jar = await cookies()
  const token = jar.get(TOKEN_COOKIE)?.value
  const lang = jar.get('astore_lang')?.value
  const city = cityFromCookieHeader(jar.get('astore_city') ? `astore_city=${jar.get('astore_city')?.value}` : null)
  // Adresse du visiteur (posée par le serveur web) : les limites anti-abus de Laravel restent par personne
  const incoming = await requestHeaders().catch(() => null)
  const forwardedFor = incoming?.get('x-forwarded-for') ?? incoming?.get('x-real-ip') ?? null

  return fetch(laravelUrl(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}),
      ...(lang && isLang(lang) ? { 'X-Locale': lang } : {}),
      ...(city ? { 'X-City': city } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  })
}