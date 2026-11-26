"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { GroupBuyCard } from "@/components/group-buy/group-buy-card"
import { api } from "@/lib/api"
import type { GroupBuy } from "@/lib/api-types"

/** Mes achats groupés : ceux que j'ai ouverts et ceux que j'ai rejoints. */
export default function MyGroupBuysPage() {
  const [groups, setGroups] = useState<GroupBuy[] | null>(null)

  useEffect(() => { api.get<{ data: GroupBuy[] }>("/me/group-buys").then((r) => setGroups(r.data)).catch(() => setGroups([])) }, [])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Mes achats groupés</h1>
            <p className="mt-2 text-muted-foreground">Le prix de groupe est débloqué quand assez de personnes ont payé. Sinon, chacun est remboursé à la fin du délai.</p>
          </div>
          {!groups && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {groups?.length === 0 && (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Aucun achat groupé pour l&apos;instant. Cherchez le badge « Achat groupé » sur les fiches produit. <Link href="/produits" className="text-primary hover:underline">Voir les produits</Link>
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {groups?.map((g) => <GroupBuyCard key={g.code} group={g} compact />)}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
