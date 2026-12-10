"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Ban, Bike, CheckCircle, ChevronLeft, ChevronRight, Clock, Eye, Loader2, MoreVertical, Search, Store, Users } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, ApiError, query } from "@/lib/api"
import type { AdminStats, Paginated, User } from "@/lib/api-types"
import { ROLE } from "@/lib/labels"

export function UsersContent({ pendingOnly = false }: { pendingOnly?: boolean }) {
  const searchParams = useSearchParams()
  const [role, setRole] = useState(searchParams.get("role") ?? "all")
  const [status, setStatus] = useState("all")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<User> | null>(null)
  const [stats, setStats] = useState<AdminStats | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(() => {
    api.get<Paginated<User>>(`/admin/users${query({
      role: role === "all" ? undefined : role,
      status: status === "all" ? undefined : status,
      validation: pendingOnly ? "pending" : undefined,
      search: term || undefined,
      page,
    })}`).then(setResult).catch(() => setResult(null))
  }, [role, status, term, page, pendingOnly])

  useEffect(() => { load() }, [load])
  useEffect(() => { api.get<AdminStats>("/admin/stats").then(setStats).catch(() => null) }, [])

  async function setActive(user: User, active: boolean) {
    try {
      await api.patch(`/admin/users/${user.id}`, { is_active: active })
      toast.success(active ? "Compte réactivé." : "Compte suspendu : toutes ses connexions sont fermées.")
      load()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action impossible.")
    }
  }

  const users = result?.data ?? []

  return (
    <>
      {!pendingOnly && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Clients", value: stats?.users.clients, icon: Users, color: "text-blue-600 bg-blue-100" },
            { title: "Vendeurs", value: stats?.users.vendors, icon: Store, color: "text-green-600 bg-green-100" },
            { title: "Livreurs", value: stats?.users.drivers, icon: Bike, color: "text-orange-600 bg-orange-100" },
            { title: "À valider", value: stats?.users.pendingValidation, icon: Clock, color: "text-yellow-600 bg-yellow-100", href: "/admin/validations" },
          ].map((stat) => (
            <Card key={stat.title}>
              <CardContent className="flex items-center gap-4 p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}><stat.icon className="h-6 w-6" /></div>
                <div>
                  <p className="text-2xl font-bold">{stat.value ?? "—"}</p>
                  {stat.href ? <Link href={stat.href} className="text-sm text-primary hover:underline">{stat.title}</Link> : <p className="text-sm text-muted-foreground">{stat.title}</p>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Nom ou email..." className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-3">
              <Select value={role} onValueChange={(v) => { setRole(v); setPage(1) }}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les rôles</SelectItem>
                  {!pendingOnly && <SelectItem value="client">Clients</SelectItem>}
                  <SelectItem value="vendeur">Vendeurs</SelectItem>
                  <SelectItem value="livreur">Livreurs</SelectItem>
                </SelectContent>
              </Select>
              {!pendingOnly && (
                <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les états</SelectItem>
                    <SelectItem value="active">Actifs</SelectItem>
                    <SelectItem value="inactive">Suspendus</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {!result && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      {result && users.length === 0 && (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          {pendingOnly ? <><CheckCircle className="mx-auto mb-3 h-10 w-10 text-green-600" />Aucune demande en attente.</> : "Aucun utilisateur trouvé."}
        </CardContent></Card>
      )}

      {users.length > 0 && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Utilisateur</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>Vérifications</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const partner = user.role === "vendeur" || user.role === "livreur"
                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <Link href={`/admin/utilisateurs/${user.id}`} className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            {user.avatar && <AvatarImage src={user.avatar} alt="" />}
                            <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-medium hover:text-primary">{user.vendorProfile?.businessName ?? user.name}</p>
                            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell><Badge className={ROLE[user.role].className}>{ROLE[user.role].label}</Badge></TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{user.phone ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        <span className={user.phoneVerified ? "text-green-700" : "text-muted-foreground"}>{user.phoneVerified ? "✓" : "✗"} tél.</span>{" "}
                        <span className={user.emailVerified ? "text-green-700" : "text-muted-foreground"}>{user.emailVerified ? "✓" : "✗"} email</span>
                        {user.role === "livreur" && <> <span className={user.driverProfile?.hasIdDocumentPhoto ? "text-green-700" : "text-muted-foreground"}>{user.driverProfile?.hasIdDocumentPhoto ? "✓" : "✗"} dossier</span></>}
                      </TableCell>
                      <TableCell>
                        {!user.isActive ? <Badge className="bg-red-100 text-red-700">Suspendu</Badge>
                          : partner && !user.isValidated ? <Badge className="bg-yellow-100 text-yellow-700">À valider</Badge>
                          : <Badge className="bg-green-100 text-green-700">Actif</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Actions"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild><Link href={`/admin/utilisateurs/${user.id}`}><Eye className="mr-2 h-4 w-4" />{partner && !user.isValidated ? "Examiner le dossier" : "Voir la fiche"}</Link></DropdownMenuItem>
                            {user.role !== "admin" && (user.isActive
                              ? <DropdownMenuItem className="text-destructive" onClick={() => setActive(user, false)}><Ban className="mr-2 h-4 w-4" />Suspendre</DropdownMenuItem>
                              : <DropdownMenuItem className="text-green-600" onClick={() => setActive(user, true)}><CheckCircle className="mr-2 h-4 w-4" />Réactiver</DropdownMenuItem>)}
                          </DropdownMenuContent>
                        </DropdownMenu>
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
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page} · {result.meta.total} compte(s)</span>
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </nav>
      )}
    </>
  )
}

export default function AdminUsersPage() {
  return (
    <DashboardShell role="admin" title="Utilisateurs" description="Tous les comptes de la plateforme">
      <Suspense fallback={null}><UsersContent /></Suspense>
    </DashboardShell>
  )
}