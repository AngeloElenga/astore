"use client"

import { liveInterval } from "@/lib/data-saver"
import { Suspense, useCallback, useEffect, useState } from "react"
import { useLive } from "@/lib/live"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Eye, Loader2, Package, Search, Truck, X, XCircle } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { RefuseOrderDialog } from "@/components/vendor/refuse-order-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, ApiError, query } from "@/lib/api"
import type { Order, OrderStatus, Paginated, VendorStats } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, formatDateTime } from "@/lib/labels"

const STATUS_ICON: Record<OrderStatus, typeof Clock> = {
  en_attente: Clock, acceptee: CheckCircle2, en_preparation: Package, prete: Package,
  en_livraison: Truck, livree: CheckCircle2, annulee: XCircle,
}

function OrdersContent() {
  const searchParams = useSearchParams()
  const [status, setStatus] = useState(searchParams.get("status") ?? "all")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<Order> | null>(null)
  const [counts, setCounts] = useState<VendorStats["orders"]["byStatus"] | null>(null)
  const [refusing, setRefusing] = useState<Order | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(() => {
    api.get<Paginated<Order>>(`/vendor/orders${query({ status: status === "all" ? undefined : status, search: term || undefined, page })}`)
      .then(setResult).catch(() => setResult(null))
    api.get<VendorStats>("/vendor/stats").then((s) => setCounts(s.orders.byStatus)).catch(() => null)
  }, [status, term, page])

  useEffect(() => {
    load()
    const timer = setInterval(load, liveInterval(30000))
    return () => clearInterval(timer)
  }, [load])

  // Nouvelle commande ou changement : la liste se met à jour tout de suite
  useLive(['astore:notification', 'astore:order'], () => load())

  async function accept(order: Order) {
    setBusyId(order.id)
    try {
      await api.post(`/vendor/orders/${order.id}/accept`)
      toast.success(`Commande ${order.orderNumber} acceptée. Préparez-la.`)
      load()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.")
    } finally {
      setBusyId(null)
    }
  }

  const orders = result?.data ?? []
  const tiles = [
    { key: "en_attente", label: "À accepter", icon: Clock, tone: "bg-yellow-500/10 text-yellow-600" },
    { key: "en_preparation", label: "En préparation", icon: Package, tone: "bg-blue-500/10 text-blue-600" },
    { key: "en_livraison", label: "En livraison", icon: Truck, tone: "bg-primary/10 text-primary" },
    { key: "livree", label: "Livrées", icon: CheckCircle2, tone: "bg-green-500/10 text-green-600" },
  ] as const

  return (
    <DashboardShell role="vendeur" title="Commandes" description="Acceptez, préparez et remettez les colis aux livreurs">
      {/* Chiffres (cliquables : filtrent la liste) */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {tiles.map((tile) => (
          <button key={tile.key} type="button" onClick={() => { setStatus(tile.key); setPage(1) }} className="text-left">
            <Card className={status === tile.key ? "ring-2 ring-primary" : ""}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tile.tone}`}><tile.icon className="h-5 w-5" /></div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{counts?.[tile.key] ?? "—"}</p>
                    <p className="text-sm text-muted-foreground">{tile.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {/* Filtres */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" placeholder="Numéro de commande..." className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
              <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((key) => <SelectItem key={key} value={key}>{ORDER_STATUS[key]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {!result && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      {result && orders.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted"><Package className="h-10 w-10 text-muted-foreground" /></div>
            <h2 className="text-xl font-semibold text-foreground">Aucune commande</h2>
            <p className="mt-2 text-muted-foreground">{status === "all" && !term ? "Vos commandes apparaîtront ici." : "Modifiez vos filtres."}</p>
          </CardContent>
        </Card>
      )}

      {orders.length > 0 && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Commande</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Articles</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-[140px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const Icon = STATUS_ICON[order.status]
                  const count = (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
                  return (
                    <TableRow key={order.id} className={order.status === "en_attente" ? "bg-yellow-50/50" : ""}>
                      <TableCell className="font-medium">{order.orderNumber}</TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">{order.client?.name ?? "Client"}</p>
                        <p className="text-sm text-muted-foreground">{order.deliveryAddress.district ?? order.deliveryAddress.city}</p>
                      </TableCell>
                      <TableCell>{count} article{count > 1 ? "s" : ""}</TableCell>
                      <TableCell className="whitespace-nowrap font-medium text-primary">{formatMoney(order.subtotal, order.currency)}</TableCell>
                      <TableCell>
                        <Badge variant={order.status === "annulee" ? "destructive" : order.status === "en_attente" ? "secondary" : "default"}>
                          <Icon className="mr-1 h-3 w-3" />{ORDER_STATUS[order.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(order.createdAt)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" asChild aria-label="Voir le détail">
                            <Link href={`/vendeur/commandes/${order.id}`}><Eye className="h-4 w-4" /></Link>
                          </Button>
                          {order.status === "en_attente" && (
                            <>
                              <Button variant="ghost" size="icon" aria-label="Accepter" disabled={busyId === order.id}
                                className="text-green-600 hover:bg-green-50 hover:text-green-700" onClick={() => accept(order)}>
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" aria-label="Refuser"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setRefusing(order)}>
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
      )}

      {result && result.meta.last_page > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4">
          <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" />Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page}</span>
          <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}>Suivant<ChevronRight className="h-4 w-4" /></Button>
        </nav>
      )}

      <RefuseOrderDialog order={refusing} onClose={() => setRefusing(null)} onDone={() => { setRefusing(null); load() }} />
    </DashboardShell>
  )
}

export default function VendorOrdersPage() {
  return <Suspense fallback={null}><OrdersContent /></Suspense>
}