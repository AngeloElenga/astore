import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import {
  COOKIE_OPTIONS, ROLE_COOKIE, TOKEN_COOKIE, forwardHeaders, isForeignOrigin, laravelUrl,
} from '@/lib/server/laravel'

const ENDPOINTS: Record<string, string> = {
  login: '/login',
  register: '/register',
  social: '/auth/social',
  otp: '/auth/otp/login',
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  if (isForeignOrigin(request)) {
    return NextResponse.json({ message: 'Origine refusée.' }, { status: 403 })
  }

  const { action } = await params

  if (action === 'logout') {
    const token = (await cookies()).get(TOKEN_COOKIE)?.value

    if (token) {
      await fetch(laravelUrl('/logout'), { method: 'POST', headers: forwardHeaders(request.headers, token) })
        .catch(() => null)   // même si Laravel ne répond pas, on efface la session ici
    }

    const response = new NextResponse(null, { status: 204 })
    response.cookies.delete(TOKEN_COOKIE)
    response.cookies.delete(ROLE_COOKIE)

    return response
  }

  const endpoint = ENDPOINTS[action]

  if (!endpoint) {
    return NextResponse.json({ message: 'Action inconnue.' }, { status: 404 })
  }

  const upstream = await fetch(laravelUrl(endpoint), {
    method: 'POST',
    headers: forwardHeaders(request.headers),
    body: await request.text(),
    cache: 'no-store',
  })

  const data = await upstream.json().catch(() => ({}))

  // Erreur, ou inscription Google/Apple à compléter : on renvoie la réponse telle quelle
  if (!upstream.ok || !data.token) {
    return NextResponse.json(data, { status: upstream.status })
  }

  const response = NextResponse.json({ user: data.user }, { status: upstream.status })
  response.cookies.set(TOKEN_COOKIE, data.token, COOKIE_OPTIONS)
  response.cookies.set(ROLE_COOKIE, data.user.role, COOKIE_OPTIONS)

  return response
}