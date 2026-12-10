'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { Button } from '@/components/ui/button'
import { api, ApiError } from '@/lib/api'

/**
 * « Écrire à la boutique » (client) ou « Écrire au client » (boutique, depuis une commande).
 * Ouvre la discussion, avec le produit joint au premier message si on vient d'une fiche produit.
 */
export function ContactShopButton({ vendorId, productId, orderId, label = 'Écrire à la boutique', className, variant = 'outline' }: {
  vendorId?: number
  productId?: number
  orderId?: number
  label?: string
  className?: string
  variant?: 'outline' | 'default' | 'secondary'
}) {
  const router = useRouter()
  const { user } = useAuth()
  const enabled = useFeature('chat_shop')
  const [loading, setLoading] = useState(false)

  if (!enabled) return null

  async function go() {
    if (!user) {
      router.push(`/connexion?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }
    setLoading(true)
    try {
      const r = await api.post<{ id: number }>('/chat/shop', orderId ? { order_id: orderId } : { vendor_id: vendorId })
      const base = user.role === 'vendeur' ? '/vendeur/messages' : user.role === 'admin' ? '/admin/discussions' : '/compte/messages'
      router.push(`${base}?c=${r.id}${productId ? `&product=${productId}` : ''}`)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Impossible d’ouvrir la discussion.')
      setLoading(false)
    }
  }

  return (
    <Button variant={variant} className={`gap-2 ${variant === 'outline' ? 'bg-transparent' : ''} ${className ?? ''}`} onClick={go} disabled={loading}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}{label}
    </Button>
  )
}
