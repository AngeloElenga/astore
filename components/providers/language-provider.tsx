'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useFeatures, useFeaturesLoaded } from '@/components/providers/features-provider'
import { availableLangs, detectLang, hasAnyLangCookie, readLangCookie, writeLangCookie, type Lang } from '@/lib/i18n'
import { startTranslator } from '@/lib/translator'

const loaders: Record<Exclude<Lang, 'fr'>, () => Promise<{ default: Record<string, string> }>> = {
  ln: () => import('@/locales/ln.json'),
  sw: () => import('@/locales/sw.json'),
  en: () => import('@/locales/en.json'),
  pt: () => import('@/locales/pt.json'),
  es: () => import('@/locales/es.json'),
}

interface LanguageValue { lang: Lang; setLang: (lang: Lang) => void }

const LanguageContext = createContext<LanguageValue>({ lang: 'fr', setLang: () => {} })

/**
 * Langue du site : la page est traduite dans le navigateur, le français reste la langue de référence.
 * Ordre de priorité : le choix fait à la main (cookie), puis celui du compte, puis la langue du téléphone ou du
 * navigateur si l'admin l'a ouverte, sinon le français. Une langue éteinte par l'admin revient au français.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const features = useFeatures()
  const loaded = useFeaturesLoaded()
  const [saved, setSaved] = useState<Lang>('fr')

  useEffect(() => { setSaved(readLangCookie()) }, [])

  // Première visite : langue du téléphone (anglais, portugais, espagnol) si elle est ouverte
  useEffect(() => {
    if (!loaded || hasAnyLangCookie()) return
    const detected = detectLang(features)
    if (detected && detected !== 'fr') {
      writeLangCookie(detected, true)
      setSaved(detected)
    }
  }, [loaded, features])

  // Langue enregistrée mais éteinte par l'admin : français (le cookie est gardé si elle revient)
  const open = useMemo(() => availableLangs(features).map((l) => l.code as Lang), [features])
  const lang: Lang = saved === 'fr' || ['ln', 'sw'].includes(saved) || (loaded && open.includes(saved)) ? saved : 'fr'

  useEffect(() => {
    const html = document.documentElement
    // Langue optionnelle en attente des interrupteurs : la page reste masquée (1,5 s au plus, voir LANG_BOOT_SCRIPT)
    if (lang === 'fr' && saved !== 'fr' && !loaded) return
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
  }, [lang, saved, loaded])

  const setLang = useCallback((next: Lang) => {
    writeLangCookie(next)
    // Retour au français (ou changement de langue) : la page est rechargée pour repartir des textes d'origine
    if (lang !== 'fr' || next === 'fr') {
      window.location.reload()
      return
    }
    setSaved(next)
  }, [lang])

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
