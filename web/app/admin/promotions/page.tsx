"use client"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { PromoCodesManager } from "@/components/promo/promo-codes-manager"

export default function VendorPromotionsPage() {
  return (
    <DashboardShell role="admin" title="Codes promo" description="Codes AStore et codes boutiques">
      <PromoCodesManager basePath="/admin/promo-codes" isAdmin={true} />
    </DashboardShell>
  )
}