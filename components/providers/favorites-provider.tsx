'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'

interface FavoritesContextValue {
  has: (productId: number) => boolean
  toggle: (productId: number) => Promise<void>
  /** Faux pour un vendeur, un livreur ou un admin : le cœur est alors masqué. */
  enabled: boolean
  count: number
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { user } = useAuth()
  const [ids, setIds] = useState<Set<number>>(new Set())
  const isClient = user?.role === 'client'

  useEffect(() => {
    if (!isClient) {
      setIds(new Set())
      return
    }

    api.get<{ ids: number[] }>('/me/favorites/ids').then((r) => setIds(new Set(r.ids))).catch(() => null)
  }, [isClient, user?.id])

  const toggle = useCallback(async (productId: number) => {
    if (!user) {
      router.push(`/connexion?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }

    const had = ids.has(productId)
    const apply = (add: boolean) => setIds((current) => {
      const next = new Set(current)
      if (add) next.add(productId)
      else next.delete(productId)
      return next
    })

    apply(!had)   // le cœur réagit tout de suite

    try {
      if (had) await api.delete(`/me/favorites/${productId}`)
      else await api.put(`/me/favorites/${productId}`)
    } catch (error) {
      apply(had)   // retour en arrière si le serveur refuse
      toast.error(error instanceof ApiError ? error.message : 'Réessayez dans un instant.')
    }
  }, [user, ids, router])

  const value = useMemo(
    () => ({ has: (id: number) => ids.has(id), toggle, enabled: !user || isClient, count: ids.size }),
    [ids, toggle, user, isClient],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext)

  if (!context) throw new Error('useFavorites doit être utilisé dans <FavoritesProvider>.')

  return context
}