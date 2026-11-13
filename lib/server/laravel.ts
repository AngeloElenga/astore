import 'server-only'
import { cookies } from 'next/headers'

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

/** En-têtes transmis à Laravel : jamais les cookies du navigateur, seulement le token. */
export function forwardHeaders(source: Headers, token?: string): Headers {
  const headers = new Headers({ Accept: 'application/json' })

  const contentType = source.get('content-type')
  if (contentType) headers.set('Content-Type', contentType)

  const forwardedFor = source.get('x-forwarded-for')
  if (forwardedFor) headers.set('X-Forwarded-For', forwardedFor)

  if (token) headers.set('Authorization', `Bearer ${token}`)

  return headers
}

/** Refuse les requêtes qui modifient des données si elles viennent d'un autre site. */
export function isForeignOrigin(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false

  const origin = request.headers.get('origin')
  if (!origin) return false

  return new URL(origin).host !== request.headers.get('host')
}

/** Pour les composants serveur : appel direct à Laravel avec le token du cookie. */
export async function laravelFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value

  return fetch(laravelUrl(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  })
}