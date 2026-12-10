"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Check, Loader2, MapPin, Phone, Siren } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"
import { useLive } from "@/lib/live"

interface Alert {
  id: number
  kind: string
  kindLabel: string
  serious: boolean
  message: string | null
  status: "open" | "acknowledged" | "resolved"
  role: string
  user: { id: number; name: string; phone: string | null } | null
  order: { id: number; number: string; status: string } | null
  position: { latitude: number; longitude: number; at: string | null } | null
  handler: string | null
  resolutionNote: string | null
  createdAt: string
}

const ROLE: Record<string, string> = { client: "Client", vendeur: "Boutique", livreur: "Livreur" }
const STATUS = { open: { label: "Nouvelle", className: "bg-red-100 text-red-800" }, acknowledged: { label: "Prise en charge", className: "bg-amber-100 text-amber-800" }, resolved: { label: "Résolue", className: "bg-muted text-muted-foreground" } }

/** Alertes de l'équipe : SOS des livreurs et urgences sur les commandes. */
export default function AlertsPage() {
  const [tab, setTab] = useState<"active" | "resolved">("active")
  const [data, setData] = useState<{ open: number; data: Alert[] } | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})

  const load = useCallback(() => {
    api.get<{ open: number; data: Alert[] }>(`/admin/alerts?status=${tab}`).then(setData).catch(() => setData({ open: 0, data: [] }))
  }, [tab])
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])
  useLive(["astore:notification"], (n) => { if ((n as { type?: string })?.type?.startsWith("alert.")) load() })

  async function act(id: number, action: "acknowledge" | "resolve") {
    await api.post(`/admin/alerts/${id}/${action}`, action === "resolve" ? { note: notes[id] || null } : undefined)
    toast.success(action === "acknowledge" ? "Vous prenez cette alerte en charge : la personne est prévenue." : "Alerte résolue.")
    load()
  }

  return (
    <DashboardShell role="admin" title="Alertes" description="SOS des livreurs et urgences signalées par les clients et les boutiques">
      <div className="mb-4 flex gap-2">
        {(["active", "resolved"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full border px-3 py-1.5 text-sm ${tab === t ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {t === "active" ? `En cours${data?.open ? ` (${data.open} nouvelles)` : ""}` : "Résolues"}
          </button>
        ))}
      </div>
      {!data && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {data?.data.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucune alerte. 👍</p>}
      <div className="space-y-3">
        {data?.data.map((a) => (
          <Card key={a.id} className={a.status === "open" && a.serious ? "border-red-500" : ""}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className={`flex items-center gap-2 font-semibold ${a.serious ? "text-red-600" : ""}`}>{a.serious && <Siren className="h-4 w-4" />}{a.kindLabel}</p>
                  <p className="text-sm text-muted-foreground">{ROLE[a.role] ?? a.role} : {a.user?.name} · {formatDateTime(a.createdAt)}</p>
                </div>
                <Badge className={STATUS[a.status].className}>{STATUS[a.status].label}{a.handler ? ` · ${a.handler}` : ""}</Badge>
              </div>
              {a.message && <p className="rounded-md bg-muted/50 p-2 text-sm" translate="no">« {a.message} »</p>}
              <div className="flex flex-wrap gap-2">
                {a.user?.phone && <Button size="sm" variant="outline" className="gap-1 bg-transparent" asChild><a href={`tel:+${a.user.phone}`}><Phone className="h-4 w-4" />Appeler {a.user.phone}</a></Button>}
                {a.position && <Button size="sm" variant="outline" className="gap-1 bg-transparent" asChild>
                  <a href={`https://maps.google.com/?q=${a.position.latitude},${a.position.longitude}`} target="_blank" rel="noreferrer"><MapPin className="h-4 w-4" />Position{a.position.at ? ` (${formatDateTime(a.position.at)})` : ""}</a>
                </Button>}
                {a.order && <Button size="sm" variant="outline" className="bg-transparent" asChild><Link href={`/admin/commandes/${a.order.id}`}>Commande {a.order.number}</Link></Button>}
              </div>
              {a.status !== "resolved" ? (
                <div className="flex flex-wrap gap-2">
                  {a.status === "open" && <Button size="sm" className="gap-1" onClick={() => act(a.id, "acknowledge")}><Check className="h-4 w-4" />Je m’en occupe</Button>}
                  <Input className="h-9 max-w-xs" placeholder="Ce qui a été fait (facultatif)" value={notes[a.id] ?? ""} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} />
                  <Button size="sm" variant="outline" className="bg-transparent" onClick={() => act(a.id, "resolve")}>Marquer résolue</Button>
                </div>
              ) : a.resolutionNote && <p className="text-xs text-muted-foreground">Résolution : {a.resolutionNote}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardShell>
  )
}
