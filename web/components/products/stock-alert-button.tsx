'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'

export function StockAlertButton({ productId }: { productId: number }) {
  const router = useRouter()
  const { user } = useAuth()
  const [active, setActive] = useState(false)
  const [busy, setBusy] = useState(false)
  const isClient = user?.role === 'client'

  useEffect(() => {
    if (!isClient) return
    api.get<{ ids: number[] }>('/me/stock-alerts/ids').then((r) => setActive(r.ids.includes(productId))).catch(() => null)
  }, [isClient, productId])

  // Un vendeur, un livreur ou un admin ne commande pas
  if (user && !isClient) return null

  async function toggle() {
    if (!user) {
      router.push(`/connexion?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }

    setBusy(true)
    try {
      if (active) {
        await api.delete(`/products/${productId}/stock-alert`)
        setActive(false)
      } else {
        await api.put(`/products/${productId}/stock-alert`)
        setActive(true)
        toast.success('Nous vous préviendrons dès son retour en stock.')
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Réessayez dans un instant.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button type="button" variant="outline" className="w-full gap-2 bg-transparent" onClick={toggle} disabled={busy}>
      {active ? <BellRing className="h-4 w-4 text-primary" /> : <Bell className="h-4 w-4" />}
      {active ? 'Alerte activée (toucher pour annuler)' : 'Me prévenir du retour en stock'}
    </Button>
  )
}