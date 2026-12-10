'use client'

import { MessageCircle, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { Product } from '@/lib/api-types'
import { whatsappProductText } from '@/lib/share'

/**
 * Partager un produit ou une boutique.
 * Avec un produit : fiche complète (prix, options, caractéristiques, boutique) envoyée sur WhatsApp.
 */
export function ShareButton({ title, product, whatsapp = false }: { title: string; product?: Product; whatsapp?: boolean }) {
  function text(url: string) {
    return product ? whatsappProductText(product, url) : `${title} sur AStore : ${url}`
  }

  function openWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(text(window.location.href.split('#')[0]))}`, '_blank', 'noopener')
  }

  /** Téléphone : la photo de la fiche (prix inscrit dessus) part avec le texte, via le menu de partage. */
  async function shareWithImage(): Promise<boolean> {
    if (!product || typeof navigator.canShare !== 'function') return false
    try {
      const blob = await fetch(`/bff/products/${product.id}/share.jpg`).then((r) => (r.ok ? r.blob() : null))
      if (!blob) return false
      const file = new File([blob], `astore-${product.id}.jpg`, { type: 'image/jpeg' })
      if (!navigator.canShare({ files: [file] })) return false
      await navigator.share({ files: [file], title, text: text(window.location.href.split('#')[0]) })
      return true
    } catch (error) {
      // La personne a fermé le menu : ce n'est pas un échec
      return error instanceof DOMException && error.name === 'AbortError'
    }
  }

  async function sendWhatsApp() {
    if (await shareWithImage()) return
    openWhatsApp()   // ordinateur : le lien suffit, WhatsApp affiche l'aperçu avec la photo
  }

  async function share() {
    const url = window.location.href.split('#')[0]
    if (await shareWithImage()) return
    // Sur téléphone : menu de partage du système (WhatsApp, SMS, Facebook…)
    if (navigator.share) {
      await navigator.share({ title, text: text(url), url }).catch(() => null)
      return
    }
    // Sur ordinateur : copie du lien
    await navigator.clipboard?.writeText(url).then(() => toast.success('Lien copié.')).catch(() => openWhatsApp())
  }

  if (whatsapp) {
    return (
      <Button type="button" size="lg" className="gap-2 bg-green-600 text-white hover:bg-green-700" onClick={sendWhatsApp}>
        <MessageCircle className="h-4 w-4" />Envoyer sur WhatsApp
      </Button>
    )
  }

  return (
    <Button type="button" size="lg" variant="outline" className="bg-transparent" onClick={share} aria-label="Partager">
      <Share2 className="h-4 w-4" />
    </Button>
  )
}
