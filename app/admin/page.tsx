"use client";

import { useState } from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Users,
  Store,
  Bike,
  Package,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  ShoppingCart,
} from "lucide-react";

const stats = [
  {
    title: "Utilisateurs actifs",
    value: "12,847",
    change: "+12.5%",
    trend: "up",
    icon: Users,
    color: "text-blue-600 bg-blue-100",
  },
  {
    title: "Vendeurs actifs",
    value: "1,284",
    change: "+8.2%",
    trend: "up",
    icon: Store,
    color: "text-green-600 bg-green-100",
  },
  {
    title: "Livreurs actifs",
    value: "456",
    change: "+15.3%",
    trend: "up",
    icon: Bike,
    color: "text-orange-600 bg-orange-100",
  },
  {
    title: "Commandes du jour",
    value: "2,847",
    change: "-3.2%",
    trend: "down",
    icon: Package,
    color: "text-purple-600 bg-purple-100",
  },
];

const revenueStats = [
  {
    title: "Chiffre d'affaires (jour)",
    value: "2,450,000 FCFA",
    change: "+18.5%",
    trend: "up",
  },
  {
    title: "Chiffre d'affaires (semaine)",
    value: "15,780,000 FCFA",
    change: "+12.3%",
    trend: "up",
  },
  {
    title: "Chiffre d'affaires (mois)",
    value: "67,890,000 FCFA",
    change: "+22.1%",
    trend: "up",
  },
  {
    title: "Commission totale",
    value: "6,789,000 FCFA",
    change: "+19.8%",
    trend: "up",
  },
];

const pendingValidations = [
  {
    id: 1,
    type: "vendeur",
    name: "Boutique Mode Plus",
    email: "modeplus@email.com",
    date: "Il y a 2h",
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 2,
    type: "livreur",
    name: "Jean Kouadio",
    email: "jean.k@email.com",
    date: "Il y a 3h",
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 3,
    type: "vendeur",
    name: "Tech Store CI",
    email: "techstore@email.com",
    date: "Il y a 5h",
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 4,
    type: "livreur",
    name: "Amara Diallo",
    email: "amara.d@email.com",
    date: "Il y a 6h",
    avatar: "/placeholder.svg?height=40&width=40",
  },
];

const recentOrders = [
  {
    id: "CMD-2024-001",
    client: "Marie Dupont",
    vendeur: "Boutique Elegance",
    montant: "45,000 FCFA",
    statut: "en_livraison",
    date: "Il y a 15 min",
  },
  {
    id: "CMD-2024-002",
    client: "Paul Martin",
    vendeur: "Tech Store",
    montant: "125,000 FCFA",
    statut: "en_preparation",
    date: "Il y a 30 min",
  },
  {
    id: "CMD-2024-003",
    client: "Sophie Bernard",
    vendeur: "Fashion Hub",
    montant: "32,500 FCFA",
    statut: "livree",
    date: "Il y a 45 min",
  },
  {
    id: "CMD-2024-004",
    client: "Luc Diallo",
    vendeur: "Home Decor",
    montant: "78,000 FCFA",
    statut: "en_attente",
    date: "Il y a 1h",
  },
];

const alerts = [
  {
    id: 1,
    type: "warning",
    message: "5 commandes en attente de validation depuis plus de 24h",
    time: "Il y a 1h",
  },
  {
    id: 2,
    type: "error",
    message: "Livreur ID-456 signale un probleme de livraison",
    time: "Il y a 2h",
  },
  {
    id: 3,
    type: "info",
    message: "Nouveau pic de commandes detecte dans la zone Cocody",
    time: "Il y a 3h",
  },
];

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  en_attente: { label: "En attente", variant: "secondary" },
  en_preparation: { label: "En preparation", variant: "outline" },
  en_livraison: { label: "En livraison", variant: "default" },
  livree: { label: "Livree", variant: "default" },
};

