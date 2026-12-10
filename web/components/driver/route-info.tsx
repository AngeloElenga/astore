'use client'

import { useState } from 'react'
import { Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api, ApiError } from '@/lib/api'
import { TRAFFIC } from '@/lib/labels'

type Leg = { distanceKm: number; minutes: number; level: 'green' | 'yellow' | 'red' | null; source: string }

/** Trajet réel (distance, durée, trafic) jusqu'à la boutique puis jusqu'au client, demandé à la demande. */
export function RouteInfo({ orderId }: { orderId: number }) {
  const [legs, setLegs] = useState<{ toPickup: Leg; toClient: Leg } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setBusy(true)
    setError(null)
    try {
      setLegs(await api.get(`/driver/orders/${orderId}/route`))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Trajet indisponible.')
    } finally {
      setBusy(false)
    }
  }

  if (!legs) {
    return (
      <div className="space-y-1">
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={load} disabled={busy}>
          <Route className="h-3.5 w-3.5" />{busy ? 'Calcul…' : 'Voir le trajet et le trafic'}
        </Button>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  const row = (label: string, leg: Leg) => (
    <p className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      <strong>{leg.distanceKm.toLocaleString('fr-FR')} km · {leg.minutes} min</strong>
      {leg.level && <span className={`rounded-full px-2 py-0.5 text-[11px] ${TRAFFIC[leg.level].className}`}>{TRAFFIC[leg.level].label}</span>}
    </p>
  )

  return (
    <div className="space-y-1 rounded-md bg-muted/50 p-2 text-xs">
      {row('Jusqu’à la boutique :', legs.toPickup)}
      {row('Boutique → client :', legs.toClient)}
      {legs.toPickup.source === 'estimate' && <p className="text-muted-foreground">Estimation (sans trafic en direct).</p>}
    </div>
  )
}
