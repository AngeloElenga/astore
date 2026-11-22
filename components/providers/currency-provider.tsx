'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/components/providers/auth-provider'
import type { Currency } from '@/lib/api-types'
import { api } from '@/lib/api'
import { displayPrice, type DisplayCurrency, type DisplayedPrice, type Rate } from '@/lib/currency'

const KEY = 'astore_currency'

interface CurrencyValue {
  /** Devise choisie pour voir les prix (null : celle de chaque boutique) */
  display: DisplayCurrency
  setDisplay: (c: DisplayCurrency) => void
  rate: Rate | null
  /** Prix converti dans la devise choisie (avec « ≈ » et le prix d'origine) */
  price: (amount: number, currency: Currency) => DisplayedPrice
}

const CurrencyContext = createContext<CurrencyValue>({
  display: null,
  setDisplay: () => {},
  rate: null,
  price: (amount, currency) => displayPrice(amount, currency, null, null),
})

function readStored(): DisplayCurrency {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'USD' || v === 'CDF' ? v : null
  } catch {
    return null
  }
}

/**
 * Comme les grandes plateformes : chacun voit les prix dans sa devise (approximatifs, au taux du jour),
 * le montant exact est calculé au paiement, et le vendeur est toujours payé dans sa propre devise.
 */
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [display, setDisplayState] = useState<DisplayCurrency>(null)
  const [rate, setRate] = useState<Rate | null>(null)

  useEffect(() => {
    setDisplayState(readStored())
    fetch('/bff/exchange-rate', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => r && setRate(r as Rate))
      .catch(() => null)
  }, [])

  // Le choix enregistré sur le compte suit la personne d'un appareil à l'autre
  useEffect(() => {
    const saved = user?.displayCurrency
    if (user && saved !== undefined && saved !== null) {
      setDisplayState(saved)
      try { localStorage.setItem(KEY, saved) } catch { /* ignoré */ }
    }
  }, [user])

  const setDisplay = useCallback((c: DisplayCurrency) => {
    setDisplayState(c)
    try {
      if (c) localStorage.setItem(KEY, c)
      else localStorage.removeItem(KEY)
    } catch { /* ignoré */ }
    if (user) api.put('/me/preferences/currency', { currency: c }).catch(() => null)
  }, [user])

  const price = useCallback((amount: number, currency: Currency) => displayPrice(amount, currency, display, rate), [display, rate])

  return <CurrencyContext.Provider value={{ display, setDisplay, rate, price }}>{children}</CurrencyContext.Provider>
}

export const useCurrency = () => useContext(CurrencyContext)
