export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public errors: Record<string, string[]> = {},
    public data?: unknown,
  ) {
    super(message)
  }
}

type Body = Record<string, unknown> | unknown[] | FormData | undefined

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const isForm = body instanceof FormData

  const response = await fetch(`/bff${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
  })

  if (response.status === 204) return undefined as T

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    // Session expirée : prévenir l'application (sauf pendant la connexion elle-même)
    if (response.status === 401 && typeof window !== 'undefined' && !path.startsWith('/session/')) {
      window.dispatchEvent(new Event('astore:unauthenticated'))
    }

      if (!response.ok) {
      // Session expirée
      if (response.status === 401 && typeof window !== 'undefined' && !path.startsWith('/session/')) {
        window.dispatchEvent(new Event('astore:unauthenticated'))
      }

      // Erreur serveur ou base de données (500, 502, 503...) : jamais afficher du SQL à l'utilisateur
      const isServerError = response.status >= 500
      const safeMessage = isServerError
        ? 'Le serveur est temporairement indisponible. Vérifiez votre connexion ou réessayez.'
        : (data?.message ?? 'Une erreur est survenue. Réessayez.')

      throw new ApiError(
        response.status,
        safeMessage,
        data?.code,
        isServerError ? {} : (data?.errors ?? {}),
        data,
      )
    }

    throw new ApiError(
      response.status,
      data?.message ?? 'Une erreur est survenue. Réessayez.',
      data?.code,
      data?.errors ?? {},
      data,
    )
  }

  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Body) => request<T>('POST', path, body),
  put: <T>(path: string, body?: Body) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: Body) => request<T>('PATCH', path, body),
  delete: <T>(path: string, body?: Body) => request<T>('DELETE', path, body),
}

/** Construit « ?a=1&b=2 » en ignorant les valeurs vides. */
export function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }

  const text = search.toString()

  return text ? `?${text}` : ''
}

/** Adresse d'un fichier (reçu PDF, photo, export) à mettre dans un lien ou une image. */
export function fileUrl(path: string): string {
  return `/bff${path}`
}

