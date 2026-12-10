import type { Product } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

/** Prix lisible : « 25 $ », « dès 4 $ », « 20 $ au lieu de 25 $ (-20 %) » */
export function priceLine(product: Product): string {
  if (product.hasVariants && product.priceFrom !== undefined) {
    const range = product.priceTo !== undefined && product.priceTo > product.priceFrom
    return `${range ? 'dès ' : ''}${formatMoney(product.priceFrom, product.currency)}`
  }
  const final = product.finalPrice ?? product.price
  return product.onSale
    ? `${formatMoney(final, product.currency)} au lieu de ${formatMoney(product.price, product.currency)} (-${product.salePercent} %)`
    : formatMoney(final, product.currency)
}

/** Fiche produit envoyée sur WhatsApp (gras avec *…*, lisible sans ouvrir le lien). */
export function whatsappProductText(product: Product, url: string): string {
  const lines = [`*${product.name}*`, `💰 ${priceLine(product)}`]

  const options = Object.values(product.optionValues ?? {}).map((v) => v.join(', ')).filter(Boolean)
  if (options.length) lines.push(`🎨 Options : ${options.join(' — ')}`)

  for (const spec of (product.specList ?? []).slice(0, 4)) {
    lines.push(`• ${spec.label} : ${spec.value}${spec.unit ? ` ${spec.unit}` : ''}`)
  }

  if (product.vendor?.name) lines.push(`🏪 ${product.vendor.name}`)
  lines.push(product.stock > 0 ? '🚚 Livraison à domicile avec suivi' : '⚠️ Momentanément en rupture')
  lines.push('', `👉 Commander sur AStore : ${url}`)

  return lines.join('\n')
}
