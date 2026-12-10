import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { ROLE_COOKIE, TOKEN_COOKIE, forwardHeaders, isForeignOrigin, laravelUrl } from '@/lib/server/laravel'

export const dynamic = 'force-dynamic'

/** En-têtes de la réponse de Laravel renvoyés au navigateur (fichiers, PDF, exports compris). */
const PASS_HEADERS = ['content-type', 'content-disposition', 'cache-control']

async function handle(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (isForeignOrigin(request)) {
    return NextResponse.json({ message: 'Origine refusée.' }, { status: 403 })
  }

  const { path } = await params
  const token = (await cookies()).get(TOKEN_COOKIE)?.value
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'

  // Le corps est lu en entier avant l'envoi : Laravel reçoit sa taille exacte.
  // (Un envoi « en flux » n'est pas lu par le serveur de développement de PHP.)
  const upstream = await fetch(laravelUrl('/' + path.map(encodeURIComponent).join('/')) + request.nextUrl.search, {
    method: request.method,
    headers: forwardHeaders(request.headers, token),
    body: hasBody ? await request.arrayBuffer() : undefined,
    cache: 'no-store',
    redirect: 'manual',
  })

  const headers = new Headers()
  for (const name of PASS_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }

  const response = new NextResponse(upstream.body, { status: upstream.status, headers })

  // Token expiré ou supprimé : on efface la session
  if (upstream.status === 401 && token) {
    response.cookies.delete(TOKEN_COOKIE)
    response.cookies.delete(ROLE_COOKIE)
    response.cookies.delete('astore_staff')
  }

  return response
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE }