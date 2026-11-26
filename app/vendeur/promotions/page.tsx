"use client"

import { PlanGate } from "@/components/subscription/plan-gate"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { PromoCodesManager } from "@/components/promo/promo-codes-manager"

export default function VendorPromotionsPage() {
  return (
    <DashboardShell role="vendeur" title="Codes promo" description="Attirez de nouveaux clients avec une remise sur votre boutique">
      <PlanGate feature="promo_codes">
      <PromoCodesManager basePath="/vendor/promo-codes" isAdmin={false} />
    </PlanGate>
    </DashboardShell>
  )
}