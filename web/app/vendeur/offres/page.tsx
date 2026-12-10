"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { OfferCard } from "@/components/offers/offer-card"
import { api } from "@/lib/api"
import type { PriceOffer } from "@/lib/api-types"
import { useLive } from "@/lib/live"

const TABS = [
  { value: "open", label: "À traiter" },
  { value: "accepted", label: "Prix convenus" },
  { value: "closed", label: "Terminées" },
  { value: "", label: "Toutes" },
]

/** Offres de prix des clients : accepter, refuser ou contre-proposer. */
export default function VendorOffersPage() {
  const [tab, setTab] = useState("open")
  const [data, setData] = useState<{ waiting: number; data: PriceOffer[] } | null>(null)

  const load = useCallback(() => {
    api.get<{ waiting: number; data: PriceOffer[] }>(`/vendor/offers${tab ? `?status=${tab}` : ""}`).then(setData).catch(() => setData({ waiting: 0, data: [] }))
  }, [tab])

  useEffect(() => { setData(null); load() }, [load])
  useLive(["astore:notification"], (n) => { if ((n as { type?: string })?.type?.startsWith("offer.")) load() })

  return (
    <DashboardShell role="vendeur" title="Offres de prix" description="Sur vos produits négociables, les clients proposent un prix : vous gardez le dernier mot">
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.value} onClick={() => setTab(t.value)}
            className={`rounded-full border px-3 py-1.5 text-sm ${tab === t.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {t.label}{t.value === "open" && data?.waiting ? ` (${data.waiting})` : ""}
          </button>
        ))}
      </div>
      {!data && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {data?.data.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Rien ici. Pour recevoir des offres, activez « Prix négociable » sur la fiche d’un produit.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {data?.data.map((o) => (
          <OfferCard key={o.id} offer={o} side="vendor"
            onChange={(n) => setData((cur) => cur && { ...cur, data: cur.data.map((x) => (x.id === n.id ? n : x)) })} />
        ))}
      </div>
    </DashboardShell>
  )
}
