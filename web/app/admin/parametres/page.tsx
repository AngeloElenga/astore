"use client"

import { RichTextEditor } from "@/components/admin/rich-text-editor"
import { richTextLength } from "@/lib/rich-text"
import { useCallback, useEffect, useMemo, useState } from "react"
import { FileText, Loader2, RefreshCw, Save } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { LaravelPage } from "@/lib/api-types"
import { formatDateTime } from "@/lib/labels"
import { SETTINGS_SECTIONS, getPath, setPath } from "@/lib/settings-fields"

interface Rate { id: number; usdToCdf: number; setBy: string; createdAt: string }

export default function AdminSettingsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [saved, setSaved] = useState<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [draft, setDraft] = useState<any>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [rates, setRates] = useState<Rate[]>([])
  const [newRate, setNewRate] = useState("")

  const [legalType, setLegalType] = useState<"terms" | "privacy">("terms")
  const [legalContent, setLegalContent] = useState("")
  const [legalVersion, setLegalVersion] = useState<number | null>(null)

  const loadRates = useCallback(() => {
    api.get<LaravelPage<Rate>>("/admin/exchange-rates").then((r) => setRates(r.data)).catch(() => null)
  }, [])

  useEffect(() => {
    api.get("/admin/settings").then((s) => { setSaved(s); setDraft(s) }).catch(() => toast.error("Impossible de charger les réglages."))
    loadRates()
  }, [loadRates])

  // Document légal actuellement publié
  useEffect(() => {
    setLegalVersion(null)
    setLegalContent("")
    api.get<{ version: number; content: string; html?: string }>(`/legal/${legalType}`)
      .then((d) => { setLegalVersion(d.version); setLegalContent(d.html ?? d.content) })
      .catch(() => null)
  }, [legalType])

  const changed = useMemo(() => JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft])

  async function save() {
    setSaving(true)
    setErrors({})

    // On n'envoie que les réglages connus de l'écran
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let payload: any = {}
    for (const section of SETTINGS_SECTIONS) {
      for (const field of section.fields) payload = setPath(payload, field.path, getPath(draft, field.path))
    }

    try {
      const updated = await api.put("/admin/settings", payload)
      setSaved(updated)
      setDraft(updated)
      toast.success("Réglages enregistrés. Ils s'appliquent aux nouvelles commandes.")
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
        toast.error("Certaines valeurs sont refusées : voir les messages en rouge.")
      } else {
        toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.")
      }
    } finally {
      setSaving(false)
    }
  }

  async function saveRate(confirm = false) {
    const rate = Number(newRate.replace(/\s/g, "").replace(",", "."))
    try {
      await api.post("/admin/exchange-rates", { rate, confirm })
      toast.success("Nouveau taux enregistré.")
      setNewRate("")
      loadRates()
    } catch (error) {
      const message = error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Enregistrement impossible."
      // Écart de plus de 10 % : on demande une confirmation (protection contre une faute de frappe)
      if (!confirm && message.includes("10 %") && window.confirm(`${message.split(".")[0]}.\n\nConfirmer 1 $ = ${rate.toLocaleString("fr-FR")} FC ?`)) {
        return saveRate(true)
      }
      toast.error(message)
    }
  }

  async function marketRate() {
    try {
      const r = await api.post<Rate>("/admin/exchange-rates/refresh")
      toast.success(`Taux du marché appliqué : 1 $ = ${r.usdToCdf.toLocaleString("fr-FR")} FC`)
      loadRates()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Service de taux injoignable.")
    }
  }

  async function publishLegal() {
    if (!window.confirm("Publier cette version ? Tous les utilisateurs devront l'accepter avant leur prochaine commande.")) return
    try {
      const doc = await api.post<{ version: number }>("/admin/legal", { type: legalType, content: legalContent })
      setLegalVersion(doc.version)
      toast.success(`Version ${doc.version} publiée.`)
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Publication impossible.")
    }
  }

  if (!draft) return <DashboardShell role="admin" title="Paramètres"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  // Exemple chiffré : panier de 50 USD livré à 3 km
  const n = (path: string) => Number(getPath(draft, path) ?? 0)
  const clientFee = Math.max(50 * n("fees.client_percent") / 100, n("fees.client_minimum.USD"))
  const deliveryFee = n("delivery.base_fee.USD")
  const commission = 50 * n("fees.vendor_percent") / 100
  const deliveryShare = deliveryFee * n("fees.delivery_commission_percent") / 100
  const currentRate = rates[0]
  const rateAgeHours = currentRate ? (Date.now() - new Date(currentRate.createdAt).getTime()) / 3600000 : Infinity

  return (
    <DashboardShell
      role="admin"
      title="Paramètres"
      description="Les règles de la plateforme"
      actions={
        <div className="flex gap-2">
          {changed && <Button variant="ghost" onClick={() => setDraft(saved)}>Annuler</Button>}
          <Button className="gap-2" disabled={!changed || saving} onClick={save}><Save className="h-4 w-4" />{saving ? "Enregistrement…" : "Enregistrer"}</Button>
        </div>
      }
    >
      {/* Taux de change */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><RefreshCw className="h-5 w-5 text-primary" />Taux de change</CardTitle>
          <CardDescription>Utilisé quand un client paie dans l'autre devise que celle des produits.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <p className="text-2xl font-bold">{currentRate ? `1 $ = ${currentRate.usdToCdf.toLocaleString("fr-FR")} FC` : "Aucun taux"}</p>
            {currentRate && (
              <p className={`text-sm ${rateAgeHours > n("fx.max_age_hours") ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                {currentRate.setBy === "Automatique" ? "Relevé automatiquement" : "Saisi"} le {formatDateTime(currentRate.createdAt)}
                {rateAgeHours > n("fx.max_age_hours") && " : périmé, les paiements entre devises sont bloqués"}
              </p>
            )}
            <div className="flex gap-2">
              <Input inputMode="decimal" placeholder="Ex. : 2850" value={newRate} onChange={(e) => setNewRate(e.target.value)} />
              <Button onClick={() => saveRate()} disabled={!newRate}>Mettre à jour</Button>
            </div>
            <Button variant="outline" size="sm" className="gap-2 bg-transparent" onClick={marketRate}>
              <RefreshCw className="h-4 w-4" />Prendre le taux du marché
            </Button>
          </div>
          <div className="space-y-1 text-sm">
            {rates.slice(1, 6).map((r) => (
              <p key={r.id} className="flex justify-between text-muted-foreground"><span>{formatDateTime(r.createdAt)} · {r.setBy}</span><span>{r.usdToCdf.toLocaleString("fr-FR")} FC</span></p>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="fonctionnalites" className="space-y-6">
        <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
          {SETTINGS_SECTIONS.map((s) => (
            <TabsTrigger key={s.id} value={s.id} className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{s.title}</TabsTrigger>
          ))}
          <TabsTrigger value="legal" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><FileText className="mr-2 h-4 w-4" />Documents légaux</TabsTrigger>
        </TabsList>

        {SETTINGS_SECTIONS.map((section) => (
          <TabsContent key={section.id} value={section.id}>
            <Card>
              <CardContent className="grid gap-5 p-6 sm:grid-cols-2">
                {section.fields.map((field) => {
                  const value = getPath(draft, field.path)
                  const error = errors[field.path]
                  return (
                    <div key={field.path} className={field.type === "multi" ? "space-y-2 sm:col-span-2" : "space-y-2"}>
                      {field.type === "boolean" ? (
                        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                          <Label>{field.label}</Label>
                          <Switch checked={!!value} onCheckedChange={(v) => setDraft(setPath(draft, field.path, v))} />
                        </div>
                      ) : (
                        <>
                          <Label>{field.label}</Label>
                          {field.type === "text" ? (
                            <Textarea rows={3} value={String(value ?? "")} onChange={(e) => setDraft(setPath(draft, field.path, e.target.value))} />
                          ) : field.type === "string" ? (
                            <Input value={String(value ?? "")} onChange={(e) => setDraft(setPath(draft, field.path, e.target.value))} />
                          ) : field.type === "multi" ? (
                            <div className="flex flex-wrap gap-2" translate="no">
                              {field.options?.map((o) => {
                                const list: string[] = Array.isArray(value) ? value : []
                                const on = list.includes(o.value)
                                return (
                                  <button key={o.value} type="button" aria-pressed={on}
                                    onClick={() => setDraft(setPath(draft, field.path, on ? list.filter((x) => x !== o.value) : [...list, o.value]))}
                                    className={`rounded-full border px-3 py-1 text-xs ${on ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}>
                                    {o.label}
                                  </button>
                                )
                              })}
                            </div>
                          ) : field.type === "select" ? (
                            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={String(value ?? "")}
                              onChange={(e) => setDraft(setPath(draft, field.path, e.target.value))}>
                              {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Input type="number" step="any" min={field.signed ? undefined : 0} value={value ?? ""} className="max-w-40"
                                onChange={(e) => setDraft(setPath(draft, field.path, e.target.value === "" ? "" : Number(e.target.value)))} />
                              {field.unit && <span className="text-sm text-muted-foreground">{field.unit}</span>}
                            </div>
                          )}
                        </>
                      )}
                      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
                      {error && <p className="text-sm text-destructive">{error}</p>}
                    </div>
                  )
                })}

                {section.id === "frais" && (
                  <div className="rounded-lg bg-muted p-4 text-sm sm:col-span-2">
                    <p className="mb-2 font-medium">Exemple : panier de 50 $ livré à 3 km</p>
                    <ul className="space-y-1 text-muted-foreground">
                      <li>Le client paie : 50 $ + livraison {deliveryFee.toFixed(2)} $ + frais {clientFee.toFixed(2)} $ = <strong className="text-foreground">{(50 + deliveryFee + clientFee).toFixed(2)} $</strong></li>
                      <li>La boutique reçoit : <strong className="text-foreground">{(50 - commission).toFixed(2)} $</strong> · le livreur : <strong className="text-foreground">{(deliveryFee - deliveryShare).toFixed(2)} $</strong></li>
                      <li>AStore gagne : <strong className="text-primary">{(commission + clientFee + deliveryShare).toFixed(2)} $</strong></li>
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}

        <TabsContent value="legal">
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                {(["terms", "privacy"] as const).map((t) => (
                  <Button key={t} variant={legalType === t ? "default" : "outline"} className={legalType === t ? "" : "bg-transparent"} onClick={() => setLegalType(t)}>
                    {t === "terms" ? "Conditions d'utilisation" : "Confidentialité"}
                  </Button>
                ))}
                <span className="text-sm text-muted-foreground">{legalVersion ? `Version publiée : ${legalVersion}` : "Aucune version publiée"}</span>
              </div>
              <RichTextEditor value={legalContent} onChange={setLegalContent} placeholder="Texte complet du document (faites-le relire par un juriste avant publication). Collez-le depuis Word : la mise en forme est gardée." />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">Publier crée une nouvelle version : chaque utilisateur devra l'accepter avant sa prochaine commande.</p>
                <Button onClick={publishLegal} disabled={richTextLength(legalContent) < 50}>Publier une nouvelle version</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </DashboardShell>
  )
}