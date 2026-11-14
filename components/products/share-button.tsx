'use client'

import { Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ShareButton({ title }: { title: string }) {
  async function share() {
    const url = window.location.href

    // Sur téléphone : le menu de partage du système (WhatsApp, SMS, etc.)
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => null)   // l'utilisateur peut annuler
      return
    }

    // Sur ordinateur : WhatsApp directement
    window.open(`https://wa.me/?text=${encodeURIComponent(`${title} sur AStore : ${url}`)}`, '_blank', 'noopener')
  }

  return (
    <Button type="button" size="lg" variant="outline" className="bg-transparent" onClick={share} aria-label="Partager ce produit">
      <Share2 className="h-4 w-4" />
    </Button>
  )
}