"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Gift, Loader2, Star } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { api, ApiError } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

type Money = Record<string, number>
interface Summary {
  enabled: boolean
  balance: number
  minRedeem: number
  pointValue: Money
  pointsPer: Money
  minOrder: Money
  voucherDays: number
  history: { points: number; kind: "earned" | "reversed" | "redeemed"; note: string | null; createdAt: string | null }[]
}

const KIND: Record<string, string> = { earned: "Commande livrée", reversed: "Commande remboursée", redeemed: "Bon d'achat" }
const value = (points: number, rate: Money) =>
  [rate.USD ? `${(points * rate.USD).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $` : null,
   rate.CDF ? `${Math.round(points * rate.CDF).toLocaleString("fr-FR")} FC` : null].filter(Boolean).join(" ou ")

/** Points de fidélité : gagnés à chaque commande livrée, échangés contre un bon d'achat. */
export default function LoyaltyPage() {
  const [data, setData] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)
  const [points, setPoints] = useState("")
  const [busy, setBusy] = useState(false)
  const [voucher, setVoucher] = useState<string | null>(null)

  useEffect(() => { api.get<Summary>("/me/loyalty").then(setData).catch(() => setFailed(true)) }, [])

  async function redeem() {
    setBusy(true)
    try {
      const r = await api.post<Summary & { voucher: { code: string } }>("/me/loyalty/redeem", { points: Number(points) })
      setData(r)
      setVoucher(r.voucher.code)
      setPoints("")
      toast.success("Bon d'achat créé.")
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Échange impossible.")
    } finally {
      setBusy(false)
    }
  }

  const wanted = Number(points)
  const canRedeem = !!data && wanted >= data.minRedeem && wanted <= data.balance

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Mes points de fidélité</h1>
            <p className="mt-2 text-muted-foreground">Chaque commande livrée vous rapporte des points. Échangez-les contre un bon d&apos;achat.</p>
          </div>

          {!data && !failed && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {(failed || (data && !data.enabled)) && <p className="text-muted-foreground">Le programme de fidélité n&apos;est pas disponible pour le moment.</p>}

          {data?.enabled && (
            <>
              <Card className="border-primary/40 bg-primary/5">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-center gap-3">
                    <Star className="h-8 w-8 text-primary" />
                    <div>
                      <p className="text-4xl font-bold text-primary">{data.balance.toLocaleString("fr-FR")} <span className="text-lg font-medium">points</span></p>
                      <p className="text-sm text-muted-foreground">Soit {value(data.balance, data.pointValue)} en bon d&apos;achat</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Vous gagnez {data.pointsPer.USD ? `${data.pointsPer.USD} point par dollar` : ""}{data.pointsPer.CDF ? ` (1 point par ${Math.round(1 / data.pointsPer.CDF).toLocaleString("fr-FR")} FC)` : ""} d&apos;articles,
                    dès que la commande est livrée. Bon à partir de {data.minRedeem.toLocaleString("fr-FR")} points, valable {data.voucherDays} jours.
                  </p>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-40">
                      <label htmlFor="pts" className="mb-1 block text-xs text-muted-foreground">Points à échanger</label>
                      <Input id="pts" type="number" inputMode="numeric" min={data.minRedeem} max={data.balance} value={points} onChange={(e) => setPoints(e.target.value)} />
                    </div>
                    <Button variant="outline" className="bg-transparent" onClick={() => setPoints(String(data.balance))} disabled={data.balance < data.minRedeem}>Tout</Button>
                    <Button className="gap-2" onClick={redeem} disabled={busy || !canRedeem}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}Obtenir un bon
                    </Button>
                  </div>
                  {wanted > 0 && <p className="text-sm">Bon de <strong>{value(wanted, data.pointValue)}</strong>.</p>}
                  {data.balance < data.minRedeem && <p className="text-sm text-muted-foreground">Encore {(data.minRedeem - data.balance).toLocaleString("fr-FR")} points pour votre premier bon.</p>}
                  {voucher && (
                    <div className="rounded-md border border-dashed border-primary p-3 text-sm">
                      Votre bon : <strong translate="no" className="tracking-widest">{voucher}</strong>. Il vous est proposé automatiquement au moment de commander.{" "}
                      <Link href="/produits" className="text-primary hover:underline">Voir les produits</Link>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Historique</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {data.history.length === 0 && <p className="text-sm text-muted-foreground">Pas encore de points. Ils arrivent à la livraison de votre prochaine commande.</p>}
                  {data.history.map((h, i) => (
                    <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>{KIND[h.kind] ?? h.kind}{h.note ? <span className="text-muted-foreground"> · {h.note}</span> : null}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">{h.createdAt ? formatDateTime(h.createdAt) : ""}</span>
                        <strong className={h.points > 0 ? "text-green-700" : "text-muted-foreground"}>{h.points > 0 ? "+" : ""}{h.points.toLocaleString("fr-FR")}</strong>
                      </span>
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
