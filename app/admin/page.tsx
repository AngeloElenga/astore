"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowRight, Bike, CheckCircle, Clock, DollarSign, Package, ShoppingCart, Store, Truck, Users } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import type { AdminStats, Currency, Order, Paginated, User } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, ROLE, formatDateTime, platformRevenue } from "@/lib/labels"
import { timeAgo } from "@/lib/notifications"

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [pending, setPending] = useState<User[] | null>(null)
  const [orders, setOrders] = useState<Order[] | null>(null)

  useEffect(() => {
    api.get<AdminStats>("/admin/stats").then(setStats).catch(() => null)
    api.get<Paginated<User>>("/admin/users?validation=pending").then((r) => setPending(r.data.slice(0, 5))).catch(() => setPending([]))
    api.get<Paginated<Order>>("/admin/orders").then((r) => setOrders(r.data.slice(0, 6))).catch(() => setOrders([]))
  }, [])

  const currencies = stats ? (Object.keys(stats.revenue) as Currency[]) : []
  const byStatus = stats?.orders.byStatus
  const maxDaily = Math.max(1, ...(stats?.daily.map((d) => d.orders) ?? [1]))

  // Alertes : uniquement ce qui demande une action
  const alerts = stats ? [
    byStatus && byStatus.prete > 0 && stats.availableDrivers === 0 && {
      tone: "error", text: `${byStatus.prete} commande(s) prête(s) et aucun livreur disponible.`, href: "/admin/commandes?status=prete",
    },
    stats.users.pendingValidation > 0 && {
      tone: "warning", text: `${stats.users.pendingValidation} vendeur(s) ou livreur(s) attendent une validation.`, href: "/admin/validations",
    },
    byStatus && byStatus.en_attente > 0 && {
      tone: "info", text: `${byStatus.en_attente} commande(s) attendent la réponse d'un vendeur.`, href: "/admin/commandes?status=en_attente",
    },
  ].filter(Boolean) as { tone: string; text: string; href: string }[] : []

  const tone: Record<string, string> = {
    error: "border-red-200 bg-red-50 text-red-800",
    warning: "border-yellow-200 bg-yellow-50 text-yellow-800",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  }

  return (
    <DashboardShell role="admin" title="Tableau de bord" description="Vue d'ensemble d'AStore">
      {/* Alertes */}
      {alerts.length > 0 && (
        <div className="mb-8 space-y-2">
          {alerts.map((alert) => (
            <Link key={alert.text} href={alert.href} className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-sm font-medium ${tone[alert.tone]}`}>
              <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{alert.text}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          ))}
        </div>
      )}

      {/* Chiffres */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Clients", value: stats?.users.clients, icon: Users, color: "text-blue-600 bg-blue-100" },
          { title: "Vendeurs", value: stats?.users.vendors, icon: Store, color: "text-green-600 bg-green-100" },
          { title: "Livreurs disponibles", value: stats ? `${stats.availableDrivers} / ${stats.users.drivers}` : undefined, icon: Bike, color: "text-orange-600 bg-orange-100" },
          { title: "Commandes aujourd'hui", value: stats?.orders.today, icon: Package, color: "text-purple-600 bg-purple-100" },
        ].map((stat) => (
          <Card key={stat.title}>
            <CardContent className="p-6">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}><stat.icon className="h-6 w-6" /></div>
              <p className="mt-4 text-2xl font-bold text-foreground">{stat.value ?? "—"}</p>
              <p className="text-sm text-muted-foreground">{stat.title}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Argent, par devise */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        {currencies.map((currency) => {
          const r = stats!.revenue[currency]
          return (
            <Card key={currency} className="border-primary/20 bg-primary/5">
              <CardContent className="space-y-3 p-6">
                <p className="flex items-center gap-2 font-medium"><DollarSign className="h-5 w-5 text-primary" />{currency === "USD" ? "Dollars" : "Francs congolais"} · {r.orders} commande(s) livrée(s)</p>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-muted-foreground">Volume payé par les clients</p><p className="text-lg font-bold">{formatMoney(r.total, currency)}</p></div>
                  <div><p className="text-muted-foreground">Revenus AStore</p><p className="text-lg font-bold text-primary">{formatMoney(platformRevenue(r), currency)}</p></div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Commissions {formatMoney(r.commissions, currency)} · frais de service {formatMoney(r.serviceFees, currency)} · part livraison {formatMoney(r.deliveryCommissions, currency)}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        {/* Commandes des 14 derniers jours */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-lg">Commandes des 14 derniers jours</CardTitle></CardHeader>
          <CardContent>
            <div className="flex h-40 items-end gap-1">
              {stats?.daily.map((day) => (
                <div key={day.date} className="group flex flex-1 flex-col items-center gap-1">
                  <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100">{day.orders}</span>
                  <div className="w-full rounded-t bg-primary/70" style={{ height: `${(day.orders / maxDaily) * 100}%`, minHeight: day.orders ? 4 : 1 }} />
                  <span className="text-[10px] text-muted-foreground">{new Date(day.date).getDate()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Où en sont les commandes */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Commandes en cours</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {byStatus && (["en_attente", "acceptee", "en_preparation", "prete", "en_livraison"] as const).map((status) => (
              <Link key={status} href={`/admin/commandes?status=${status}`} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted">
                <span>{ORDER_STATUS[status]}</span><Badge variant="secondary">{byStatus[status]}</Badge>
              </Link>
            ))}
            {stats && (
              <p className="border-t pt-3 text-muted-foreground">
                {stats.orders.completed} livrée(s), {stats.orders.cancelled} annulée(s) au total
                {stats.orders.completed + stats.orders.cancelled > 0 &&
                  ` · taux d'annulation ${Math.round((stats.orders.cancelled / (stats.orders.completed + stats.orders.cancelled)) * 100)} %`}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Validations */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Validations en attente</CardTitle>
            {stats && <Badge variant={stats.users.pendingValidation ? "destructive" : "secondary"}>{stats.users.pendingValidation}</Badge>}
          </CardHeader>
          <CardContent className="space-y-3">
            {pending?.length === 0 && <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle className="h-4 w-4 text-green-600" />Rien à valider.</p>}
            {pending?.map((user) => (
              <Link key={user.id} href={`/admin/utilisateurs/${user.id}`} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted">
                <Avatar className="h-10 w-10">
                  {user.avatar && <AvatarImage src={user.avatar} alt="" />}
                  <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{user.vendorProfile?.businessName ?? user.name}</p>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge className={ROLE[user.role].className}>{ROLE[user.role].label}</Badge>{timeAgo(user.createdAt)}
                  </p>
                </div>
              </Link>
            ))}
            <Button variant="outline" className="w-full bg-transparent" asChild><Link href="/admin/validations">Voir toutes les demandes</Link></Button>
          </CardContent>
        </Card>

        {/* Commandes récentes */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Commandes récentes</CardTitle>
            <Button variant="outline" size="sm" className="bg-transparent" asChild>
              <Link href="/admin/commandes"><ShoppingCart className="mr-2 h-4 w-4" />Voir tout</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {orders?.length === 0 && <p className="text-sm text-muted-foreground">Aucune commande.</p>}
            {orders?.map((order) => (
              <Link key={order.id} href={`/admin/commandes/${order.id}`} className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    {order.status === "en_livraison" ? <Truck className="h-5 w-5 text-primary" /> : order.status === "en_attente" ? <Clock className="h-5 w-5 text-primary" /> : <Package className="h-5 w-5 text-primary" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{order.orderNumber}</p>
                    <p className="truncate text-sm text-muted-foreground">{order.client?.name ?? "Client"} → {order.vendor?.name ?? "Boutique"}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold">{formatMoney(order.chargeAmount ?? order.total, order.paymentCurrency ?? order.currency)}</p>
                  <p className="text-xs text-muted-foreground">{ORDER_STATUS[order.status]} · {formatDateTime(order.createdAt)}</p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}