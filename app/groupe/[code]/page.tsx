"use client"

import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2, Users } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { GroupBuyCard, ShareGroup } from "@/components/group-buy/group-buy-card"
import { useAuth } from "@/components/providers/auth-provider"
import { usePublicInfo } from "@/hooks/use-public-info"
import { api, ApiError } from "@/lib/api"
import type { GroupBuy } from "@/lib/api-types"
import { liveInterval } from "@/lib/data-saver"

/** Lien partagé d'un achat groupé : voir où en est le groupe et le rejoindre. */
export default function GroupBuyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const { user } = useAuth()
  const maxQuantity = usePublicInfo().rules.groupBuyMaxQuantity ?? 5
  const [group, setGroup] = useState<GroupBuy | null>(null)
  const [missing, setMissing] = useState(false)
  const [quantity, setQuantity] = useState(1)

  const load = useCallback(() => {
    api.get<{ data: GroupBuy }>(`/group-buys/${encodeURIComponent(code)}`)
      .then((r) => setGroup(r.data))
      .catch((e) => { if (e instanceof ApiError && e.status === 404) setMissing(true) })
  }, [code])

  useEffect(() => {
    load()
    const t = setInterval(load, liveInterval(30_000))
    return () => clearInterval(t)
  }, [load])

  function join() {
    if (!group?.product) return
    const q = new URLSearchParams({ groupe: group.code, produit: String(group.product.id), qte: String(quantity) })
    if (group.variant) q.set("variante", String(group.variant.id))
    const target = `/commander?${q.toString()}`
    router.push(user ? target : `/connexion?redirect=${encodeURIComponent(target)}`)
  }

  const left = group ? Math.max(0, group.target - group.joined) : 0
  const canJoin = group?.status === "open" && !group.isMember && (!user || user.role === "client") && (group.product?.stock ?? 0) > 0

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-xl space-y-6 px-4 py-10">
          <div className="text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground"><Users className="h-6 w-6" /></span>
            <h1 className="text-2xl font-bold">Achat groupé</h1>
            {group && (
              <p className="mt-2 text-muted-foreground">
                {group.status === "open"
                  ? <><span translate="no">{group.leaderName}</span> vous invite : dès que {group.target} personnes ont payé, tout le monde a le prix de groupe.</>
                  : group.status === "completed"
                  ? "Ce groupe est complet : les commandes sont parties chez le vendeur."
                  : "Ce groupe est terminé sans être complet : les participants ont été remboursés."}
              </p>
            )}
          </div>

          {missing && (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Ce lien de groupe n&apos;existe pas ou plus. <Link href="/produits" className="text-primary hover:underline">Voir les produits</Link>
            </p>
          )}
          {!group && !missing && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}

          {group && (
            <>
              <GroupBuyCard group={group} />

              {group.isMember && group.status === "open" && (
                <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
                  <p className="font-medium">Vous êtes dans le groupe. Il manque {left} participant(s) : partagez le lien.</p>
                  <ShareGroup group={group} />
                </div>
              )}

              {canJoin && (
                <div className="space-y-3 rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">
                    Vous payez maintenant par mobile money. Si le groupe n&apos;est pas complet à temps, vous êtes remboursé automatiquement.
                  </p>
                  <div className="flex items-center gap-2">
                    <select aria-label="Quantité" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
                      {Array.from({ length: Math.max(1, Math.min(maxQuantity, group.product?.stock ?? 1)) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <Button className="flex-1 gap-2" onClick={join}><Users className="h-4 w-4" /> Rejoindre le groupe</Button>
                  </div>
                </div>
              )}

              {group.status === "open" && !group.isMember && !canJoin && (group.product?.stock ?? 0) <= 0 && (
                <p className="text-center text-sm text-muted-foreground">Ce produit est épuisé pour le moment.</p>
              )}

              {group.status !== "open" && group.product && (
                <Link href={`/produits/${group.product.id}`}><Button variant="outline" className="w-full bg-transparent">Voir le produit</Button></Link>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
