"use client"

import { useState, useEffect } from "react"
import { use } from "react"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { orders, deliveries } from "@/lib/mock-data"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Clock,
  CheckCircle2,
  Package,
  Truck,
  MapPin,
  Phone,
  User,
  ChevronLeft,
  Navigation,
} from "lucide-react"

interface TrackingPageProps {
  params: Promise<{ id: string }>
}

const statusSteps = [
  { key: "en_attente", label: "En attente", icon: Clock },
  { key: "acceptee", label: "Acceptee", icon: CheckCircle2 },
  { key: "en_preparation", label: "En preparation", icon: Package },
  { key: "en_livraison", label: "En livraison", icon: Truck },
  { key: "livree", label: "Livree", icon: CheckCircle2 },
]

export default function TrackingPage({ params }: TrackingPageProps) {
  const { id } = use(params)
  const [driverPosition, setDriverPosition] = useState({ lat: 5.355, lng: -3.995 })

  const order = orders.find((o) => o.id === id)
  const delivery = deliveries.find((d) => d.order.id === id)

  // Simulate driver movement
  useEffect(() => {
    if (order?.status === "en_livraison" && delivery) {
      const interval = setInterval(() => {
        setDriverPosition((prev) => ({
          lat: prev.lat + (Math.random() - 0.5) * 0.001,
          lng: prev.lng + (Math.random() - 0.5) * 0.001,
        }))
      }, 3000)
      return () => clearInterval(interval)
    }
  }, [order?.status, delivery])

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground">Commande non trouvee</h1>
            <p className="text-muted-foreground mt-2">
              Cette commande n&apos;existe pas ou a ete supprimee.
            </p>
            <Link href="/compte/commandes">
              <Button className="mt-4">Voir mes commandes</Button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  }

  const getCurrentStepIndex = () => {
    return statusSteps.findIndex((step) => step.key === order.status)
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "en_attente":
        return "secondary"
      case "acceptee":
      case "en_preparation":
        return "default"
      case "en_livraison":
        return "default"
      case "livree":
        return "default"
      case "annulee":
        return "destructive"
      default:
        return "secondary"
    }
  }

  const currentStepIndex = getCurrentStepIndex()

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header cartItemCount={2} />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          {/* Breadcrumb */}
          <nav className="mb-6">
            <Link
              href="/compte/commandes"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              Retour aux commandes
            </Link>
          </nav>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Main Content */}
            <div className="flex-1 space-y-6">
              {/* Order Header */}
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <CardTitle className="text-xl">
                        Commande {order.orderNumber}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Passee le {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <Badge
                      variant={getStatusBadgeVariant(order.status)}
                      className="self-start sm:self-auto"
                    >
                      {statusSteps.find((s) => s.key === order.status)?.label ||
                        order.status}
                    </Badge>
                  </div>
                </CardHeader>
              </Card>

              {/* Status Timeline */}
              <Card>
                <CardHeader>
                  <CardTitle>Suivi de la commande</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="relative">
                    {/* Progress Line */}
                    <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-border" />
                    <div
                      className="absolute left-[15px] top-0 w-0.5 bg-primary transition-all"
                      style={{
                        height: `${(currentStepIndex / (statusSteps.length - 1)) * 100}%`,
                      }}
                    />

                    {/* Steps */}
                    <div className="space-y-6">
                      {statusSteps.map((step, index) => {
                        const isCompleted = index <= currentStepIndex
                        const isCurrent = index === currentStepIndex
                        const Icon = step.icon

                        return (
                          <div key={step.key} className="relative flex gap-4">
                            <div
                              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                isCompleted
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted text-muted-foreground"
                              } ${isCurrent ? "ring-4 ring-primary/20" : ""}`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="flex-1 pt-1">
                              <p
                                className={`font-medium ${
                                  isCompleted
                                    ? "text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {step.label}
                              </p>
                              {isCurrent && order.status === "en_livraison" && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  Votre livreur est en route
                                </p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* GPS Map Placeholder */}
              {order.status === "en_livraison" && delivery && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Navigation className="h-5 w-5 text-primary" />
                      Suivi GPS en temps reel
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
                      {/* Map placeholder */}
                      <div className="absolute inset-0 flex items-center justify-center bg-accent/5">
                        <div className="text-center">
                          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <MapPin className="h-8 w-8" />
                          </div>
                          <p className="text-lg font-medium text-foreground">
                            Carte GPS
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Position du livreur: {driverPosition.lat.toFixed(4)}, {driverPosition.lng.toFixed(4)}
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">
                            Mise a jour automatique toutes les 3 secondes
                          </p>
                        </div>
                      </div>
                    </div>
                    {order.estimatedDelivery && (
                      <div className="mt-4 flex items-center justify-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          Arrivee estimee:{" "}
                        </span>
                        <span className="font-medium text-foreground">
                          {formatDate(order.estimatedDelivery)}
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Driver Info */}
              {order.driver && order.status === "en_livraison" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Votre livreur</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <User className="h-7 w-7" />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">
                          {order.driver.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {order.driver.vehicleType} - {order.driver.licensePlate}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" className="gap-2 bg-transparent">
                        <Phone className="h-4 w-4" />
                        Appeler
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar - Order Details */}
            <div className="w-full lg:w-80 space-y-6">
              {/* Delivery Address */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Adresse de livraison</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-foreground">
                        {order.deliveryAddress.label}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {order.deliveryAddress.street}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {order.deliveryAddress.city}, {order.deliveryAddress.country}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Order Items */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Articles ({order.items.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {order.items.map((item) => (
                    <div key={item.product.id} className="flex justify-between text-sm">
                      <div>
                        <p className="font-medium text-foreground line-clamp-1">
                          {item.product.name}
                        </p>
                        <p className="text-muted-foreground">
                          Qte: {item.quantity}
                        </p>
                      </div>
                      <p className="font-medium text-foreground">
                        {formatPrice(item.total)}
                      </p>
                    </div>
                  ))}
                  <Separator />
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Sous-total</span>
                      <span>{formatPrice(order.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Livraison</span>
                      <span>{formatPrice(order.deliveryFee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Service</span>
                      <span>{formatPrice(order.serviceFee)}</span>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-primary">{formatPrice(order.total)}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Confirm Delivery Button */}
              {order.status === "en_livraison" && (
                <Button className="w-full" size="lg">
                  Confirmer la reception
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
