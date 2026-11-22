'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { IosInstallSteps } from '@/components/pwa/install-instructions'
import { hasChosenAppearance } from '@/lib/appearance'
import { canPromptInstall, isIosSafari, isStandalone, onInstallAvailabilityChange, promptInstall } from '@/lib/pwa'

const DISMISS_KEY = 'astore_install_dismissed_at'
const VISITS_KEY = 'astore_visits'
const SNOOZE_DAYS = 14

function snoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    return Date.now() - at < SNOOZE_DAYS * 86400000
  } catch {
    return true
  }
}

/**
 * Enregistre le service worker (application installable, page hors connexion, notifications)
 * et propose d'installer l'application, sans insister : après le choix du thème, et pas plus
 * d'une fois toutes les deux semaines si la personne refuse.
 */
export function PwaProvider() {
  const [show, setShow] = useState<'android' | 'ios' | null>(null)
  const [iosHelp, setIosHelp] = useState(false)

  // Service worker
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const dev = process.env.NODE_ENV !== 'production'
    navigator.serviceWorker.register(`/sw.js${dev ? '?dev=1' : ''}`, { scope: '/' }).catch(() => null)
  }, [])

  // Invitation à installer
  useEffect(() => {
    if (isStandalone()) return

    let visits = 1
    try {
      const previous = Number(localStorage.getItem(VISITS_KEY) ?? 0)
      if (!sessionStorage.getItem('astore_counted')) {
        visits = previous + 1
        localStorage.setItem(VISITS_KEY, String(visits))
        sessionStorage.setItem('astore_counted', '1')
      } else {
        visits = Math.max(previous, 1)
      }
    } catch { /* ignoré */ }

    const decide = () => {
      if (snoozed() || !hasChosenAppearance()) return
      if (canPromptInstall()) setShow('android')
      else if (isIosSafari()) setShow('ios')
    }

    // Première visite : on laisse le temps de découvrir le site ; ensuite, plus vite
    const timer = setTimeout(decide, visits > 1 ? 4000 : 25000)
    const off = onInstallAvailabilityChange(() => {
      if (!canPromptInstall()) setShow((s) => (s === 'android' ? null : s))
    })
    const afterChoice = () => setTimeout(decide, 15000)
    window.addEventListener('astore:appearance-chosen', afterChoice)
    return () => {
      clearTimeout(timer)
      off()
      window.removeEventListener('astore:appearance-chosen', afterChoice)
    }
  }, [])

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ignoré */ }
    setShow(null)
  }

  async function install() {
    if (show === 'ios') return setIosHelp(true)
    const accepted = await promptInstall()
    if (!accepted) dismiss()
    else setShow(null)
  }

  return (
    <>
      {show && (
        <div className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border bg-background p-3 shadow-xl sm:left-auto sm:right-4 sm:top-auto sm:bottom-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">Installer l&apos;application AStore</p>
            <p className="text-xs text-muted-foreground">Accès en un toucher, plein écran, alertes de vos commandes.</p>
          </div>
          <Button size="sm" className="gap-1" onClick={install}><Download className="h-4 w-4" />Installer</Button>
          <button type="button" aria-label="Plus tard" onClick={dismiss} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}

      <Dialog open={iosHelp} onOpenChange={(o) => { setIosHelp(o); if (!o) dismiss() }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Installer sur iPhone</DialogTitle>
            <DialogDescription>Trois gestes dans Safari, et AStore s&apos;ouvre comme une application.</DialogDescription>
          </DialogHeader>
          <IosInstallSteps />
          <Link href="/application" className="text-center text-sm font-medium text-primary hover:underline" onClick={() => setIosHelp(false)}>Plus d&apos;aide</Link>
        </DialogContent>
      </Dialog>
    </>
  )
}
