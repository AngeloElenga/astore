"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, Loader2, Mail, MessageCircle, Phone, RotateCcw, Search } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"
import { formatPhone } from "@/lib/public-info"

interface ContactMessage {
  id: number
  name: string
  email: string | null
  phone: string | null
  subject: string
  subjectLabel: string
  message: string
  status: "new" | "handled"
  adminNote: string | null
  handledBy: string | null
  handledAt: string | null
  userId: number | null
  userRole: string | null
  createdAt: string
}

type Page = { data: ContactMessage[]; meta: { currentPage: number; lastPage: number; total: number; newCount: number } }

export default function AdminMessagesPage() {
  const [status, setStatus] = useState("new")
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Page | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})

  const load = useCallback(() => {
    setResult(null)
    const params = new URLSearchParams({ page: String(page) })
    if (status) params.set("status", status)
    if (query) params.set("search", query)
    api.get<Page>(`/admin/contact-messages?${params}`).then(setResult).catch(() => setResult({ data: [], meta: { currentPage: 1, lastPage: 1, total: 0, newCount: 0 } }))
  }, [status, query, page])

  useEffect(() => { load() }, [load])

  async function mark(m: ContactMessage, next: "new" | "handled") {
    try {
      await api.patch(`/admin/contact-messages/${m.id}`, { status: next, adminNote: notes[m.id] ?? m.adminNote })
      toast.success(next === "handled" ? "Message marqué comme traité." : "Message remis à traiter.")
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? Object.values(e.errors).flat()[0] ?? e.message : "Action impossible.")
    }
  }

  return (
    <DashboardShell role="admin" title="Messages" description="Ce que les visiteurs envoient depuis la page Contact">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {[["new", `À traiter${result ? ` (${result.meta.newCount})` : ""}`], ["handled", "Traités"], ["", "Tous"]].map(([value, label]) => (
          <Button key={value} size="sm" variant={status === value ? "default" : "outline"} className={status === value ? "" : "bg-transparent"} onClick={() => { setStatus(value); setPage(1) }}>
            {label}
          </Button>
        ))}
        <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }}>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, email, téléphone" className="h-9 w-56" />
          <Button type="submit" size="sm" variant="outline" className="bg-transparent"><Search className="h-4 w-4" /></Button>
        </form>
      </div>

      {result === null && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}
      {result?.data.length === 0 && <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Aucun message.</p>}

      <div className="space-y-4">
        {result?.data.map((m) => {
          const wa = m.phone ? `https://wa.me/${m.phone}?text=${encodeURIComponent(`Bonjour ${m.name}, nous avons bien reçu votre message sur AStore. `)}` : null
          return (
            <Card key={m.id} className={m.status === "new" ? "border-primary/40" : ""}>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">
                      {m.name}
                      {m.userRole && <span className="ml-2 text-xs font-normal text-muted-foreground">(compte {m.userRole})</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{m.subjectLabel}</Badge>
                    <Badge className={m.status === "new" ? "" : "bg-success text-success-foreground"}>{m.status === "new" ? "À traiter" : "Traité"}</Badge>
                  </div>
                </div>

                <p className="whitespace-pre-line rounded-md bg-muted/50 p-4 text-sm text-foreground">{m.message}</p>

                <div className="flex flex-wrap gap-2">
                  {wa && <Button size="sm" variant="outline" className="gap-2 bg-transparent" asChild><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" />WhatsApp</a></Button>}
                  {m.phone && <Button size="sm" variant="outline" className="gap-2 bg-transparent" asChild><a href={`tel:+${m.phone}`}><Phone className="h-4 w-4" />{formatPhone(m.phone)}</a></Button>}
                  {m.email && <Button size="sm" variant="outline" className="gap-2 bg-transparent" asChild><a href={`mailto:${m.email}?subject=${encodeURIComponent(`Votre message à AStore — ${m.subjectLabel}`)}`}><Mail className="h-4 w-4" />{m.email}</a></Button>}
                </div>

                <div className="space-y-2">
                  <Textarea rows={2} placeholder="Note interne (ce qui a été répondu ou fait)" value={notes[m.id] ?? m.adminNote ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [m.id]: e.target.value }))} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">{m.handledAt ? `Traité par ${m.handledBy ?? "l'équipe"} le ${formatDateTime(m.handledAt)}` : ""}</p>
                    {m.status === "new"
                      ? <Button size="sm" className="gap-2" onClick={() => mark(m, "handled")}><CheckCircle2 className="h-4 w-4" />Marquer comme traité</Button>
                      : <Button size="sm" variant="outline" className="gap-2 bg-transparent" onClick={() => mark(m, "new")}><RotateCcw className="h-4 w-4" />Remettre à traiter</Button>}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {result && result.meta.lastPage > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" className="bg-transparent" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.currentPage} / {result.meta.lastPage}</span>
          <Button size="sm" variant="outline" className="bg-transparent" disabled={page >= result.meta.lastPage} onClick={() => setPage((p) => p + 1)}>Suivant</Button>
        </div>
      )}
    </DashboardShell>
  )
}
