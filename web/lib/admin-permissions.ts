import type { User } from '@/lib/api-types'

/**
 * L'admin a-t-il l'une de ces permissions ? Le serveur renvoie la liste effective
 * (tout, si les rôles d'équipe sont éteints ou pour le Super Admin). Le serveur refuse de toute façon le reste.
 */
export function adminCan(user: Pick<User, 'role' | 'adminPermissions'> | null | undefined, ...permissions: string[]): boolean {
  if (!user || user.role !== 'admin') return false
  if (!user.adminPermissions) return true   // ancien serveur : tout
  return permissions.some((p) => user.adminPermissions!.includes(p))
}
