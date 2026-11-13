"use client"

import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { vendorStats, orders, products } from "@/lib/mock-data"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Package,
  ShoppingCart,
  TrendingUp,
  DollarSign,
  Clock,
  CheckCircle2,
  Truck,
  ArrowRight,
  Plus,
} from "lucide-react"
import Link from "next/link"

export default function VendorDashboard() {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date)
  }

  const recentOrders = orders.slice(0, 5)
  const vendorProducts = products.slice(0, 4)

  const stats = [
    {
      title: "Commandes du jour",
      value: vendorStats.todayOrders,
      icon: ShoppingCart,
      change: "+12%",
      changeType: "positive" as const,
    },
    {
      title: "En attente",
      value: vendorStats.pendingOrders,
      icon: Clock,
      change: null,
      changeType: "neutral" as const,
    },
    {
      title: "Livraisons actives",
      value: vendorStats.activeDeliveries,
      icon: Truck,
      change: null,
      changeType: "neutral" as const,
    },
    {
      title: "Revenus du mois",
      value: formatPrice(vendorStats.totalRevenue),
      icon: DollarSign,
      change: "+8.2%",
      changeType: "positive" as const,
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar 
        userRole="vendeur" 
        userName="Tech Store" 
        businessName="Tech Store CI"
      />
      
      <main className="lg:pl-64 min-h-screen">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Tableau de bord</h1>
              <p className="text-muted-foreground mt-1">
                Bienvenue, Tech Store CI
              </p>
            </div>
            <Link href="/vendeur/produits/nouveau">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Ajouter un produit
              </Button>
            </Link>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {stats.map((stat) => (
              <Card key={stat.title}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <stat.icon className="h-6 w-6" />
                    </div>
                    {stat.change && (
                      <Badge
                        variant={stat.changeType === "positive" ? "default" : "secondary"}
                        className="text-xs"
                      >
                        <TrendingUp className="h-3 w-3 mr-1" />
                        {stat.change}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Orders */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Commandes recentes</CardTitle>
                <Link href="/vendeur/commandes">
                  <Button variant="ghost" size="sm" className="gap-1">
                    Voir tout
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Package className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {order.orderNumber}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {formatDate(order.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-primary">
                          {formatPrice(order.total)}
                        </p>
                        <Badge
                          variant={
                            order.status === "en_attente"
                              ? "secondary"
                              : order.status === "en_livraison"
                              ? "default"
                              : "outline"
                          }
                          className="text-xs mt-1"
                        >
                          {order.status === "en_attente" && (
                            <Clock className="h-3 w-3 mr-1" />
                          )}
                          {order.status === "en_livraison" && (
                            <Truck className="h-3 w-3 mr-1" />
                          )}
                          {order.status === "livree" && (
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                          )}
                          {order.status.replace("_", " ")}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Products Summary */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Mes produits</CardTitle>
                <Link href="/vendeur/produits">
                  <Button variant="ghost" size="sm" className="gap-1">
                    Voir tout
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {vendorProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-lg bg-muted overflow-hidden">
                          <img
                            src={product.images[0] || "/placeholder.svg"}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-medium text-foreground line-clamp-1">
                            {product.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Stock: {product.stock}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-primary">
                          {formatPrice(product.price)}
                        </p>
                        <Badge
                          variant={product.isActive ? "default" : "secondary"}
                          className="text-xs mt-1"
                        >
                          {product.isActive ? "Actif" : "Inactif"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
