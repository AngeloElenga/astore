import { NextResponse, type NextRequest } from 'next/server'

const TOKEN_COOKIE = 'astore_token'
const ROLE_COOKIE = 'astore_role'

const ALL = ['client', 'vendeur', 'livreur', 'admin']

const RULES: [prefix: string, roles: string[]][] = [
  ['/admin', ['admin']],
  ['/vendeur', ['vendeur']],
  ['/livreur', ['livreur']], // TODO: vérifier si c'est bien 'livreur' ou 'livreur' dans le cookie
  ['/compte', ALL],
  ['/suivi', ['client']],
  ['/commander', ['client']],
  ['/notifications', ALL],
]

/** Redirection rapide. La vraie sécurité reste dans Laravel, qui vérifie chaque requête. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const rule = RULES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (!rule) return NextResponse.next()

  if (!request.cookies.get(TOKEN_COOKIE)?.value) {
    const url = new URL('/connexion', request.url)
    url.searchParams.set('redirect', pathname)
    return NextResponse.redirect(url)
  }

  const role = request.cookies.get(ROLE_COOKIE)?.value

  // Employé d'une boutique : l'espace vendeur lui est ouvert, dans les limites de son rôle
  const staff = rule[0] === '/vendeur' && request.cookies.get('astore_staff')?.value === '1'

  if (role && !rule[1].includes(role) && !staff) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*', '/vendeur/:path*', '/livreur/:path*', '/compte/:path*', '/suivi/:path*', '/commander/:path*', '/notifications/:path*'],
} 