"use client"

import { useCallback, useEffect, useState } from "react"
import { History, Loader2, Trash2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { useFeature } from "@/components/providers/features-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { api, ApiError } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

interface Staff {
  id: number
  role: string
  roleLabel: string
  areas: string[]
  isActive: boolean
  user: { id: number; name: string; phone: string | null; email: string } | null
  createdAt: string
}
interface Role { value: string; label: string; description: string }
interface Activity { id: number; label: string; user: { id: number; name: string } | null; subjectType: string | null; subjectId: number | null; createdAt: string }

const message = (e: unknown, fallback: string) => (e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)

/** Le vendeur gère ses employés : chacun a son propre compte et un rôle limité. */
export default function VendorStaffPage() {
  const enabled = useFeature("vendor_staff")
  const [staff, setStaff] = useState<Staff[] | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [max, setMax] = useState(10)
  const [login, setLogin] = useState("")
  const [role, setRole] = useState("preparer")
  const [busy, setBusy] = useState(false)
  const [activity, setActivity] = useState<Activity[] | null>(null)

  const load = useCallback(() => {
    api.get<{ data: Staff[]; roles: Role[]; max: number }>("/vendor/staff")
      .then((r) => { setStaff(r.data); setRoles(r.roles); setMax(r.max) })
      .catch(() => setStaff([]))
    api.get<{ data: Activity[] }>("/vendor/staff/activity").then((r) => setActivity(r.data)).catch(() => setActivity([]))
  }, [])

  useEffect(() => { if (enabled) load() }, [enabled, load])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post("/vendor/staff", { login: login.trim(), role })
      toast.success("Employé ajouté : il doit se reconnecter pour voir l’espace boutique.")
      setLogin("")
      load()
    } catch (err) {
      toast.error(message(err, "Ajout impossible."))
    } finally {
      setBusy(false)
    }
  }

  async function update(s: Staff, body: Record<string, unknown>, ok: string) {
    try {
      await api.patch(`/vendor/staff/${s.id}`, body)
      toast.success(ok)
      load()
    } catch (err) {
      toast.error(message(err, "Action impossible."))
    }
  }

  async function remove(s: Staff) {
    if (!window.confirm(`Retirer ${s.user?.name ?? "cet employé"} de la boutique ?`)) return
    try {
      await api.delete(`/vendor/staff/${s.id}`)
      toast.success("Employé retiré.")
      load()
    } catch (err) {
      toast.error(message(err, "Action impossible."))
    }
  }

  if (!enabled) {
    return (
      <DashboardShell role="vendeur" title="Employés">
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Cette fonctionnalité n’est pas encore ouverte. Elle arrive bientôt.</p>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell role="vendeur" title="Employés" description="Faites travailler votre équipe sans partager votre mot de passe ni votre argent">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ajouter un employé</CardTitle>
              <CardDescription>Il crée d’abord un compte client sur AStore avec son propre numéro, puis vous l’ajoutez ici ({staff?.length ?? 0}/{max}).</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={add} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="staff-login">Téléphone ou email de son compte</Label>
                  <Input id="staff-login" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="0812345678" />
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {roles.map((r) => (
                    <button key={r.value} type="button" onClick={() => setRole(r.value)}
                      className={`rounded-lg border p-3 text-left text-sm transition-colors ${role === r.value ? "border-primary bg-primary/5" : "hover:bg-muted"}`}>
                      <span className={`block font-medium ${role === r.value ? "text-primary" : "text-foreground"}`}>{r.label}</span>
                      <span className="block text-xs text-muted-foreground">{r.description}</span>
                    </button>
                  ))}
                </div>
                <Button type="submit" className="gap-2" disabled={busy || !login.trim()}><UserPlus className="h-4 w-4" />{busy ? "Ajout…" : "Ajouter"}</Button>
              </form>
            </CardContent>
          </Card>

          {!staff && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}
          {staff?.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucun employé pour le moment.</p>}

          <div className="space-y-3">
            {staff?.map((s) => (
              <Card key={s.id} className={s.isActive ? "" : "opacity-60"}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{s.user?.name ?? "Compte supprimé"} {!s.isActive && <Badge variant="secondary">Désactivé</Badge>}</p>
                    <p className="text-sm text-muted-foreground">{s.user?.phone ? `+${s.user.phone}` : s.user?.email} · depuis le {formatDateTime(s.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={s.role} onChange={(e) => update(s, { role: e.target.value }, "Rôle modifié.")}
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                      {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch checked={s.isActive} onCheckedChange={(v) => update(s, { is_active: v }, v ? "Employé réactivé." : "Employé désactivé : il est déconnecté.")} />Actif
                    </label>
                    <Button size="icon" variant="ghost" aria-label="Retirer" className="hover:text-destructive" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <Card className="h-fit">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4" />Activité de la boutique</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {activity === null && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
            {activity?.length === 0 && <p className="text-muted-foreground">Rien pour le moment.</p>}
            {activity?.slice(0, 15).map((a) => (
              <div key={a.id} className="border-b pb-2 last:border-0">
                <p className="text-foreground">{a.label}{a.subjectType === "Order" && a.subjectId ? ` #${a.subjectId}` : ""}</p>
                <p className="text-xs text-muted-foreground">{a.user?.name ?? "—"} · {formatDateTime(a.createdAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
