"use client"

import { useEffect, useState } from "react"
import { Clock, Loader2, MapPinned, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { CommunesPicker } from "@/components/communes/communes-picker"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { api, ApiError } from "@/lib/api"

type Slot = [string, string]
interface Work { zones: string[]; schedule: Record<string, Slot[]>; onShift: boolean; city?: string; cities?: string[] }

const DAYS = [["1", "Lundi"], ["2", "Mardi"], ["3", "Mercredi"], ["4", "Jeudi"], ["5", "Vendredi"], ["6", "Samedi"], ["7", "Dimanche"]] as const

/** Le livreur choisit ses communes et ses créneaux : il ne reçoit que les courses qui lui conviennent. */
export default function DriverZonesPage() {
  const [work, setWork] = useState<Work | null>(null)
  const [always, setAlways] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get<Work>("/driver/work").then((w) => {
      setWork({ ...w, schedule: { ...w.schedule } })
      setAlways(Object.keys(w.schedule ?? {}).length === 0)
    }).catch(() => toast.error("Impossible de charger vos réglages."))
  }, [])

  if (!work) return <DashboardShell role="livreur" title="Zones et horaires"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></DashboardShell>

  const setDay = (day: string, slots: Slot[]) => setWork({ ...work, schedule: { ...work.schedule, [day]: slots } })

  async function save() {
    setSaving(true)
    try {
      const schedule = always ? {} : Object.fromEntries(Object.entries(work!.schedule).filter(([, s]) => s.length))
      const w = await api.put<Work>("/driver/work", { zones: work!.zones, schedule, ...(work!.city ? { city: work!.city } : {}) })
      setWork({ ...w, schedule: { ...w.schedule } })
      toast.success("Zones et horaires enregistrés.")
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Enregistrement impossible.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardShell role="livreur" title="Zones et horaires" description="Vous ne recevez que les courses de vos communes, pendant vos créneaux">
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><MapPinned className="h-4 w-4" />Mes communes</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(work.cities?.length ?? 0) > 1 && (
              <div className="space-y-1">
                <label htmlFor="work-city" className="text-sm font-medium">Ville où je travaille</label>
                <select id="work-city" value={work.city} translate="no"
                  onChange={(e) => setWork({ ...work, city: e.target.value, zones: [] })}
                  className="flex h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  {work.cities!.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">Vous ne recevez que les courses des boutiques de cette ville.</p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">Une course vous est proposée si la boutique <strong>ou</strong> le client est dans une de vos communes.</p>
            <CommunesPicker value={work.zones} onChange={(zones) => setWork({ ...work, zones })} allLabel="Toutes les communes" city={work.city} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2"><Clock className="h-4 w-4" />Mes horaires</span>
              <Badge className={work.onShift ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}>{work.onShift ? "Dans vos horaires" : "Hors de vos horaires"}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Je travaille à toute heure</p>
                <p className="text-xs text-muted-foreground">Sinon, choisissez vos jours et créneaux : en dehors, aucune alerte de nouvelle course.</p>
              </div>
              <Switch checked={always} onCheckedChange={setAlways} />
            </div>

            {!always && (
              <div className="divide-y rounded-md border">
                {DAYS.map(([day, label]) => {
                  const slots = work.schedule[day] ?? []
                  return (
                    <div key={day} className="flex flex-wrap items-center gap-3 p-3">
                      <div className="flex w-32 items-center gap-2">
                        <Switch checked={slots.length > 0} onCheckedChange={(on) => setDay(day, on ? [["08:00", "18:00"]] : [])} />
                        <span className="text-sm font-medium">{label}</span>
                      </div>
                      {slots.length === 0 ? <span className="text-sm text-muted-foreground">Repos</span> : (
                        <div className="flex flex-wrap items-center gap-2">
                          {slots.map(([from, to], i) => (
                            <div key={i} className="flex items-center gap-1">
                              <Input type="time" className="h-9 w-28" value={from} onChange={(e) => setDay(day, slots.map((s, j) => (j === i ? [e.target.value, s[1]] : s)))} />
                              <span className="text-muted-foreground">–</span>
                              <Input type="time" className="h-9 w-28" value={to} onChange={(e) => setDay(day, slots.map((s, j) => (j === i ? [s[0], e.target.value] : s)))} />
                              {slots.length > 1 && <button type="button" aria-label="Retirer ce créneau" onClick={() => setDay(day, slots.filter((_, j) => j !== i))}><X className="h-4 w-4 text-muted-foreground" /></button>}
                            </div>
                          ))}
                          {slots.length < 3 && (
                            <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={() => setDay(day, [...slots, ["14:00", "20:00"]])}><Plus className="h-4 w-4" />Créneau</Button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Button onClick={save} disabled={saving} size="lg">{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer</Button>
      </div>
    </DashboardShell>
  )
}
