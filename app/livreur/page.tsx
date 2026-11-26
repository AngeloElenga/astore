"use client"

import { useCallback, useEffect, useState } from "react"
import { DriverMoneyPanel } from "@/components/driver/driver-money-panel"
import { DriverLevelCard } from "@/components/driver/driver-level-card"
import { useFeature } from "@/components/providers/features-provider"
import Link from "next/link"
import { AlertTriangle, ArrowRight, CheckCircle2, DollarSign, MapPin, Navigation, Package, Route, Truck } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { AlertTeamButton } from "@/components/alerts/alert-team-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/components/providers/auth-provider"
import { useLocationSharing } from "@/hooks/use-location-sharing"
import { api, ApiError } from "@/lib/api"
import type { Currency, DriverDelivery, DriverStats, Paginated, Wallet } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { currentPosition } from "@/lib/geo"

export default function DriverDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<DriverStats | null>(null)
  const [active, setActive] = useState<DriverDelivery | null>(null)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [available, setAvailable] = useState(false)
  const [switching, setSwitching] = useState(false)
  const levelsOn = useFeature("driver_levels")

  const load = useCallback(() => {
    api.get<DriverStats>("/driver/stats").then((s) => { setStats(s); setAvailable(s.isAvailable) }).catch(() => null)
    api.get<Paginated<DriverDelivery>>("/driver/deliveries?active=1").then((r) => setActive(r.data[0] ?? null)).catch(() => null)
    api.get<Wallet>("/driver/wallet").then(setWallet).catch(() => null)
  }, [])

  useEffect(() => { load() }, [load])

  // Partage de position : quand le livreur est disponible ou en livraison
  const { error: gpsError } = useLocationSharing(available || active !== null)

  async function toggleAvailability(next: boolean) {
    setSwitching(true)
    try {
      const payload = next ? { is_available: true, ...(await currentPosition()) } : { is_available: false }
      await api.patch("/driver/availability", payload)
      setAvailable(next)
      toast.success(next ? "Vous êtes disponible : les commandes proches s'affichent." : "Vous êtes hors ligne.")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Activez la localisation du téléphone pour vous mettre disponible.")
    } finally {
      setSwitching(false)
    }
  }

  const earnings = stats ? (Object.entries(stats.revenue) as [Currency, DriverStats["revenue"][Currency]][]).filter(([, r]) => r.driverNet > 0) : []
  const cashOwed = wallet ? (Object.entries(wallet.balances) as [Currency, Wallet["balances"][Currency]][]).filter(([, b]) => (b.cashOwed ?? 0) > 0) : []

  return (
    <DashboardShell
      role="livreur"
      title="Tableau de bord"
      description={`Bonjour, ${user?.name ?? ""}`}
      actions={<div className="flex flex-wrap items-center gap-2"><AlertTeamButton variant="sos" />{
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full ${available ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
              <Navigation className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{available ? "Disponible" : "Hors ligne"}</p>
              <p className="text-xs text-muted-foreground">{available ? "Position partagée" : "Vous ne recevez pas de commandes"}</p>
            </div>
            <Switch checked={available} disabled={switching} onCheckedChange={toggleAvailability} aria-label="Disponibilité" />
          </div>
        </Card>
      }</div>}
    >
      {gpsError && (available || active) && (
        <p role="alert" className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />{gpsError}
        </p>
      )}

      <DriverLevelCard />

      {/* Espèces à reverser (jauge), caution et niveau */}
      <div className="mb-6"><DriverMoneyPanel compact /></div>

      {/* Livraison en cours */}
      {active && (
        <Link href="/livreur/en-cours" className="mb-8 block">
          <Card className="border-primary/50 bg-primary/5 transition-colors hover:bg-primary/10">
            <CardContent className="flex items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-primary text-primary-foreground"><Truck className="h-6 w-6" /></div>
                <div>
                  <p className="font-semibold">Livraison en cours · {active.order.orderNumber}</p>
                  <p className="text-sm text-muted-foreground">
                    {active.status === "acceptee" ? `Récupérez le colis chez ${active.order.pickup?.businessName ?? "le vendeur"}` : `Livrez à ${active.order.client?.name ?? "le client"}`}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-primary" />
            </CardContent>
          </Card>
        </Link>
      )}

      {/* Chiffres */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Livrées aujourd'hui", value: stats?.completedToday, icon: CheckCircle2 },
          { label: "Livraisons au total", value: stats?.completed, icon: Package },
          { label: "Km parcourus en livraison", value: stats ? stats.deliveredDistanceKm.toLocaleString("fr-FR") : undefined, icon: Route },
        ].map((card) => (
          <Card key={card.label}>
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary"><card.icon className="h-6 w-6" /></div>
              <p className="mt-4 text-2xl font-bold">{card.value ?? "—"}</p>
              <p className="text-sm text-muted-foreground">{card.label}</p>
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary"><DollarSign className="h-6 w-6" /></div>
            <div className="mt-4 text-2xl font-bold">
              {!stats ? "—" : earnings.length === 0 ? "0" : (
                <span className="flex flex-col text-xl leading-tight">{earnings.map(([c, r]) => <span key={c}>{formatMoney(r.driverNet, c)}</span>)}</span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">Gains nets</p>
          </CardContent>
        </Card>
      </div>

      {/* Raccourcis */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" />Commandes à prendre</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {available ? "Voyez les commandes prêtes près de vous et choisissez celles qui vous arrangent." : "Mettez-vous disponible pour voir les commandes près de vous."}
            </p>
            <Button asChild className="w-full" disabled={!available}>
              <Link href="/livreur/livraisons">Voir les commandes disponibles</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5 text-primary" />Mes revenus</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Votre solde, vos retraits vers mobile money et les espèces à reverser.</p>
            <Button asChild variant="outline" className="w-full bg-transparent"><Link href="/livreur/revenus">Ouvrir mes revenus</Link></Button>
          </CardContent>
        </Card>
      </div>

      {!levelsOn && stats && stats.completed >= 20 && (
        <p className="mt-6 text-center text-sm"><Badge variant="secondary">Livreur confirmé</Badge> Vous pouvez prendre les grosses commandes.</p>
      )}
    </DashboardShell>
  )
}