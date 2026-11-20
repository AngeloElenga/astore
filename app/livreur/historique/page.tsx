"use client"

import { useEffect, useState } from "react"
import { Star } from "lucide-react"
import { RatingForm } from "@/components/account/rating-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Camera, ChevronLeft, ChevronRight, Clock, Loader2, MapPin, Package } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api } from "@/lib/api"
import type { DriverDelivery, Paginated } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { formatDateTime } from "@/lib/labels"

const DELIVERY_STATUS: Record<string, { label: string; className: string }> = {
  confirmee: { label: "Livrée", className: "bg-green-100 text-green-800" },
  acceptee: { label: "À récupérer", className: "bg-blue-100 text-blue-800" },
  en_cours: { label: "En route", className: "bg-blue-100 text-blue-800" },
  arrivee: { label: "Arrivé", className: "bg-blue-100 text-blue-800" },
}

/** Durée entre la récupération et la remise, en minutes. */
const minutes = (from: string | null, to: string | null) =>
  from && to ? Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000)) : null

export default function DriverHistoryPage() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<DriverDelivery> | null>(null)
  const [rating, setRating] = useState<DriverDelivery | null>(null)

  useEffect(() => {
    api.get<Paginated<DriverDelivery>>(`/driver/deliveries?page=${page}`).then(setResult).catch(() => null)
  }, [page])

  return (
    <DashboardShell role="livreur" title="Historique" description="Toutes vos livraisons">
      {!result && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      {result?.data.length === 0 && (
        <Card><CardContent className="py-12 text-center text-muted-foreground"><Package className="mx-auto mb-3 h-10 w-10" />Aucune livraison pour le moment.</CardContent></Card>
      )}

      <div className="space-y-3">
        {result?.data.map((delivery) => {
          const status = DELIVERY_STATUS[delivery.status] ?? { label: delivery.status, className: "bg-muted" }
          const duration = minutes(delivery.startedAt, delivery.completedAt)
          return (
            <Card key={delivery.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 font-semibold">{delivery.order.orderNumber}<Badge className={status.className}>{status.label}</Badge></p>
                  <p className="text-sm text-muted-foreground">{formatDateTime(delivery.completedAt ?? delivery.acceptedAt ?? delivery.order.createdAt)}</p>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{delivery.order.pickup?.district ?? "Boutique"} → {delivery.order.deliveryAddress.district ?? delivery.order.deliveryAddress.city}</span>
                    {delivery.order.distanceKm !== undefined && <span>{delivery.order.distanceKm.toLocaleString("fr-FR")} km</span>}
                    {duration && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{duration} min</span>}
                    {delivery.hasProofPhoto && <span className="flex items-center gap-1"><Camera className="h-3 w-3" />photo</span>}
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                  {delivery.order.driverEarning !== undefined && (
                    <p className="text-lg font-bold text-primary sm:text-right">+{formatMoney(delivery.order.driverEarning, delivery.order.currency)}</p>
                  )}
                  {delivery.status === "confirmee" && (
                    <Button variant="outline" size="sm" className="gap-1 bg-transparent" onClick={() => setRating(delivery)}>
                      <Star className="h-3.5 w-3.5" />Noter le client
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {result && result.meta.last_page > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4">
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page}</span>
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </nav>
      )}
      <Dialog open={rating !== null} onOpenChange={(o) => !o && setRating(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Commande {rating?.order.orderNumber}</DialogTitle></DialogHeader>
          {rating && <RatingForm orderId={rating.order.id} items={[]} title="Notez le client" thanks="Merci : votre avis protège les autres livreurs." />}
        </DialogContent>
      </Dialog>
    </DashboardShell>
  )
}