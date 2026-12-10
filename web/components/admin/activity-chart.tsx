"use client"

import { useMemo, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Currency } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"

export interface DailyPoint {
  date: string
  orders: number
  delivered?: number
  cancelled?: number
  volume?: Record<string, number>
  revenue?: Record<string, number>
}

type Metric = "orders" | "volume" | "revenue"
const PERIODS = [7, 14, 30, 90] as const
const METRICS: { value: Metric; label: string }[] = [
  { value: "orders", label: "Commandes" },
  { value: "volume", label: "Volume payé" },
  { value: "revenue", label: "Revenus AStore" },
]
const COLORS = { delivered: "#16a34a", cancelled: "#dc2626", open: "#3b82f6", money: "var(--primary)" }

const dayLabel = (iso: string, long = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" })

const compact = (n: number, currency?: Currency) => {
  const v = n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : n >= 1000 ? `${Math.round(n / 1000).toLocaleString("fr-FR")} k` : n.toLocaleString("fr-FR", { maximumFractionDigits: 0 })
  return currency ? `${v}${currency === "USD" ? " $" : " FC"}` : v
}

/** Activité du tableau de bord admin : commandes (livrées, annulées, en cours), volume et revenus, sur 7 à 90 jours. */
export function ActivityChart({ daily, days, onDays, loading }: {
  daily: DailyPoint[] | undefined
  days: number
  onDays: (d: number) => void
  loading: boolean
}) {
  const [metric, setMetric] = useState<Metric>("orders")
  const [currency, setCurrency] = useState<Currency>("CDF")

  const data = useMemo(() => (daily ?? []).map((d) => {
    const delivered = d.delivered ?? 0
    const cancelled = d.cancelled ?? 0
    return {
      date: d.date,
      label: dayLabel(d.date),
      delivered, cancelled,
      open: Math.max(0, d.orders - delivered - cancelled),
      orders: d.orders,
      money: (metric === "volume" ? d.volume : d.revenue)?.[currency] ?? 0,
    }
  }), [daily, metric, currency])

  const totals = useMemo(() => ({
    orders: data.reduce((a, d) => a + d.orders, 0),
    delivered: data.reduce((a, d) => a + d.delivered, 0),
    cancelled: data.reduce((a, d) => a + d.cancelled, 0),
    money: data.reduce((a, d) => a + d.money, 0),
    best: data.reduce<(typeof data)[number] | null>((b, d) => (!b || (metric === "orders" ? d.orders > b.orders : d.money > b.money) ? d : b), null),
  }), [data, metric])

  const tick = { fontSize: 11, fill: "var(--muted-foreground)" }
  const interval = days > 30 ? 13 : days > 14 ? 4 : days > 7 ? 1 : 0

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">Activité {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}</CardTitle>
          <div className="flex rounded-lg border p-0.5 text-xs">
            {PERIODS.map((p) => (
              <button key={p} type="button" onClick={() => onDays(p)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${days === p ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {p} j
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {METRICS.map((m) => (
            <button key={m.value} type="button" onClick={() => setMetric(m.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${metric === m.value ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:border-primary/50"}`}>
              {m.label}
            </button>
          ))}
          {metric !== "orders" && (
            <div className="ml-auto flex rounded-lg border p-0.5 text-xs">
              {(["CDF", "USD"] as Currency[]).map((c) => (
                <button key={c} type="button" onClick={() => setCurrency(c)}
                  className={`rounded-md px-2 py-0.5 font-medium ${currency === c ? "bg-muted text-foreground" : "text-muted-foreground"}`}>{c === "CDF" ? "FC" : "$"}</button>
              ))}
            </div>
          )}
        </div>
        {/* Résumé de la période */}
        <div className="grid grid-cols-3 gap-2 text-sm">
          {metric === "orders" ? (
            <>
              <div className="rounded-md bg-muted/50 p-2"><p className="text-xs text-muted-foreground">Commandes</p><p className="text-lg font-bold">{totals.orders}</p></div>
              <div className="rounded-md bg-green-50 p-2 dark:bg-green-950/20"><p className="text-xs text-muted-foreground">Livrées</p><p className="text-lg font-bold text-green-700">{totals.delivered}</p></div>
              <div className="rounded-md bg-red-50 p-2 dark:bg-red-950/20"><p className="text-xs text-muted-foreground">Annulées</p><p className="text-lg font-bold text-red-700">{totals.cancelled}</p></div>
            </>
          ) : (
            <>
              <div className="col-span-2 rounded-md bg-primary/5 p-2"><p className="text-xs text-muted-foreground">{metric === "volume" ? "Volume payé (commandes livrées)" : "Revenus AStore (commandes livrées)"}</p><p className="text-lg font-bold text-primary">{formatMoney(totals.money, currency)}</p></div>
              <div className="rounded-md bg-muted/50 p-2"><p className="text-xs text-muted-foreground">Par jour</p><p className="text-lg font-bold">{formatMoney(data.length ? totals.money / data.length : 0, currency)}</p></div>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Pas encore de données.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {metric === "orders" ? (
                <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={interval} />
                  <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<OrdersTip />} />
                  <Bar dataKey="delivered" stackId="o" fill={COLORS.delivered} name="Livrées" />
                  <Bar dataKey="open" stackId="o" fill={COLORS.open} name="En cours" />
                  <Bar dataKey="cancelled" stackId="o" fill={COLORS.cancelled} name="Annulées" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="moneyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.money} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={COLORS.money} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={interval} />
                  <YAxis tick={tick} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => compact(v, currency)} />
                  <Tooltip content={<MoneyTip currency={currency} label={metric === "volume" ? "Volume payé" : "Revenus AStore"} />} />
                  <Area type="monotone" dataKey="money" stroke={COLORS.money} strokeWidth={2.5} fill="url(#moneyFill)"
                    dot={days <= 14 ? { r: 3, fill: COLORS.money } : false} activeDot={{ r: 5 }} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
        {metric === "orders" && (
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.delivered }} />Livrées</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.open }} />En cours</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.cancelled }} />Annulées</span>
          </div>
        )}
        {totals.best && (metric === "orders" ? totals.best.orders > 0 : totals.best.money > 0) && (
          <p className="mt-2 text-xs text-muted-foreground">
            Meilleur jour : <strong className="text-foreground">{dayLabel(totals.best.date, true)}</strong>
            {" "}({metric === "orders" ? `${totals.best.orders} commande(s)` : formatMoney(totals.best.money, currency)})
          </p>
        )}
      </CardContent>
    </Card>
  )
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function OrdersTip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border bg-background p-3 text-xs shadow-lg">
      <p className="mb-1 font-semibold capitalize">{dayLabel(d.date, true)}</p>
      <p><strong>{d.orders}</strong> commande(s)</p>
      <p className="text-green-700">{d.delivered} livrée(s)</p>
      <p className="text-blue-600">{d.open} en cours</p>
      <p className="text-red-700">{d.cancelled} annulée(s)</p>
    </div>
  )
}

function MoneyTip({ active, payload, currency, label }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border bg-background p-3 text-xs shadow-lg">
      <p className="mb-1 font-semibold capitalize">{dayLabel(d.date, true)}</p>
      <p>{label} : <strong>{formatMoney(d.money, currency)}</strong></p>
      <p className="text-muted-foreground">{d.delivered} commande(s) livrée(s)</p>
    </div>
  )
}
