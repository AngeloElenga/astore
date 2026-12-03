'use client'

import { Heart } from 'lucide-react'
import type { MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useFavoriteShops } from '@/components/providers/favorites-provider'

/**
 * Cœur d'une boutique.
 *
 * `overlay` : posé sur la bannière d'une carte, dans une liste.
 * `button`  : bouton plein, sur la page de la boutique.
 */
export function FavoriteShopButton({ vendorId, variant = 'overlay', className = '' }: {
  vendorId: number
  variant?: 'overlay' | 'button'
  className?: string
}) {
  const { has, toggle, enabled } = useFavoriteShops()

  // Masqué pour un vendeur, un livreur ou un admin
  if (!enabled) return null

  const active = has(vendorId)
  const label = active ? 'Retirer des boutiques favorites' : 'Ajouter aux boutiques favorites'
  const heart = <Heart className={`h-4 w-4 ${active ? 'fill-red-500 text-red-500' : ''}`} />

  // La carte entière est un lien : le cœur ne doit pas y emmener.
  const press = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    toggle(vendorId)
  }

  if (variant === 'button') {
    return (
      <Button
        type="button" size="lg" variant="outline"
        className={`gap-2 bg-transparent ${className}`}
        aria-pressed={active} aria-label={label}
        onClick={press}
      >
        {heart}
        <span className="hidden sm:inline">{active ? 'Boutique suivie' : 'Suivre la boutique'}</span>
      </Button>
    )
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={press}
      className={`flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform hover:scale-110 ${className}`}
    >
      {heart}
    </button>
  )
}
