"use client"

import { liveInterval } from "@/lib/data-saver"
import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft, Download, Loader2, MapPin, UserMinus, XCircle } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { OrderLiveMap } from "@/components/orders/order-live-map"
import { useRealtime } from "@/components/providers/realtime-provider"
import { useLive } from "@/lib/live"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError, fileUrl } from "@/lib/api"
import type { Order } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, PAYMENT_STATUS, formatDateTime, OPERATORS } from "@/lib/labels"

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [order, setOrder] = useState<Order | null>(null)
  const [missing, setMissing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [lost, setLost] = useState<{ reason: string; deduct: string } | null>(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [refunding, setRefunding] = useState(false)
    const [refund, setRefund] = useState({ vendor_amount: "", driver_amount: "0", platform_amount: "0", reason: "", phone: "", operator: "" })

  const load = useCallback(() => {
    api.get<Order>(`/admin/orders/${id}`).then(setOrder).catch(() => setMissing(true))
  }, [id])

  useEffect(() => { load() }, [load])

  // Suivi en direct : statut, livreur et position se mettent à jour seuls
  const { watchOrder } = useRealtime()
  useEffect(() => watchOrder(Number(id)), [watchOrder, id])
  useLive(["astore:order"], () => load())
  useEffect(() => {
    const timer = setInterval(load, liveInterval(20000))
    return () => clearInterval(timer)
  }, [load])

  async function action(path: string, body: Record<string, unknown> | undefined, success: string) {
    setBusy(true)
    try {
      setOrder(await api.post<Order>(`/admin/orders/${id}/${path}`, body))
      toast.success(success)
      setCancelling(false)
      setReason("")
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Action impossible.")
    } finally {
      setBusy(false)
    }
  }

  if (missing) return <DashboardShell role="admin" title="Commande introuvable"><Button asChild><Link href="/admin/commandes">Retour</Link></Button></DashboardShell>
  if (!order) return <DashboardShell role="admin" title="Commande"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  const c = order.currency
  const platform = (order.commissionAmount ?? 0) + order.serviceFee + (order.deliveryFee - (order.driverEarning ?? order.deliveryFee))
  const canCancel = !["livree", "annulee"].includes(order.status)
  const canUnassign = order.delivery?.status === "acceptee"

  return (
    <DashboardShell role="admin" title={`Commande ${order.orderNumber}`} description={`Passée le ${formatDateTime(order.createdAt)}`}>
      <Link href="/admin/commandes" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" />Toutes les commandes</Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-6">
              <Badge>{ORDER_STATUS[order.status]}</Badge>
              <Badge variant="outline">{PAYMENT_STATUS[order.paymentStatus]}</Badge>
              <span className="text-sm text-muted-foreground">Payé : <strong className="text-foreground">{formatMoney(order.chargeAmount ?? order.total, order.paymentCurrency ?? c)}</strong></span>
              {order.pickupCode && <span className="text-sm text-muted-foreground">Code de remise : <strong className="text-foreground">{order.pickupCode}</strong></span>}
            </CardContent>
          </Card>

          {/* Personnes */}
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ["vendor_amount", "Boutique", order.vendorNet],
              ["driver_amount", "Livreur", order.driverEarning],
              ["platform_amount", "AStore", platform],
            ] as const).map(([key, label, max]) => (
              <div key={key} className="space-y-1">
                <p className="text-sm">{label}</p>
                <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" inputMode="decimal"
                  value={refund[key]} onChange={(e) => setRefund({ ...refund, [key]: e.target.value })} />
                {max !== undefined && <p className="text-xs text-muted-foreground">Maximum : {formatMoney(max, order.currency)}</p>}
              </div>
            ))}
          </div>

          {/* Articles et argent */}
          <Card>
            <CardHeader><CardTitle>Articles et répartition</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between gap-3"><span>{item.quantity} × {item.name}{item.variant ? ` (${item.variant})` : ""}</span><span>{formatMoney(item.total, c)}</span></div>
              ))}
              <Separator />
              <div className="flex justify-between"><span className="text-muted-foreground">Articles</span><span>{formatMoney(order.subtotal, c)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Livraison ({order.distanceKm?.toLocaleString("fr-FR")} km)</span><span>{formatMoney(order.deliveryFee, c)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Frais de service</span><span>{formatMoney(order.serviceFee, c)}</span></div>
              <div className="flex justify-between font-semibold"><span>Total</span><span>{formatMoney(order.total, c)}</span></div>
              <Separator />
              <div className="grid gap-2 rounded-md bg-muted/50 p-3 sm:grid-cols-3">
                <div><p className="text-xs text-muted-foreground">Pour la boutique</p><p className="font-semibold">{order.vendorNet !== undefined ? formatMoney(order.vendorNet, c) : "—"}</p></div>
                <div><p className="text-xs text-muted-foreground">Pour le livreur</p><p className="font-semibold">{order.driverEarning !== undefined ? formatMoney(order.driverEarning, c) : "—"}</p></div>
                <div><p className="text-xs text-muted-foreground">Pour AStore</p><p className="font-semibold text-primary">{formatMoney(platform, c)}</p></div>
              </div>
            </CardContent>
          </Card>

          {/* Historique */}
          <Card>
            <CardHeader><CardTitle>Historique</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {order.statusHistory?.map((h, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <span>{ORDER_STATUS[h.status as keyof typeof ORDER_STATUS] ?? h.status}{h.note && <span className="text-muted-foreground"> · {h.note}</span>}</span>
                  <span className="shrink-0 text-muted-foreground">{formatDateTime(h.at)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <OrderLiveMap order={order} viewer="admin" />

          {order.paymentStatus !== "unpaid" && (
            <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
              <a href={fileUrl(`/orders/${order.id}/receipt`)} download><Download className="h-4 w-4" />Reçu du client (PDF)</a>
            </Button>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Livraison</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{[order.deliveryAddress.street, order.deliveryAddress.district, order.deliveryAddress.city].filter(Boolean).join(", ")}</p>
              {order.notes && <p className="italic text-muted-foreground">« {order.notes} »</p>}
              {order.delivery && <p className="text-muted-foreground">Photo de preuve : {order.delivery.hasProofPhoto ? "oui" : "non"}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Actions</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {order.delivery?.status === "retour" && (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <p>Livraison ratée{order.delivery.failureLabel ? ` : ${order.delivery.failureLabel}` : ""}{order.delivery.failureNote ? ` (« ${order.delivery.failureNote} »)` : ""}. Le colis doit revenir à la boutique.</p>
                  <Button size="sm" className="w-full" disabled={busy}
                    onClick={() => window.confirm("Confirmer que la boutique a récupéré le colis ? La commande sera annulée et l’argent réparti.") && action("return-received", undefined, "Retour confirmé : commande annulée, stock remis.")}>
                    Confirmer le retour du colis
                  </Button>
                </div>
              )}
              {order.delivery?.handoverFlagged && (
                <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  Remise à vérifier : terminée {order.delivery.handoverDistanceM != null ? `à ${order.delivery.handoverDistanceM} m de l’adresse` : "sans position du livreur"} (photo fournie).
                </p>
              )}
              {order.status === "en_livraison" && order.delivery?.status !== "retour" && (
                <Button variant="outline" className="w-full bg-transparent text-destructive" onClick={() => setLost({ reason: "", deduct: "" })}>
                  Déclarer le colis perdu ou abîmé
                </Button>
              )}
              {canUnassign && (
                <Button variant="outline" className="w-full gap-2 bg-transparent" disabled={busy}
                  onClick={() => action("unassign-driver", undefined, "Livreur retiré : la commande est de nouveau disponible.")}>
                  <UserMinus className="h-4 w-4" />Retirer le livreur
                </Button>
              )}
              {order.status === "livree" && (
                <Button variant="outline" className="w-full bg-transparent" onClick={() => { setRefunding(true); setRefund((r) => ({ ...r, phone: order.client?.phone ? `+${order.client.phone}` : "" })) }}>
                  Rembourser le client (litige)
                </Button>
              )}
              {canCancel && (
                <Button variant="destructive" className="w-full gap-2" onClick={() => setCancelling(true)}><XCircle className="h-4 w-4" />Annuler la commande</Button>
              )}
              {!canCancel && !canUnassign && order.status !== "en_livraison" && <p className="text-sm text-muted-foreground">Aucune action possible sur une commande {ORDER_STATUS[order.status].toLowerCase()}.</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={cancelling} onOpenChange={setCancelling}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annuler la commande {order.orderNumber} ?</DialogTitle>
            <DialogDescription>Le client est remboursé s'il a payé, et le stock est remis en vente. Le motif est visible par le client et la boutique.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} maxLength={500} placeholder="Ex. : boutique injoignable depuis 24 h" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCancelling(false)}>Retour</Button>
            <Button variant="destructive" disabled={busy || reason.trim().length < 3} onClick={() => action("cancel", { reason: reason.trim() }, "Commande annulée.")}>Annuler la commande</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={refunding} onOpenChange={setRefunding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rembourser après livraison</DialogTitle>
            <DialogDescription>Indiquez combien est retiré à chacun (en {order.currency === "USD" ? "dollars" : "francs"}). Le total est envoyé au client sur son mobile money.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-3">
            {([["vendor_amount", "Boutique"], ["driver_amount", "Livreur"], ["platform_amount", "AStore"]] as const).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <p className="text-sm">{label}</p>
                <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" inputMode="decimal"
                  value={refund[key]} onChange={(e) => setRefund({ ...refund, [key]: e.target.value })} />
              </div>
            ))}
          </div>
          <p className="text-sm">Total remboursé : <strong>{formatMoney(["vendor_amount", "driver_amount", "platform_amount"].reduce((s, k) => s + (Number(refund[k as keyof typeof refund]) || 0), 0), order.currency)}</strong></p>
          <Textarea rows={2} placeholder="Motif (visible dans l'historique)" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} />
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={refund.operator}
            onChange={(e) => setRefund({ ...refund, operator: e.target.value })}>
            <option value="">Opérateur du client…</option>
            {OPERATORS.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
          </select>
          <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Numéro mobile money du client" value={refund.phone} onChange={(e) => setRefund({ ...refund, phone: e.target.value })} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRefunding(false)}>Annuler</Button>
            <Button disabled={busy || refund.reason.trim().length < 5 || !refund.operator}
              onClick={async () => {
                setBusy(true)
                try {
                  await api.post(`/admin/orders/${id}/refund-after-delivery`, {
                    vendor_amount: Number(refund.vendor_amount) || 0, driver_amount: Number(refund.driver_amount) || 0,
                    platform_amount: Number(refund.platform_amount) || 0, reason: refund.reason.trim(), operator: refund.operator, phone: refund.phone || null,
                  })
                  toast.success("Remboursement lancé.")
                  setRefunding(false)
                  load()
                } catch (error) {
                  toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Remboursement impossible.")
                } finally {
                  setBusy(false)
                }
              }}>
              Rembourser
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Colis perdu ou abîmé */}
      <Dialog open={lost !== null} onOpenChange={(o) => !o && setLost(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Colis perdu ou abîmé</DialogTitle>
            <DialogDescription>Le client est remboursé en entier, la boutique reçoit sa part de la vente (payée par AStore), et vous pouvez retenir tout ou partie sur la caution du livreur.</DialogDescription>
          </DialogHeader>
          {lost && (
            <div className="space-y-3">
              <Textarea rows={3} placeholder="Ce qui s’est passé (visible par la boutique et le livreur)" value={lost.reason} onChange={(e) => setLost({ ...lost, reason: e.target.value })} />
              <div className="space-y-1">
                <p className="text-sm font-medium">Retenue sur la caution du livreur ({order.paymentCurrency ?? order.currency})</p>
                <Input inputMode="decimal" placeholder="0 = aucune retenue" value={lost.deduct} onChange={(e) => setLost({ ...lost, deduct: e.target.value })} className="max-w-40" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" className="bg-transparent" onClick={() => setLost(null)}>Retour</Button>
            <Button variant="destructive" disabled={busy || !lost || lost.reason.trim().length < 5}
              onClick={async () => {
                if (!lost) return
                await action("declare-lost", { reason: lost.reason.trim(), deduct_from_deposit: lost.deduct ? Number(lost.deduct.replace(",", ".")) : 0 }, "Colis déclaré perdu : client remboursé, boutique indemnisée.")
                setLost(null)
              }}>
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  )
}