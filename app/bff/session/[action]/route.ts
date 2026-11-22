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
  twofa: '/auth/2fa',
  express: '/auth/express/confirm',   // commander sans compte
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  // 1) Vérification d'origine
  if (isForeignOrigin(request)) {
    return NextResponse.json({ message: 'Origine refusée.' }, { status: 403 })
  }

  const { action } = await params

  // 2) Cas particulier : déconnexion
  if (action === 'logout') {
    const token = (await cookies()).get(TOKEN_COOKIE)?.value

    if (token) {
      // On prévient Laravel, mais on ne bloque pas si ça échoue
      await fetch(laravelUrl('/logout'), {
        method: 'POST',
        headers: forwardHeaders(request.headers, token),
      }).catch(() => null)
    }

    const response = new NextResponse(null, { status: 204 })
    response.cookies.delete(TOKEN_COOKIE)
    response.cookies.delete(ROLE_COOKIE)
    response.cookies.delete('astore_staff')
    return response
  }

  // 3) Résolution de l'endpoint
  const endpoint = ENDPOINTS[action]
  if (!endpoint) {
    return NextResponse.json({ message: 'Action inconnue.' }, { status: 404 })
  }

  // 4) Appel à Laravel
  const upstream = await fetch(laravelUrl(endpoint), {
    method: 'POST',
    headers: forwardHeaders(request.headers),
    body: await request.text(),
    cache: 'no-store',
  })

  const data = await upstream.json().catch(() => ({}))

  // 5) Erreur côté Laravel → on renvoie telle quelle
  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status })
  }

  // 6) Double authentification : pas encore de cookie, juste le challenge
  if (data?.twoFactorRequired) {
    return NextResponse.json(
      {
        twoFactorRequired: true,
        challenge: data.challenge,
        // si Laravel renvoie un token temporaire, on le transmet pour /auth/2fa
        tempToken: data.tempToken ?? data.temp_token ?? undefined,
      },
      { status: upstream.status },
    )
  }

  // 7) Pas de token → inscription Google/Apple à compléter, ou autre cas
  if (!data.token) {
    return NextResponse.json(data, { status: upstream.status })
  }

  // 8) Succès : on pose les cookies et on renvoie l'utilisateur
  const response = NextResponse.json({ user: data.user }, { status: upstream.status })
  response.cookies.set(TOKEN_COOKIE, data.token, COOKIE_OPTIONS)
  response.cookies.set(ROLE_COOKIE, data.user.role, COOKIE_OPTIONS)
  // Employé d'une boutique : il peut ouvrir l'espace vendeur (Laravel vérifie chaque action)
  if (data.user.staffOf) response.cookies.set('astore_staff', '1', COOKIE_OPTIONS)
  else response.cookies.delete('astore_staff')
  return response
}