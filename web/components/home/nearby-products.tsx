'use client'

import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CatalogProductCard } from '@/components/products/catalog-product-card'
import { api, query } from '@/lib/api'
import type { HomeFeed, Product } from '@/lib/api-types'

type State = 'idle' | 'locating' | 'done' | 'denied' | 'error'

export function NearbyProducts() {
  const [state, setState] = useState<State>('idle')
  const [products, setProducts] = useState<Product[]>([])

  function locate() {
    if (!('geolocation' in navigator)) {
      setState('error')
      return
    }

    setState('locating')

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const feed = await api.get<HomeFeed>(`/home${query({ lat: coords.latitude, lng: coords.longitude })}`)
          setProducts(feed.nearYou)
          setState('done')
        } catch {
          setState('error')
        }
      },
      (error) => setState(error.code === error.PERMISSION_DENIED ? 'denied' : 'error'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }

  return (
    <section className="bg-background py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">Près de chez vous</h2>
          <p className="mt-2 text-muted-foreground">Des boutiques proches : livraison plus rapide et moins chère.</p>
        </div>

        {state === 'done' && products.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {products.slice(0, 8).map((product) => (
              <CatalogProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed p-8 text-center">
            <MapPin className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground">
              {state === 'done' && "Aucune boutique à moins de 5 km pour l'instant."}
              {state === 'denied' && "La localisation est refusée. Autorisez-la dans votre navigateur pour voir les boutiques proches."}
              {state === 'error' && "Impossible de vous localiser pour le moment."}
              {(state === 'idle' || state === 'locating') && 'Votre position sert uniquement à trouver les boutiques proches.'}
            </p>
            {state !== 'done' && (
              <Button onClick={locate} disabled={state === 'locating'} className="gap-2">
                <MapPin className="h-4 w-4" />
                {state === 'locating' ? 'Localisation…' : 'Voir les produits près de moi'}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}