'use client'

import { useState } from 'react'
import type { Product, ProductVariant } from '@/lib/api-types'
import { AddToCart } from '@/components/products/add-to-cart'
import { FavoriteButton } from '@/components/products/favorite-button'
import { ShareButton } from '@/components/products/share-button'
import { PriceTag } from '@/components/products/price-tag'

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

      <ShareButton title={product.name} product={product} whatsapp />
    </>
  )
}
