'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { api } from '@/lib/api'
import { liveInterval } from '@/lib/data-saver'
import { useLive } from '@/lib/live'

/** Clés des pastilles renvoyées par l'API (chacune n'est présente que si la page est accessible). */
export type CountKey =
  | 'orders' | 'products' | 'reviews' | 'offers' | 'claims'                    // vendeur
  | 'validations' | 'verifications' | 'users' | 'alerts' | 'messages' | 'finances' | 'catalog'   // admin

export type SidebarCounts = Partial<Record<CountKey, number>>

/**
 * Pastilles du menu latéral : ce qui attend une action dans l'espace.
 * Rafraîchies à chaque changement de page (le compteur baisse dès qu'on a traité), toutes les minutes
 * et à chaque événement en direct (notification, commande).
 */
export function useSidebarCounts(space: 'vendeur' | 'admin' | null): SidebarCounts {
  const pathname = usePathname()
  const [counts, setCounts] = useState<SidebarCounts>({})
  const path = space === 'admin' ? '/admin/counts' : space === 'vendeur' ? '/vendor/counts' : null

  const load = useCallback(() => {
    if (!path) return
    api.get<{ counts: SidebarCounts }>(path).then((r) => setCounts(r.counts ?? {})).catch(() => null)
  }, [path])

  useEffect(() => { load() }, [load, pathname])

  useEffect(() => {
    if (!path) return
    const timer = setInterval(load, liveInterval(60000))
    return () => clearInterval(timer)
  }, [load, path])

  useLive(['astore:notification', 'astore:order'], () => load())

  return path ? counts : {}
}
