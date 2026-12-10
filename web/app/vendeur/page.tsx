"use client"

import { useEffect, useState } from "react"
import { VendorPrice } from "@/components/vendor/vendor-price"
import Link from "next/link"
import {
  AlertTriangle, ArrowRight, Clock, DollarSign, Package, Plus,
  ShoppingCart, Truck, TrendingUp,
} from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/components/providers/auth-provider"
import { api } from "@/lib/api"
import type { Currency, Order, Paginated, VendorProduct, VendorStats } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, formatDateTime } from "@/lib/labels"
import { SalesExport } from "@/components/vendor/sales-export"


export default function VendorDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<VendorStats | null>(null)
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [products, setProducts] = useState<VendorProduct[] | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      api.get<VendorStats>("/vendor/stats"),
      api.get<Paginated<Order>>("/vendor/orders"),
      api.get<Paginated<VendorProduct>>("/vendor/products"),
    ]).then(([s, o, p]) => {
      if (cancelled) return
      if (s.status === "fulfilled") setStats(s.value)
      setOrders(o.status === "fulfilled" ? (o.value.data ?? []).slice(0, 5) : [])
      setProducts(p.status === "fulfilled" ? (p.value.data ?? []).slice(0, 4) : [])
    })
    return () => { cancelled = true }
  }, [])

  const pending = stats?.orders.pending ?? 0

  // On garde uniquement les devises avec un net > 0, dans l'ordre USD puis CDF
  const revenue = (["USD", "CDF"] as Currency[])
    .map((c) => [c, stats?.revenue[c]] as const)
    .filter(([, row]) => row && row.net > 0)

  const cards = [
    { title: "Commandes du jour", value: stats?.orders.today, icon: ShoppingCart },
    { title: "À traiter", value: stats?.orders.pending, icon: Clock },
    { title: "En cours", value: stats?.orders.inProgress, icon: Truck },
    { title: "Livrées", value: stats?.orders.completed, icon: TrendingUp },
  ]

  return (
    <DashboardShell
      role="vendeur"
      title="Tableau de bord"
      description={`Bienvenue, ${user?.vendorProfile?.businessName ?? user?.name ?? ""}`}
      actions={
        <Button asChild className="gap-2">
          <Link href="/vendeur/produits/nouveau">
            <Plus className="h-4 w-4" /> Ajouter un produit
          </Link>
        </Button>
      }
    >
      {pending > 0 && (
        <Link
          href="/vendeur/commandes?status=en_attente"
          className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <AlertTriangle className="h-5 w-5 text-primary" />
            {pending} commande{pending > 1 ? "s attendent" : " attend"} votre réponse
          </span>
          <ArrowRight className="h-4 w-4 text-primary" />
        </Link>
      )}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.title}>
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <c.icon className="h-6 w-6" />
              </div>
              <div className="mt-4">
                <p className="text-2xl font-bold text-foreground">{c.value ?? "—"}</p>
                <p className="text-sm text-muted-foreground">{c.title}</p>
              </div>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardContent className="p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <DollarSign className="h-6 w-6" />
            </div>
            <div className="mt-4">
              <div className="text-2xl font-bold text-foreground">
                {!stats ? "—" : revenue.length === 0 ? (
                  formatMoney(0, "USD")
                ) : (
                  <span className="flex flex-col text-xl leading-tight">
                    {revenue.map(([currency, row]) => (
                      <span key={currency}>{formatMoney(row!.net, currency)}</span>
                    ))}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">Revenus nets</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Commandes récentes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Commandes récentes</CardTitle>
            <Button asChild variant="ghost" size="sm" className="gap-1">
              <Link href="/vendeur/commandes">Voir tout <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            {orders === null ? (
              <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
            ) : orders.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Pas encore de commande.</p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/vendeur/commandes/${order.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Package className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{order.orderNumber}</p>
                        <p className="text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold text-primary">{formatMoney(order.subtotal, order.currency)}</p>
                      <Badge
                        variant={order.status === "annulee" ? "destructive" : order.status === "en_attente" ? "secondary" : "outline"}
                        className="mt-1 text-xs"
                      >
                        {ORDER_STATUS[order.status]}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Produits */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Mes produits</CardTitle>
            <Button asChild variant="ghost" size="sm" className="gap-1">
              <Link href="/vendeur/produits">Voir tout <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            {products === null ? (
              <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
            ) : products.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-muted-foreground">Vous n'avez pas encore de produit.</p>
                <Button asChild className="mt-4">
                  <Link href="/vendeur/produits/nouveau">Ajouter mon premier produit</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {products.map((product) => {
                  // ⚠️ thumbnails/images peuvent être ABSENTS (whenLoaded)
                  const image = product.thumbnails?.[0] ?? product.images?.[0]
                  return (
                    <Link
                      key={product.id}
                      href={`/vendeur/produits/${product.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                          {image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image} alt={product.name} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-medium text-foreground">{product.name}</p>
                          <p className={`text-sm ${product.stock < 10 ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                            Stock : {product.stock}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <VendorPrice product={product} />
                        <Badge variant={product.isActive === false ? "secondary" : "default"} className="mt-1 text-xs">
                          {product.isActive === false ? "Inactif" : "Actif"}
                        </Badge>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 max-w-md"><SalesExport /></div>

      {/* Top produits */}
      {stats && stats.topProducts.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Meilleures ventes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {stats.topProducts.map((p) => (
                <li key={`${p.productId}-${p.currency}`} className="flex items-center justify-between text-sm">
                  <span className="truncate text-foreground">{p.name}</span>
                  <span className="ml-4 shrink-0 font-medium text-primary">
                    {parseInt(p.total_sold, 10)} vendu{parseInt(p.total_sold, 10) > 1 ? "s" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </DashboardShell>
  )
}