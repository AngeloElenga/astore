"use client"

import { useState, useEffect } from "react"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { deliveries } from "@/lib/mock-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  MapPin,
  Navigation,
  Phone,
  Store,
  User,
  Package,
  CheckCircle2,
  Clock,
  Truck,
} from "lucide-react"

export default function ActiveDeliveryPage() {
  const [currentPosition, setCurrentPosition] = useState({ lat: 5.355, lng: -3.995 })
  const [deliveryStatus, setDeliveryStatus] = useState<"pickup" | "delivering" | "arrived">("delivering")

  const activeDelivery = deliveries[0]

  // Simulate GPS position updates
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentPosition((prev) => ({
        lat: prev.lat + (Math.random() - 0.5) * 0.001,
        lng: prev.lng + (Math.random() - 0.5) * 0.001,
      }))
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  if (!activeDelivery) {
    return (
      <div className="min-h-screen bg-background">
        <DashboardSidebar userRole="livreur" userName="Konan Yao" />
        <main className="lg:pl-64 min-h-screen">
          <div className="p-6 lg:p-8 flex items-center justify-center min-h-[80vh]">
            <div className="text-center">
              <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-muted">
                <Truck className="h-12 w-12 text-muted-foreground" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">
                Aucune livraison en cours
              </h1>
              <p className="text-muted-foreground mt-2">
                Attendez qu&apos;une nouvelle livraison vous soit assignee
              </p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const steps = [
    { key: "pickup", label: "Recuperation", icon: Store },
    { key: "delivering", label: "En route", icon: Truck },
    { key: "arrived", label: "Arrive", icon: CheckCircle2 },
  ]

  const currentStepIndex = steps.findIndex((s) => s.key === deliveryStatus)

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar userRole="livreur" userName="Konan Yao" />

      <main className="lg:pl-64 min-h-screen">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Livraison en cours</h1>
              <p className="text-muted-foreground mt-1">
                Commande {activeDelivery.order.orderNumber}
              </p>
            </div>
            <Badge className="self-start sm:self-auto bg-primary text-primary-foreground text-base px-4 py-2">
              <Navigation className="h-4 w-4 mr-2 animate-pulse" />
              GPS Actif
            </Badge>
          </div>

          {/* Progress Steps */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                {steps.map((step, index) => {
                  const isCompleted = index < currentStepIndex
                  const isCurrent = index === currentStepIndex
                  const Icon = step.icon

                  return (
                    <div key={step.key} className="flex flex-col items-center flex-1">
                      <div className="relative flex items-center w-full">
                        {index > 0 && (
                          <div
                            className={`absolute left-0 right-1/2 h-1 -translate-x-1/2 ${
                              isCompleted ? "bg-primary" : "bg-border"
                            }`}
                          />
                        )}
                        {index < steps.length - 1 && (
                          <div
                            className={`absolute left-1/2 right-0 h-1 translate-x-1/2 ${
                              isCompleted ? "bg-primary" : "bg-border"
                            }`}
                          />
                        )}
                        <div
                          className={`relative z-10 mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                            isCurrent
                              ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                              : isCompleted
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                      </div>
                      <p
                        className={`mt-3 text-sm font-medium ${
                          isCurrent
                            ? "text-primary"
                            : isCompleted
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Map */}
            <Card className="lg:row-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Navigation className="h-5 w-5 text-primary" />
                  Navigation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative aspect-square bg-muted rounded-lg overflow-hidden">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary animate-pulse">
                        <MapPin className="h-10 w-10" />
                      </div>
                      <p className="text-lg font-medium text-foreground">
                        Position actuelle
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Lat: {currentPosition.lat.toFixed(4)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Lng: {currentPosition.lng.toFixed(4)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-3">
                        Mise a jour toutes les 3 secondes
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button variant="outline" className="flex-1 gap-2 bg-transparent">
                    <Navigation className="h-4 w-4" />
                    Ouvrir dans Maps
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Vendor Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Store className="h-5 w-5" />
                  Point de recuperation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Store className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">
                      {activeDelivery.order.items[0].product.vendor.businessName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {activeDelivery.order.items[0].product.vendor.businessAddress.street}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {activeDelivery.order.items[0].product.vendor.businessAddress.city}
                    </p>
                  </div>
                </div>
                <Button variant="outline" className="w-full gap-2 bg-transparent">
                  <Phone className="h-4 w-4" />
                  Appeler le vendeur
                </Button>
              </CardContent>
            </Card>

            {/* Client Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Client
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">
                      {activeDelivery.order.client.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {activeDelivery.order.client.phone}
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium text-foreground text-sm">
                        {activeDelivery.order.deliveryAddress.label}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {activeDelivery.order.deliveryAddress.street}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {activeDelivery.order.deliveryAddress.city}
                      </p>
                    </div>
                  </div>
                </div>
                <Button variant="outline" className="w-full gap-2 bg-transparent">
                  <Phone className="h-4 w-4" />
                  Appeler le client
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Order Details */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Details de la commande
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activeDelivery.order.items.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-background">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {item.product.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Qte: {item.quantity}
                        </p>
                      </div>
                    </div>
                    <p className="font-semibold text-foreground">
                      {formatPrice(item.total)}
                    </p>
                  </div>
                ))}
                <div className="pt-4 border-t border-border">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold">
                      Total a collecter
                    </span>
                    <span className="text-2xl font-bold text-primary">
                      {formatPrice(activeDelivery.order.total)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Paiement a la livraison
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row gap-4">
            {deliveryStatus === "pickup" && (
              <Button
                className="flex-1 gap-2"
                size="lg"
                onClick={() => setDeliveryStatus("delivering")}
              >
                <Truck className="h-5 w-5" />
                Commande recuperee - Demarrer la livraison
              </Button>
            )}
            {deliveryStatus === "delivering" && (
              <Button
                className="flex-1 gap-2"
                size="lg"
                onClick={() => setDeliveryStatus("arrived")}
              >
                <MapPin className="h-5 w-5" />
                Marquer comme arrive
              </Button>
            )}
            {deliveryStatus === "arrived" && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button className="flex-1 gap-2" size="lg">
                    <CheckCircle2 className="h-5 w-5" />
                    Confirmer la livraison
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Confirmer la livraison</DialogTitle>
                    <DialogDescription>
                      Avez-vous collecte le paiement de {formatPrice(activeDelivery.order.total)} ?
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                    <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
                      <span className="font-medium">Montant collecte</span>
                      <span className="text-xl font-bold text-primary">
                        {formatPrice(activeDelivery.order.total)}
                      </span>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline">Annuler</Button>
                    <Button className="gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmer
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
