"use client"

import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft, Loader2, MapPin, UserMinus, XCircle } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { Order } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, PAYMENT_STATUS, formatDateTime } from "@/lib/labels"

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [order, setOrder] = useState<Order | null>(null)
  const [missing, setMissing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get<Order>(`/admin/orders/${id}`).then(setOrder).catch(() => setMissing(true))
  }, [id])

  useEffect(() => { load() }, [load])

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
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { title: "Client", person: order.client, href: order.client ? `/admin/utilisateurs/${order.client.id}` : null },
              { title: "Boutique", person: order.vendor, href: order.vendor ? `/admin/utilisateurs/${order.vendor.id}` : null },
              { title: "Livreur", person: order.driver, href: order.driver ? `/admin/utilisateurs/${order.driver.id}` : null },
            ].map(({ title, person, href }) => (
              <Card key={title}>
                <CardContent className="space-y-1 p-4 text-sm">
                  <p className="text-muted-foreground">{title}</p>
                  {person && href ? <Link href={href} className="font-medium text-primary hover:underline">{person.name}</Link> : <p className="font-medium">Non affecté</p>}
                  {person && "phone" in person && person.phone && <a href={`tel:+${person.phone}`} className="block text-muted-foreground">+{person.phone}</a>}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Articles et argent */}
          <Card>
            <CardHeader><CardTitle>Articles et répartition</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between gap-3"><span>{item.quantity} × {item.name}</span><span>{formatMoney(item.total, c)}</span></div>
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
              {canUnassign && (
                <Button variant="outline" className="w-full gap-2 bg-transparent" disabled={busy}
                  onClick={() => action("unassign-driver", undefined, "Livreur retiré : la commande est de nouveau disponible.")}>
                  <UserMinus className="h-4 w-4" />Retirer le livreur
                </Button>
              )}
              {canCancel && (
                <Button variant="destructive" className="w-full gap-2" onClick={() => setCancelling(true)}><XCircle className="h-4 w-4" />Annuler la commande</Button>
              )}
              {!canCancel && !canUnassign && <p className="text-sm text-muted-foreground">Aucune action possible sur une commande {ORDER_STATUS[order.status].toLowerCase()}.</p>}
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
    </DashboardShell>
  )
}