'use client'

import { MapPin } from 'lucide-react'
import { useCities } from '@/components/providers/city-provider'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/**
 * Ville du visiteur (couverture nationale) : les produits et les boutiques affichés sont ceux de cette ville.
 * Invisible tant qu'une seule ville est ouverte.
 */
export function CityPicker({ className }: { className?: string }) {
  const { multiCity, cities, city, setCity } = useCities()
  if (!multiCity) return null

  return (
    <label className={cn('flex items-center gap-1 rounded-lg border px-2 py-1 text-sm text-muted-foreground hover:bg-muted', className)}>
      <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="sr-only">Ville</span>
      <select
        value={city}
        onChange={(e) => setCity(e.target.value)}
        className="max-w-[9rem] cursor-pointer bg-transparent text-sm font-medium text-foreground outline-none"
        translate="no"
      >
        {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
      </select>
    </label>
  )
}

/** Choix de la ville dans le panneau des réglages (pratique sur téléphone). */
export function CityOptions() {
  const { multiCity } = useCities()
  if (!multiCity) return null

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground">Ville</p>
      <CityPicker className="w-full justify-between" />
      <p className="mt-2 text-xs text-muted-foreground">Vous voyez les boutiques et les produits de cette ville.</p>
    </div>
  )
}

/**
 * Champ « Ville » d'un formulaire (adresse, boutique) : liste des villes ouvertes quand il y en a plusieurs,
 * sinon le champ texte habituel.
 */
export function CityField({ id, value, onChange }: { id: string; value: string; onChange: (city: string) => void }) {
  const { multiCity, cities } = useCities()

  if (!multiCity) {
    return (
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    )
  }

  const known = cities.some((c) => c.name === value)
  return (
    <select id={id} value={known ? value : ''} onChange={(e) => onChange(e.target.value)} translate="no"
      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm">
      {!known && <option value="" disabled>{value ? `${value} (ville non ouverte)` : 'Choisissez la ville'}</option>}
      {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
    </select>
  )
}
