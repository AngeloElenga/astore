"use client"

import { liveInterval } from "@/lib/data-saver"
import { use, useCallback, useEffect, useState } from "react"
import { useLive } from "@/lib/live"
import { useRealtime } from "@/components/providers/realtime-provider"
import Link from "next/link"
import { ChevronLeft, Download, KeyRound, Loader2, MapPin, Printer, Store, Truck, User } from "lucide-react"
import { useFeature } from "@/components/providers/features-provider"
import { ContactShopButton } from "@/components/chat/contact-shop-button"
import { AlertTeamButton } from "@/components/alerts/alert-team-button"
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
import { FULFILLMENT, ORDER_STATUS, VENDOR_NEXT_STEP, formatDateTime } from "@/lib/labels"
import { Input } from "@/components/ui/input"

export default function VendorOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [order, setOrder] = useState<Order | null>(null)
  const pickingSlip = useFeature("picking_slip")
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusing, setRefusing] = useState(false)
  const [clientCode, setClientCode] = useState("")

  const load = useCallback(() => {
    api.get<Order>(`/vendor/orders/${id}`).then(setOrder).catch(() => setMissing(true))
  }, [id])

  // Rafraîchi toutes les 15 s : on voit arriver le livreur
  useEffect(() => {
    load()
    const timer = setInterval(load, liveInterval(15000))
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

  // Retrait en boutique / livraison par la boutique : remise au client avec son code
  async function handover() {
    setBusy(true)
    try {
      setOrder(await api.post<Order>(`/vendor/orders/${id}/handover`, { code: clientCode.trim() }))
      setClientCode("")
      toast.success("Commande remise : votre part est créditée sur votre portefeuille.")
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Remise impossible.")
    } finally {
      setBusy(false)
    }
  }

  // Retrait en boutique : le client n'est pas venu (possible 24 h après « prête », 3 jours pour un acompte)
  async function noShow() {
    if (!window.confirm("Annuler cette commande ? Le stock est remis et le client remboursé s'il avait payé.")) return
    setBusy(true)
    try {
      setOrder(await api.post<Order>(`/vendor/orders/${id}/cancel`, { reason: "Client non venu retirer sa commande" }))
      toast.success("Commande annulée.")
    } catch (error) {
      toast.error(error instanceof ApiError && error.status === 403
        ? "Trop tôt : attendez au moins 24 h après « prête » (3 jours pour une réservation avec acompte)."
        : error instanceof ApiError ? error.message : "Annulation impossible.")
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

  const mode = order.fulfillment ?? "driver"
  const base = VENDOR_NEXT_STEP[order.status]
  const step = base && order.status === "en_preparation" && mode !== "driver"
    ? { ...base, label: mode === "pickup" ? "Prête à retirer" : "Prête à partir" }
    : base
  const canHandOver = (mode === "pickup" && order.status === "prete") || (mode === "vendor" && order.status === "en_livraison")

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
                {mode !== "driver" && <Badge variant="outline" className="ml-2 mt-1 gap-1"><Store className="h-3 w-3" />{FULFILLMENT[mode]}</Badge>}
                {order.sizeClass && order.sizeClass !== "standard" && <Badge variant="outline" className="ml-2 mt-1">Colis volumineux</Badge>}
                {order.status === "prete" && mode === "driver" && <p className="mt-2 text-sm text-muted-foreground">Un livreur va venir chercher le colis.</p>}
                {order.status === "prete" && mode === "pickup" && <p className="mt-2 text-sm text-muted-foreground">Le client est prévenu : il vient la chercher à la boutique.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {order.status === "en_attente" && (
                  <Button variant="outline" className="bg-transparent text-destructive" onClick={() => setRefusing(true)}>Refuser</Button>
                )}
                {step && <Button onClick={() => next(step.action)} disabled={busy}>{busy ? "Un instant…" : step.label}</Button>}
                {mode === "vendor" && order.status === "prete" && <Button onClick={() => next("ship")} disabled={busy}><Truck className="mr-2 h-4 w-4" />Je pars livrer</Button>}
                {mode === "pickup" && order.status === "prete" && (
                  <Button variant="outline" className="bg-transparent text-destructive" disabled={busy} onClick={noShow}>Le client n&apos;est pas venu</Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Code de remise */}
          {order.deliveryGroup && order.deliveryGroup.size > 1 && ["acceptee", "en_preparation", "prete"].includes(order.status) && (
            <p className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>Livraison groupée : le même livreur passe aussi chez {order.deliveryGroup.size - 1} autre(s) boutique(s) pour ce client.
                Il part dès que toutes les commandes sont prêtes : préparez la vôtre sans tarder.</span>
            </p>
          )}
          {/* Réservation avec acompte */}
          {order.isDeposit && (
            <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-950/10">
              <CardContent className="space-y-1 p-4 text-sm">
                <p className="font-medium">Réservation avec acompte</p>
                <p>Le client a payé {formatMoney(order.subtotal, order.currency)} d&apos;acompte en ligne. Il vous paie le reste, <strong>{formatMoney(order.balanceDue ?? 0, order.currency)}</strong>, lors de la remise à la boutique.
                  Contactez-le pour convenir d&apos;un rendez-vous.</p>
              </CardContent>
            </Card>
          )}

          {/* Remise au client (retrait ou livraison par la boutique) */}
          {canHandOver && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="space-y-3 p-6">
                <p className="flex items-center gap-2 font-medium"><KeyRound className="h-5 w-5 text-primary" />Remettre la commande au client</p>
                {order.paymentStatus === "cash_due" && (
                  <p className="rounded-md bg-amber-100 p-2 text-sm font-medium text-amber-900">
                    Encaissez {formatMoney(order.chargeAmount ?? order.total, order.paymentCurrency ?? order.currency)} en espèces. La part d&apos;AStore sera déduite de vos prochains gains.
                  </p>
                )}
                <p className="text-sm text-muted-foreground">Demandez au client le code affiché sur sa commande, <strong>une fois qu&apos;il a l&apos;article en main</strong>{order.isDeposit ? " et qu'il vous a payé le reste" : ""}.</p>
                <div className="flex gap-2">
                  <Input inputMode="numeric" autoComplete="off" maxLength={12} placeholder="Code du client" className="max-w-40 text-center text-lg tracking-widest"
                    value={clientCode} onChange={(e) => setClientCode(e.target.value)} />
                  <Button onClick={handover} disabled={busy || clientCode.trim().length < 4}>{busy ? "Un instant…" : "Valider la remise"}</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {order.pickupCode && mode === "driver" && ["prete", "acceptee", "en_preparation"].includes(order.status) && (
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
          <AlertTeamButton orderId={order.id} className="w-full" />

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