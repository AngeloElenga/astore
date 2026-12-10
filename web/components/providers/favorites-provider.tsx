'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'

export interface FavoriteList {
  has: (id: number) => boolean
  toggle: (id: number) => Promise<void>
  /** Faux pour un vendeur, un livreur ou un admin : le cœur est alors masqué. */
  enabled: boolean
  count: number
}

interface FavoritesContextValue {
  products: FavoriteList
  shops: FavoriteList
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null)

/**
 * Une liste de favoris. Les produits et les boutiques fonctionnent pareil,
 * aux adresses près : `/me/favorites` et `/me/favorite-vendors` exposent
 * les mêmes gestes (lire les identifiants, ajouter, retirer).
 */
function useFavoriteList(base: string): FavoriteList {
  const router = useRouter()
  const { user } = useAuth()
  const isClient = user?.role === 'client'
  const [ids, setIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (!isClient) {
      setIds(new Set())
      return
    }

    api.get<{ ids: number[] }>(`${base}/ids`).then((r) => setIds(new Set(r.ids))).catch(() => null)
  }, [base, isClient, user?.id])

  const toggle = useCallback(async (id: number) => {
    if (!user) {
      router.push(`/connexion?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }

    const had = ids.has(id)
    const apply = (add: boolean) => setIds((current) => {
      const next = new Set(current)
      if (add) next.add(id)
      else next.delete(id)
      return next
    })

    apply(!had)   // le cœur réagit tout de suite

    try {
      if (had) await api.delete(`${base}/${id}`)
      else await api.put(`${base}/${id}`)
    } catch (error) {
      apply(had)   // retour en arrière si le serveur refuse
      toast.error(error instanceof ApiError ? error.message : 'Réessayez dans un instant.')
    }
  }, [base, user, ids, router])

  return useMemo(
    () => ({ has: (id: number) => ids.has(id), toggle, enabled: !user || isClient, count: ids.size }),
    [ids, toggle, user, isClient],
  )
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const products = useFavoriteList('/me/favorites')
  const shops = useFavoriteList('/me/favorite-vendors')

  const value = useMemo(() => ({ products, shops }), [products, shops])

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

function useFavoritesContext(): FavoritesContextValue {
  const context = useContext(FavoritesContext)

  if (!context) throw new Error('useFavorites doit être utilisé dans <FavoritesProvider>.')

  return context
}

/** Produits favoris. */
export function useFavorites(): FavoriteList {
  return useFavoritesContext().products
}

/** Boutiques favorites. */
export function useFavoriteShops(): FavoriteList {
  return useFavoritesContext().shops
}
