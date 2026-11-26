import { COMMUNES, COMMUNES_LIST_ID } from '@/lib/communes'

/** Suggestions de communes pour les champs « Commune / quartier » (la saisie reste libre). */
export function CommunesDatalist() {
  return (
    <datalist id={COMMUNES_LIST_ID}>
      {COMMUNES.map((c) => <option key={c} value={c} />)}
    </datalist>
  )
}
