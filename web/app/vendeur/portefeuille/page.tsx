"use client"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { WalletView } from "@/components/wallet/wallet-view"

export default function VendorWalletPage() {
  return (
    <DashboardShell role="vendeur" title="Portefeuille" description="Vos gains, vos retraits et l'historique de vos ventes">
      <WalletView role="vendor" />
    </DashboardShell>
  )
}