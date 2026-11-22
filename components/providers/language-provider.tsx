'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { readLangCookie, writeLangCookie, type Lang } from '@/lib/i18n'
import { startTranslator } from '@/lib/translator'

const loaders: Record<Exclude<Lang, 'fr'>, () => Promise<{ default: Record<string, string> }>> = {
  ln: () => import('@/locales/ln.json'),
  sw: () => import('@/locales/sw.json'),
}

interface LanguageValue { lang: Lang; setLang: (lang: Lang) => void }

const LanguageContext = createContext<LanguageValue>({ lang: 'fr', setLang: () => {} })

/** Langue choisie (cookie) : la page est traduite dans le navigateur, le français reste la langue de référence. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('fr')

  useEffect(() => { setLangState(readLangCookie()) }, [])

  useEffect(() => {
    const html = document.documentElement
    html.lang = lang
    if (lang === 'fr') {
      html.removeAttribute('data-i18n-pending')
      return
    }
    let stop: (() => void) | null = null
    let cancelled = false
    loaders[lang]().then((m) => {
      if (cancelled) return
      stop = startTranslator(m.default)
      html.removeAttribute('data-i18n-pending')
    }).catch(() => html.removeAttribute('data-i18n-pending'))
    return () => { cancelled = true; stop?.() }
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    writeLangCookie(next)
    // Retour au français (ou changement de langue) : la page est rechargée pour repartir des textes d'origine
    if (lang !== 'fr' || next === 'fr') {
      window.location.reload()
      return
    }
    setLangState(next)
  }, [lang])

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
