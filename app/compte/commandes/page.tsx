"use client"

import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { orders } from "@/lib/mock-data"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Package,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  Eye,
  MapPin,
} from "lucide-react"

const statusConfig: Record<string, { label: string; icon: typeof Clock; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  en_attente: { label: "En attente", icon: Clock, variant: "secondary" },
  acceptee: { label: "Acceptee", icon: CheckCircle2, variant: "default" },
  en_preparation: { label: "En preparation", icon: Package, variant: "default" },
  prete: { label: "Prete", icon: Package, variant: "default" },
  en_livraison: { label: "En livraison", icon: Truck, variant: "default" },
  livree: { label: "Livree", icon: CheckCircle2, variant: "default" },
  annulee: { label: "Annulee", icon: XCircle, variant: "destructive" },
}

export default function ClientOrdersPage() {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header cartItemCount={2} isLoggedIn userName="Marie Diallo" />

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Mes commandes</h1>
            <p className="mt-2 text-muted-foreground">
              Suivez l&apos;etat de toutes vos commandes
            </p>
          </div>

          {orders.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                  <Package className="h-10 w-10 text-muted-foreground" />
                </div>
                <h2 className="text-xl font-semibold text-foreground">
                  Aucune commande
                </h2>
                <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
                  Vous n&apos;avez pas encore passe de commande. Decouvrez nos produits !
                </p>
                <Link href="/produits">
                  <Button className="mt-6">Parcourir les produits</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const status = statusConfig[order.status] || statusConfig.en_attente
                const StatusIcon = status.icon

                return (
                  <Card key={order.id} className="overflow-hidden">
                    <CardHeader className="bg-muted/30 py-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <CardTitle className="text-lg flex items-center gap-2">
                            {order.orderNumber}
                            <Badge variant={status.variant} className="ml-2">
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {status.label}
                            </Badge>
                          </CardTitle>
                          <p className="text-sm text-muted-foreground mt-1">
                            {formatDate(order.createdAt)}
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
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        {/* Items Summary */}
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground mb-2">
                            {order.items.length} article{order.items.length > 1 ? "s" : ""}
                          </p>
                          <div className="space-y-1">
                            {order.items.slice(0, 2).map((item) => (
                              <p key={item.product.id} className="text-sm text-foreground">
                                {item.quantity}x {item.product.name}
                              </p>
                            ))}
                            {order.items.length > 2 && (
                              <p className="text-sm text-muted-foreground">
                                +{order.items.length - 2} autre{order.items.length - 2 > 1 ? "s" : ""} article{order.items.length - 2 > 1 ? "s" : ""}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Delivery Address */}
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium text-foreground">
                              {order.deliveryAddress.label}
                            </p>
                            <p className="text-muted-foreground">
                              {order.deliveryAddress.city}
                            </p>
                          </div>
                        </div>

                        {/* Total */}
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Total</p>
                          <p className="text-lg font-bold text-primary">
                            {formatPrice(order.total)}
                          </p>
                        </div>
                      </div>

                      {/* Driver Info for active deliveries */}
                      {order.status === "en_livraison" && order.driver && (
                        <div className="mt-4 pt-4 border-t border-border">
                          <div className="flex items-center gap-3 text-sm">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                              <Truck className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="font-medium text-foreground">
                                Livreur: {order.driver.name}
                              </p>
                              <p className="text-muted-foreground">
                                {order.driver.vehicleType}
                              </p>
                            </div>
                            <Link href={`/suivi/${order.id}`} className="ml-auto">
                              <Button size="sm" className="gap-2">
                                <MapPin className="h-4 w-4" />
                                Suivre en temps reel
                              </Button>
                            </Link>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}
