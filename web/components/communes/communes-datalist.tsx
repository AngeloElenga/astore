'use client'

import { useCities } from '@/components/providers/city-provider'
import { COMMUNES_LIST_ID } from '@/lib/communes'

/** Suggestions de communes pour les champs « Commune / quartier » (la saisie reste libre) : celles de la ville choisie. */
export function CommunesDatalist() {
  const { communesFor } = useCities()

  return (
    <datalist id={COMMUNES_LIST_ID}>
      {communesFor().map((c) => <option key={c} value={c} />)}
    </datalist>
  )
}
