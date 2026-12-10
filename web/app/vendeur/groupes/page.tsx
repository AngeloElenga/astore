"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { GroupBuyCard } from "@/components/group-buy/group-buy-card"
import { api } from "@/lib/api"
import type { GroupBuy } from "@/lib/api-types"

const TABS = [
  { value: "open", label: "En cours" },
  { value: "completed", label: "Complets" },
  { value: "expired", label: "Non complétés" },
  { value: "", label: "Tous" },
]

/** Achats groupés sur les produits de la boutique : les commandes arrivent quand le groupe est complet. */
export default function VendorGroupBuysPage() {
  const [tab, setTab] = useState("open")
  const [groups, setGroups] = useState<GroupBuy[] | null>(null)

  const load = useCallback(() => {
    api.get<{ data: GroupBuy[] }>(`/vendor/group-buys${tab ? `?status=${tab}` : ""}`).then((r) => setGroups(r.data)).catch(() => setGroups([]))
  }, [tab])

  useEffect(() => { setGroups(null); load() }, [load])

  return (
    <DashboardShell role="vendeur" title="Achats groupés"
      description="Les clients achètent ensemble au prix de groupe. Vous recevez les commandes, déjà payées, quand le groupe est complet.">
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.value} onClick={() => setTab(t.value)}
            className={`rounded-full border px-3 py-1.5 text-sm ${tab === t.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {!groups && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {groups?.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Aucun groupe ici. Pour en recevoir, activez « Achat groupé » sur la fiche d’un produit et choisissez un prix de groupe.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {groups?.map((g) => <GroupBuyCard key={g.code} group={g} compact />)}
      </div>
    </DashboardShell>
  )
}