export default function AdminDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        userRole="admin"
        userName="Admin"
        businessName="RapidLiv"
      />

      <main
        className={`transition-all duration-300 ${sidebarOpen ? "lg:ml-64" : "lg:ml-20"}`}
      >
        <div className="p-4 lg:p-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
              Tableau de bord Administration
            </h1>
            <p className="mt-1 text-muted-foreground">
              Vue d'ensemble de la plateforme RapidLiv
            </p>
          </div>

          {/* Stats principales */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.title}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}
                    >
                      <stat.icon className="h-6 w-6" />
                    </div>
                    <div
                      className={`flex items-center gap-1 text-sm font-medium ${stat.trend === "up" ? "text-green-600" : "text-red-600"}`}
                    >
                      {stat.change}
                      {stat.trend === "up" ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4" />
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Revenue Stats */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {revenueStats.map((stat) => (
              <Card key={stat.title} className="bg-primary/5 border-primary/20">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <DollarSign className="h-5 w-5 text-primary" />
                    <div
                      className={`flex items-center gap-1 text-sm font-medium ${stat.trend === "up" ? "text-green-600" : "text-red-600"}`}
                    >
                      {stat.change}
                      <TrendingUp className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-xl font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Validations en attente */}
            <Card className="lg:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Validations en attente</CardTitle>
                <Badge variant="destructive">{pendingValidations.length}</Badge>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {pendingValidations.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={item.avatar || "/placeholder.svg"} alt={item.name} />
                          <AvatarFallback>
                            {item.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-foreground">
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Badge
                              variant="outline"
                              className="text-xs capitalize"
                            >
                              {item.type}
                            </Badge>
                            <span>{item.date}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="h-8 w-8 p-0 bg-transparent">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <Button variant="outline" className="mt-4 w-full bg-transparent">
                  Voir toutes les demandes
                </Button>
              </CardContent>
            </Card>

            {/* Commandes recentes */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Commandes recentes</CardTitle>
                <Button variant="outline" size="sm">
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Voir tout
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between rounded-lg border p-4"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <Package className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {order.id}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {order.client} - {order.vendeur}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-foreground">
                          {order.montant}
                        </p>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={statusLabels[order.statut]?.variant || "secondary"}
                            className={
                              order.statut === "livree"
                                ? "bg-green-100 text-green-700"
                                : order.statut === "en_livraison"
                                  ? "bg-blue-100 text-blue-700"
                                  : ""
                            }
                          >
                            {statusLabels[order.statut]?.label || order.statut}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {order.date}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Alertes et Statistiques */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Alertes */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  Alertes systeme
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={`flex items-start gap-3 rounded-lg p-3 ${
                        alert.type === "warning"
                          ? "bg-yellow-50 border border-yellow-200"
                          : alert.type === "error"
                            ? "bg-red-50 border border-red-200"
                            : "bg-blue-50 border border-blue-200"
                      }`}
                    >
                      <div
                        className={`mt-0.5 h-2 w-2 rounded-full ${
                          alert.type === "warning"
                            ? "bg-yellow-500"
                            : alert.type === "error"
                              ? "bg-red-500"
                              : "bg-blue-500"
                        }`}
                      />
                      <div className="flex-1">
                        <p
                          className={`text-sm font-medium ${
                            alert.type === "warning"
                              ? "text-yellow-800"
                              : alert.type === "error"
                                ? "text-red-800"
                                : "text-blue-800"
                          }`}
                        >
                          {alert.message}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {alert.time}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  Performances du jour
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Taux de livraison reussie
                    </span>
                    <span className="font-semibold text-green-600">96.8%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-green-500"
                      style={{ width: "96.8%" }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Temps moyen de livraison
                    </span>
                    <span className="font-semibold text-foreground">
                      42 min
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-blue-500"
                      style={{ width: "75%" }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Satisfaction client
                    </span>
                    <span className="font-semibold text-primary">4.7/5</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: "94%" }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Commandes annulees
                    </span>
                    <span className="font-semibold text-red-600">2.1%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-red-500"
                      style={{ width: "2.1%" }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
