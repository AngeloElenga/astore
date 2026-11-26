'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { api } from '@/lib/api'
import type { PlanFeature, SubscriptionSummary } from '@/lib/api-types'

let cache: { at: number; data: SubscriptionSummary } | null = null
const listeners = new Set<(s: SubscriptionSummary | null) => void>()

/** À appeler après un changement de formule : toutes les pages se mettent à jour. */
export function invalidatePlan(next?: SubscriptionSummary) {
  cache = next ? { at: Date.now(), data: next } : null
  listeners.forEach((l) => l(next ?? null))
}

/**
 * Formule d'abonnement de la boutique connectée. Sans abonnements (ou pour un employé, qui ne voit pas
 * l'argent), allows() répond toujours oui : l'API reste de toute façon le vrai contrôle.
 */
export function usePlan() {
  const { user } = useAuth()
  const enabled = useFeature('subscriptions')
  const owner = user?.role === 'vendeur'
  const [summary, setSummary] = useState<SubscriptionSummary | null>(cache?.data ?? null)

  const load = useCallback(() => {
    api.get<SubscriptionSummary>('/vendor/subscription').then((s) => invalidatePlan(s)).catch(() => null)
  }, [])

  useEffect(() => {
    const l = (s: SubscriptionSummary | null) => (s ? setSummary(s) : load())
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [load])

  useEffect(() => {
    if (!enabled || !owner) return
    if (cache && Date.now() - cache.at < 60_000) setSummary(cache.data)
    else load()
  }, [enabled, owner, load])

  const active = enabled && owner && summary !== null
  const allows = (feature: PlanFeature) => !active || summary!.plan.features.some((f) => f.key === feature && f.included)
  /** Première formule qui inclut cette fonction (pour le message « passez à… ») */
  const planWith = (feature: PlanFeature) => summary?.plans.find((p) => p.features.some((f) => f.key === feature && f.included)) ?? null

  return { enabled: active, summary, plan: summary?.plan ?? null, allows, planWith, reload: load }
}
