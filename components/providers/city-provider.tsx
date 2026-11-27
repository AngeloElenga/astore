'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { COMMUNES } from '@/lib/communes'
import { DEFAULT_CITY, readCityCookie, writeCityCookie } from '@/lib/cities'

export interface City {
  name: string
  province: string
  communes: string[]
  center: { latitude: number; longitude: number }
}

interface CitiesResponse { multiCity: boolean; default: string; data: City[] }

interface CityValue {
  /** Plusieurs villes ouvertes (interrupteur « multi_city ») */
  multiCity: boolean
  cities: City[]
  /** Ville choisie par le visiteur (Kinshasa par défaut) */
  city: string
  setCity: (name: string) => void
  communesFor: (city?: string | null) => readonly string[]
  centerFor: (city?: string | null) => { lat: number; lng: number }
}

const KINSHASA: City = {
  name: DEFAULT_CITY, province: 'Kinshasa', communes: [...COMMUNES], center: { latitude: -4.3217, longitude: 15.3125 },
}

const CityContext = createContext<CityValue>({
  multiCity: false,
  cities: [KINSHASA],
  city: DEFAULT_CITY,
  setCity: () => {},
  communesFor: () => COMMUNES,
  centerFor: () => ({ lat: KINSHASA.center.latitude, lng: KINSHASA.center.longitude }),
})

/**
 * Couverture nationale : villes ouvertes et ville choisie par le visiteur (cookie, envoyé à l'API en X-City).
 * Tant que l'interrupteur « multi_city » est éteint, il n'y a que Kinshasa et rien ne change à l'écran.
 */
export function CityProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CitiesResponse | null>(null)
  const [city, setCityState] = useState<string>(DEFAULT_CITY)

  useEffect(() => {
    setCityState(readCityCookie())
    api.get<CitiesResponse>('/cities').then(setData).catch(() => null)
  }, [])

  const cities = useMemo(() => (data?.data?.length ? data.data : [KINSHASA]), [data])
  const multiCity = Boolean(data?.multiCity) && cities.length > 1

  // Ville du cookie fermée entre-temps : retour à la ville par défaut
  const current = cities.some((c) => c.name === city) ? city : (data?.default ?? DEFAULT_CITY)

  const find = useCallback((name?: string | null) => cities.find((c) => c.name.toLowerCase() === (name ?? '').trim().toLowerCase()), [cities])

  const setCity = useCallback((name: string) => {
    if (name === current) return
    writeCityCookie(name)
    // Les listes (produits, boutiques, accueil) viennent du serveur : on les recharge pour la nouvelle ville
    window.location.reload()
  }, [current])

  const value = useMemo<CityValue>(() => ({
    multiCity,
    cities,
    city: current,
    setCity,
    communesFor: (name) => find(name ?? current)?.communes ?? (find(DEFAULT_CITY)?.communes ?? COMMUNES),
    centerFor: (name) => {
      const c = (find(name ?? current) ?? KINSHASA).center
      return { lat: c.latitude, lng: c.longitude }
    },
  }), [multiCity, cities, current, setCity, find])

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>
}

export const useCities = () => useContext(CityContext)
