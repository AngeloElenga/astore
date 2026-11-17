import type { User } from '@/lib/api-types'

/** Page d'arrivée après la connexion, selon le rôle. */
export function homeFor(user: User): string {
  if (!user.phoneVerified) return '/verification'
  if ((user.role === 'vendeur' || user.role === 'livreur') && !user.emailVerified) return '/verification-email'

  switch (user.role) {
    case 'admin': return '/admin'
    case 'vendeur': return '/vendeur'
    case 'livreur': return '/livreur'
    default: return '/compte'
  }
}

/** N'accepte que les redirections internes (évite d'envoyer l'utilisateur vers un autre site). */
export function safeRedirect(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}

/** Levée quand le mot de passe est bon mais qu'un code de double authentification est attendu. */
export class TwoFactorRequired extends Error {
  constructor(public challenge: string) {
    super('two_factor_required')
  }
}