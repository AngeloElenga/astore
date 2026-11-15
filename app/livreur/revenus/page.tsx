"use client"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { WalletView } from "@/components/wallet/wallet-view"

export default function DriverEarningsPage() {
  return (
    <DashboardShell role="livreur" title="Mes revenus" description="Vos gains, vos retraits et les espèces à reverser">
      <WalletView role="driver" />
    </DashboardShell>
  )
}