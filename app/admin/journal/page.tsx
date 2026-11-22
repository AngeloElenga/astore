"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronUp, Loader2, Search } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

interface Entry {
  id: number
  area: "admin" | "vendor"
  action: string
  label: string
  subjectType: string | null
  subjectId: number | null
  payload: Record<string, unknown> | null
  changes: Record<string, { before: unknown; after: unknown }> | null
  ip: string | null
  user: { id: number; name: string; title: string | null } | null
  createdAt: string
}

type Page = { data: Entry[]; meta: { currentPage: number; lastPage: number; total: number } }

const SUBJECT: Record<string, { label: string; href?: (id: number) => string }> = {
  Order: { label: "Commande", href: (id) => `/admin/commandes/${id}` },
  User: { label: "Compte", href: (id) => `/admin/utilisateurs/${id}` },
  Product: { label: "Produit", href: (id) => `/produits/${id}` },
  Category: { label: "Catégorie" },
  Claim: { label: "Réclamation" },
  Payout: { label: "Retrait" },
  Payment: { label: "Paiement" },
  PromoCode: { label: "Code promo" },
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v))

/** Journal d'audit : chaque modification faite par l'équipe (et, plus tard, par les employés des vendeurs). */
export default function AuditPage() {
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Page | null>(null)
  const [open, setOpen] = useState<number | null>(null)

  const load = useCallback(() => {
    setResult(null)
    const params = new URLSearchParams({ page: String(page) })
    if (query) params.set("search", query)
    if (from) params.set("from", from)
    if (to) params.set("to", to)
    api.get<Page>(`/admin/audit?${params}`).then(setResult).catch(() => setResult({ data: [], meta: { currentPage: 1, lastPage: 1, total: 0 } }))
  }, [page, query, from, to])

  useEffect(() => { load() }, [load])

  return (
    <DashboardShell role="admin" title="Journal d'audit" description="Qui a fait quoi, quand — les consultations ne sont pas enregistrées, seulement les modifications">
      <form className="mb-6 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }}>
        <div className="min-w-56 flex-1">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une action (remboursement, paramètres…)" />
        </div>
        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className="w-40" aria-label="Du" />
        <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} className="w-40" aria-label="Au" />
        <Button type="submit" variant="outline" className="gap-2 bg-transparent"><Search className="h-4 w-4" />Chercher</Button>
      </form>

      {result === null && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}
      {result?.data.length === 0 && <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Aucune action enregistrée.</p>}

      <div className="space-y-2">
        {result?.data.map((e) => {
          const subject = e.subjectType ? SUBJECT[e.subjectType] : undefined
          const expanded = open === e.id
          const hasDetails = (e.changes && Object.keys(e.changes).length > 0) || (e.payload && Object.keys(e.payload).length > 0)
          return (
            <Card key={e.id}>
              <CardContent className="p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {e.label}
                      {e.area === "vendor" && <Badge variant="outline" className="ml-2">Boutique</Badge>}
                    </p>
                    <p className="text-muted-foreground">
                      {e.user ? <>{e.user.name}{e.user.title ? ` (${e.user.title})` : ""}</> : "Système"}
                      {subject && e.subjectId && (
                        <> · {subject.href ? <Link href={subject.href(e.subjectId)} className="text-primary hover:underline">{subject.label} #{e.subjectId}</Link> : `${subject.label} #${e.subjectId}`}</>
                      )}
                    </p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <p>{formatDateTime(e.createdAt)}</p>
                    {e.ip && <p>{e.ip}</p>}
                  </div>
                </div>

                {hasDetails && (
                  <button type="button" className="mt-2 flex items-center gap-1 text-xs font-medium text-primary" onClick={() => setOpen(expanded ? null : e.id)}>
                    {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}Détails
                  </button>
                )}
                {expanded && (
                  <div className="mt-2 space-y-2 rounded-md bg-muted/50 p-3 text-xs">
                    {e.changes && Object.keys(e.changes).length > 0 && (
                      <table className="w-full">
                        <thead><tr className="text-left text-muted-foreground"><th className="pb-1 font-medium">Champ</th><th className="pb-1 font-medium">Avant</th><th className="pb-1 font-medium">Après</th></tr></thead>
                        <tbody>
                          {Object.entries(e.changes).map(([field, c]) => (
                            <tr key={field}><td className="pr-2 font-mono">{field}</td><td className="pr-2 text-destructive">{show(c.before)}</td><td className="text-success">{show(c.after)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {e.payload && Object.keys(e.payload).length > 0 && (
                      <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-muted-foreground">{JSON.stringify(e.payload, null, 2)}</pre>
                    )}
                    <p className="font-mono text-muted-foreground">{e.action}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {result && result.meta.lastPage > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" className="bg-transparent" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.currentPage} / {result.meta.lastPage} · {result.meta.total} actions</span>
          <Button size="sm" variant="outline" className="bg-transparent" disabled={page >= result.meta.lastPage} onClick={() => setPage((p) => p + 1)}>Suivant</Button>
        </div>
      )}
    </DashboardShell>
  )
}
