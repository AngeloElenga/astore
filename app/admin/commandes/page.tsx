"use client";

import React from "react"

import { useState } from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  MoreVertical,
  Eye,
  Package,
  Filter,
  MapPin,
  Phone,
  Clock,
  TrendingUp,
  CheckCircle,
  XCircle,
  Truck,
} from "lucide-react";

const orders = [
  {
    id: "CMD-2024-001",
    client: {
      nom: "Marie Dupont",
      telephone: "+225 07 12 34 56 78",
      adresse: "Cocody Riviera 3, Rue des Jardins",
    },
    vendeur: {
      nom: "Boutique Elegance",
      telephone: "+225 05 98 76 54 32",
    },
    livreur: {
      nom: "Amara Diallo",
      telephone: "+225 05 55 66 77 88",
    },
    produits: [
      { nom: "Robe de soiree", quantite: 1, prix: 35000 },
      { nom: "Sac a main", quantite: 1, prix: 10000 },
    ],
    total: 45000,
    fraisLivraison: 2500,
    commission: 4500,
    statut: "en_livraison",
    modePaiement: "especes",
    dateCommande: "2024-01-25 14:30",
    dateLivraison: null,
  },
  {
    id: "CMD-2024-002",
    client: {
      nom: "Paul Martin",
      telephone: "+225 01 23 45 67 89",
      adresse: "Plateau, Avenue Chardy",
    },
    vendeur: {
      nom: "Tech Store CI",
      telephone: "+225 07 11 22 33 44",
    },
    livreur: null,
    produits: [
      { nom: "Ecouteurs Bluetooth", quantite: 2, prix: 45000 },
      { nom: "Coque iPhone", quantite: 1, prix: 5000 },
    ],
    total: 95000,
    fraisLivraison: 3000,
    commission: 9500,
    statut: "en_preparation",
    modePaiement: "mobile_money",
    dateCommande: "2024-01-25 15:00",
    dateLivraison: null,
  },
  {
    id: "CMD-2024-003",
    client: {
      nom: "Sophie Bernard",
      telephone: "+225 01 99 88 77 66",
      adresse: "Yopougon Selmer",
    },
    vendeur: {
      nom: "Fashion Hub",
      telephone: "+225 07 33 44 55 66",
    },
    livreur: {
      nom: "Jean Kouadio",
      telephone: "+225 01 23 45 67 89",
    },
    produits: [{ nom: "Ensemble tailleur", quantite: 1, prix: 32500 }],
    total: 32500,
    fraisLivraison: 2000,
    commission: 3250,
    statut: "livree",
    modePaiement: "especes",
    dateCommande: "2024-01-25 10:00",
    dateLivraison: "2024-01-25 11:45",
  },
  {
    id: "CMD-2024-004",
    client: {
      nom: "Luc Diallo",
      telephone: "+225 05 11 22 33 44",
      adresse: "Marcory Zone 4",
    },
    vendeur: {
      nom: "Home Decor",
      telephone: "+225 01 55 66 77 88",
    },
    livreur: null,
    produits: [
      { nom: "Lampe design", quantite: 2, prix: 25000 },
      { nom: "Coussin decoratif", quantite: 4, prix: 7000 },
    ],
    total: 78000,
    fraisLivraison: 3500,
    commission: 7800,
    statut: "en_attente",
    modePaiement: "carte",
    dateCommande: "2024-01-25 16:30",
    dateLivraison: null,
  },
  {
    id: "CMD-2024-005",
    client: {
      nom: "Fatou Kone",
      telephone: "+225 07 22 33 44 55",
      adresse: "Adjame 220 Logements",
    },
    vendeur: {
      nom: "Boutique Elegance",
      telephone: "+225 05 98 76 54 32",
    },
    livreur: {
      nom: "Amara Diallo",
      telephone: "+225 05 55 66 77 88",
    },
    produits: [{ nom: "Parfum de luxe", quantite: 1, prix: 55000 }],
    total: 55000,
    fraisLivraison: 2500,
    commission: 5500,
    statut: "annulee",
    modePaiement: "mobile_money",
    dateCommande: "2024-01-25 09:00",
    dateLivraison: null,
  },
];

const statusConfig: Record<
  string,
  { label: string; color: string; icon: React.ReactNode }
> = {
  en_attente: {
    label: "En attente",
    color: "bg-yellow-100 text-yellow-700",
    icon: <Clock className="h-3 w-3" />,
  },
  en_preparation: {
    label: "En preparation",
    color: "bg-blue-100 text-blue-700",
    icon: <Package className="h-3 w-3" />,
  },
  en_livraison: {
    label: "En livraison",
    color: "bg-purple-100 text-purple-700",
    icon: <Truck className="h-3 w-3" />,
  },
  livree: {
    label: "Livree",
    color: "bg-green-100 text-green-700",
    icon: <CheckCircle className="h-3 w-3" />,
  },
  annulee: {
    label: "Annulee",
    color: "bg-red-100 text-red-700",
    icon: <XCircle className="h-3 w-3" />,
  },
};

const paymentLabels: Record<string, string> = {
  especes: "Especes",
  mobile_money: "Mobile Money",
  carte: "Carte bancaire",
};

