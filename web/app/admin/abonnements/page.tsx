"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Crown, Gift, Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { api, ApiError } from "@/lib/api"
import type { Currency, PlanFeature, SubscriptionPeriod, SubscriptionPlan, VendorSubscription } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"

const PERIODS: { value: SubscriptionPeriod; label: string }[] = [
  { value: "weekly", label: "Semaine" }, { value: "monthly", label: "Mois" }, { value: "yearly", label: "Année" },
]
const STATUS: Record<string, string> = {
  pending: "Paiement en attente", trial: "Essai", active: "Active", expired: "Terminée", replaced: "Remplacée", failed: "Échec",
}

type Row = VendorSubscription & { vendor: { id: number; name: string | null; phone: string | null } }
type Draft = {
  name: string; tagline: string; is_active: boolean; commission_percent: string; trial_days: string
  max_products: string; max_staff: string
  prices: Record<SubscriptionPeriod, Record<Currency, string>>
  features: Record<string, boolean>
}

const toDraft = (p: SubscriptionPlan): Draft => ({
  name: p.name, tagline: p.tagline ?? "", is_active: p.isActive,
  commission_percent: String(p.commissionPercent), trial_days: String(p.trialDays),
  max_products: p.maxProducts === null ? "" : String(p.maxProducts),
  max_staff: p.maxStaff === null ? "" : String(p.maxStaff),
  prices: Object.fromEntries(PERIODS.map(({ value }) => [value, {
    USD: p.prices[value]?.USD != null ? String(p.prices[value]!.USD) : "",
    CDF: p.prices[value]?.CDF != null ? String(p.prices[value]!.CDF) : "",
  }])) as Draft["prices"],
  features: Object.fromEntries(p.features.map((f) => [f.key, f.included])),
})

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")))

