'use client'

import { Eye } from 'lucide-react'
import { useFeature } from '@/components/providers/features-provider'

/** « Vu 124 fois » : affiché à partir de 10 vues (un petit chiffre ne rassure personne). */
export function ProductViews({ count, min = 10 }: { count?: number; min?: number }) {
  const enabled = useFeature('product_views')
  if (!enabled || !count || count < min) return null
  return (
    <span className="flex items-center gap-1 text-sm text-muted-foreground">
      <Eye className="h-4 w-4" />
      Vu {count.toLocaleString('fr-FR')} fois
    </span>
  )
}
