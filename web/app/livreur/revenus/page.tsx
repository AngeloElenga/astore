"use client"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { DriverMoneyPanel } from "@/components/driver/driver-money-panel"
import { WalletView } from "@/components/wallet/wallet-view"

export default function DriverEarningsPage() {
  return (
    <DashboardShell role="livreur" title="Mes revenus" description="Vos gains, vos retraits et les espèces à reverser">
      <WalletView role="driver" />
      <div className="mt-6"><DriverMoneyPanel /></div>
    </DashboardShell>
  )
}