/** Formules d'abonnement des boutiques : prix, commission, limites, et abonnements en cours. */
export default function AdminSubscriptionsPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[] | null>(null)
  const [featureLabels, setFeatureLabels] = useState<Record<PlanFeature, string> | null>(null)
  const [enabled, setEnabled] = useState(true)
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [saving, setSaving] = useState<number | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [stats, setStats] = useState<{ byPlan: Record<string, number>; trials: number; revenue: Record<string, number> } | null>(null)
  const [status, setStatus] = useState("current")
  const [search, setSearch] = useState("")
  const [grant, setGrant] = useState({ vendor_id: "", plan_id: "", days: "30", note: "" })

  useEffect(() => {
    api.get<{ enabled: boolean; features: Record<PlanFeature, string>; data: SubscriptionPlan[] }>("/admin/subscription-plans")
      .then((r) => {
        setPlans(r.data)
        setEnabled(r.enabled)
        setFeatureLabels(r.features)
        setDrafts(Object.fromEntries(r.data.map((p) => [p.id, toDraft(p)])))
      })
      .catch(() => setPlans([]))
  }, [])

  const loadRows = useCallback(() => {
    const q = new URLSearchParams()
    if (status) q.set("status", status)
    if (search.trim()) q.set("search", search.trim())
    api.get<{ data: Row[]; stats: typeof stats }>(`/admin/subscriptions?${q.toString()}`)
      .then((r) => { setRows(r.data); setStats(r.stats) })
      .catch(() => setRows([]))
  }, [status, search])

  useEffect(() => { loadRows() }, [loadRows])

  const update = (id: number, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }))

  async function save(plan: SubscriptionPlan) {
    const d = drafts[plan.id]
    setSaving(plan.id)
    try {
      const saved = await api.put<SubscriptionPlan>(`/admin/subscription-plans/${plan.id}`, {
        name: d.name.trim(), tagline: d.tagline.trim() || null, is_active: d.is_active,
        commission_percent: num(d.commission_percent) ?? 0, trial_days: num(d.trial_days) ?? 0,
        max_products: num(d.max_products), max_staff: num(d.max_staff),
        prices: Object.fromEntries(PERIODS.map(({ value }) => [value, { USD: num(d.prices[value].USD), CDF: num(d.prices[value].CDF) }])),
        features: d.features,
      })
      setPlans((list) => list?.map((p) => (p.id === saved.id ? saved : p)) ?? null)
      setDrafts((all) => ({ ...all, [saved.id]: toDraft(saved) }))
      toast.success(`Formule ${saved.name} enregistrée.`)
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Enregistrement impossible.")
    } finally {
      setSaving(null)
    }
  }

  async function give() {
    try {
      await api.post("/admin/subscriptions/grant", {
        vendor_id: Number(grant.vendor_id), plan_id: Number(grant.plan_id), days: Number(grant.days), note: grant.note.trim() || null,
      })
      toast.success("Formule offerte : la boutique est prévenue.")
      setGrant({ vendor_id: "", plan_id: "", days: "30", note: "" })
      loadRows()
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Impossible.")
    }
  }

  return (
    <DashboardShell role="admin" title="Abonnements" description="Formules des boutiques : prix par semaine, mois ou année, commission, limites et outils inclus">
      {!enabled && (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Les abonnements sont éteints : toutes les boutiques ont tout, avec la commission générale. Allumez « Abonnements des boutiques » dans{" "}
          <Link href="/admin/parametres" className="underline">Paramètres → Fonctionnalités</Link>.
        </p>
      )}

      {stats && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans?.filter((p) => p.code !== "free").map((p) => (
            <Card key={p.id}><CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{p.name}</p>
              <p className="text-2xl font-bold">{stats.byPlan[String(p.id)] ?? 0}</p>
              <p className="text-xs text-muted-foreground">boutiques en cours</p>
            </CardContent></Card>
          ))}
          <Card><CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Ce mois-ci</p>
            <p className="text-lg font-bold">{Object.entries(stats.revenue).map(([c, v]) => formatMoney(Number(v), c as Currency)).join(" + ") || "0"}</p>
            <p className="text-xs text-muted-foreground">encaissés · {stats.trials} essai(s) en cours</p>
          </CardContent></Card>
        </div>
      )}

      {!plans && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}

      <div className="grid gap-4 xl:grid-cols-2">
        {plans?.map((plan) => {
          const d = drafts[plan.id]
          if (!d) return null
          const free = plan.code === "free"
          return (
            <Card key={plan.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between gap-2 text-lg">
                  <span className="flex items-center gap-2"><Crown className="h-5 w-5 text-primary" /> {plan.name}</span>
                  {!free && (
                    <label className="flex items-center gap-2 text-sm font-normal">
                      Proposée <Switch checked={d.is_active} onCheckedChange={(v) => update(plan.id, { is_active: v })} />
                    </label>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label>Nom</Label><Input value={d.name} onChange={(e) => update(plan.id, { name: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Commission sur les ventes (%)</Label><Input inputMode="decimal" value={d.commission_percent} onChange={(e) => update(plan.id, { commission_percent: e.target.value })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label>Phrase de présentation</Label><Input value={d.tagline} maxLength={160} onChange={(e) => update(plan.id, { tagline: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Produits en vente max.</Label><Input inputMode="numeric" placeholder="Illimité" value={d.max_products} onChange={(e) => update(plan.id, { max_products: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Employés max.</Label><Input inputMode="numeric" placeholder="Illimité" value={d.max_staff} onChange={(e) => update(plan.id, { max_staff: e.target.value })} /></div>
                  {!free && <div className="space-y-1"><Label>Essai gratuit (jours)</Label><Input inputMode="numeric" value={d.trial_days} onChange={(e) => update(plan.id, { trial_days: e.target.value })} /></div>}
                </div>

                {!free && (
                  <div className="space-y-2">
                    <Label>Prix (vide = durée non proposée)</Label>
                    <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-sm">
                      <span />
                      <span className="text-xs text-muted-foreground">USD</span>
                      <span className="text-xs text-muted-foreground">CDF (FC)</span>
                      {PERIODS.map(({ value, label }) => (
                        <div key={value} className="contents">
                          <span className="pr-2">{label}</span>
                          {(["USD", "CDF"] as Currency[]).map((c) => (
                            <Input key={c} inputMode="decimal" value={d.prices[value][c]}
                              onChange={(e) => update(plan.id, { prices: { ...d.prices, [value]: { ...d.prices[value], [c]: e.target.value } } })} />
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Outils inclus</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {featureLabels && (Object.entries(featureLabels) as [PlanFeature, string][]).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-sm">
                        <Switch checked={!!d.features[key]} onCheckedChange={(v) => update(plan.id, { features: { ...d.features, [key]: v } })} />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">Des limites plus basses s&apos;appliquent tout de suite : les produits en trop des boutiques de cette formule sont masqués (pas supprimés).</p>
                <Button onClick={() => save(plan)} disabled={saving === plan.id} className="gap-2">
                  {saving === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Enregistrer
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Offrir une formule */}
      <Card className="mt-6">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Gift className="h-5 w-5 text-primary" /> Offrir ou prolonger une formule</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-[1fr_1fr_120px_2fr_auto] sm:items-end">
          <div className="space-y-1"><Label>N° de la boutique (compte)</Label><Input inputMode="numeric" placeholder="Ex. 42" value={grant.vendor_id} onChange={(e) => setGrant({ ...grant, vendor_id: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Formule</Label>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={grant.plan_id} onChange={(e) => setGrant({ ...grant, plan_id: e.target.value })}>
              <option value="">Choisir…</option>
              {plans?.filter((p) => p.code !== "free").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="space-y-1"><Label>Jours</Label><Input inputMode="numeric" value={grant.days} onChange={(e) => setGrant({ ...grant, days: e.target.value })} /></div>
          <div className="space-y-1"><Label>Motif</Label><Input placeholder="Ex. partenaire, compensation" value={grant.note} onChange={(e) => setGrant({ ...grant, note: e.target.value })} /></div>
          <Button onClick={give} disabled={!grant.vendor_id || !grant.plan_id || !grant.days}>Offrir</Button>
        </CardContent>
      </Card>

      {/* Abonnements */}
      <Card className="mt-6">
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Abonnements des boutiques</CardTitle>
          <div className="flex flex-wrap gap-2">
            {[["current", "En cours"], ["trial", "Essais"], ["pending", "En attente"], ["expired", "Terminés"], ["", "Tous"]].map(([v, l]) => (
              <button key={v} onClick={() => setStatus(v)}
                className={`rounded-full border px-3 py-1 text-sm ${status === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{l}</button>
            ))}
            <Input className="h-8 max-w-xs" placeholder="Rechercher une boutique…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          {!rows && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          {rows?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Aucun abonnement ici.</p>}
          <div className="divide-y text-sm">
            {rows?.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/admin/utilisateurs/${r.vendor.id}`} className="font-medium hover:underline" translate="no">{r.vendor.name}</Link>
                  <span className="text-muted-foreground"> · n°{r.vendor.id}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  <Badge variant="secondary">{r.plan?.name}</Badge>
                  {r.method === "trial" ? "essai" : r.method === "admin" ? "offert" : r.currency ? formatMoney(r.amount, r.currency) : ""}
                  · {STATUS[r.status] ?? r.status}
                  {r.endsAt && <> · jusqu&apos;au {new Date(r.endsAt).toLocaleDateString("fr-FR")}</>}
                  {r.status === "active" && !r.autoRenew && " · sans renouvellement"}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </DashboardShell>
  )
}
