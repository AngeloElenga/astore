'use client'

import { useEffect, useState } from 'react'
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react'
import { useAppearance } from '@/components/providers/appearance-provider'
import { useCurrency } from '@/components/providers/currency-provider'
import { useFeatures } from '@/components/providers/features-provider'
import { CityOptions } from '@/components/layout/city-picker'
import { useLanguage } from '@/components/providers/language-provider'
import { useDataSaver } from '@/components/providers/data-saver-provider'
import type { SaverChoice } from '@/lib/data-saver'
import { availableLangs } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PALETTES } from '@/lib/appearance'
import { cn } from '@/lib/utils'

const MODES = [
  { id: 'system', label: 'Système', icon: Monitor },
  { id: 'light', label: 'Clair', icon: Sun },
  { id: 'dark', label: 'Sombre', icon: Moon },
] as const

/** Choix de la couleur et du mode clair / sombre. */
export function AppearanceOptions({ compact = false }: { compact?: boolean }) {
  const { palette, setPalette, mode, setMode } = useAppearance()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Couleur</p>
        <div className={cn('grid gap-2', compact ? 'grid-cols-5' : 'grid-cols-3 sm:grid-cols-5')}>
          {PALETTES.map((p) => {
            const active = mounted && palette === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPalette(p.id)}
                aria-pressed={active}
                aria-label={p.name}
                title={p.name}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-lg border p-2 text-xs transition-colors hover:bg-muted',
                  active ? 'border-primary ring-2 ring-primary/30' : 'border-border',
                )}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full shadow-inner" style={{ backgroundColor: p.swatch }}>
                  {active && <Check className="h-4 w-4 text-white" />}
                </span>
                {!compact && <span className="text-muted-foreground">{p.name}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Affichage</p>
        <div className="grid grid-cols-3 gap-2">
          {MODES.map((m) => {
            const active = mounted && mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                aria-pressed={active}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted',
                  active ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border text-muted-foreground',
                )}
              >
                <m.icon className="h-4 w-4" />
                {m.label}
              </button>
            )
          })}
        </div>
        {!compact && <p className="mt-2 text-xs text-muted-foreground">« Système » suit le réglage de votre téléphone ou ordinateur.</p>}
      </div>
    </div>
  )
}

/** Langue du site : français, lingala, kiswahili, et l'anglais, le portugais ou l'espagnol quand l'admin les ouvre. */
export function LanguageOptions() {
  const { lang, setLang } = useLanguage()
  const langs = availableLangs(useFeatures())
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground">Langue</p>
      <div className="grid grid-cols-3 gap-2" translate="no">
        {langs.map((l) => {
          const active = mounted && lang === l.code
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => lang !== l.code && setLang(l.code)}
              aria-pressed={active}
              className={cn(
                'rounded-lg border px-2 py-2 text-xs transition-colors hover:bg-muted',
                active ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {l.label}
            </button>
          )
        })}
      </div>
      {mounted && lang !== 'fr' && (
        <p className="mt-2 text-xs text-muted-foreground">Les traductions sont automatiques sur une partie du site : certains textes restent en français.</p>
      )}
    </div>
  )
}

const CURRENCIES = [
  { id: null, label: 'Celle de la boutique' },
  { id: 'USD', label: 'Dollars ($)' },
  { id: 'CDF', label: 'Francs (FC)' },
] as const

/** Devise dans laquelle la personne veut voir les prix. */
export function CurrencyOptions() {
  const { display, setDisplay, rate } = useCurrency()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground">Afficher les prix en</p>
      <div className="grid grid-cols-3 gap-2">
        {CURRENCIES.map((c) => {
          const active = mounted && display === c.id
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => setDisplay(c.id)}
              aria-pressed={active}
              className={cn(
                'rounded-lg border px-2 py-2 text-xs transition-colors hover:bg-muted',
                active ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {c.label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {rate && !rate.isStale
          ? <>Taux du jour : 1 $ = {Math.round(rate.usdToCdf).toLocaleString('fr-FR')} FC. Les prix convertis sont indicatifs ; le montant exact s&apos;affiche avant de payer.</>
          : 'Les prix sont affichés dans la devise de chaque boutique.'}
      </p>
    </div>
  )
}

const SAVER: { id: SaverChoice; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'on', label: 'Activé' },
  { id: 'off', label: 'Désactivé' },
]

/** Économie de données : moins d'images, cartes à la demande, rafraîchissements espacés. */
export function DataSaverOptions() {
  const { choice, saving, setChoice } = useDataSaver()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground">Économie de données</p>
      <div className="grid grid-cols-3 gap-2">
        {SAVER.map((s) => {
          const active = mounted && choice === s.id
          return (
            <button key={s.id} type="button" onClick={() => setChoice(s.id)} aria-pressed={active}
              className={cn('rounded-lg border px-2 py-2 text-xs transition-colors hover:bg-muted',
                active ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border text-muted-foreground')}>
              {s.label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {mounted && saving ? 'Actif : moins d’images, cartes chargées à la demande, rafraîchissements espacés.' : '« Auto » s’active avec l’économiseur de données du téléphone ou en 2G.'}
      </p>
    </div>
  )
}

/** Bouton de l'en-tête : ouvre le choix de l'apparence et de la devise. */
export function AppearanceButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Couleur, thème, langue et devise">
          <Palette className="h-5 w-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[80vh] w-80 space-y-5 overflow-y-auto">
        <CityOptions />
        <LanguageOptions />
        <AppearanceOptions compact />
        <CurrencyOptions />
        <DataSaverOptions />
      </PopoverContent>
    </Popover>
  )
}
