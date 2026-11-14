'use client'

import Link from 'next/link'
import { MapPin, ShoppingCart, Star, Store } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { FavoriteButton } from '@/components/products/favorite-button'
import { useCart } from '@/components/providers/cart-provider'
import type { Product } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

export function CatalogProductCard({ product }: { product: Product }) {
  const { add } = useCart()
  const image = product.thumbnails[0] ?? product.images[0]

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:shadow-lg">
      <div className="relative">
        <Link href={`/produits/${product.id}`} className="relative block aspect-square overflow-hidden bg-muted">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Pas d'image</div>
          )}
          {product.stock > 0 && product.stock < 10 && (
            <Badge className="absolute left-2 top-2 bg-warning text-warning-foreground">Stock limité</Badge>
          )}
          {product.stock <= 0 && (
            <Badge className="absolute left-2 top-2 bg-destructive text-destructive-foreground">Rupture de stock</Badge>
          )}
        </Link>

        <FavoriteButton productId={product.id} className="absolute right-2 top-2" />
      </div>

      <CardContent className="flex flex-1 flex-col p-4">
        {/* Hauteur fixe pour chaque bloc : toutes les cartes ont la même taille */}
        <div className="mb-2 h-5">
          {product.category && (
            <Badge variant="secondary" className="max-w-full truncate text-xs">{product.category.name}</Badge>
          )}
        </div>

        <Link href={`/produits/${product.id}`}>
          <h3 className="line-clamp-2 min-h-[2.75rem] font-semibold leading-snug text-foreground transition-colors hover:text-primary">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">{product.description}</p>

        {product.vendor && (
          <Link
            href={`/vendeurs/${product.vendor.id}`}
            className="mt-3 flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{product.vendor.name}</span>
          </Link>
        )}

        <div className="mt-1 flex h-4 items-center gap-3 text-xs text-muted-foreground">
          {product.rating.count > 0 ? (
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
              {product.rating.average?.toFixed(1)} ({product.rating.count})
            </span>
          ) : (
            <span>Nouveau</span>
          )}
          {product.distanceKm !== undefined && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {product.distanceKm.toLocaleString('fr-FR')} km
            </span>
          )}
        </div>

        {/* Collé en bas de la carte */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <p className="truncate text-lg font-bold text-primary">{formatMoney(product.price, product.currency)}</p>
          <Button size="sm" onClick={() => add(product, 1)} disabled={product.stock <= 0} className="shrink-0 gap-1">
            <ShoppingCart className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Ajouter</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}