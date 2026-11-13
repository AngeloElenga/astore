"use client"

import { useState } from "react"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { deliveries, driverStats } from "@/lib/mock-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Truck,
  Package,
  DollarSign,
  Star,
  MapPin,
  Navigation,
  Phone,
  Clock,
  CheckCircle2,
  Play,
} from "lucide-react"

export default function DriverDashboard() {
  const [isAvailable, setIsAvailable] = useState(true)
  const [isGpsActive, setIsGpsActive] = useState(true)

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  const activeDelivery = deliveries.find((d) => d.status === "en_cours")

  const stats = [
    {
      title: "Livraisons du jour",
      value: driverStats.todayDeliveries,
      icon: Truck,
      description: `${driverStats.completedToday} terminees`,
    },
    {
      title: "Total livraisons",
      value: driverStats.totalDeliveries,
      icon: Package,
      description: "Ce mois",
    },
    {
      title: "Revenus du jour",
      value: formatPrice(driverStats.earnings),
      icon: DollarSign,
      description: "+15% vs hier",
    },
    {
      title: "Note moyenne",
      value: driverStats.rating,
      icon: Star,
      description: "Sur 5 etoiles",
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        userRole="livreur"
        userName="Konan Yao"
      />

      <main className="lg:pl-64 min-h-screen">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Tableau de bord</h1>
              <p className="text-muted-foreground mt-1">
                Bienvenue, Konan Yao
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              {/* GPS Toggle */}
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${isGpsActive ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                    <Navigation className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="gps-toggle" className="text-sm font-medium">
                      GPS
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {isGpsActive ? "Actif" : "Inactif"}
                    </p>
                  </div>
                  <Switch
                    id="gps-toggle"
                    checked={isGpsActive}
                    onCheckedChange={setIsGpsActive}
                  />
                </div>
              </Card>

              {/* Availability Toggle */}
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${isAvailable ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                    <Truck className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="availability-toggle" className="text-sm font-medium">
                      Disponibilite
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {isAvailable ? "Disponible" : "Indisponible"}
                    </p>
                  </div>
                  <Switch
                    id="availability-toggle"
                    checked={isAvailable}
                    onCheckedChange={setIsAvailable}
                  />
                </div>
              </Card>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {stats.map((stat) => (
              <Card key={stat.title}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <stat.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                      <p className="text-sm text-muted-foreground">{stat.title}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3">{stat.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Active Delivery */}
          {activeDelivery && (
            <Card className="mb-8 border-primary/50 bg-primary/5">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground animate-pulse">
                      <Truck className="h-4 w-4" />
                    </div>
                    Livraison en cours
                  </CardTitle>
                  <Badge className="bg-primary text-primary-foreground">
                    Active
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Delivery Info */}
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Commande</p>
                      <p className="font-semibold text-foreground">
                        {activeDelivery.order.orderNumber}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Client</p>
                      <p className="font-semibold text-foreground">
                        {activeDelivery.order.client.name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {activeDelivery.order.client.phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Adresse de livraison</p>
                      <div className="flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-primary mt-0.5" />
                        <div>
                          <p className="font-medium text-foreground">
                            {activeDelivery.order.deliveryAddress.street}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {activeDelivery.order.deliveryAddress.city}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total commande</p>
                      <p className="text-xl font-bold text-primary">
                        {formatPrice(activeDelivery.order.total)}
                      </p>
                    </div>
                  </div>

                  {/* Map Placeholder */}
                  <div className="relative aspect-video md:aspect-auto md:min-h-[200px] bg-muted rounded-lg overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Navigation className="h-8 w-8" />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          Navigation GPS active
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Position en cours d&apos;envoi
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-3 mt-6">
                  <Button variant="outline" className="gap-2 bg-transparent">
                    <Phone className="h-4 w-4" />
                    Appeler le client
                  </Button>
                  <Button variant="outline" className="gap-2 bg-transparent">
                    <Navigation className="h-4 w-4" />
                    Ouvrir dans Maps
                  </Button>
                  <Button className="gap-2 ml-auto">
                    <CheckCircle2 className="h-4 w-4" />
                    Marquer comme arrive
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pending Deliveries */}
          <Card>
            <CardHeader>
              <CardTitle>Livraisons assignees</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {deliveries.filter((d) => d.status !== "en_cours").length === 0 ? (
                  <div className="text-center py-8">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground">
                      Aucune livraison en attente
                    </p>
                  </div>
                ) : (
                  deliveries.map((delivery) => (
                    <div
                      key={delivery.id}
                      className="flex items-center justify-between p-4 rounded-lg border border-border"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Package className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {delivery.order.orderNumber}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {delivery.order.client.name}
                          </p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <MapPin className="h-3 w-3" />
                            {delivery.order.deliveryAddress.city}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-semibold text-primary">
                            {formatPrice(delivery.order.total)}
                          </p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            En attente
                          </div>
                        </div>
                        <Button size="sm" className="gap-2">
                          <Play className="h-4 w-4" />
                          Demarrer
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
