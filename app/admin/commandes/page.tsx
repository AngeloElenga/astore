"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, Eye, Loader2, Search } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, query } from "@/lib/api"
import type { Order, OrderStatus, Paginated } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, PAYMENT_STATUS, formatDateTime } from "@/lib/labels"

const STATUS_COLOR: Record<OrderStatus, string> = {
  en_attente: "bg-yellow-100 text-yellow-700", acceptee: "bg-blue-100 text-blue-700", en_preparation: "bg-blue-100 text-blue-700",
  prete: "bg-purple-100 text-purple-700", en_livraison: "bg-purple-100 text-purple-700", livree: "bg-green-100 text-green-700", annulee: "bg-red-100 text-red-700",
}

function OrdersContent() {
  const searchParams = useSearchParams()
  const [status, setStatus] = useState(searchParams.get("status") ?? "all")
  const [currency, setCurrency] = useState("all")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<Order> | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(() => {
    api.get<Paginated<Order>>(`/admin/orders${query({
      status: status === "all" ? undefined : status,
      currency: currency === "all" ? undefined : currency,
      from: from || undefined, to: to || undefined, search: term || undefined, page,
    })}`).then(setResult).catch(() => setResult(null))
  }, [status, currency, from, to, term, page])

  useEffect(() => { load() }, [load])

  const orders = result?.data ?? []

  return (
    <>
      <Card className="mb-6">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Numéro de commande..." className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <SelectItem key={s} value={s}>{ORDER_STATUS[s]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={currency} onValueChange={(v) => { setCurrency(v); setPage(1) }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les devises</SelectItem>
              <SelectItem value="USD">USD</SelectItem>
              <SelectItem value="CDF">FC</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Input type="date" aria-label="Du" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} />
            <Input type="date" aria-label="Au" value={to} min={from} onChange={(e) => { setTo(e.target.value); setPage(1) }} />
          </div>
        </CardContent>
      </Card>

      {!result && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}
      {result && orders.length === 0 && <Card><CardContent className="py-12 text-center text-muted-foreground">Aucune commande.</CardContent></Card>}

      {orders.length > 0 && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Commande</TableHead>
                  <TableHead>Client → Boutique</TableHead>
                  <TableHead>Livreur</TableHead>
                  <TableHead>Payé par le client</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <Link href={`/admin/commandes/${order.id}`} className="font-medium text-primary hover:underline">{order.orderNumber}</Link>
                      <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                    </TableCell>
                    <TableCell className="text-sm">{order.client?.name ?? "—"} → {order.vendor?.name ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{order.driver?.name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <p className="font-semibold">{formatMoney(order.chargeAmount ?? order.total, order.paymentCurrency ?? order.currency)}</p>
                      <p className="text-xs text-muted-foreground">{PAYMENT_STATUS[order.paymentStatus]}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-green-700">{order.commissionAmount !== undefined ? formatMoney(order.commissionAmount, order.currency) : "—"}</TableCell>
                    <TableCell><Badge className={STATUS_COLOR[order.status]}>{ORDER_STATUS[order.status]}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" asChild aria-label="Voir"><Link href={`/admin/commandes/${order.id}`}><Eye className="h-4 w-4" /></Link></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {result && result.meta.last_page > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4">
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page} · {result.meta.total} commande(s)</span>
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </nav>
      )}
    </>
  )
}

export default function AdminOrdersPage() {
  return (
    <DashboardShell role="admin" title="Commandes" description="Toutes les commandes de la plateforme">
      <Suspense fallback={null}><OrdersContent /></Suspense>
    </DashboardShell>
  )
}