export default function AdminOrdersPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("tous");
  const [selectedOrder, setSelectedOrder] = useState<(typeof orders)[0] | null>(
    null
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.client.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.vendeur.nom.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "tous" || order.statut === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = [
    {
      title: "Commandes totales",
      value: orders.length,
      icon: Package,
      color: "text-blue-600 bg-blue-100",
    },
    {
      title: "En cours",
      value: orders.filter(
        (o) => o.statut === "en_preparation" || o.statut === "en_livraison"
      ).length,
      icon: Truck,
      color: "text-purple-600 bg-purple-100",
    },
    {
      title: "Livrees",
      value: orders.filter((o) => o.statut === "livree").length,
      icon: CheckCircle,
      color: "text-green-600 bg-green-100",
    },
    {
      title: "Chiffre d'affaires",
      value: `${orders.filter((o) => o.statut === "livree").reduce((acc, o) => acc + o.total, 0).toLocaleString()} FCFA`,
      icon: TrendingUp,
      color: "text-primary bg-primary/10",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        role="admin"
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <main
        className={`transition-all duration-300 ${sidebarOpen ? "lg:ml-64" : "lg:ml-20"}`}
      >
        <div className="p-4 lg:p-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
              Gestion des commandes
            </h1>
            <p className="mt-1 text-muted-foreground">
              Suivez et gerez toutes les commandes de la plateforme
            </p>
          </div>

          {/* Stats */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.title}>
                <CardContent className="flex items-center gap-4 p-6">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}
                  >
                    <stat.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xl font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1 lg:max-w-md">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher par ID, client ou vendeur..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-48">
                    <Filter className="mr-2 h-4 w-4" />
                    <SelectValue placeholder="Statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tous">Tous les statuts</SelectItem>
                    <SelectItem value="en_attente">En attente</SelectItem>
                    <SelectItem value="en_preparation">En preparation</SelectItem>
                    <SelectItem value="en_livraison">En livraison</SelectItem>
                    <SelectItem value="livree">Livree</SelectItem>
                    <SelectItem value="annulee">Annulee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Orders Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                Liste des commandes ({filteredOrders.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID Commande</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Vendeur</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Commission</TableHead>
                      <TableHead>Paiement</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium text-primary">
                          {order.id}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-foreground">
                              {order.client.nom}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {order.dateCommande}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {order.vendeur.nom}
                        </TableCell>
                        <TableCell className="font-semibold">
                          {order.total.toLocaleString()} FCFA
                        </TableCell>
                        <TableCell className="text-green-600 font-medium">
                          {order.commission.toLocaleString()} FCFA
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {paymentLabels[order.modePaiement]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`${statusConfig[order.statut].color} flex w-fit items-center gap-1`}
                          >
                            {statusConfig[order.statut].icon}
                            {statusConfig[order.statut].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setDialogOpen(true);
                                }}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                Voir details
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Order Details Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Details de la commande</DialogTitle>
            <DialogDescription>
              {selectedOrder?.id} - {selectedOrder?.dateCommande}
            </DialogDescription>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-6">
              {/* Status */}
              <div className="flex items-center justify-between">
                <Badge
                  className={`${statusConfig[selectedOrder.statut].color} flex items-center gap-1 px-3 py-1`}
                >
                  {statusConfig[selectedOrder.statut].icon}
                  {statusConfig[selectedOrder.statut].label}
                </Badge>
                <Badge variant="outline">
                  {paymentLabels[selectedOrder.modePaiement]}
                </Badge>
              </div>

              {/* Client Info */}
              <div className="rounded-lg border p-4">
                <h4 className="mb-3 font-semibold text-foreground">Client</h4>
                <div className="space-y-2 text-sm">
                  <p className="font-medium">{selectedOrder.client.nom}</p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    {selectedOrder.client.telephone}
                  </p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    {selectedOrder.client.adresse}
                  </p>
                </div>
              </div>

              {/* Vendor & Driver */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <h4 className="mb-3 font-semibold text-foreground">Vendeur</h4>
                  <p className="font-medium">{selectedOrder.vendeur.nom}</p>
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    {selectedOrder.vendeur.telephone}
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h4 className="mb-3 font-semibold text-foreground">Livreur</h4>
                  {selectedOrder.livreur ? (
                    <>
                      <p className="font-medium">{selectedOrder.livreur.nom}</p>
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Phone className="h-4 w-4" />
                        {selectedOrder.livreur.telephone}
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">Non assigne</p>
                  )}
                </div>
              </div>

              {/* Products */}
              <div className="rounded-lg border p-4">
                <h4 className="mb-3 font-semibold text-foreground">Produits</h4>
                <div className="space-y-2">
                  {selectedOrder.produits.map((produit, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>
                        {produit.nom} x{produit.quantite}
                      </span>
                      <span className="font-medium">
                        {produit.prix.toLocaleString()} FCFA
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="rounded-lg bg-muted p-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Sous-total</span>
                    <span>{selectedOrder.total.toLocaleString()} FCFA</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Frais de livraison</span>
                    <span>
                      {selectedOrder.fraisLivraison.toLocaleString()} FCFA
                    </span>
                  </div>
                  <div className="flex justify-between border-t pt-2 font-semibold">
                    <span>Total</span>
                    <span>
                      {(
                        selectedOrder.total + selectedOrder.fraisLivraison
                      ).toLocaleString()}{" "}
                      FCFA
                    </span>
                  </div>
                  <div className="flex justify-between text-green-600">
                    <span>Commission plateforme</span>
                    <span>{selectedOrder.commission.toLocaleString()} FCFA</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
