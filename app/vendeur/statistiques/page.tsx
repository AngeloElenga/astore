"use client"

import { PlanGate } from "@/components/subscription/plan-gate"
import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowDownRight, ArrowUpRight, Loader2, Minus } from "lucide-react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import type { Currency } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"

interface Totals { orders: number; sales: number; net: number; average: number; clients: number }
interface Sales {
  days: number
  currency: Currency
  granularity: "day" | "month"
  series: { date: string; orders: number; sales: number; net: number }[]
  totals: Totals
  previous: Totals
  topProducts: { productId: number; name: string; quantity: number; sales: number }[]
  categories: { id: number; name: string; sales: number }[]
  weekdays: number[]
  returningClients: number
  currencies: Currency[]
}

const PERIODS = [
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 90, label: "3 mois" },
  { days: 365, label: "12 mois" },
]
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]

function label(date: string, granularity: "day" | "month") {
  if (granularity === "month") {
    const [y, m] = date.split("-")
    return `${MONTHS[Number(m) - 1]} ${y.slice(2)}`
  }
  const [, m, d] = date.split("-")
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`
}

function Trend({ now, before }: { now: number; before: number }) {
  if (!before && !now) return <span className="text-xs text-muted-foreground">—</span>
  if (!before) return <span className="text-xs text-green-600">nouveau</span>
  const pct = Math.round(((now - before) / before) * 100)
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus
  const color = pct > 0 ? "text-green-600" : pct < 0 ? "text-destructive" : "text-muted-foreground"
  return <span className={`flex items-center gap-0.5 text-xs font-medium ${color}`}><Icon className="h-3 w-3" />{pct > 0 ? "+" : ""}{pct} %</span>
}

/** Ventes de la boutique : évolution, meilleurs produits, catégories, jours forts. */
export default function VendorSalesPage() {
  const [days, setDays] = useState(30)
  const [currency, setCurrency] = useState<Currency>("USD")
  const [data, setData] = useState<Sales | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.get<Sales>(`/vendor/stats/sales?days=${days}&currency=${currency}`)
      .then(setData).catch(() => setData(null)).finally(() => setLoading(false))
  }, [days, currency])

  const money = (v: number) => formatMoney(v, currency)
  const t = data?.totals
  const p = data?.previous
  const maxWeekday = Math.max(1, ...(data?.weekdays ?? [0]))
  const best = data ? data.weekdays.indexOf(Math.max(...data.weekdays)) : -1

  return (
    <DashboardShell role="vendeur" title="Ventes" description="Commandes livrées seulement : c'est l'argent réellement gagné">
      <PlanGate feature="sales_charts">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {PERIODS.map((period) => (
          <button key={period.days} onClick={() => setDays(period.days)}
            className={`rounded-full border px-3 py-1.5 text-sm ${days === period.days ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {period.label}
          </button>
        ))}
        <div className="ml-auto flex gap-1 rounded-full border p-0.5">
          {(["USD", "CDF"] as Currency[]).map((c) => (
            <button key={c} onClick={() => setCurrency(c)}
              className={`rounded-full px-3 py-1 text-sm ${currency === c ? "bg-foreground text-background" : "text-muted-foreground"}`}>{c}</button>
          ))}
        </div>
      </div>

      {loading && !data && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {!loading && !data && <p className="text-muted-foreground">Les statistiques ne sont pas disponibles pour le moment.</p>}

      {data && t && p && (
        <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Ventes", value: money(t.sales), now: t.sales, before: p.sales },
              { title: "Gagné (après commission)", value: money(t.net), now: t.net, before: p.net },
              { title: "Commandes livrées", value: String(t.orders), now: t.orders, before: p.orders },
              { title: "Panier moyen", value: money(t.average), now: t.average, before: p.average },
            ].map((k) => (
              <Card key={k.title}>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{k.title}</p>
                  <p className="mt-1 text-xl font-bold text-foreground">{k.value}</p>
                  <div className="mt-1 flex items-center gap-1"><Trend now={k.now} before={k.before} /><span className="text-xs text-muted-foreground">vs période précédente</span></div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Évolution des ventes</CardTitle></CardHeader>
            <CardContent>
              {t.orders === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Aucune vente livrée en {currency} sur cette période.
                  {data.currencies.length > 0 && !data.currencies.includes(currency) && " Essayez l'autre devise."}
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.series} margin={{ left: 0, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d) => label(d, data.granularity)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={56}
                        tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                      <Tooltip
                        contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                        labelFormatter={(d) => label(String(d), data.granularity)}
                        formatter={(v: number, name: string) => [name === "orders" ? `${v} commande${v > 1 ? "s" : ""}` : money(v), name === "sales" ? "Ventes" : name === "net" ? "Gagné" : "Commandes"]}
                      />
                      <Area type="monotone" dataKey="sales" stroke="var(--primary)" strokeWidth={2} fill="url(#salesFill)" />
                      <Area type="monotone" dataKey="net" stroke="var(--chart-2)" strokeWidth={1.5} fill="none" strokeDasharray="4 3" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-primary" />Ventes</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed" style={{ borderColor: "var(--chart-2)" }} />Gagné après commission</span>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Meilleurs produits</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {data.topProducts.length === 0 && <p className="text-sm text-muted-foreground">Rien pour l’instant.</p>}
                {data.topProducts.map((prod, i) => (
                  <div key={prod.productId} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <Link href={`/produits/${prod.productId}`} className="truncate hover:text-primary">{i + 1}. {prod.name}</Link>
                      <span className="shrink-0 font-medium">{money(prod.sales)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted">
                      <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(prod.sales / data.topProducts[0].sales) * 100}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground">{prod.quantity} vendu{prod.quantity > 1 ? "s" : ""}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Par catégorie</CardTitle></CardHeader>
              <CardContent>
                {data.categories.length === 0 ? <p className="text-sm text-muted-foreground">Rien pour l’instant.</p> : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.categories} layout="vertical" margin={{ left: 8, right: 16 }}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: "var(--foreground)" }} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [money(v), "Ventes"]} />
                        <Bar dataKey="sales" fill="var(--primary)" radius={[0, 4, 4, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Jours les plus actifs</CardTitle></CardHeader>
              <CardContent>
                <div className="flex h-32 items-end gap-2">
                  {data.weekdays.map((n, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-xs text-muted-foreground">{n || ""}</span>
                      <div className={`w-full rounded-t ${i === best && n > 0 ? "bg-primary" : "bg-primary/30"}`} style={{ height: `${Math.max(4, (n / maxWeekday) * 88)}px` }} />
                      <span className="text-xs text-muted-foreground">{WEEKDAYS[i]}</span>
                    </div>
                  ))}
                </div>
                {best >= 0 && data.weekdays[best] > 0 && (
                  <p className="mt-3 text-sm text-muted-foreground">Le <strong className="text-foreground">{WEEKDAYS[best].toLowerCase()}</strong> est votre meilleur jour : gardez du stock et soyez réactif ce jour-là.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Clients</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Clients différents</span><span className="font-medium">{t.clients}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Clients revenus acheter</span><span className="font-medium">{data.returningClients}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Taux de fidélité</span>
                  <span className="font-medium">{t.clients ? Math.round((data.returningClients / t.clients) * 100) : 0} %</span></div>
                <p className="text-xs text-muted-foreground">Répondre aux avis et offrir un code promo aux clients fidèles aide à les faire revenir.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </PlanGate>
    </DashboardShell>
  )
}
