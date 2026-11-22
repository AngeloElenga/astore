'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MapPin, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const SORTS = [
  { value: 'popular', label: 'Les plus actives' },
  { value: 'rating', label: 'Les mieux notées' },
  { value: 'newest', label: 'Nouvelles boutiques' },
  { value: 'name', label: 'Nom (A → Z)' },
]

/** Recherche, quartier, tri et « près de moi » de la page Boutiques (les filtres vivent dans l'adresse). */
export function VendorsFilters({ current, districts }: { current: Record<string, string | undefined>; districts: string[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [search, setSearch] = useState(current.search ?? '')
  const [locating, setLocating] = useState(false)

  function go(changes: Record<string, string | undefined>) {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...current, page: undefined, ...changes })) if (v) params.set(k, v)
    start(() => router.push(`/vendeurs${params.size ? `?${params}` : ''}`))
  }

  function nearMe() {
    if (!('geolocation' in navigator)) return toast.error('Localisation indisponible sur cet appareil.')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLocating(false); go({ sort: 'nearest', lat: coords.latitude.toFixed(5), lng: coords.longitude.toFixed(5) }) },
      () => { setLocating(false); toast.error('Autorisez la localisation pour voir les boutiques proches.') },
      { enableHighAccuracy: false, timeout: 15000 },
    )
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); go({ search: search.trim() || undefined }) }}>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une boutique…" className="h-11 pl-10" />
      </form>
      <div className="flex flex-wrap gap-2">
        <select value={current.district ?? ''} onChange={(e) => go({ district: e.target.value || undefined })}
          className="h-11 rounded-md border border-input bg-background px-3 text-sm" aria-label="Quartier">
          <option value="">Tous les quartiers</option>
          {districts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={current.sort === 'nearest' ? '' : current.sort ?? 'popular'} onChange={(e) => go({ sort: e.target.value, lat: undefined, lng: undefined })}
          className="h-11 rounded-md border border-input bg-background px-3 text-sm" aria-label="Trier">
          {current.sort === 'nearest' && <option value="">Les plus proches</option>}
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <Button type="button" variant={current.sort === 'nearest' ? 'default' : 'outline'} className={`h-11 gap-2 ${current.sort === 'nearest' ? '' : 'bg-transparent'}`} onClick={nearMe} disabled={locating}>
          {locating || pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}Près de moi
        </Button>
      </div>
    </div>
  )
}
