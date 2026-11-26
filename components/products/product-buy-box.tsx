'use client'

import { useState } from 'react'
import type { Product, ProductVariant } from '@/lib/api-types'
import { AddToCart } from '@/components/products/add-to-cart'
import { FavoriteButton } from '@/components/products/favorite-button'
import { ShareButton } from '@/components/products/share-button'
import { PriceTag } from '@/components/products/price-tag'
import { formatMoney } from '@/lib/format'
import { AddToWishlist } from '@/components/products/add-to-wishlist'

/** Prix + choix des options + panier : le prix affiché est toujours celui de l'option choisie. */
export function ProductBuyBox({ product }: { product: Product }) {
  const initial = product.variants?.find((v) => v.id === product.defaultVariantId) ?? null
  const [variant, setVariant] = useState<ProductVariant | null>(initial)

  const stock = product.hasVariants ? variant?.stock ?? 0 : product.stock

  return (
    <>
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-4">
          <PriceTag product={product} variant={variant} size="lg" />
          {stock > 0 && <p className="text-sm text-success">{stock} en stock</p>}
        </div>
        {product.hasVariants && (
          <p className="text-sm text-muted-foreground">
            {variant ? <>Prix pour : <strong className="text-foreground">{variant.label}</strong></> : 'Choisissez une option pour voir son prix.'}
          </p>
        )}
      </div>

      <div className="flex items-end gap-2">
        <div className="flex-1"><AddToCart product={product} initialVariant={initial} onVariantChange={setVariant} /></div>
        <FavoriteButton productId={product.id} variant="button" />
        <ShareButton title={product.name} product={product} />
      </div>

      {product.deposit && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/20">
          <p className="font-medium">Réservation avec acompte : {formatMoney(product.deposit.amount, product.currency)} ({product.deposit.percent} %)</p>
          <p className="text-muted-foreground">Payez l&apos;acompte en ligne, venez voir l&apos;article à la boutique et payez le reste sur place. Acompte remboursé si la boutique annule.</p>
        </div>
      )}
      {product.sizeClass && product.sizeClass !== 'standard' && !product.deposit && (
        <p className="text-xs text-muted-foreground">Colis {product.sizeClass === 'xl' ? 'très volumineux' : 'volumineux'} : livré par un livreur équipé d&apos;un véhicule adapté (supplément de livraison).</p>
      )}
      <ShareButton title={product.name} product={product} whatsapp />
      <AddToWishlist product={product} variant={variant} />
    </>
  )
}
