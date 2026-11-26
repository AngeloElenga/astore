import type { User } from '@/lib/api-types'

/** Espace de chaque page vendeur (owner : propriétaire seulement). */
const PAGE_AREAS: [prefix: string, area: string][] = [
  ['/vendeur/produits', 'catalog'],
  ['/vendeur/promotions', 'catalog'],
  ['/vendeur/commandes', 'orders'],
  ['/vendeur/reclamations', 'shop'],
  ['/vendeur/statistiques', 'shop'],
  ['/vendeur/avis', 'shop'],
  ['/vendeur/messages', 'any'],
  ['/vendeur/groupes', 'orders'],
  ['/vendeur/abonnement', 'owner'],
  ['/vendeur/verification', 'owner'],
  ['/vendeur/offres', 'orders'],   // tout employé : discussion d'équipe (et clients selon son rôle)
  ['/vendeur/boutique', 'shop'],
  ['/vendeur/portefeuille', 'owner'],
  ['/vendeur/employes', 'owner'],
  ['/vendeur', 'shop'],
]

export function vendorPageArea(pathname: string): string {
  return PAGE_AREAS.find(([p]) => pathname === p || pathname.startsWith(`${p}/`))?.[1] ?? 'owner'
}

/** Le vendeur lui-même, ou un employé dont le rôle couvre cet espace. */
export function canUseVendorArea(user: User | null | undefined, area: string): boolean {
  if (!user) return false
  if (user.role === 'vendeur') return true
  return Boolean(user.staffOf && area !== 'owner' && (area === 'any' || user.staffOf.areas.includes(area)))
}

/** Première page utile pour un employé (un préparateur arrive sur les commandes). */
export function staffHome(user: User): string {
  const areas = user.staffOf?.areas ?? []
  if (areas.includes('shop')) return '/vendeur'
  if (areas.includes('orders')) return '/vendeur/commandes'
  if (areas.includes('catalog')) return '/vendeur/produits'
  return '/compte'
}
