'use client'

import { useState } from 'react'
import type { Product, ProductVariant } from '@/lib/api-types'
import { AddToCart } from '@/components/products/add-to-cart'
import { FavoriteButton } from '@/components/products/favorite-button'
import { ShareButton } from '@/components/products/share-button'
import { PriceTag } from '@/components/products/price-tag'
import { formatMoney } from '@/lib/format'
import { AddToWishlist } from '@/components/products/add-to-wishlist'
import { seasonList } from '@/lib/labels'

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

      {(product.vendor?.isProducer || product.freshToday || product.harvestedAt || seasonList(product.seasonMonths).length > 0) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {product.vendor?.isProducer && (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 font-medium text-green-800 dark:bg-green-950/40 dark:text-green-300">
              <span>Direct producteur</span>{product.vendor.productionPlace && <span translate="no"> · {product.vendor.productionPlace}</span>}
            </span>
          )}
          {product.freshToday
            ? <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-medium text-white">Frais du jour</span>
            : product.harvestedAt && <span className="text-muted-foreground">Récolté le <span>{product.harvestedAt.slice(8, 10)}/{product.harvestedAt.slice(5, 7)}</span></span>}
          {seasonList(product.seasonMonths).length > 0 && (
            <span className={product.inSeason === false ? 'font-medium text-destructive' : 'text-muted-foreground'}>
              <span>{product.inSeason === false ? 'Hors saison' : 'De saison'}</span>
              {' · '}
              {seasonList(product.seasonMonths).map((m, i) => <span key={m}>{i > 0 && ', '}<span>{m}</span></span>)}
            </span>
          )}
        </div>
      )}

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
