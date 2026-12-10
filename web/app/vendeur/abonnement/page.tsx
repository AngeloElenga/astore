"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Check, Crown, Loader2, Smartphone, Sparkles, Wallet, X } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/components/providers/auth-provider"
import { useOperators } from "@/hooks/use-operators"
import { invalidatePlan } from "@/hooks/use-plan"
import { api, ApiError } from "@/lib/api"
import type { Currency, MobileOperator, SubscriptionPeriod, SubscriptionPlan, SubscriptionSummary, VendorSubscription } from "@/lib/api-types"
import { liveInterval } from "@/lib/data-saver"
import { formatMoney } from "@/lib/format"

const PERIODS: { value: SubscriptionPeriod; label: string; short: string }[] = [
  { value: "weekly", label: "Semaine", short: "/ semaine" },
  { value: "monthly", label: "Mois", short: "/ mois" },
  { value: "yearly", label: "Année", short: "/ an" },
]

const STATUS: Record<VendorSubscription["status"], string> = {
  pending: "Paiement en attente", trial: "Essai gratuit", active: "Active", expired: "Terminée",
  replaced: "Remplacée", failed: "Paiement non abouti",
}

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "")
const percent = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`

/** Abonnement de la boutique : formule actuelle, essai gratuit, changement de formule et paiement. */
export default function VendorSubscriptionPage() {
  const { user } = useAuth()
  const operators = useOperators()
  const [data, setData] = useState<SubscriptionSummary | null>(null)
  const [error, setError] = useState(false)
  const [period, setPeriod] = useState<SubscriptionPeriod>("monthly")
  const [currency, setCurrency] = useState<Currency>("USD")
  const [choice, setChoice] = useState<SubscriptionPlan | null>(null)
  const [method, setMethod] = useState<"wallet" | "mobile_money">("mobile_money")
  const [operator, setOperator] = useState<MobileOperator>("mpesa")
  const [phone, setPhone] = useState("")
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState<number | null>(null)

  const apply = useCallback((s: SubscriptionSummary) => {
    setData(s)
    invalidatePlan(s)
  }, [])

  const load = useCallback(() => {
    api.get<SubscriptionSummary>("/vendor/subscription").then(apply).catch(() => setError(true))
  }, [apply])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (user?.phone) setPhone(`+${user.phone}`) }, [user?.phone])
  useEffect(() => { if (operators[0] && !operators.some((o) => o.value === operator)) setOperator(operators[0].value) }, [operators, operator])

  // Un paiement mobile money en cours (y compris après un rechargement de la page)
  useEffect(() => {
    if (data?.pending && data.pending.method === "mobile_money" && data.pending.payment?.status === "pending") setWaiting(data.pending.id)
  }, [data?.pending])

  useEffect(() => {
    if (waiting === null) return
    const t = setInterval(async () => {
      try {
        const { subscription } = await api.get<{ subscription: VendorSubscription }>(`/vendor/subscription/periods/${waiting}`)
        if (subscription.status === "active") {
          setWaiting(null)
          toast.success(`Formule ${subscription.plan?.name} activée.`)
          load()
        } else if (subscription.status === "failed") {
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

  async function trial(plan: SubscriptionPlan) {
    setBusy(true)
    try {
      apply(await api.post<SubscriptionSummary>(`/vendor/subscription/plans/${plan.id}/trial`))
      toast.success(`Essai gratuit de ${plan.trialDays} jours commencé.`)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Essai impossible.")
    } finally {
      setBusy(false)
    }
  }

  async function pay() {
    if (!choice) return
    setBusy(true)
    try {
      const r = await api.post<SubscriptionSummary & { subscription: VendorSubscription }>(`/vendor/subscription/plans/${choice.id}/subscribe`, {
        period, currency, method, ...(method === "mobile_money" ? { operator, phone } : {}),
      })
      apply(r)
      setChoice(null)
      if (r.subscription.status === "pending") {
        setWaiting(r.subscription.id)
        toast.info("Validez le paiement sur votre téléphone.")
      } else if (r.subscription.status === "failed") {
        toast.error("L'opérateur a refusé le paiement. Vérifiez le numéro ou essayez un autre moyen.")
      } else {
        toast.success(`Formule ${choice.name} activée.`)
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Paiement impossible.")
    } finally {
      setBusy(false)
    }
  }

  async function setAutoRenew(on: boolean) {
    try {
      apply(await api.patch<SubscriptionSummary>("/vendor/subscription/auto-renew", { auto_renew: on }))
      toast.success(on ? "Renouvellement automatique activé." : "Renouvellement arrêté : la formule s'arrêtera à la fin de la période.")
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Modification impossible.")
    }
  }

  async function simulate(outcome: "succeeded" | "failed") {
    const id = data?.pending?.payment?.id
    if (!id) return
    await api.post(`/dev/payments/${id}/simulate`, { outcome }).catch(() => null)
  }

  if (error) {
    return (
      <DashboardShell role="vendeur" title="Abonnement">
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Les abonnements ne sont pas disponibles pour le moment.</p>
      </DashboardShell>
    )
  }

  if (!data) {
    return <DashboardShell role="vendeur" title="Abonnement"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></DashboardShell>
  }

  const { plan, current, next, usage } = data
  const price = (p: SubscriptionPlan) => p.prices[period]?.[currency] ?? null
  const yearlySaving = (p: SubscriptionPlan) => {
    const m = p.prices.monthly?.[currency]
    const y = p.prices.yearly?.[currency]
    return m && y ? Math.round((1 - y / (m * 12)) * 100) : 0
  }
  const chosenPrice = choice ? price(choice) : null
  const walletBalance = data.wallet[currency] ?? 0

  return (
    <DashboardShell role="vendeur" title="Abonnement" description="Votre formule fixe votre commission sur les ventes, vos limites et les outils inclus">
      {/* Formule actuelle */}
      <Card className="mb-6">
        <CardContent className="grid gap-6 p-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Votre formule</p>
            <p className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              <Crown className="h-6 w-6 text-primary" /> {plan.name}
              {current && <Badge variant="secondary">{STATUS[current.status]}</Badge>}
            </p>
            <p className="text-sm">Commission sur vos ventes livrées : <strong>{percent(plan.commissionPercent)}</strong></p>
            {current ? (
              <p className="text-sm text-muted-foreground">
                {current.status === "trial" ? "Essai gratuit" : "Formule payée"} jusqu&apos;au <strong className="text-foreground">{date(current.endsAt)}</strong>.
                {next ? ` La période suivante est déjà payée (jusqu'au ${date(next.endsAt)}).`
                  : current.status === "trial" ? " Ensuite, retour à la formule Gratuit si vous ne choisissez pas de formule."
                  : current.autoRenew ? " Renouvellement automatique avec votre portefeuille s'il est suffisant." : " Elle ne sera pas renouvelée."}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Sans abonnement : vous ne payez qu&apos;une commission sur ce que vous vendez.</p>
            )}
            {current?.status === "active" && !next && (
              <label className="flex items-center gap-3 pt-1 text-sm">
                <Switch checked={current.autoRenew} onCheckedChange={setAutoRenew} />
                Renouveler automatiquement
              </label>
            )}
          </div>
          <div className="min-w-[220px] space-y-3 text-sm">
            <Usage label="Produits en vente" used={usage.products} max={plan.maxProducts} />
            <Usage label="Employés" used={usage.staff} max={plan.maxStaff} />
          </div>
          {usage.hidden > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 md:col-span-2 dark:bg-amber-950 dark:text-amber-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {usage.hidden} produit(s) masqué(s) : votre formule ne permet pas autant de produits en vente. Ils reviennent automatiquement avec une formule plus grande.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Paiement en cours */}
      {waiting !== null && (
        <Card className="mb-6 border-primary/40 bg-primary/5">
          <CardContent className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Validez le paiement sur votre téléphone (code secret mobile money). Cette page se met à jour toute seule.</p>
            {process.env.NODE_ENV === "development" && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="bg-transparent" onClick={() => simulate("succeeded")}>Simuler : payé</Button>
                <Button size="sm" variant="outline" className="bg-transparent" onClick={() => simulate("failed")}>Simuler : refusé</Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Choix de la durée et de la devise */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border p-1">
          {PERIODS.map((p) => (
            <button key={p.value} onClick={() => setPeriod(p.value)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium ${period === p.value ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border p-1">
          {(["USD", "CDF"] as Currency[]).map((c) => (
            <button key={c} onClick={() => setCurrency(c)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${currency === c ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              {c === "USD" ? "Dollars" : "Francs"}
            </button>
          ))}
        </div>
      </div>

      {/* Formules */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.plans.map((p) => {
          const isCurrent = p.code === plan.code
          const amount = price(p)
          const free = p.code === "free"
          return (
            <Card key={p.id} className={`flex flex-col ${isCurrent ? "border-primary ring-2 ring-primary/20" : ""}`}>
              <CardHeader className="space-y-1 pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  {p.name}
                  {isCurrent && <Badge>Votre formule</Badge>}
                </CardTitle>
                {p.tagline && <p className="text-sm text-muted-foreground">{p.tagline}</p>}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div>
                  {free ? (
                    <p className="text-3xl font-bold">0 <span className="text-base font-normal text-muted-foreground">sans abonnement</span></p>
                  ) : amount ? (
                    <p className="text-3xl font-bold">{formatMoney(amount, currency)} <span className="text-base font-normal text-muted-foreground">{PERIODS.find((x) => x.value === period)?.short}</span></p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Pas proposé pour cette durée.</p>
                  )}
                  {period === "yearly" && yearlySaving(p) > 0 && <p className="text-xs font-medium text-green-700">{yearlySaving(p)} % moins cher que 12 mois</p>}
                  <p className="mt-1 text-sm">Commission : <strong>{percent(p.commissionPercent)}</strong> par vente</p>
                </div>

                <ul className="flex-1 space-y-1.5 text-sm">
                  <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{p.maxProducts === null ? "Produits illimités" : `${p.maxProducts} produits en vente`}</li>
                  <li className="flex gap-2">
                    {p.maxStaff ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                    <span className={p.maxStaff ? "" : "text-muted-foreground"}>{p.maxStaff === null ? "Employés illimités" : p.maxStaff ? `${p.maxStaff} employé(s)` : "Pas d'employé"}</span>
                  </li>
                  {p.features.map((f) => (
                    <li key={f.key} className="flex gap-2">
                      {f.included ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                      <span className={f.included ? "" : "text-muted-foreground"}>{f.label}</span>
                    </li>
                  ))}
                </ul>

                {!free && (
                  <div className="space-y-2">
                    {data.trialAvailable && p.trialDays > 0 && !current && (
                      <Button variant="outline" className="w-full gap-2 bg-transparent" disabled={busy} onClick={() => trial(p)}>
                        <Sparkles className="h-4 w-4" /> Essai gratuit {p.trialDays} jours
                      </Button>
                    )}
                    <Button className="w-full" disabled={!amount || busy || waiting !== null || (isCurrent && !!next)}
                      onClick={() => { setMethod(walletBalance >= (amount ?? Infinity) ? "wallet" : "mobile_money"); setChoice(p) }}>
                      {isCurrent ? (current?.status === "trial" ? "Continuer après l'essai" : "Prolonger") : "Choisir"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Changer de formule en cours de période : la nouvelle commence tout de suite et le temps payé non utilisé de l&apos;ancienne (même devise) est déduit du prix.
        Sans renouvellement, la boutique revient à la formule Gratuit : rien n&apos;est supprimé, les produits au-delà de la limite sont seulement masqués.
      </p>

      {/* Historique */}
      {data.history.length > 0 && (
        <Card className="mt-6">
          <CardHeader><CardTitle className="text-base">Historique</CardTitle></CardHeader>
          <CardContent className="divide-y text-sm">
            {data.history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><strong>{h.plan?.name}</strong> · {date(h.startsAt)} → {date(h.endsAt)}</span>
                <span className="text-muted-foreground">
                  {h.method === "trial" ? "Essai gratuit" : h.method === "admin" ? "Offert par AStore" : h.currency ? formatMoney(h.amount, h.currency) : ""} · {STATUS[h.status]}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Paiement */}
      <Dialog open={choice !== null} onOpenChange={(o) => !o && setChoice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Formule {choice?.name}</DialogTitle>
            <DialogDescription>
              {chosenPrice !== null && <>{formatMoney(chosenPrice, currency)} {PERIODS.find((x) => x.value === period)?.short}. </>}
              Le montant exact (après déduction éventuelle de votre formule actuelle) est calculé au paiement.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMethod("wallet")}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-sm ${method === "wallet" ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}>
                <span className="flex items-center gap-2 font-medium"><Wallet className="h-4 w-4" /> Portefeuille</span>
                <span className="text-xs text-muted-foreground">Disponible : {formatMoney(walletBalance, currency)}</span>
              </button>
              <button type="button" onClick={() => setMethod("mobile_money")}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-sm ${method === "mobile_money" ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}>
                <span className="flex items-center gap-2 font-medium"><Smartphone className="h-4 w-4" /> Mobile Money</span>
                <span className="text-xs text-muted-foreground">Demande sur votre téléphone</span>
              </button>
            </div>
            {method === "wallet" && chosenPrice !== null && walletBalance < chosenPrice && (
              <p className="text-xs text-amber-700">Solde peut-être insuffisant : s&apos;il manque de l&apos;argent, payez par mobile money.</p>
            )}
            {method === "mobile_money" && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Opérateur</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={operator} onChange={(e) => setOperator(e.target.value as MobileOperator)}>
                    {operators.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sub-phone">Numéro qui paie</Label>
                  <Input id="sub-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={pay} disabled={busy || (method === "mobile_money" && phone.trim().length < 9)}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Payer et activer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="mt-6 text-xs text-muted-foreground">
        Le paiement par portefeuille utilise l&apos;argent de vos ventes déjà disponible. Voir <Link href="/vendeur/portefeuille" className="text-primary hover:underline">mon portefeuille</Link>.
      </p>
    </DashboardShell>
  )
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max === null ? 0 : max === 0 ? 100 : Math.min(100, Math.round((used / max) * 100))
  return (
    <div className="space-y-1">
      <div className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium">{used}{max === null ? " · illimité" : ` / ${max}`}</span></div>
      {max !== null && (
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className={`h-full rounded-full ${pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}
