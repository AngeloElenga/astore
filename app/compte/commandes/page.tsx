"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  CheckCircle2, ChevronLeft, ChevronRight, Clock, Eye, Loader2, MapPin, Package, Settings, ShoppingBagIcon, Truck, Wallet, XCircle,
} from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api, query } from "@/lib/api"
import type { Order, OrderStatus, Paginated } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, PAYMENT_STATUS, formatDateTime } from "@/lib/labels"

const STATUS_ICON: Record<OrderStatus, typeof Clock> = {
  en_attente: Clock,
  acceptee: CheckCircle2,
  en_preparation: Package,
  prete: Package,
  en_livraison: Truck,
  livree: CheckCircle2,
  annulee: XCircle,
}

export default function ClientOrdersPage() {
  const [status, setStatus] = useState<string>("all")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<Order> | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    setError(false)
    api.get<Paginated<Order>>(`/orders${query({ status: status === "all" ? undefined : status, page })}`)
      .then(setResult)
      .catch(() => setError(true))
  }, [status, page])

  const orders = result?.data ?? []

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Mes commandes</h1>
              <p className="mt-2 text-muted-foreground">Suivez l'état de toutes vos commandes</p>
            </div>
            <div className="flex gap-2">
              <Link href="/compte/adresses">
                <Button variant="outline" size="sm" className="gap-2 bg-transparent"><MapPin className="h-4 w-4" />Mes adresses</Button>
              </Link>
              <Link href="/compte/preferences">
                <Button variant="outline" size="sm" className="gap-2 bg-transparent"><Settings className="h-4 w-4" />Préférences</Button>
              </Link>
            </div>
          </div>

          <div className="mb-6 flex justify-end">
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1) }}>
              <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les commandes</SelectItem>
                {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((key) => (
                  <SelectItem key={key} value={key}>{ORDER_STATUS[key]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">
              Impossible de charger vos commandes. Réessayez dans un instant.
            </p>
          )}

          {!result && !error && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}

          {result && orders.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                  <Package className="h-10 w-10 text-muted-foreground" />
                </div>
                <h2 className="text-xl font-semibold text-foreground">Aucune commande</h2>
                <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
                  {status === "all" ? "Vous n'avez pas encore passé de commande. Découvrez nos produits !" : "Aucune commande avec ce statut."}
                </p>
                <Link href="/produits"><Button className="mt-6">Parcourir les produits</Button></Link>
              </CardContent>
            </Card>
          )}

          <div className="space-y-4">
            {orders.map((order) => {
              const StatusIcon = STATUS_ICON[order.status]
              const amount = order.chargeAmount ?? order.total
              const currency = order.paymentCurrency ?? order.currency
              const items = order.items ?? []

              return (
                <Card key={order.id} className="overflow-hidden">
                  <CardHeader className="bg-muted/30 py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                          {order.orderNumber}
                          <Badge variant={order.status === "annulee" ? "destructive" : order.status === "en_attente" ? "secondary" : "default"}>
                            <StatusIcon className="mr-1 h-3 w-3" />
                            {ORDER_STATUS[order.status]}
                          </Badge>
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {formatDateTime(order.createdAt)} · {order.vendor?.name}
                        </p>
                      </div>
                      <Link href={`/suivi/${order.id}`}>
                        <Button variant="outline" size="sm" className="gap-2 bg-transparent">
                          <Eye className="h-4 w-4" />
                          Voir le suivi
                        </Button>
                      </Link>
                    </div>
                  </CardHeader>

                  <CardContent className="py-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="mb-2 text-sm text-muted-foreground">
                          {items.length} article{items.length > 1 ? "s" : ""}
                        </p>
                        {items.slice(0, 2).map((item) => (
                          <p key={item.id} className="truncate text-sm text-foreground">{item.quantity} × {item.name}{item.variant ? ` (${item.variant})` : ""}</p>
                        ))}
                        {items.length > 2 && (
                          <p className="text-sm text-muted-foreground">+ {items.length - 2} autre{items.length - 2 > 1 ? "s" : ""}</p>
                        )}
                      </div>

                      <div className="flex items-start gap-2 text-sm">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <p className="text-muted-foreground">
                          {[order.deliveryAddress.district, order.deliveryAddress.city].filter(Boolean).join(", ")}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">{PAYMENT_STATUS[order.paymentStatus]}</p>
                        <p className="text-lg font-bold text-primary">{formatMoney(amount, currency)}</p>
                      </div>
                    </div>

                    {/* Paiement à finaliser */}
                    {order.paymentStatus === "unpaid" && order.status === "en_attente" && (
                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
                        <span className="flex items-center gap-2 text-muted-foreground"><Wallet className="h-4 w-4" />Le paiement n'est pas encore confirmé.</span>
                        <Link href={`/commander/paiement/${order.checkoutId}`}><Button size="sm">Finaliser le paiement</Button></Link>
                      </div>
                    )}

                    {/* Livraison en cours */}
                    {(order.status === "en_livraison" || order.status === "prete") && order.driver && (
                      <div className="mt-4 flex items-center gap-3 border-t border-border pt-4 text-sm">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Truck className="h-4 w-4" />
                        </div>
                        <p className="font-medium text-foreground">Livreur : {order.driver.name}</p>
                        <Link href={`/suivi/${order.id}`} className="ml-auto">
                          <Button size="sm" className="gap-2"><MapPin className="h-4 w-4" />Suivre en temps réel</Button>
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}

            {/* CTA en bas de liste : suggère de continuer les achats */}
            <div className="rounded-lg border border-dashed border-primary/30 bg-primary/5 p-6 text-center">
              <p className="font-medium text-foreground">Besoin d'autre chose ?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Découvrez de nouveaux produits dans notre catalogue.
              </p>
              <Button className="mt-4 gap-2" asChild>
                <Link href="/produits">
                  <ShoppingBagIcon className="h-4 w-4" />
                  Continuer mes achats
                </Link>
              </Button>
            </div>
          </div>

          {result && result.meta.last_page > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4">
              <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" /> Précédent
              </Button>
              <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page}</span>
              <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}>
                Suivant <ChevronRight className="h-4 w-4" />
              </Button>
            </nav>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}
