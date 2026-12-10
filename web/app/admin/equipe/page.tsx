"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Crown, Loader2, ShieldAlert, ShieldCheck, Trash2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { useAuth } from "@/components/providers/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { api, ApiError } from "@/lib/api"

interface Member {
  id: number
  name: string
  email: string
  phone: string | null
  isSuperAdmin: boolean
  title: string | null
  permissions: string[]
  refundLimit: number | null
  twoFactor: boolean
  isActive: boolean
}

interface TeamResponse {
  data: Member[]
  permissions: Record<string, string>
  profiles: Record<string, { title: string; permissions: string[] }>
  enabled: boolean
}

type Draft = { id?: number; login: string; title: string; permissions: string[]; refundLimit: string; isSuperAdmin: boolean }

const EMPTY: Draft = { login: "", title: "", permissions: [], refundLimit: "", isSuperAdmin: false }
const message = (e: unknown, fallback: string) => (e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)

export default function TeamPage() {
  const { user } = useAuth()
  const [team, setTeam] = useState<TeamResponse | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get<TeamResponse>("/admin/team").then(setTeam).catch(() => setTeam(null))
  }, [])

  useEffect(() => { load() }, [load])

  function edit(m: Member) {
    setDraft({ id: m.id, login: m.email, title: m.title ?? "", permissions: m.permissions, refundLimit: m.refundLimit !== null ? String(m.refundLimit) : "", isSuperAdmin: m.isSuperAdmin })
  }

  function applyProfile(key: string) {
    const p = team?.profiles[key]
    if (p && draft) setDraft({ ...draft, title: p.title, permissions: [...p.permissions] })
  }

  async function save() {
    if (!draft) return
    setBusy(true)
    const body = {
      title: draft.title.trim() || null,
      permissions: draft.permissions,
      refund_limit: draft.refundLimit.trim() === "" ? null : Number(draft.refundLimit.replace(",", ".")),
      is_super_admin: draft.isSuperAdmin,
    }
    try {
      if (draft.id) await api.patch(`/admin/team/${draft.id}`, body)
      else await api.post("/admin/team", { ...body, login: draft.login.trim() })
      toast.success(draft.id ? "Droits mis à jour." : "Ajouté à l’équipe : la personne devra activer sa double vérification à sa prochaine connexion.")
      setDraft(null)
      load()
    } catch (e) {
      toast.error(message(e, "Enregistrement impossible."))
    } finally {
      setBusy(false)
    }
  }

  async function remove(m: Member) {
    if (!window.confirm(`Retirer ${m.name} de l’équipe ? Son compte redevient un compte client.`)) return
    try {
      await api.delete(`/admin/team/${m.id}`)
      toast.success("Retiré de l’équipe.")
      load()
    } catch (e) {
      toast.error(message(e, "Action impossible."))
    }
  }

  return (
    <DashboardShell role="admin" title="Équipe" description="Qui administre AStore, et avec quels droits">
      {team && !team.enabled && (
        <p className="mb-6 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Les rôles sont <strong>éteints</strong> : pour l’instant, tous les admins ont tous les droits. Préparez les rôles ici, puis allumez « Rôles de l’équipe admin » dans <Link href="/admin/parametres" className="font-medium underline">Paramètres → Fonctionnalités</Link>.</span>
        </p>
      )}

      <div className="mb-6">
        <Button className="gap-2" onClick={() => setDraft({ ...EMPTY })}><UserPlus className="h-4 w-4" />Ajouter un membre</Button>
      </div>

      {!team && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      <div className="grid gap-4 md:grid-cols-2">
        {team?.data.map((m) => (
          <Card key={m.id}>
            <CardHeader className="pb-3">
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                {m.name}
                {m.isSuperAdmin
                  ? <Badge className="gap-1"><Crown className="h-3 w-3" />Super Admin</Badge>
                  : <Badge variant="secondary">{m.title ?? "Sous-admin"}</Badge>}
                {m.id === user?.id && <Badge variant="outline">Vous</Badge>}
              </CardTitle>
              <CardDescription>{m.email}{m.phone ? ` · +${m.phone}` : ""}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className={`flex items-center gap-1 ${m.twoFactor ? "text-success" : "text-destructive"}`}>
                {m.twoFactor ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                {m.twoFactor ? "Double vérification active" : "Double vérification pas encore activée : accès bloqué"}
              </p>
              {!m.isSuperAdmin && (
                <>
                  <p className="text-muted-foreground">
                    {m.permissions.length === 0 ? "Aucun droit" : m.permissions.map((p) => team.permissions[p] ?? p).join(" · ")}
                  </p>
                  <p className="text-muted-foreground">Plafond par opération : {m.refundLimit !== null ? `${m.refundLimit.toLocaleString("fr-FR")} $` : "aucun"}</p>
                </>
              )}
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" className="bg-transparent" onClick={() => edit(m)}>Modifier</Button>
                {m.id !== user?.id && (
                  <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={() => remove(m)}><Trash2 className="h-3 w-3" />Retirer</Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Modifier les droits" : "Ajouter un membre"}</DialogTitle>
            <DialogDescription>
              {draft?.id ? "Les changements s’appliquent immédiatement." : "La personne doit déjà avoir un compte client AStore (inscription normale), puis vous l’ajoutez ici."}
            </DialogDescription>
          </DialogHeader>
          {draft && team && (
            <div className="space-y-5">
              {!draft.id && (
                <div className="space-y-2">
                  <Label>Email ou téléphone de son compte</Label>
                  <Input value={draft.login} onChange={(e) => setDraft({ ...draft, login: e.target.value })} placeholder="nom@exemple.com ou 0812345678" />
                </div>
              )}

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div>
                  <Label>Super Admin</Label>
                  <p className="text-xs text-muted-foreground">Tous les droits, y compris gérer l’équipe. À réserver aux fondateurs.</p>
                </div>
                <Switch checked={draft.isSuperAdmin} onCheckedChange={(v) => setDraft({ ...draft, isSuperAdmin: v })} />
              </div>

              {!draft.isSuperAdmin && (
                <>
                  <div className="space-y-2">
                    <Label>Partir d’un profil</Label>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(team.profiles).map(([key, p]) => (
                        <Button key={key} type="button" size="sm" variant={draft.title === p.title ? "default" : "outline"} className={draft.title === p.title ? "" : "bg-transparent"} onClick={() => applyProfile(key)}>
                          {p.title}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Intitulé affiché</Label>
                    <Input value={draft.title} maxLength={60} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Ex. : Support client" />
                  </div>

                  <div className="space-y-2">
                    <Label>Droits</Label>
                    <div className="space-y-2 rounded-lg border p-3">
                      {Object.entries(team.permissions).map(([key, label]) => (
                        <label key={key} className="flex cursor-pointer items-start gap-2 text-sm">
                          <Checkbox
                            checked={draft.permissions.includes(key)}
                            onCheckedChange={(v) => setDraft({ ...draft, permissions: v ? [...draft.permissions, key] : draft.permissions.filter((p) => p !== key) })}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Plafond par opération d’argent (en $)</Label>
                    <Input inputMode="decimal" value={draft.refundLimit} onChange={(e) => setDraft({ ...draft, refundLimit: e.target.value })} placeholder="Vide = pas de plafond" className="max-w-48" />
                    <p className="text-xs text-muted-foreground">Remboursement, ajustement ou caution au-delà de ce montant : seul un Super Admin peut le faire.</p>
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" className="bg-transparent" onClick={() => setDraft(null)}>Annuler</Button>
            <Button onClick={save} disabled={busy || (!draft?.id && !draft?.login.trim())}>{busy ? "Enregistrement…" : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  )
}
