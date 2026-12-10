import type { Currency } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

/** null : les prix restent dans la devise de chaque boutique */
export type DisplayCurrency = Currency | null

export interface Rate { usdToCdf: number; marginPercent: number; isStale: boolean; updatedAt: string }

/** Même calcul que le serveur au paiement : conversion au taux du jour, marge comprise. */
export function convert(amount: number, from: Currency, to: Currency, rate: Rate): number {
  if (from === to) return amount
  const raw = from === 'USD' ? amount * rate.usdToCdf : amount / rate.usdToCdf
  const withMargin = raw * (1 + rate.marginPercent / 100)
  return to === 'CDF' ? Math.round(withMargin) : Math.round(withMargin * 100) / 100
}

export interface DisplayedPrice {
  /** Prix principal à afficher */
  text: string
  /** Prix d'origine de la boutique quand on a converti (« 35,00 $ ») */
  original: string | null
  converted: boolean
  value: number
  currency: Currency
}

export function displayPrice(amount: number, currency: Currency, target: DisplayCurrency, rate: Rate | null): DisplayedPrice {
  if (!target || target === currency || !rate || rate.isStale) {
    return { text: formatMoney(amount, currency), original: null, converted: false, value: amount, currency }
  }
  const value = convert(amount, currency, target, rate)
  return { text: `≈ ${formatMoney(value, target)}`, original: formatMoney(amount, currency), converted: true, value, currency: target }
}
