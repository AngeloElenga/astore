"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError } from "@/lib/api"
import type { AdminFinance, AdminPayout, Currency, LaravelPage, PaymentToReview, RevenueBreakdown } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { PAYOUT_STATUS, PAYOUT_TYPE, formatDateTime, operatorLabel } from "@/lib/labels"

const ROWS: { key: keyof AdminFinance["currencies"]["USD"]; label: string; hint: string }[] = [
  { key: "escrowHeld", label: "Argent bloqué des clients", hint: "Payé, en attente de livraison" },
  { key: "platformRevenue", label: "Revenus AStore, nets", hint: "Après les frais de paiement pris en charge" },
  { key: "owedToVendors", label: "Dû aux vendeurs", hint: "Solde de leurs portefeuilles" },
  { key: "owedToDrivers", label: "Dû aux livreurs", hint: "Solde de leurs portefeuilles" },
  { key: "driverCashOwed", label: "Espèces chez les livreurs", hint: "À reverser à AStore" },
  { key: "driverDeposits", label: "Cautions des livreurs", hint: "À rendre en fin de collaboration" },
]

export default function AdminFinancePage() {
  const [summary, setSummary] = useState<AdminFinance | null>(null)
  const [payouts, setPayouts] = useState<LaravelPage<AdminPayout> | null>(null)
  const [reviews, setReviews] = useState<LaravelPage<PaymentToReview> | null>(null)
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    api.get<AdminFinance>("/admin/finance").then(setSummary).catch(() => null)
    api.get<LaravelPage<AdminPayout>>(`/admin/payouts${status ? `?status=${status}` : ""}`).then(setPayouts).catch(() => null)
    api.get<LaravelPage<PaymentToReview>>("/admin/payments/review").then(setReviews).catch(() => null)
  }, [status])

  useEffect(() => { load() }, [load])

  async function run(key: string, path: string, success: string) {
    setBusy(key)
    try {
      await api.post(path)
      toast.success(success)
      load()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.")
    } finally {
      setBusy(null)
    }
  }

  if (!summary) return <DashboardShell role="admin" title="Finances"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  const currencies = Object.keys(summary.currencies) as Currency[]
  const pendingPayouts = summary.payoutsByStatus.pending ?? 0

  return (
    <DashboardShell role="admin" title="Finances" description="Où se trouve l'argent, et ce qui attend une action">
      {pendingPayouts > 0 && (
        <p className="mb-6 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {pendingPayouts} retrait(s) en attente. Ils partent automatiquement si les tâches planifiées tournent (en local : <code>php artisan schedule:work</code>).
        </p>
      )}

      {/* Où est l'argent */}
      <Card className="mb-6">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="p-4 font-medium">Poste</th>
                {currencies.map((c) => <th key={c} className="p-4 text-right font-medium">{c === "USD" ? "Dollars" : "Francs"}</th>)}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.key} className="border-b last:border-0">
                  <td className="p-4"><p className="font-medium">{row.label}</p><p className="text-xs text-muted-foreground">{row.hint}</p></td>
                  {currencies.map((c) => (
                    <td key={c} className={`p-4 text-right font-semibold ${row.key === "platformRevenue" ? "text-primary" : ""}`}>{formatMoney(summary.currencies[c][row.key], c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* D'où vient le revenu, et ce qu'AStore prend en charge dessus */}
      <RevenueCard revenue={summary.revenue} currencies={currencies} />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* Espèces chez les livreurs */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Livreurs qui doivent des espèces</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {summary.driversOwingCash.length === 0 && <p className="text-sm text-muted-foreground">Aucun livreur ne doit d'espèces.</p>}
            {summary.driversOwingCash.map((d) => (
              <Link key={`${d.driverId}-${d.currency}`} href={`/admin/utilisateurs/${d.driverId}`} className="block space-y-2 rounded-lg border p-3 hover:bg-muted">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{d.name}</span>
                  <span className={d.isBlocked ? "font-semibold text-red-600" : d.isWarning ? "font-semibold text-amber-600" : ""}>{formatMoney(d.owed, d.currency)} / {formatMoney(d.limit, d.currency)}</span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className={`h-2 rounded-full ${d.isBlocked ? "bg-red-500" : d.isWarning ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, d.percentUsed)}%` }} />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* Paiements à vérifier */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Paiements à vérifier</CardTitle>
            <Badge variant={summary.paymentsToReview ? "destructive" : "secondary"}>{summary.paymentsToReview}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviews?.data.length === 0 && <p className="text-sm text-muted-foreground">Aucun paiement anormal.</p>}
            {reviews?.data.map((p) => (
              <div key={p.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex justify-between"><span className="font-semibold">{formatMoney(p.amount, p.currency)}</span><span className="text-muted-foreground">{formatDateTime(p.createdAt)}</span></div>
                {p.reason && <p className="text-muted-foreground">{p.reason}</p>}
                <div className="flex gap-2">
                  {p.clientId && <Button size="sm" variant="outline" className="bg-transparent" asChild><Link href={`/admin/utilisateurs/${p.clientId}`}>Voir le client</Link></Button>}
                  <Button size="sm" disabled={busy === p.id} onClick={() => run(p.id, `/admin/payments/${p.id}/refund`, "Remboursement lancé.")}>Rembourser le client</Button>
                </div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Un paiement arrive ici quand l'opérateur confirme un montant ou un moment anormal (par exemple après l'expiration de la commande).</p>
          </CardContent>
        </Card>
      </div>

      {/* Retraits */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg">Retraits et remboursements</CardTitle>
          <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous</option>
            {Object.keys(summary.payoutsByStatus).map((s) => <option key={s} value={s}>{PAYOUT_STATUS[s]?.label ?? s} ({summary.payoutsByStatus[s]})</option>)}
          </select>
        </CardHeader>
        <CardContent className="space-y-3">
          {payouts?.data.length === 0 && <p className="text-sm text-muted-foreground">Aucun retrait.</p>}
          {payouts?.data.map((p) => {
            const st = PAYOUT_STATUS[p.status] ?? { label: p.status, className: "bg-muted" }
            return (
              <div key={p.id} className="flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">{formatMoney(p.amount, p.currency)} · {p.recipient ?? "—"}</p>
                  <p className="text-muted-foreground">
                    {PAYOUT_TYPE[p.type] ?? p.type} · {operatorLabel(p.operator)} · {formatDateTime(p.createdAt)}
                    {p.orderId && <> · <Link href={`/admin/commandes/${p.orderId}`} className="text-primary hover:underline">commande</Link></>}
                  </p>
                  {p.failureReason && <p className="text-destructive">{p.failureReason}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={st.className}>{st.label}</Badge>
                  {p.status === "failed" && (
                    <Button size="sm" variant="outline" className="gap-1 bg-transparent" disabled={busy === String(p.id)} onClick={() => run(String(p.id), `/admin/payouts/${p.id}/retry`, "Retrait relancé.")}>
                      <RefreshCw className="h-3 w-3" />Relancer
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </DashboardShell>
  )
}

/** Les postes du revenu : du brut au net, en passant par ce qu'AStore absorbe. */
const REVENUE_ROWS: { key: keyof RevenueBreakdown; label: string; hint: string }[] = [
  { key: "gross", label: "Commissions encaissées", hint: "Vendeurs, frais de service client, part livraison, abonnements" },
  { key: "gatewayFees", label: "Frais de paiement absorbés", hint: "Mobile money et carte : à la charge d'AStore, jamais du vendeur" },
  { key: "commercialCosts", label: "Coûts commerciaux", hint: "Promotions, abonnements livraison, bonus livreurs" },
  { key: "losses", label: "Remboursements et pertes", hint: "Ajustements, livraisons ratées, colis perdus" },
  { key: "other", label: "Autres", hint: "Écritures non classées, gardées pour que les totaux se recoupent" },
]

function RevenueCard({ revenue, currencies }: { revenue: AdminFinance["revenue"]; currencies: Currency[] }) {
  const estimated = currencies.some((c) => revenue[c]?.feesAreEstimated)

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg">D&apos;où vient le revenu</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-4 font-medium">Poste</th>
              {currencies.map((c) => <th key={c} className="p-4 text-right font-medium">{c === "USD" ? "Dollars" : "Francs"}</th>)}
            </tr>
          </thead>
          <tbody>
            {REVENUE_ROWS.map((row) => {
              // « Autres » n'a de sens que s'il contient quelque chose
              if (row.key === "other" && currencies.every((c) => !revenue[c]?.other)) return null

              return (
                <tr key={row.key} className="border-b">
                  <td className="p-4"><p className="font-medium">{row.label}</p><p className="text-xs text-muted-foreground">{row.hint}</p></td>
                  {currencies.map((c) => {
                    const value = revenue[c]?.[row.key] as number | undefined
                    return (
                      <td key={c} className={`p-4 text-right font-semibold ${(value ?? 0) < 0 ? "text-destructive" : ""}`}>
                        {formatMoney(value ?? 0, c)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            <tr className="bg-muted/40">
              <td className="p-4"><p className="font-semibold">Revenu net</p><p className="text-xs text-muted-foreground">Ce qui reste réellement à AStore</p></td>
              {currencies.map((c) => (
                <td key={c} className="p-4 text-right text-base font-bold text-primary">{formatMoney(revenue[c]?.net ?? 0, c)}</td>
              ))}
            </tr>
          </tbody>
        </table>

        <div className="space-y-2 border-t p-4 text-xs text-muted-foreground">
          {currencies.map((c) => revenue[c]?.gatewayFeeRatio != null && (
            <p key={c}>
              En {c === "USD" ? "dollars" : "francs"}, les frais de paiement mangent{" "}
              <span className="font-semibold text-foreground">{revenue[c].gatewayFeeRatio} %</span> des commissions encaissées.
            </p>
          ))}
          {estimated && (
            <p className="flex items-start gap-2 text-amber-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Ces frais sont estimés depuis les taux configurés, pas renvoyés par le fournisseur. Tant que les grilles
              des opérateurs ne sont pas confirmées, le montant réel est probablement plus élevé.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
