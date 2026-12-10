"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { ShieldAlert } from "lucide-react"
import { toast } from "sonner"
import { ChatCenter } from "@/components/chat/chat-center"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { useAuth } from "@/components/providers/auth-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api } from "@/lib/api"
import { adminCan } from "@/lib/admin-permissions"
import { formatDateTime } from "@/lib/labels"

interface Reported { id: number; shop: string | null; client: string | null; reportReason: string | null; reportedAt: string | null }

/** Discussions de l'équipe admin, et modération des discussions client ↔ boutique signalées. */
export default function AdminDiscussionsPage() {
  const { user } = useAuth()
  const moderator = user ? adminCan(user, "messages.manage") : false
  const [reported, setReported] = useState<Reported[]>([])

  const load = () => { if (moderator) api.get<{ data: Reported[] }>("/admin/chat/reported").then((r) => setReported(r.data)).catch(() => null) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [moderator])

  async function resolve(id: number) {
    await api.post(`/admin/chat/conversations/${id}/resolve`)
    toast.success("Signalement classé.")
    load()
  }

  return (
    <DashboardShell role="admin" title="Discussions" description="Salon de l’équipe, messages directs entre admins et discussions signalées">
      {reported.length > 0 && (
        <Card className="mb-4 border-destructive/40">
          <CardContent className="space-y-2 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-destructive"><ShieldAlert className="h-4 w-4" />Discussions signalées ({reported.length})</p>
            {reported.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 p-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{r.shop} ↔ {r.client}</p>
                  <p className="text-xs text-muted-foreground">{r.reportReason} · {r.reportedAt && formatDateTime(r.reportedAt)}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="bg-transparent" asChild><Link href={`/admin/discussions?c=${r.id}`}>Lire</Link></Button>
                  <Button size="sm" variant="ghost" onClick={() => resolve(r.id)}>Classer</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <Suspense>
        <ChatCenter allowDirect emptyHint="Le salon de l’équipe apparaît ici." />
      </Suspense>
    </DashboardShell>
  )
}
