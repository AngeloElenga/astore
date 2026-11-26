"use client"

import { liveInterval } from "@/lib/data-saver"
import { useCallback, useEffect, useRef, useState } from "react"
import { useLive } from "@/lib/live"
import { playAlert } from "@/lib/sound"
import { RouteInfo } from "@/components/driver/route-info"
import { useRouter } from "next/navigation"
import { Banknote, CloudRain, Loader2, MapPin, Package, RefreshCw, Store, Truck, Zap } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useLocationSharing } from "@/hooks/use-location-sharing"
import { api, ApiError } from "@/lib/api"
import type { DriverOrder, Paginated } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { distanceKm } from "@/lib/geo"
import { TRAFFIC, cashToCollect } from "@/lib/labels"

export default function AvailableOrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<DriverOrder[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [claiming, setClaiming] = useState<number | null>(null)
  const { position, error: gpsError } = useLocationSharing(true)

  const seen = useRef<Set<number> | null>(null)

  const load = useCallback(() => {
    api.get<DriverOrder[] | Paginated<DriverOrder>>("/driver/orders/available")
      .then((r) => {
        const list = Array.isArray(r) ? r : r.data
        // Une commande qu'on n'avait pas encore vue : alerte sonore
        if (seen.current && list.some((o) => !seen.current!.has(o.id) && !o.lockedReason)) {
          playAlert(true)
          toast.success("Nouvelle commande disponible près de vous !")
        }
        seen.current = new Set(list.map((o) => o.id))
        setOrders(list)
        setError(null)
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Impossible de charger les commandes."))
  }, [])

  // Rafraîchie toutes les 20 secondes, et tout de suite quand une commande est prête ou prise
  useEffect(() => {
    load()
    const timer = setInterval(load, liveInterval(20000))
    return () => clearInterval(timer)
  }, [load])
  useLive(['astore:orders-available', 'astore:notification'], () => load())

  async function claim(order: DriverOrder) {
    setClaiming(order.id)
    try {
      await api.post(`/driver/orders/${order.id}/claim`)
      toast.success(order.deliveryGroup && order.deliveryGroup.size > 1
        ? "Course groupée prise : récupérez les colis dans chaque boutique."
        : "Commande prise. Allez la récupérer à la boutique.")
      router.push("/livreur/en-cours")
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Impossible de prendre cette commande.")
      load()   // elle a peut-être été prise par un autre livreur
    } finally {
      setClaiming(null)
    }
  }

  // Les plus proches d'abord
  const sorted = (orders ?? []).map((order) => {
    const shop = order.pickup?.location
    const client = order.deliveryAddress.location
    return {
      order,
      toShop: position && shop ? distanceKm(position, shop) : null,
      shopToClient: order.distanceKm ?? (shop && client ? distanceKm(shop, client) : null),
    }
  }).sort((a, b) => (a.toShop ?? 99) - (b.toShop ?? 99))

  return (
    <DashboardShell
      role="livreur"
      title="Commandes disponibles"
      description="Les commandes prêtes à être récupérées, les plus proches d'abord"
      actions={<Button variant="outline" className="gap-2 bg-transparent" onClick={load}><RefreshCw className="h-4 w-4" />Actualiser</Button>}
    >
      {gpsError && <p role="alert" className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{gpsError} Les distances jusqu'aux boutiques ne s'affichent pas.</p>}
      {error && <p role="alert" className="mb-6 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">{error}</p>}

      {!orders && !error && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      {orders && orders.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="font-medium">Aucune commande prête pour le moment</p>
            <p className="mt-1 text-sm text-muted-foreground">La liste se met à jour toute seule. Restez disponible.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {sorted.map(({ order, toShop, shopToClient }) => {
          const cash = cashToCollect(order)
          const items = (order.items ?? []).reduce((sum, i) => sum + i.quantity, 0)
          // Course groupée : plusieurs boutiques, un seul client, un seul trajet
          const group = order.deliveryGroup && order.deliveryGroup.size > 1 ? order.deliveryGroup : null
          const money = (byCurrency?: Partial<Record<"USD" | "CDF", number>>) =>
            Object.entries(byCurrency ?? {}).map(([c, v]) => formatMoney(v ?? 0, c as "USD" | "CDF")).join(" + ")
          return (
            <Card key={order.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {group
                      ? <p className="flex items-center gap-1.5 font-semibold"><Truck className="h-4 w-4 text-primary" /> Course groupée · {group.size} boutiques</p>
                      : <p className="font-semibold">{order.orderNumber}</p>}
                    <p className="text-sm text-muted-foreground">{group ? "Un seul client, un seul code de livraison" : `${items} article${items > 1 ? "s" : ""}`}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-primary">{group?.earnings ? money(group.earnings) : formatMoney(order.driverEarning ?? 0, order.currency)}</p>
                    <p className="text-xs text-muted-foreground">votre gain</p>
                    {order.bonus && order.bonus.amount > 0 && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">
                        {order.bonus.reason?.includes("Pluie") ? <CloudRain className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
                        +{formatMoney(order.bonus.amount, order.currency)} bonus{order.bonus.reason ? ` · ${order.bonus.reason}` : ""}
                      </p>
                    )}
                  </div>
                </div>

                {group && (
                  <ol className="space-y-1 rounded-md bg-muted/50 p-3 text-sm">
                    {group.orders.map((o, i) => (
                      <li key={o.id} className="flex gap-2">
                        <span className="font-medium text-primary">{i + 1}.</span>
                        <span><strong translate="no">{o.shop}</strong>{o.address && <span className="text-muted-foreground"> · {o.address}</span>}</span>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="space-y-2 text-sm">
                  <p className="flex items-start gap-2">
                    <Store className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span><strong>{order.pickup?.businessName ?? order.vendor?.name}</strong> · {order.pickup?.district ?? order.pickup?.city}
                      {toShop !== null && <span className="text-muted-foreground"> · à {toShop.toFixed(1)} km de vous</span>}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                    <span>Client à {order.deliveryAddress.district ?? order.deliveryAddress.city}
                      {shopToClient !== null && <span className="text-muted-foreground"> · {shopToClient.toFixed(1)} km depuis la boutique</span>}</span>
                  </p>
                </div>

                <RouteInfo orderId={order.id} />

                <div className="flex flex-wrap gap-2">
                  {order.lockedReason?.startsWith("Grosse") && <Badge className="bg-purple-100 text-purple-800">Grosse commande</Badge>}
                  {order.sizeClass && order.sizeClass !== "standard" && (
                    <Badge className="bg-slate-200 text-slate-800">{order.sizeClass === "xl" ? "Très volumineux" : "Volumineux"}</Badge>
                  )}
                  {group && group.cash && Object.keys(group.cash).length > 0
                    ? <Badge className="gap-1 bg-amber-100 text-amber-900"><Banknote className="h-3 w-3" />Espèces à encaisser : {money(group.cash)}</Badge>
                    : cash && <Badge className="gap-1 bg-amber-100 text-amber-900"><Banknote className="h-3 w-3" />Espèces à encaisser : {formatMoney(cash.amount, cash.currency)}</Badge>}
                  {order.traffic?.level && <Badge className={TRAFFIC[order.traffic.level].className}>{TRAFFIC[order.traffic.level].label}</Badge>}
                </div>

                {order.lockedReason && (
                  <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">{order.lockedReason}</p>
                )}
                <Button className="w-full" onClick={() => claim(order)} disabled={claiming !== null || Boolean(order.lockedReason)}>
                  {order.lockedReason ? "Indisponible pour vous" : claiming === order.id ? "Un instant…" : group ? "Prendre la course groupée" : "Prendre cette commande"}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </DashboardShell>
  )
}