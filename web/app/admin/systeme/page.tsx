"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

type Status = "ok" | "warn" | "fail"
interface Check { group: string; key: string; label: string; status: Status; detail: string }
interface Health { checks: Check[]; summary: Record<Status, number>; checkedAt: string }

const ICON: Record<Status, React.ReactNode> = {
  ok: <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />,
  warn: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />,
  fail: <XCircle className="h-5 w-5 shrink-0 text-destructive" />,
}

/** État de la plateforme : ce qui bloque la production (rouge) et ce qu'il faut surveiller (orange). */
export default function SystemHealthPage() {
  const [health, setHealth] = useState<Health | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    api.get<Health>("/admin/system/health").then(setHealth).catch(() => setHealth(null)).finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const groups = health ? [...new Set(health.checks.map((c) => c.group))] : []

  return (
    <DashboardShell role="admin" title="Santé du système" description="Paiements, messages, tâches automatiques, sauvegardes : tout ce qui doit tourner pour que la plateforme fonctionne">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {health && (
          <>
            <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800">{health.summary.ok} OK</span>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">{health.summary.warn} à surveiller</span>
            <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-800">{health.summary.fail} bloquant{health.summary.fail > 1 ? "s" : ""}</span>
            <span className="text-xs text-muted-foreground">Vérifié le {formatDateTime(health.checkedAt)}</span>
          </>
        )}
        <Button variant="outline" size="sm" className="ml-auto gap-2 bg-transparent" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Vérifier à nouveau
        </Button>
      </div>

      {!health && !loading && <p className="text-muted-foreground">Impossible de lire l’état du système.</p>}
      {!health && loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}

      <div className="grid gap-5 lg:grid-cols-2">
        {groups.map((group) => (
          <Card key={group}>
            <CardHeader className="pb-3"><CardTitle className="text-base">{group}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {health!.checks.filter((c) => c.group === group).map((c) => (
                <div key={c.key} className="flex items-start gap-3">
                  {ICON[c.status]}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{c.label}</p>
                    <p className="break-words text-xs text-muted-foreground">{c.detail}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardShell>
  )
}
