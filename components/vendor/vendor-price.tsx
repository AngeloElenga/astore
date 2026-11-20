import { Badge } from '@/components/ui/badge'
import type { Product } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

/** Prix vu par le vendeur : fourchette des variantes, prix promo, nombre d'options. */
export function VendorPrice({ product, className = '' }: { product: Product; className?: string }) {
  const variants = (product.variants ?? []).filter((v) => v.isActive)

  if (variants.length > 0) {
    const prices = variants.map((v) => v.finalPrice)
    const min = Math.min(...prices)
    const max = Math.max(...prices)
    return (
      <div className={className}>
        <p className="whitespace-nowrap font-semibold text-primary">
          {min === max ? formatMoney(min, product.currency) : `${formatMoney(min, product.currency)} – ${formatMoney(max, product.currency)}`}
        </p>
        <p className="text-xs text-muted-foreground">{variants.length} variante{variants.length > 1 ? 's' : ''}</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <p className="whitespace-nowrap font-semibold text-primary">{formatMoney(product.finalPrice ?? product.price, product.currency)}</p>
      {product.onSale && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="line-through">{formatMoney(product.price, product.currency)}</span>
          <Badge className="h-4 bg-red-600 px-1 text-[10px] text-white">-{product.salePercent} %</Badge>
        </p>
      )}
    </div>
  )
}

/** Stock vu par le vendeur : total, et détail des variantes épuisées. */
export function VendorStock({ product }: { product: Product }) {
  const variants = (product.variants ?? []).filter((v) => v.isActive)
  const empty = variants.filter((v) => v.stock <= 0)
  return (
    <div>
      <span className={product.stock < 10 ? 'font-medium text-destructive' : 'text-foreground'}>{product.stock}</span>
      {empty.length > 0 && (
        <p className="text-xs text-destructive" title={empty.map((v) => v.label).join(', ')}>
          {empty.length} option{empty.length > 1 ? 's' : ''} épuisée{empty.length > 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
