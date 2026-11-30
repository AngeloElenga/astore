'use client'

import type { Product, ProductVariant } from '@/lib/api-types'
import { useCurrency } from '@/components/providers/currency-provider'
import { unitSuffix } from '@/lib/labels'

/**
 * Prix affiché au client.
 * - Produit simple : prix (promo comprise), ancien prix barré.
 * - Produit à variantes sur une liste : « dès X » si les prix diffèrent.
 * - Variante choisie (fiche produit) : son prix exact.
 */
export function PriceTag({ product, variant, size = 'md' }: { product: Product; variant?: ProductVariant | null; size?: 'md' | 'lg' }) {
  const { price } = useCurrency()
  const big = size === 'lg'
  // Prix d'origine de la boutique, rappelé quand on affiche une conversion
  const origin = (text: string | null) => text && (
    <span className={`basis-full text-muted-foreground ${big ? 'text-sm' : 'text-[11px]'}`}>{text} en boutique</span>
  )
  const main = `font-bold text-primary ${big ? 'text-4xl' : 'truncate text-lg'}`
  // « / caisse », « / kg » : unité de vente, rien pour une pièce
  const per = unitSuffix(product.unit, product.unitLabel)
  const unitTag = per && <span className={`text-muted-foreground ${big ? 'text-base' : 'text-xs'}`}>{per.trim()}</span>

  // Produit à variantes, aucune choisie : fourchette
  if (product.hasVariants && !variant && product.priceFrom !== undefined) {
    const range = product.priceTo !== undefined && product.priceTo > product.priceFrom
    const from = price(product.priceFrom, product.currency)
    return (
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
        {range && <span className={`text-muted-foreground ${big ? 'text-base' : 'text-xs'}`}>dès</span>}
        <span className={main}>{from.text}</span>
        {unitTag}
        {origin(from.original)}
      </span>
    )
  }

  // La promotion du produit s'applique aux variantes qui n'ont pas leur propre prix
  const final = variant ? variant.finalPrice : (product.finalPrice ?? product.price)
  const regular = variant ? (variant.price ?? product.price) : product.price
  const discounted = final < regular
  const now = price(final, product.currency)
  const before = price(regular, product.currency)

  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
      <span className={main}>{now.text}</span>
      {unitTag}
      {discounted && (
        <>
          <span className={`text-muted-foreground line-through ${big ? 'text-lg' : 'text-xs'}`}>{before.text.replace('≈ ', '')}</span>
          {big && (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-sm font-semibold text-white">-{Math.round((1 - final / regular) * 100)} %</span>
          )}
        </>
      )}
      {origin(now.original)}
    </span>
  )
}

/** Badge « -20 % » posé sur la photo d'un produit en promotion. */
export function SaleBadge({ product }: { product: Product }) {
  if (!product.onSale || !product.salePercent) return null
  return (
    <span className="absolute left-2 top-2 z-10 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white shadow">
      -{product.salePercent} %
    </span>
  )
}

/** « 33 cl · 1 L · 5 L » : les options d'un produit, sous son prix dans les listes. */
export function OptionsSummary({ product }: { product: Product }) {
  const groups = Object.values(product.optionValues ?? {})
  if (!product.hasVariants || groups.length === 0) return null
  const text = groups.map((values) => values.join(' · ')).join(' — ')
  return <p className="truncate text-xs text-muted-foreground" title={text}>{text}</p>
}
