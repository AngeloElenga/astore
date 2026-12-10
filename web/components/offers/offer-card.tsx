'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Loader2, Repeat, ShoppingCart, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import type { OfferStatus, PriceOffer } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'
import { formatDateTime } from '@/lib/labels'

export const OFFER_STATUS: Record<OfferStatus, { label: string; className: string }> = {
  pending: { label: 'Attend la boutique', className: 'bg-amber-100 text-amber-800' },
  countered: { label: 'Contre-proposition', className: 'bg-blue-100 text-blue-800' },
  accepted: { label: 'Prix convenu', className: 'bg-green-100 text-green-800' },
  used: { label: 'Commandé', className: 'bg-muted text-muted-foreground' },
  refused: { label: 'Refusée', className: 'bg-red-100 text-red-800' },
  expired: { label: 'Expirée', className: 'bg-muted text-muted-foreground' },
  cancelled: { label: 'Annulée', className: 'bg-muted text-muted-foreground' },
}

/**
 * Une négociation. side = client (Mes offres) ou vendor (boutique).
 * C'est à la boutique de répondre quand le statut est « pending », au client quand il est « countered ».
 */
export function OfferCard({ offer, side, onChange, onAddToCart }: {
  offer: PriceOffer
  side: 'client' | 'vendor'
  onChange: (o: PriceOffer) => void
  onAddToCart?: (o: PriceOffer) => void
}) {
  const [counter, setCounter] = useState('')
  const [showCounter, setShowCounter] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const money = (v: number | null) => formatMoney(v ?? 0, offer.currency)
  const myTurn = side === 'vendor' ? offer.status === 'pending' : offer.status === 'countered'
  const canCounter = myTurn && offer.rounds < offer.maxRounds
  const url = side === 'vendor' ? `/vendor/offers/${offer.id}/respond` : `/offers/${offer.id}/respond`

  async function act(action: 'accept' | 'refuse' | 'counter' | 'cancel') {
    setBusy(action)
    try {
      const r = await api.post<PriceOffer>(url, { action, price: action === 'counter' ? Number(counter.replace(',', '.')) : undefined })
      onChange(r)
      setShowCounter(false)
      toast.success({ accept: 'Prix accepté.', refuse: 'Offre refusée.', counter: 'Contre-proposition envoyée.', cancel: 'Négociation annulée.' }[action])
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Action impossible.')
    } finally {
      setBusy(null)
    }
  }

  const s = OFFER_STATUS[offer.status]
  const saving = offer.agreedPrice !== null ? Math.round((1 - offer.agreedPrice / offer.listPrice) * 100) : null

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          {offer.product?.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={offer.product.image} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
            : <div className="h-14 w-14 shrink-0 rounded-md bg-muted" />}
          <div className="min-w-0 flex-1">
            <Link href={`/produits/${offer.product?.id}`} className="block truncate font-medium hover:text-primary" translate="no">{offer.product?.name}</Link>
            <p className="text-xs text-muted-foreground">
              {offer.variant && <span translate="no">{offer.variant.label} · </span>}× {offer.quantity} · {side === 'vendor' ? <span translate="no">{offer.client?.name}</span> : <span translate="no">{offer.vendor.name}</span>}
            </p>
          </div>
          <Badge className={s.className}>{s.label}</Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-md bg-muted/50 p-2"><p className="text-muted-foreground">Prix affiché</p><p className="font-semibold line-through decoration-muted-foreground/50">{money(offer.listPrice)}</p></div>
          <div className="rounded-md bg-muted/50 p-2"><p className="text-muted-foreground">{side === 'vendor' ? 'Offre du client' : 'Votre offre'}</p><p className="font-semibold">{money(offer.clientPrice)}</p></div>
          <div className="rounded-md bg-muted/50 p-2"><p className="text-muted-foreground">{side === 'vendor' ? 'Votre prix' : 'Prix de la boutique'}</p><p className="font-semibold">{offer.vendorPrice !== null ? money(offer.vendorPrice) : '—'}</p></div>
        </div>

        {offer.clientNote && <p className="text-xs text-muted-foreground" translate="no">« {offer.clientNote} »</p>}

        {offer.status === 'accepted' && (
          <p className="text-sm font-medium text-green-700">
            🤝 {money(offer.agreedPrice)} par article{saving ? ` (−${saving} %)` : ''}
            {offer.validUntil && <span className="font-normal text-muted-foreground"> · à commander avant le {formatDateTime(offer.validUntil)}</span>}
          </p>
        )}

        {myTurn && offer.respondBy && <p className="text-xs text-muted-foreground">Répondez avant le {formatDateTime(offer.respondBy)} · aller-retour {offer.rounds}/{offer.maxRounds}</p>}

        {showCounter && (
          <div className="flex gap-2">
            <Input inputMode="decimal" value={counter} onChange={(e) => setCounter(e.target.value)} placeholder={side === 'vendor' ? 'Votre prix par article' : 'Votre nouveau prix'} />
            <Button onClick={() => act('counter')} disabled={busy !== null || !counter.trim()}>{busy === 'counter' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Envoyer'}</Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {myTurn && (
            <>
              <Button size="sm" className="gap-1" onClick={() => act('accept')} disabled={busy !== null}>
                {busy === 'accept' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Accepter {money(side === 'vendor' ? offer.clientPrice : offer.vendorPrice)}
              </Button>
              {canCounter && !showCounter && <Button size="sm" variant="outline" className="gap-1 bg-transparent" onClick={() => setShowCounter(true)}><Repeat className="h-4 w-4" />Contre-proposer</Button>}
              <Button size="sm" variant="ghost" className="gap-1 text-destructive" onClick={() => act('refuse')} disabled={busy !== null}><X className="h-4 w-4" />Refuser</Button>
            </>
          )}
          {side === 'client' && offer.status === 'accepted' && onAddToCart && (
            <Button size="sm" className="gap-1" onClick={() => onAddToCart(offer)}><ShoppingCart className="h-4 w-4" />Ajouter au panier à ce prix</Button>
          )}
          {side === 'client' && ['pending', 'accepted'].includes(offer.status) && (
            <Button size="sm" variant="ghost" onClick={() => act('cancel')} disabled={busy !== null}>Annuler</Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
