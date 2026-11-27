'use client'

import { useCities } from '@/components/providers/city-provider'
import { cn } from '@/lib/utils'

/** Choix de plusieurs communes (aucune cochée = toute la ville). Les communes sont celles de la ville donnée (Kinshasa par défaut). */
export function CommunesPicker({ value, onChange, allLabel = 'Toute la ville', city }: { value: string[]; onChange: (v: string[]) => void; allLabel?: string; city?: string | null }) {
  const communes = useCities().communesFor(city)
  const toggle = (c: string) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange([])}
          className={cn('rounded-full border px-3 py-1 text-xs', value.length === 0 ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted')}>
          {allLabel}
        </button>
        {communes.map((c) => (
          <button key={c} type="button" onClick={() => toggle(c)} aria-pressed={value.includes(c)}
            className={cn('rounded-full border px-3 py-1 text-xs', value.includes(c) ? 'border-primary bg-primary/10 font-medium text-primary' : 'hover:bg-muted')}>
            {c}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{value.length === 0 ? `${allLabel} : aucune restriction.` : `${value.length} commune${value.length > 1 ? 's' : ''} choisie${value.length > 1 ? 's' : ''}.`}</p>
    </div>
  )
}
