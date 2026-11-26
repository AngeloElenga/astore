import type { AppNotification, UserRole } from '@/lib/api-types'

export function notificationLink(notification: AppNotification, role: UserRole): string | null {
  if (notification.type.startsWith('claim.')) {
    if (role === 'admin') return '/admin/reclamations'
    if (role === 'vendeur') return '/vendeur/reclamations'
  }
  // Livreur : une course proposée s'ouvre dans la liste des courses, pas dans « en cours »
  if (role === 'livreur' && notification.type === 'order.available') return '/livreur/livraisons'
  if (role === 'livreur' && (notification.type === 'delivery.done' || notification.type.startsWith('cash.'))) return '/livreur/revenus'
  if (notification.type.startsWith('contact.')) return '/admin/messages'
  if (notification.type === 'chat.message' || notification.type === 'chat.reported') {
    const c = (notification.data ?? {}).conversationId
    const base = role === 'admin' ? '/admin/discussions' : role === 'vendeur' ? '/vendeur/messages' : '/compte/messages'
    return c ? `${base}?c=${c}` : base
  }
  if (notification.type === 'review.new' && role === 'vendeur') return '/vendeur/avis'
  if (notification.type.startsWith('alert.') && role === 'admin') return '/admin/alertes'
  if (notification.type.startsWith('offer.')) return role === 'vendeur' ? '/vendeur/offres' : '/compte/offres'
  if (notification.type.startsWith('subscription.')) return '/vendeur/abonnement'
  if (notification.type === 'kyb.submitted') return `/admin/verifications?vendor=${(notification.data ?? {}).userId ?? ''}`
  if (notification.type.startsWith('kyb.')) return '/vendeur/verification'
  if (notification.type.startsWith('group.') && !(notification.data ?? {}).orderId && (notification.data ?? {}).groupBuyCode) return `/groupe/${(notification.data ?? {}).groupBuyCode}`
  if (notification.type.startsWith('loyalty.')) return '/compte/fidelite'
  if (notification.type.startsWith('pass.')) return '/compte/abonnement-livraison'
  if (notification.type === 'wishlist.gift') return '/compte/listes'
  if (notification.type === 'driver.level') return '/livreur'
  if (notification.type === 'system.backup_failed') return '/admin/systeme'
  if (notification.type === 'product.ai_flag') return '/admin/catalogue'
  if (notification.type.startsWith('fx.')) return '/admin/parametres'
  const data = notification.data ?? {}
  const orderId = data.orderId as number | undefined
  const productId = data.productId as number | undefined

  if (orderId) {
    switch (role) {
      case 'client': return `/suivi/${orderId}`
      case 'vendeur': return `/vendeur/commandes/${orderId}`
      case 'livreur': return '/livreur/en-cours'
      case 'admin': return `/admin/commandes/${orderId}`
    }
  }

  if (productId) return role === 'vendeur' ? '/vendeur/produits' : `/produits/${productId}`

  if (data.payoutId) return role === 'client' ? '/compte/commandes' : `/${role}`
  if (data.paymentId || data.userId) return '/admin'

  return null
}

export function timeAgo(value: string): string {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000)

  if (seconds < 60) return "à l'instant"
  if (seconds < 3600) return `il y a ${Math.floor(seconds / 60)} min`
  if (seconds < 86400) return `il y a ${Math.floor(seconds / 3600)} h`
  if (seconds < 7 * 86400) return `il y a ${Math.floor(seconds / 86400)} j`

  return new Date(value).toLocaleDateString('fr-FR')
}