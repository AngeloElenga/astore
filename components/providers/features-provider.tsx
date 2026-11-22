'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'

const FeaturesContext = createContext<Record<string, boolean>>({})

export function FeaturesProvider({ children }: { children: ReactNode }) {
  const [features, setFeatures] = useState<Record<string, boolean>>({})

  useEffect(() => {
    api.get<Record<string, boolean>>('/features').then(setFeatures).catch(() => null)
  }, [])

  return <FeaturesContext.Provider value={features}>{children}</FeaturesContext.Provider>
}

/** Vrai si la fonctionnalité est activée par l'admin. */
export function useFeature(name: string): boolean {
  return useContext(FeaturesContext)[name] === true
}
/** Toutes les fonctionnalités (pour filtrer une liste, ex. le menu). */
export function useFeatures(): Record<string, boolean> {
  return useContext(FeaturesContext)
}
