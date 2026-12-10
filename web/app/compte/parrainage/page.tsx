"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Copy, Gift, Loader2, Share2, Users } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

type Money = Record<string, number>
interface Summary {
  enabled: boolean
  code: string | null
  rules: { refereeDiscount: Money; referrerReward: Money; minOrder: Money; validDays: number }
  stats: { invited: number; granted: number; pending: number }
  friends: { name: string; status: "pending" | "granted" | "refused"; date: string }[]
  vouchers: { code: string; amounts: Money | null; endsAt: string | null; firstOrderOnly: boolean }[]
}

const money = (m: Money | null | undefined) =>
  [m?.USD ? `${m.USD} $` : null, m?.CDF ? `${Number(m.CDF).toLocaleString("fr-FR")} FC` : null].filter(Boolean).join(" ou ")

const STATUS = {
  pending: { label: "Inscrit, 1re commande pas encore livrée", className: "bg-amber-100 text-amber-800" },
  granted: { label: "Bon reçu 🎉", className: "bg-green-100 text-green-800" },
  refused: { label: "Non retenu", className: "bg-muted text-muted-foreground" },
}

/** Parrainer ses proches : un bon pour eux, un bon pour soi après leur première livraison. */
export default function ReferralPage() {
  const [data, setData] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => { api.get<Summary>("/me/referral").then(setData).catch(() => setFailed(true)) }, [])

  const link = data?.code ? `${typeof window !== "undefined" ? window.location.origin : ""}/inscription?parrain=${data.code}` : ""
  const message = data ? `Je commande sur AStore : les boutiques de Kinshasa livrées à la maison, et on paie seulement quand c'est livré. Avec mon lien, tu as ${money(data.rules.refereeDiscount)} offerts sur ta première commande : ${link}` : ""

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: "AStore", text: message }).catch(() => null)
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank")
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Parrainer un ami</h1>
            <p className="mt-2 text-muted-foreground">Invitez vos proches : ils gagnent un bon sur leur première commande, et vous un bon dès qu’elle est livrée.</p>
          </div>

          {!data && !failed && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {failed && <p className="text-muted-foreground">Le parrainage n’est pas disponible pour le moment.</p>}

          {data?.code && (
            <>
              <Card className="border-primary/40 bg-primary/5">
                <CardContent className="space-y-4 p-6">
                  <div className="grid gap-3 text-sm sm:grid-cols-3">
                    <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Votre ami reçoit</p><p className="mt-1 font-semibold">{money(data.rules.refereeDiscount)}</p></div>
                    <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Vous recevez</p><p className="mt-1 font-semibold">{money(data.rules.referrerReward)}</p></div>
                    <div className="rounded-lg bg-background p-3"><p className="text-xs text-muted-foreground">Dès un panier de</p><p className="mt-1 font-semibold">{money(data.rules.minOrder)}</p></div>
                  </div>
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Votre code</p>
                    <p className="text-3xl font-bold tracking-widest text-primary" translate="no">{data.code}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button className="gap-2 bg-green-600 hover:bg-green-700" onClick={share}><Share2 className="h-4 w-4" />Partager sur WhatsApp</Button>
                    <Button variant="outline" className="gap-2 bg-transparent" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Lien copié."))}>
                      <Copy className="h-4 w-4" />Copier le lien
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Bons valables {data.rules.validDays} jours. Un ami = un bon, après la livraison de sa première commande. Les parrainages entre comptes d’une même personne (même numéro ou même adresse) ne comptent pas.</p>
                </CardContent>
              </Card>

              {data.vouchers.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Gift className="h-4 w-4" />Vos bons à utiliser</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {data.vouchers.map((v) => (
                      <div key={v.code} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3 text-sm">
                        <span><strong translate="no">{v.code}</strong> · {money(v.amounts)}</span>
                        <span className="text-xs text-muted-foreground">{v.endsAt ? `jusqu’au ${formatDateTime(v.endsAt)}` : ""}</span>
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground">Il s’applique en un toucher au moment de commander. <Link href="/produits" className="text-primary hover:underline">Voir les produits</Link></p>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" />Vos filleuls ({data.stats.invited})</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {data.friends.length === 0 && <p className="text-sm text-muted-foreground">Personne pour l’instant. Partagez votre lien !</p>}
                  {data.friends.map((f, i) => (
                    <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span translate="no">{f.name}</span>
                      <Badge className={STATUS[f.status].className}>{STATUS[f.status].label}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
