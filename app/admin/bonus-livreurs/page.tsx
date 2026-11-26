"use client"

import { useCallback, useEffect, useState } from "react"
import { Award, CloudRain, Loader2, Plus, Sun, Trash2, Zap } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useFeature } from "@/components/providers/features-provider"
import { api, ApiError } from "@/lib/api"
import { formatMoney } from "@/lib/format"

type Money = { USD: number; CDF: number }
interface Window { label: string; days: number[]; from: string; to: string; bonus: Money }
interface Level { code: string; name: string; deliveries: number; rating: number; hold_hours: number | null; priority_seconds: number }
interface Status {
  enabled: boolean
  rainActive: boolean
  rainUntil: string | null
  windows: Window[]
  rainBonus: Money
  dailyBudget: Money
  activeNow: Record<string, { label: string; amount: number }[]>
  spentToday: Record<string, number>
}
interface Settings { surge: { windows: Window[]; rain_bonus: Money; daily_budget: Money }; driver_levels: { rating_prior: number; rating_weight: number; levels: Level[] }; payout: { hold_hours: number } }

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
const errorOf = (e: unknown, fallback: string) => (e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)
const num = (v: string) => (v === "" ? 0 : Number(v))

/** Admin : bonus livreurs (heures de pointe, pluie, budget du jour) et niveaux des livreurs. */
export default function DriverBonusAdminPage() {
  const surgeOn = useFeature("surge_bonus")
  const levelsOn = useFeature("driver_levels")
  const [status, setStatus] = useState<Status | null>(null)
  const [windows, setWindows] = useState<Window[]>([])
  const [rainBonus, setRainBonus] = useState<Money>({ USD: 0, CDF: 0 })
  const [budget, setBudget] = useState<Money>({ USD: 0, CDF: 0 })
  const [levels, setLevels] = useState<Level[]>([])
  const [prior, setPrior] = useState(4.5)
  const [weight, setWeight] = useState(10)
  const [defaultHold, setDefaultHold] = useState(24)
  const [hours, setHours] = useState("3")
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    api.get<Status>("/admin/surge").then(setStatus).catch(() => null)
    api.get<Settings>("/admin/settings").then((s) => {
      setWindows(s.surge.windows ?? [])
      setRainBonus(s.surge.rain_bonus)
      setBudget(s.surge.daily_budget)
      setLevels(s.driver_levels.levels ?? [])
      setPrior(Number(s.driver_levels.rating_prior))
      setWeight(Number(s.driver_levels.rating_weight))
      setDefaultHold(Number(s.payout?.hold_hours ?? 24))
    }).catch(() => toast.error("Impossible de charger les réglages."))
  }, [])
  useEffect(() => { load() }, [load])

  async function rain(h: number) {
    setBusy("rain")
    try {
      setStatus(await api.post<Status>("/admin/surge/rain", { hours: h }))
      toast.success(h ? `Bonus pluie actif pendant ${h} h.` : "Bonus pluie arrêté.")
    } catch (e) {
      toast.error(errorOf(e, "Action impossible."))
    } finally {
      setBusy(null)
    }
  }

  async function save(part: "surge" | "levels") {
    setBusy(part)
    try {
      const payload = part === "surge"
        ? { surge: { windows, rain_bonus: rainBonus, daily_budget: budget } }
        : { driver_levels: { rating_prior: prior, rating_weight: weight, levels } }
      await api.put("/admin/settings", payload)
      toast.success("Réglages enregistrés.")
      load()
    } catch (e) {
      toast.error(errorOf(e, "Enregistrement impossible."))
    } finally {
      setBusy(null)
    }
  }

  const setWindow = (i: number, patch: Partial<Window>) => setWindows((w) => w.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const setLevel = (i: number, patch: Partial<Level>) => setLevels((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  return (
    <DashboardShell role="admin" title="Bonus et niveaux des livreurs" description="Bonus payés par AStore aux heures de pointe et sous la pluie, et niveaux qui récompensent les meilleurs livreurs.">
      <div className="space-y-6">
        {!surgeOn && !levelsOn && <p className="text-sm text-muted-foreground">Ces deux fonctionnalités sont éteintes (Paramètres → Fonctionnalités).</p>}

        {/* Bonus */}
        <Card>
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base"><Zap className="h-5 w-5 text-orange-500" />Bonus livreurs</CardTitle>
              <Badge variant={surgeOn ? "default" : "secondary"}>{surgeOn ? "Allumé" : "Éteint"}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">Le livreur voit le bonus avant d&apos;accepter la course ; il est fixé à l&apos;acceptation et versé à la livraison. Le budget du jour plafonne le total.</p>
          </CardHeader>
          <CardContent className="space-y-6">
            {status && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className={`rounded-lg border p-4 ${status.rainActive ? "border-blue-300 bg-blue-50 dark:bg-blue-950/20" : ""}`}>
                  <p className="flex items-center gap-2 font-medium">
                    {status.rainActive ? <CloudRain className="h-5 w-5 text-blue-600" /> : <Sun className="h-5 w-5 text-amber-500" />}
                    {status.rainActive ? `Pluie : bonus actif jusqu'à ${new Date(status.rainUntil ?? "").toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "Pas de bonus pluie"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="w-24">
                      <Label htmlFor="rain-h" className="text-xs">Durée (h)</Label>
                      <Input id="rain-h" type="number" min={1} max={24} value={hours} onChange={(e) => setHours(e.target.value)} />
                    </div>
                    <Button className="gap-1" disabled={busy !== null || !surgeOn || num(hours) < 1} onClick={() => rain(num(hours))}>
                      {busy === "rain" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudRain className="h-4 w-4" />}Il pleut
                    </Button>
                    {status.rainActive && <Button variant="outline" className="bg-transparent" disabled={busy !== null} onClick={() => rain(0)}>Arrêter</Button>}
                  </div>
                </div>
                <div className="rounded-lg border p-4 text-sm">
                  <p className="font-medium">Aujourd&apos;hui</p>
                  {(["CDF", "USD"] as const).map((c) => (
                    <p key={c} className="mt-1">
                      Engagé : <strong>{formatMoney(status.spentToday[c] ?? 0, c)}</strong> sur {formatMoney(status.dailyBudget[c] ?? 0, c)}
                      {(status.activeNow[c] ?? []).length > 0 && <span className="text-muted-foreground"> · en ce moment : {(status.activeNow[c] ?? []).map((b) => `${b.label} +${formatMoney(b.amount, c)}`).join(", ")}</span>}
                    </p>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-sm font-medium">Heures de pointe (heure de Kinshasa)</p>
              {windows.length === 0 && <p className="text-sm text-muted-foreground">Aucun créneau.</p>}
              {windows.map((w, i) => (
                <div key={i} className="space-y-2 rounded-lg border p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto_auto]">
                    <Input aria-label="Nom" value={w.label} maxLength={40} onChange={(e) => setWindow(i, { label: e.target.value })} />
                    <Input aria-label="De" type="time" className="w-28" value={w.from} onChange={(e) => setWindow(i, { from: e.target.value })} />
                    <Input aria-label="À" type="time" className="w-28" value={w.to} onChange={(e) => setWindow(i, { to: e.target.value })} />
                    <Input aria-label="Bonus FC" type="number" min={0} className="w-28" value={w.bonus.CDF} onChange={(e) => setWindow(i, { bonus: { ...w.bonus, CDF: num(e.target.value) } })} />
                    <Input aria-label="Bonus $" type="number" min={0} step="0.1" className="w-24" value={w.bonus.USD} onChange={(e) => setWindow(i, { bonus: { ...w.bonus, USD: num(e.target.value) } })} />
                    <Button size="icon" variant="ghost" className="text-destructive" aria-label="Supprimer" onClick={() => setWindows((all) => all.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {DAYS.map((d, k) => {
                      const on = w.days.includes(k + 1)
                      return (
                        <button key={d} type="button" onClick={() => setWindow(i, { days: on ? w.days.filter((x) => x !== k + 1) : [...w.days, k + 1].sort() })}
                          className={`rounded-full border px-2.5 py-0.5 text-xs ${on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{d}</button>
                      )
                    })}
                    <span className="ml-2 self-center text-xs text-muted-foreground">Bonus : FC puis $</span>
                  </div>
                </div>
              ))}
              <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={windows.length >= 20}
                onClick={() => setWindows((all) => [...all, { label: "Heure de pointe", days: [1, 2, 3, 4, 5], from: "17:00", to: "20:00", bonus: { USD: 0.5, CDF: 1500 } }])}>
                <Plus className="h-4 w-4" />Ajouter un créneau
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div><Label className="text-xs">Bonus pluie (FC)</Label><Input type="number" min={0} value={rainBonus.CDF} onChange={(e) => setRainBonus({ ...rainBonus, CDF: num(e.target.value) })} /></div>
              <div><Label className="text-xs">Bonus pluie ($)</Label><Input type="number" min={0} step="0.1" value={rainBonus.USD} onChange={(e) => setRainBonus({ ...rainBonus, USD: num(e.target.value) })} /></div>
              <div><Label className="text-xs">Budget par jour (FC)</Label><Input type="number" min={0} value={budget.CDF} onChange={(e) => setBudget({ ...budget, CDF: num(e.target.value) })} /></div>
              <div><Label className="text-xs">Budget par jour ($)</Label><Input type="number" min={0} value={budget.USD} onChange={(e) => setBudget({ ...budget, USD: num(e.target.value) })} /></div>
            </div>
            <Button onClick={() => save("surge")} disabled={busy !== null}>{busy === "surge" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer les bonus</Button>
          </CardContent>
        </Card>

        {/* Niveaux */}
        <Card>
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base"><Award className="h-5 w-5 text-amber-600" />Niveaux des livreurs</CardTitle>
              <Badge variant={levelsOn ? "default" : "secondary"}>{levelsOn ? "Allumé" : "Éteint"}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Un niveau s&apos;obtient avec assez de livraisons réussies ET une note suffisante. La note est pondérée : chaque livreur part de {prior.toLocaleString("fr-FR")} comptée comme {weight} avis,
              pour qu&apos;un seul mauvais avis ne fasse pas chuter un bon livreur. Délai de retrait habituel : {defaultHold} h.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label className="text-xs">Note de départ (1 à 5)</Label><Input type="number" min={1} max={5} step="0.1" value={prior} onChange={(e) => setPrior(num(e.target.value))} /></div>
              <div><Label className="text-xs">Poids de la note de départ (nombre d&apos;avis)</Label><Input type="number" min={0} max={100} value={weight} onChange={(e) => setWeight(num(e.target.value))} /></div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="p-1">Code</th><th className="p-1">Nom</th><th className="p-1">Livraisons min.</th><th className="p-1">Note min.</th><th className="p-1">Retrait après (h)</th><th className="p-1">Courses vues après (s)</th><th /></tr>
                </thead>
                <tbody>
                  {levels.map((l, i) => (
                    <tr key={i}>
                      <td className="p-1"><Input value={l.code} maxLength={20} onChange={(e) => setLevel(i, { code: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} /></td>
                      <td className="p-1"><Input value={l.name} maxLength={30} onChange={(e) => setLevel(i, { name: e.target.value })} /></td>
                      <td className="p-1"><Input type="number" min={0} value={l.deliveries} onChange={(e) => setLevel(i, { deliveries: num(e.target.value) })} /></td>
                      <td className="p-1"><Input type="number" min={0} max={5} step="0.1" value={l.rating} onChange={(e) => setLevel(i, { rating: num(e.target.value) })} /></td>
                      <td className="p-1"><Input type="number" min={0} placeholder={`${defaultHold} (habituel)`} value={l.hold_hours ?? ""} onChange={(e) => setLevel(i, { hold_hours: e.target.value === "" ? null : num(e.target.value) })} /></td>
                      <td className="p-1"><Input type="number" min={0} max={3600} value={l.priority_seconds} onChange={(e) => setLevel(i, { priority_seconds: num(e.target.value) })} /></td>
                      <td className="p-1">
                        <Button size="icon" variant="ghost" className="text-destructive" aria-label="Supprimer" disabled={levels.length <= 1} onClick={() => setLevels((all) => all.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Le premier niveau (0 livraison) est celui des nouveaux livreurs. « Courses vues après » : 0 = voit les nouvelles courses tout de suite ; les autres les voient après ce délai.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={levels.length >= 8}
                onClick={() => setLevels((all) => [...all, { code: `niveau${all.length + 1}`, name: "Nouveau niveau", deliveries: 500, rating: 4.8, hold_hours: 0, priority_seconds: 0 }])}>
                <Plus className="h-4 w-4" />Ajouter un niveau
              </Button>
              <Button onClick={() => save("levels")} disabled={busy !== null}>{busy === "levels" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer les niveaux</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
