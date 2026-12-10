"use client"

import { Suspense } from "react"
import { ChatCenter } from "@/components/chat/chat-center"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"

export default function VendorMessagesPage() {
  return (
    <DashboardShell role="vendeur" title="Messages" description="Vos clients, et votre équipe si vous avez des employés">
      <Suspense>
        <ChatCenter allowDirect emptyHint="Aucune discussion pour l’instant. Les clients vous écrivent depuis vos fiches produit." />
      </Suspense>
    </DashboardShell>
  )
}
