'use client'

import { usePublicInfo } from '@/hooks/use-public-info'
import { OPERATORS } from '@/lib/labels'

/** Opérateurs mobile money réellement acceptés par le fournisseur de paiement en service. */
export function useOperators() {
  const raw = usePublicInfo().rules?.operators
  const allowed = Array.isArray(raw) ? raw.map((o) => o.value) : []
  const list = OPERATORS.filter((op) => allowed.includes(op.value))
  return list.length ? list : OPERATORS
}
