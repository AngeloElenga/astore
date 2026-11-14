'use client'

import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFavorites } from '@/components/providers/favorites-provider'

export function FavoriteButton({ productId, variant = 'overlay', className = '' }: {
  productId: number
  variant?: 'overlay' | 'button'
  className?: string
}) {
  const { has, toggle, enabled } = useFavorites()

  // Masqué pour un vendeur, un livreur ou un admin
  if (!enabled) return null

  const active = has(productId)
  const label = active ? 'Retirer des favoris' : 'Ajouter aux favoris'
  const heart = <Heart className={`h-4 w-4 ${active ? 'fill-red-500 text-red-500' : ''}`} />

  if (variant === 'button') {
    return (
      <Button
        type="button" size="lg" variant="outline"
        className={`bg-transparent ${className}`}
        aria-pressed={active} aria-label={label}
        onClick={() => toggle(productId)}
      >
        {heart}
      </Button>
    )
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={() => toggle(productId)}
      className={`flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform hover:scale-110 ${className}`}
    >
      {heart}
    </button>
  )
}