'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Users } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { usePublicInfo } from '@/hooks/use-public-info'
import { Button } from '@/components/ui/button'
import type { Product } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

/** Fiche produit : « Achetez à plusieurs » — ouvrir un groupe, payer, puis partager le lien. */
export function GroupBuyBox({ product }: { product: Product }) {
  const router = useRouter()
  const { user } = useAuth()
  const enabled = useFeature('group_buy')
  const maxQuantity = usePublicInfo().rules.groupBuyMaxQuantity ?? 5
  const variants = (product.variants ?? []).filter((v) => v.isActive && v.stock > 0)
  const [variantId, setVariantId] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1)

  const offer = product.groupBuy
  if (!enabled || !offer || (user && user.role !== 'client') || product.stock <= 0) return null

  const normal = product.finalPrice ?? product.price
  const saving = Math.max(0, Math.round((1 - offer.price / normal) * 100))
  const duration = offer.hours >= 48 && offer.hours % 24 === 0 ? `${offer.hours / 24} jours` : `${offer.hours} h`

  function start() {
    const params = new URLSearchParams({ groupe: 'new', produit: String(product.id), qte: String(quantity) })
    if (variantId) params.set('variante', String(variantId))
    const target = `/commander?${params.toString()}`
    router.push(user ? target : `/connexion?redirect=${encodeURIComponent(target)}`)
  }

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Users className="h-4 w-4" /></span>
        <div className="space-y-0.5 text-sm">
          <p className="font-semibold">
            Achat groupé : {formatMoney(offer.price, product.currency)} <span className="font-normal text-muted-foreground line-through">{formatMoney(normal, product.currency)}</span>
            {saving > 0 && <span className="ml-1 rounded bg-green-600 px-1.5 py-0.5 text-xs font-medium text-white">-{saving} %</span>}
          </p>
          <p className="text-muted-foreground">
            Ouvrez un groupe et invitez vos proches : dès que {offer.size} personnes ont payé (en {duration} au plus), tout le monde a ce prix.
            Sinon, chacun est remboursé.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        {variants.length > 0 && (
          <select aria-label="Option" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={variantId ?? ''} onChange={(e) => setVariantId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Choisir l&apos;option…</option>
            {variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        )}
        <select aria-label="Quantité" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
          {Array.from({ length: Math.min(maxQuantity, product.stock) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <Button size="sm" className="gap-2" onClick={start} disabled={variants.length > 0 && !variantId}>
          <Users className="h-4 w-4" /> Ouvrir un groupe
        </Button>
      </div>
    </div>
  )
}
