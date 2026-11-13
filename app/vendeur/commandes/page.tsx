"use client"

import { useState } from "react"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { orders } from "@/lib/mock-data"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Search,
  Clock,
  CheckCircle2,
  Truck,
  Package,
  XCircle,
  Eye,
  Check,
  X,
  MapPin,
} from "lucide-react"
import type { Order } from "@/lib/types"

const statusConfig: Record<string, { label: string; icon: typeof Clock; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  en_attente: { label: "En attente", icon: Clock, variant: "secondary" },
  acceptee: { label: "Acceptee", icon: CheckCircle2, variant: "default" },
  en_preparation: { label: "En preparation", icon: Package, variant: "default" },
  prete: { label: "Prete", icon: Package, variant: "default" },
  en_livraison: { label: "En livraison", icon: Truck, variant: "default" },
  livree: { label: "Livree", icon: CheckCircle2, variant: "default" },
  annulee: { label: "Annulee", icon: XCircle, variant: "destructive" },
}

export default function VendorOrdersPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price) + " FCFA"
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  }

  const filteredOrders = orders.filter((order) => {
    const matchesSearch = order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === "all" || order.status === statusFilter
    return matchesSearch && matchesStatus
  })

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
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Commandes</h1>
            <p className="text-muted-foreground mt-1">
              Gerez les commandes de vos clients
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-500/10 text-yellow-600">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {orders.filter((o) => o.status === "en_attente").length}
                    </p>
                    <p className="text-sm text-muted-foreground">En attente</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {orders.filter((o) => o.status === "en_preparation").length}
                    </p>
                    <p className="text-sm text-muted-foreground">En preparation</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {orders.filter((o) => o.status === "en_livraison").length}
                    </p>
                    <p className="text-sm text-muted-foreground">En livraison</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10 text-green-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {orders.filter((o) => o.status === "livree").length}
                    </p>
                    <p className="text-sm text-muted-foreground">Livrees</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Rechercher une commande..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Filtrer par statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    <SelectItem value="en_attente">En attente</SelectItem>
                    <SelectItem value="acceptee">Acceptee</SelectItem>
                    <SelectItem value="en_preparation">En preparation</SelectItem>
                    <SelectItem value="prete">Prete</SelectItem>
                    <SelectItem value="en_livraison">En livraison</SelectItem>
                    <SelectItem value="livree">Livree</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Orders Table */}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Commande</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Articles</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="w-[120px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => {
                    const status = statusConfig[order.status] || statusConfig.en_attente
                    const StatusIcon = status.icon

                    return (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">
                          {order.orderNumber}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-foreground">
                              {order.client.name}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {order.client.phone}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {order.items.length} article{order.items.length > 1 ? "s" : ""}
                        </TableCell>
                        <TableCell className="font-medium text-primary">
                          {formatPrice(order.total)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setSelectedOrder(order)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-lg">
                                <DialogHeader>
                                  <DialogTitle>
                                    Commande {selectedOrder?.orderNumber}
                                  </DialogTitle>
                                  <DialogDescription>
                                    Details de la commande
                                  </DialogDescription>
                                </DialogHeader>
                                {selectedOrder && (
                                  <div className="space-y-4">
                                    {/* Client Info */}
                                    <div>
                                      <h4 className="font-medium text-foreground mb-2">
                                        Client
                                      </h4>
                                      <p className="text-sm">
                                        {selectedOrder.client.name}
                                      </p>
                                      <p className="text-sm text-muted-foreground">
                                        {selectedOrder.client.phone}
                                      </p>
                                    </div>

                                    {/* Delivery Address */}
                                    <div>
                                      <h4 className="font-medium text-foreground mb-2">
                                        Adresse de livraison
                                      </h4>
                                      <div className="flex items-start gap-2 text-sm">
                                        <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                                        <div>
                                          <p>{selectedOrder.deliveryAddress.street}</p>
                                          <p className="text-muted-foreground">
                                            {selectedOrder.deliveryAddress.city}
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Items */}
                                    <div>
                                      <h4 className="font-medium text-foreground mb-2">
                                        Articles
                                      </h4>
                                      <div className="space-y-2">
                                        {selectedOrder.items.map((item) => (
                                          <div
                                            key={item.product.id}
                                            className="flex justify-between text-sm"
                                          >
                                            <span>
                                              {item.quantity}x {item.product.name}
                                            </span>
                                            <span className="font-medium">
                                              {formatPrice(item.total)}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Total */}
                                    <div className="pt-4 border-t border-border">
                                      <div className="flex justify-between font-semibold">
                                        <span>Total</span>
                                        <span className="text-primary">
                                          {formatPrice(selectedOrder.total)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                                <DialogFooter>
                                  {selectedOrder?.status === "en_attente" && (
                                    <>
                                      <Button variant="outline" className="gap-2 bg-transparent">
                                        <X className="h-4 w-4" />
                                        Refuser
                                      </Button>
                                      <Button className="gap-2">
                                        <Check className="h-4 w-4" />
                                        Accepter
                                      </Button>
                                    </>
                                  )}
                                  {selectedOrder?.status === "acceptee" && (
                                    <Button className="gap-2">
                                      <Package className="h-4 w-4" />
                                      Marquer en preparation
                                    </Button>
                                  )}
                                  {selectedOrder?.status === "en_preparation" && (
                                    <Button className="gap-2">
                                      <CheckCircle2 className="h-4 w-4" />
                                      Marquer comme prete
                                    </Button>
                                  )}
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>
                            {order.status === "en_attente" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {filteredOrders.length === 0 && (
            <Card className="mt-6">
              <CardContent className="py-12 text-center">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                  <Package className="h-10 w-10 text-muted-foreground" />
                </div>
                <h2 className="text-xl font-semibold text-foreground">
                  Aucune commande trouvee
                </h2>
                <p className="text-muted-foreground mt-2">
                  Modifiez vos filtres de recherche
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  )
}
