'use client'

import Link from 'next/link'
import { MapPin, Package, Star, Store, Sprout } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { VerificationBadge } from '@/components/vendor/verification-badge'
import { FavoriteShopButton } from '@/components/storefront/favorite-shop-button'
import type { ShopCard as Shop } from '@/lib/api-types'

/**
 * Carte d'une boutique, identique dans l'annuaire et dans les favoris :
 * l'API renvoie la même forme aux deux endroits (App\Support\VendorCard).
 */
export function ShopCard({ shop }: { shop: Shop }) {
  return (
    <Link
      href={`/vendeurs/${shop.id}`}
      className="group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
    >
      <div className="relative h-28 bg-gradient-to-br from-primary/20 to-accent/20">
        {shop.banner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shop.banner} alt="" className="h-full w-full object-cover" loading="lazy" />
        )}
        <div className="absolute -bottom-7 left-4 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-background bg-card shadow">
          {shop.logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={shop.logo} alt="" className="h-full w-full object-cover" />
            : <Store className="h-7 w-7 text-primary" />}
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-2">
          {shop.isTemporarilyClosed
            ? <Badge className="bg-muted text-muted-foreground">Fermée</Badge>
            : shop.isOpenNow !== null && (
              <Badge className={shop.isOpenNow ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'}>
                {shop.isOpenNow ? 'Ouverte' : 'Fermée en ce moment'}
              </Badge>
            )}
          <FavoriteShopButton vendorId={shop.id} />
        </div>
      </div>
      <div className="space-y-2 p-4 pt-9">
        <p className="flex items-center gap-1.5 truncate font-semibold text-foreground group-hover:text-primary">
          {shop.businessName}
          {shop.featured && (
            <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Recommandée</span>
          )}
          <VerificationBadge tier={shop.verification} size="sm" />
        </p>
        {shop.isProducer && (
          <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
            <Sprout className="h-3 w-3" />
            Direct producteur{shop.productionPlace ? ` · ${shop.productionPlace}` : ''}
          </span>
        )}
        {(shop.slogan || shop.description) && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{shop.slogan || shop.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {[shop.district, shop.city].filter(Boolean).join(', ')}
            {shop.distanceKm !== null && ` · ${shop.distanceKm} km`}
          </span>
          <span className="flex items-center gap-1">
            <Package className="h-3 w-3" />
            {shop.productsCount} produit{shop.productsCount > 1 ? 's' : ''}
          </span>
          {shop.rating.count > 0 && (
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
              {shop.rating.average?.toFixed(1)} ({shop.rating.count})
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
