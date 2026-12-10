"use client"

import { useCallback, useEffect, useState } from "react"
import { Bike, Check, Loader2, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/components/providers/auth-provider"
import { useOperators } from "@/hooks/use-operators"
import { api, ApiError } from "@/lib/api"
import type { Currency, MobileOperator } from "@/lib/api-types"
import { liveInterval } from "@/lib/data-saver"
import { formatMoney } from "@/lib/format"

type Money = Record<string, number>
type Period = "weekly" | "monthly" | "quarterly"
interface Pass {
  id: number
  period: Period
  status: "pending" | "active" | "expired" | "failed"
  currency: Currency
  amount: number
  discountPercent: number
  maxDiscount: Money
  maxDeliveries: number
  deliveriesUsed: number
  remaining: number
  startsAt: string | null
  endsAt: string | null
  payment: { id: number; status: string } | null
}
interface Summary {
  enabled: boolean
  current: Pass | null
  next: Pass | null
  pending: Pass | null
  offer: { prices: Record<Period, Money>; deliveries: Record<Period, number>; discountPercent: number; maxDiscount: Money; communes: string[] }
  history: Pass[]
}

const PERIODS: { value: Period; label: string; short: string }[] = [
  { value: "weekly", label: "Semaine", short: "7 jours" },
  { value: "monthly", label: "Mois", short: "30 jours" },
  { value: "quarterly", label: "3 mois", short: "91 jours" },
]
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "")

/** Abonnement livraison du client : livraisons moins chères pendant une période. */
export default function DeliveryPassPage() {
  const { user } = useAuth()
  const operators = useOperators()
  const [data, setData] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)
  const [period, setPeriod] = useState<Period>("monthly")
  const [currency, setCurrency] = useState<Currency>("CDF")
  const [operator, setOperator] = useState<MobileOperator>("mpesa")
  const [phone, setPhone] = useState("")
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState<number | null>(null)

  const load = useCallback(() => { api.get<Summary>("/me/delivery-pass").then(setData).catch(() => setFailed(true)) }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (user?.phone) setPhone(`+${user.phone}`) }, [user?.phone])
  useEffect(() => { if (operators[0] && !operators.some((o) => o.value === operator)) setOperator(operators[0].value) }, [operators, operator])
  useEffect(() => { if (data?.pending?.payment?.status === "pending") setWaiting(data.pending.id) }, [data?.pending])

  useEffect(() => {
    if (waiting === null) return
    const t = setInterval(async () => {
      try {
        const { pass } = await api.get<{ pass: Pass }>(`/me/delivery-pass/${waiting}`)
        if (pass.status === "active") {
          setWaiting(null)
          toast.success("Abonnement livraison activé.")
          load()
        } else if (pass.status === "failed") {
          setWaiting(null)
          toast.error("Le paiement n'a pas été validé. Réessayez.")
          load()
        }
      } catch {
        // réseau : on réessaie au prochain tour
      }
    }, liveInterval(3000))
    return () => clearInterval(t)
  }, [waiting, load])

  async function buy() {
    setBusy(true)
    try {
      const r = await api.post<Summary & { pass: Pass }>("/me/delivery-pass", { period, currency, operator, phone })
      setData(r)
      if (r.pass.status === "pending") {
        setWaiting(r.pass.id)
        toast.info("Validez le paiement sur votre téléphone.")
      } else if (r.pass.status === "failed") {
        toast.error("L'opérateur a refusé le paiement. Vérifiez le numéro.")
      } else {
        toast.success("Abonnement livraison activé.")
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Paiement impossible.")
    } finally {
      setBusy(false)
    }
  }

  const offer = data?.offer
  const max = (m: Money) => formatMoney(m[currency] ?? 0, currency)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Abonnement livraison</h1>
            <p className="mt-2 text-muted-foreground">Payez une fois, et vos livraisons coûtent moins cher pendant toute la période.</p>
          </div>

          {!data && !failed && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {(failed || (data && !data.enabled)) && <p className="text-muted-foreground">L&apos;abonnement livraison n&apos;est pas disponible pour le moment.</p>}

          {data?.enabled && offer && (
            <>
              {data.current && (
                <Card className="border-green-300 bg-green-50 dark:bg-green-950/20">
                  <CardContent className="space-y-2 p-6">
                    <p className="flex items-center gap-2 font-semibold"><Check className="h-5 w-5 text-green-700" /> Abonnement actif jusqu&apos;au {date(data.current.endsAt)}</p>
                    <p className="text-sm">
                      -{data.current.discountPercent} % sur la livraison (jusqu&apos;à {formatMoney(data.current.maxDiscount[data.current.currency] ?? 0, data.current.currency)} par course).
                      Livraisons remisées restantes : <strong>{data.current.remaining}</strong> sur {data.current.maxDeliveries}.
                    </p>
                    {data.next && <p className="text-sm text-muted-foreground">Prochaine période déjà payée : du {date(data.next.startsAt)} au {date(data.next.endsAt)}.</p>}
                  </CardContent>
                </Card>
              )}

              {waiting !== null && (
                <Card><CardContent className="p-4">
                  <p className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Validez le paiement sur votre téléphone (code secret mobile money). Cette page se met à jour toute seule.</p>
                </CardContent></Card>
              )}

              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Bike className="h-4 w-4" />{data.current ? "Prolonger" : "Choisir une durée"}</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    {(["CDF", "USD"] as Currency[]).map((c) => (
                      <Button key={c} size="sm" variant={currency === c ? "default" : "outline"} className={currency === c ? "" : "bg-transparent"} onClick={() => setCurrency(c)}>{c === "CDF" ? "Francs (FC)" : "Dollars ($)"}</Button>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {PERIODS.map((p) => (
                      <button key={p.value} type="button" onClick={() => setPeriod(p.value)}
                        className={`rounded-lg border p-4 text-left transition ${period === p.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-primary/50"}`}>
                        <p className="text-sm text-muted-foreground">{p.label}</p>
                        <p className="mt-1 text-xl font-bold">{formatMoney(offer.prices[p.value]?.[currency] ?? 0, currency)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{offer.deliveries[p.value]} livraisons remisées · {p.short}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    -{offer.discountPercent} % sur chaque livraison, jusqu&apos;à {max(offer.maxDiscount)} par course. Le livreur est payé normalement : c&apos;est AStore qui offre la remise.
                    {offer.communes.length > 0 && <> Valable pour les livraisons à : {offer.communes.join(", ")}.</>}
                    {data.current && " La nouvelle période commence à la fin de l'actuelle."}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Opérateur</Label>
                      <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={operator} onChange={(e) => setOperator(e.target.value as MobileOperator)}>
                        {operators.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="pass-phone">Numéro qui paie</Label>
                      <Input id="pass-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>
                  <Button className="w-full gap-2" onClick={buy} disabled={busy || waiting !== null || phone.trim().length < 9}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
                    Payer {formatMoney(offer.prices[period]?.[currency] ?? 0, currency)} par Mobile Money
                  </Button>
                </CardContent>
              </Card>

              {data.history.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Mes abonnements</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {data.history.map((h) => (
                      <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>{PERIODS.find((p) => p.value === h.period)?.label} · du {date(h.startsAt)} au {date(h.endsAt)} · {h.deliveriesUsed}/{h.maxDeliveries} livraisons</span>
                        <Badge variant="secondary">{h.status === "active" ? "En cours" : "Terminé"}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
