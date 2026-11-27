'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'

const FeaturesContext = createContext<Record<string, boolean>>({})
const LoadedContext = createContext(false)

export function FeaturesProvider({ children }: { children: ReactNode }) {
  const [features, setFeatures] = useState<Record<string, boolean>>({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    api.get<Record<string, boolean>>('/features').then(setFeatures).catch(() => null).finally(() => setLoaded(true))
  }, [])

  return (
    <FeaturesContext.Provider value={features}>
      <LoadedContext.Provider value={loaded}>{children}</LoadedContext.Provider>
    </FeaturesContext.Provider>
  )
}

/** Vrai si la fonctionnalité est activée par l'admin. */
export function useFeature(name: string): boolean {
  return useContext(FeaturesContext)[name] === true
}
/** Toutes les fonctionnalités (pour filtrer une liste, ex. le menu). */
export function useFeatures(): Record<string, boolean> {
  return useContext(FeaturesContext)
}
/** Vrai quand la liste des fonctionnalités est arrivée (ou que l'appel a échoué). */
export function useFeaturesLoaded(): boolean {
  return useContext(LoadedContext)
}
