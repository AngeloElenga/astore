import type { Currency } from '@/lib/api-types'

export function formatMoney(amount: number | null | undefined, currency: Currency | null | undefined): string {
  // Tolère null/undefined/NaN : affiche 0 plutôt que de faire planter l'UI.
  const value = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0
  const safeCurrency: Currency = currency === 'CDF' ? 'CDF' : 'USD'

  return safeCurrency === 'CDF'
    ? `${Math.round(value).toLocaleString('fr-FR')} FC`
    : `${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}