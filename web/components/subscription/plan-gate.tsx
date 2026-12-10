'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { Crown, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePlan } from '@/hooks/use-plan'
import type { PlanFeature } from '@/lib/api-types'

/** Affiche la page si la formule de la boutique inclut la fonction, sinon une invitation à changer de formule. */
export function PlanGate({ feature, children }: { feature: PlanFeature; children: ReactNode }) {
  const { allows, planWith } = usePlan()
  if (allows(feature)) return <>{children}</>
  return <PlanUpsell feature={feature} planName={planWith(feature)?.name ?? null} />
}

export function PlanUpsell({ feature, planName, compact = false }: { feature: PlanFeature; planName: string | null; compact?: boolean }) {
  const labels: Record<PlanFeature, string> = {
    promo_codes: 'Les codes promo de la boutique',
    sales_charts: 'Les statistiques de ventes détaillées',
    picking_slip: 'Le bon de préparation',
    price_offers: 'La négociation du prix',
    group_buy: 'L’achat groupé',
    product_import: 'L’import et l’export Excel',
    ai_assistant: 'Les fiches produit rédigées par l’IA',
    featured: 'La mise en avant de la boutique',
  }

  if (compact) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>Inclus dans la formule {planName ?? 'supérieure'}. <Link href="/vendeur/abonnement" className="text-primary hover:underline">Voir les formules</Link></span>
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-primary/30 bg-primary/5 p-8 text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground"><Crown className="h-6 w-6" /></span>
      <h2 className="text-xl font-semibold">{labels[feature]} {planName ? `: formule ${planName}` : ''}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Cette fonction n&apos;est pas incluse dans votre formule actuelle. Changez de formule (essai gratuit possible) pour l&apos;utiliser.
      </p>
      <Button asChild className="mt-6"><Link href="/vendeur/abonnement">Voir les formules</Link></Button>
    </div>
  )
}
