import type { Currency } from '@/lib/api-types'

export function formatMoney(amount: number, currency: Currency): string {
  return currency === 'CDF'
    ? `${Math.round(amount).toLocaleString('fr-FR')} FC`
    : `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}