'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ThemeProvider, useTheme } from 'next-themes'
import { PALETTES, readPalette, storePalette, type PaletteId } from '@/lib/appearance'

interface AppearanceValue {
  palette: PaletteId
  setPalette: (id: PaletteId) => void
  /** 'system' | 'light' | 'dark' */
  mode: string
  setMode: (mode: 'system' | 'light' | 'dark') => void
  /** Mode réellement affiché (le système résolu) */
  resolvedMode: 'light' | 'dark'
}

const AppearanceContext = createContext<AppearanceValue | null>(null)

function PaletteLayer({ children }: { children: ReactNode }) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [palette, setPaletteState] = useState<PaletteId>('rouge')

  useEffect(() => setPaletteState(readPalette()), [])

  const setPalette = useCallback((id: PaletteId) => {
    storePalette(id)
    setPaletteState(id)
  }, [])

  const resolvedMode = resolvedTheme === 'dark' ? 'dark' : 'light'

  // Barre d'état du téléphone (application installée) aux couleurs choisies
  useEffect(() => {
    const color = resolvedMode === 'dark' ? '#0b0f1a' : PALETTES.find((p) => p.id === palette)?.swatch ?? '#d0392a'
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.content = color
  }, [palette, resolvedMode])

  return (
    <AppearanceContext.Provider value={{ palette, setPalette, mode: theme ?? 'system', setMode: setTheme, resolvedMode }}>
      {children}
    </AppearanceContext.Provider>
  )
}

/** Thème clair / sombre (par défaut : celui du système) et couleur de l'application. */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="astore_mode">
      <PaletteLayer>{children}</PaletteLayer>
    </ThemeProvider>
  )
}

export function useAppearance(): AppearanceValue {
  const value = useContext(AppearanceContext)
  if (!value) throw new Error('useAppearance doit être utilisé dans AppearanceProvider')
  return value
}
