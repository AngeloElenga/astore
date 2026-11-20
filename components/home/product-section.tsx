import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CatalogProductCard } from '@/components/products/catalog-product-card'
import type { Product } from '@/lib/api-types'

export function ProductSection(props: {
  title: string
  description: string
  products: Product[]
  href?: string
  muted?: boolean
  empty?: ReactNode
  /** Nombre maximum de produits affichés (par défaut 10). */
  limit?: number
}) {
  if (props.products.length === 0 && !props.empty) return null

  const limit = props.limit ?? 10
  const displayed = props.products.slice(0, limit)
  const hasMore = props.products.length > limit

  return (
    <section
      aria-labelledby={`section-${slugify(props.title)}`}
      className={`py-6 sm:py-8 ${props.muted ? 'bg-muted/30' : 'bg-background'}`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={`section-${slugify(props.title)}`}
              className="text-lg font-bold text-foreground sm:text-xl"
            >
              {props.title}
            </h2>
            <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
              {props.description}
            </p>
          </div>
          {props.href && (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden shrink-0 gap-1.5 sm:inline-flex"
            >
              <Link href={props.href}>
                Voir tout
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        {displayed.length === 0 ? (
          props.empty
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {displayed.map((product) => (
                <CatalogProductCard key={product.id} product={product} />
              ))}
            </div>

            {/* Lien « Voir tout » sur mobile, sous la grille */}
            {props.href && hasMore && (
              <div className="mt-4 flex justify-center sm:hidden">
                <Button asChild variant="outline" size="sm" className="gap-1.5 bg-transparent">
                  <Link href={props.href}>
                    Voir tout ({props.products.length})
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** Génère un identifiant DOM à partir d'un titre (pour aria-labelledby). */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // retire les accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}