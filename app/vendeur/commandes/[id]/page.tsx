"use client"

import { use, useCallback, useEffect, useState } from "react"
import { useLive } from "@/lib/live"
import { useRealtime } from "@/components/providers/realtime-provider"
import Link from "next/link"
import { ChevronLeft, Download, KeyRound, Loader2, MapPin, Printer, Truck, User } from "lucide-react"
import { useFeature } from "@/components/providers/features-provider"
import { ContactShopButton } from "@/components/chat/contact-shop-button"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { RefuseOrderDialog } from "@/components/vendor/refuse-order-dialog"
import { OrderLiveMap } from "@/components/orders/order-live-map"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { api, ApiError, fileUrl } from "@/lib/api"
import type { Order } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, VENDOR_NEXT_STEP, formatDateTime } from "@/lib/labels"

export default function VendorOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [order, setOrder] = useState<Order | null>(null)
  const pickingSlip = useFeature("picking_slip")
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusing, setRefusing] = useState(false)

  const load = useCallback(() => {
    api.get<Order>(`/vendor/orders/${id}`).then(setOrder).catch(() => setMissing(true))
  }, [id])

  // Rafraîchi toutes les 15 s : on voit arriver le livreur
  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [load])

  // Temps réel : le livreur qui prend ou récupère la commande apparaît tout de suite
  const { watchOrder } = useRealtime()
  useEffect(() => watchOrder(Number(id)), [watchOrder, id])
  useLive(['astore:order', 'astore:notification'], () => load())

  async function next(action: string) {
    setBusy(true)
    try {
      setOrder(await api.post<Order>(`/vendor/orders/${id}/${action}`))
      toast.success("Commande mise à jour.")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.")
    } finally {
      setBusy(false)
    }
  }

  if (missing) {
    return (
      <DashboardShell role="vendeur" title="Commande introuvable">
        <Button asChild><Link href="/vendeur/commandes">Retour aux commandes</Link></Button>
      </DashboardShell>
    )
  }

  if (!order) {
    return <DashboardShell role="vendeur" title="Commande"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>
  }

  const step = VENDOR_NEXT_STEP[order.status]

  return (
    <DashboardShell role="vendeur" title={`Commande ${order.orderNumber}`} description={`Reçue le ${formatDateTime(order.createdAt)}`}>
      <Link href="/vendeur/commandes" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />Toutes les commandes
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Étape suivante */}
          <Card className={step ? "border-primary/40" : ""}>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Statut</p>
                <Badge variant={order.status === "annulee" ? "destructive" : "default"} className="mt-1">{ORDER_STATUS[order.status]}</Badge>
                {order.status === "prete" && <p className="mt-2 text-sm text-muted-foreground">Un livreur va venir chercher le colis.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {order.status === "en_attente" && (
                  <Button variant="outline" className="bg-transparent text-destructive" onClick={() => setRefusing(true)}>Refuser</Button>
                )}
                {step && <Button onClick={() => next(step.action)} disabled={busy}>{busy ? "Un instant…" : step.label}</Button>}
              </div>
            </CardContent>
          </Card>

          {/* Code de remise */}
          {order.pickupCode && ["prete", "acceptee", "en_preparation"].includes(order.status) && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="space-y-2 p-6">
                <p className="flex items-center gap-2 font-medium"><KeyRound className="h-5 w-5 text-primary" />Code de remise au livreur</p>
                <p className="text-center text-4xl font-bold tracking-[0.4em] text-primary">{order.pickupCode}</p>
                <p className="text-sm text-muted-foreground">Donnez ce code au livreur <strong>au moment où vous lui remettez le colis</strong>, jamais avant.</p>
              </CardContent>
            </Card>
          )}

          {/* Articles */}
          <Card>
            <CardHeader><CardTitle>Articles à préparer</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between gap-3 text-sm">
                  <span><strong>{item.quantity} ×</strong> {item.name}{item.variant ? ` (${item.variant})` : ""}</span>
                  <span className="shrink-0 font-medium">{formatMoney(item.total, order.currency)}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Montant des articles</span>
                <span className="text-primary">{formatMoney(order.subtotal, order.currency)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Vous recevez ce montant moins la commission, après la livraison.</p>
              {order.notes && <p className="rounded-md bg-muted p-3 text-sm italic">Note du client : « {order.notes} »</p>}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {order.delivery?.status === "retour" && (
            <Card className="border-amber-300">
              <CardContent className="space-y-3 p-4 text-sm">
                <p className="font-medium text-foreground">Le colis vous revient</p>
                <p className="text-muted-foreground">
                  Livraison impossible{order.delivery.failureLabel ? ` : ${order.delivery.failureLabel}` : ""}. Le livreur vous rapporte le colis.
                  Vérifiez-le, puis confirmez : la commande sera annulée et le stock remis.
                </p>
                <Button className="w-full" disabled={busy}
                  onClick={() => window.confirm("Vous avez bien récupéré le colis, en bon état ?") && next("return-received")}>
                  J’ai récupéré le colis
                </Button>
              </CardContent>
            </Card>
          )}

          <OrderLiveMap order={order} viewer="vendor" />

          <ContactShopButton orderId={order.id} label="Écrire au client" className="w-full" />

          {pickingSlip && order.status !== "annulee" && (
            <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
              <a href={fileUrl(`/vendor/orders/${order.id}/picking-slip`)} download><Printer className="h-4 w-4" />Bon de préparation (à imprimer)</a>
            </Button>
          )}
          <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
            <a href={fileUrl(`/orders/${order.id}/receipt`)} download><Download className="h-4 w-4" />Télécharger le reçu (PDF)</a>
          </Button>

          <Card>
            <CardHeader><CardTitle className="text-base">Client</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="flex items-center gap-2"><User className="h-4 w-4 text-muted-foreground" />{order.client?.name ?? "Client"}</p>
              <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                {[order.deliveryAddress.district, order.deliveryAddress.city].filter(Boolean).join(", ")}
              </p>
            </CardContent>
          </Card>

          {order.driver && (
            <Card>
              <CardHeader><CardTitle className="text-base">Livreur</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="flex items-center gap-2"><Truck className="h-4 w-4 text-muted-foreground" />{order.driver.name}</p>
                {order.driver.phone && (
                  <Button variant="outline" size="sm" className="w-full bg-transparent" asChild>
                    <a href={`tel:+${order.driver.phone}`}>Appeler le livreur</a>
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <RefuseOrderDialog order={refusing ? order : null} onClose={() => setRefusing(false)} onDone={(o) => { setRefusing(false); setOrder(o) }} />
    </DashboardShell>
  )
}