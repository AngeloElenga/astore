'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { HandCoins, Loader2, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { useCart } from '@/components/providers/cart-provider'
import { useFeature } from '@/components/providers/features-provider'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'
import type { PriceOffer, Product } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

/** « Proposer un prix » sur la fiche d'un produit négociable, et suivi de l'offre en cours. */
export function MakeOffer({ product }: { product: Product }) {
  const router = useRouter()
  const { user } = useAuth()
  const { addOffer } = useCart()
  const enabled = useFeature('price_offers')
  const [offer, setOffer] = useState<PriceOffer | null>(null)
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [variantId, setVariantId] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const isClient = user?.role === 'client'
  const variants = (product.variants ?? []).filter((v) => v.isActive && v.stock > 0)

  useEffect(() => {
    if (!enabled || !product.negotiable || !isClient) return
    api.get<{ offer: PriceOffer | null }>(`/products/${product.id}/my-offer`).then((r) => setOffer(r.offer)).catch(() => null)
  }, [enabled, product.id, product.negotiable, isClient])

  if (!enabled || !product.negotiable || (user && !isClient)) return null

  const list: number = (variantId ? variants.find((v) => v.id === variantId)?.finalPrice : undefined) ?? product.finalPrice ?? product.price

  async function send() {
    setBusy(true)
    try {
      const r = await api.post<PriceOffer>(`/products/${product.id}/offers`, {
        variant_id: variantId, quantity: Number(quantity), price: Number(price.replace(',', '.')), note: note.trim() || null,
      })
      setOffer(r)
      setOpen(false)
      toast.success(r.status === 'accepted' ? 'Offre acceptée tout de suite ! 🎉' : 'Offre envoyée : la boutique va vous répondre.')
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Envoi impossible.')
    } finally {
      setBusy(false)
    }
  }

  // Offre en cours ou prix convenu
  if (offer) {
    const money = (v: number | null) => formatMoney(v ?? 0, offer.currency)
    return (
      <div className="rounded-lg border border-dashed border-primary/50 bg-primary/5 p-3 text-sm">
        {offer.status === 'accepted' ? (
          <div className="space-y-2">
            <p className="font-medium text-green-700">🤝 Prix convenu : {money(offer.agreedPrice)} par article (× {offer.quantity})</p>
            <Button size="sm" className="gap-2" onClick={() => addOffer(offer, product)}><ShoppingCart className="h-4 w-4" />Ajouter au panier à ce prix</Button>
          </div>
        ) : offer.status === 'countered' ? (
          <p>La boutique propose <strong>{money(offer.vendorPrice)}</strong> au lieu de {money(offer.clientPrice)}. <Link href="/compte/offres" className="text-primary underline">Répondre</Link></p>
        ) : (
          <p>Votre offre de <strong>{money(offer.clientPrice)}</strong> attend la réponse de la boutique. <Link href="/compte/offres" className="text-primary underline">Mes offres</Link></p>
        )}
      </div>
    )
  }

  return (
    <>
      <Button variant="outline" className="w-full gap-2 bg-transparent" onClick={() => (user ? setOpen(true) : router.push(`/connexion?redirect=/produits/${product.id}`))}>
        <HandCoins className="h-4 w-4" />Proposer un prix
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Proposer un prix</DialogTitle>
            <DialogDescription>Prix affiché : {formatMoney(list, product.currency)} par article. La boutique accepte, refuse ou vous fait une contre-proposition.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {variants.length > 0 && (
              <div className="space-y-1">
                <Label>Option</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={variantId ?? ''} onChange={(e) => setVariantId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Choisir…</option>
                  {variants.map((v) => <option key={v.id} value={v.id}>{v.label} — {formatMoney(v.finalPrice, product.currency)}</option>)}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="offer-price">Votre prix par article ({product.currency === 'CDF' ? 'FC' : '$'})</Label>
                <Input id="offer-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={String(Math.round(list * 0.85))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="offer-qty">Quantité</Label>
                <Input id="offer-qty" type="number" min={1} max={100} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
            </div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Un mot pour la boutique ? (facultatif)" />
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={send} disabled={busy || !price.trim() || Number(quantity) < 1 || (variants.length > 0 && !variantId)}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Envoyer mon offre
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
