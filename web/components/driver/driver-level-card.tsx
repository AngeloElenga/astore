"use client"

import { useEffect, useState } from "react"
import { Award, Star } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { useFeature } from "@/components/providers/features-provider"
import { api } from "@/lib/api"

interface Level { code: string; name: string; deliveries: number; rating: number; holdHours: number | null; prioritySeconds: number; benefits: string }
interface LevelSummary { enabled: boolean; level: Level; next: Level | null; deliveries: number; rating: number; ratingRaw: number | null; ratingCount: number; levels: Level[] }

/** Niveau du livreur (Débutant → Or) et ce qu'il manque pour monter. */
export function DriverLevelCard() {
  const enabled = useFeature("driver_levels")
  const [data, setData] = useState<LevelSummary | null>(null)

  useEffect(() => {
    if (!enabled) return
    api.get<LevelSummary>("/driver/level").then(setData).catch(() => null)
  }, [enabled])

  if (!enabled || !data?.enabled) return null
  const { level, next } = data
  const progress = next ? Math.min(100, Math.round((data.deliveries / Math.max(1, next.deliveries)) * 100)) : 100

  return (
    <Card className="mb-6 border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/10">
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-700"><Award className="h-6 w-6" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Votre niveau</p>
              <p className="text-lg font-bold">Livreur {level.name}</p>
            </div>
          </div>
          <div className="text-right text-sm">
            <p className="flex items-center justify-end gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{data.rating.toLocaleString("fr-FR")} / 5</p>
            <p className="text-xs text-muted-foreground">{data.deliveries} livraison(s) réussie(s)</p>
          </div>
        </div>
        <p className="text-sm">{level.benefits}</p>
        {next ? (
          <div className="space-y-1">
            <Progress value={progress} />
            <p className="text-xs text-muted-foreground">
              Prochain niveau : <strong>{next.name}</strong> à {next.deliveries} livraisons
              {next.rating > 0 ? ` et une note d'au moins ${next.rating.toLocaleString("fr-FR")}` : ""}.
              {" "}Encore {Math.max(0, next.deliveries - data.deliveries)} livraison(s).
            </p>
          </div>
        ) : <p className="text-xs text-muted-foreground">Vous êtes au niveau le plus haut. Bravo !</p>}
        <p className="text-xs text-muted-foreground">La note compte vos avis avec prudence : un seul mauvais avis ne vous fait pas descendre.</p>
      </CardContent>
    </Card>
  )
}
