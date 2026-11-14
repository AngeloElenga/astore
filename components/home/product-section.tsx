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
}) {
  if (props.products.length === 0 && !props.empty) return null

  return (
    <section className={`py-16 ${props.muted ? 'bg-muted/30' : 'bg-background'}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{props.title}</h2>
            <p className="mt-2 text-muted-foreground">{props.description}</p>
          </div>
          {props.href && (
            <Link href={props.href} className="hidden sm:block">
              <Button variant="ghost" className="gap-2">
                Voir tout
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>

        {props.products.length === 0 ? (
          props.empty
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {props.products.slice(0, 8).map((product) => (
              <CatalogProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}