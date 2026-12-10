'use client'

import { useEffect, useState } from 'react'
import { BellRing, X } from 'lucide-react'
import { askSystemNotify, onSoundStateChange, soundEnabled, soundLocked, systemNotifyPermission, unlockSound } from '@/lib/sound'
import { registerPush } from '@/lib/push'

/**
 * Les navigateurs coupent le son tant que la personne n'a pas touché la page.
 * Ce bandeau le dit clairement et débloque le son (et les alertes du système) en un toucher.
 */
export function SoundUnlockBanner() {
  const [show, setShow] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const check = () => setShow(soundEnabled() && (soundLocked() || systemNotifyPermission() === 'default'))
    // Petit délai : sur beaucoup d'appareils le son est déjà permis, inutile de clignoter
    const t = setTimeout(check, 1500)
    const off = onSoundStateChange(check)
    return () => {
      clearTimeout(t)
      off()
    }
  }, [])

  if (!show || dismissed) return null

  async function enable() {
    unlockSound()
    await askSystemNotify()
    // Autorisé : on enregistre aussi l'appareil pour les notifications application fermée
    if (systemNotifyPermission() === 'granted') registerPush().catch(() => null)
    setShow(soundLocked())
    if (!soundLocked()) setDismissed(true)
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border bg-background p-3 shadow-lg sm:right-auto">
      <BellRing className="h-5 w-5 shrink-0 text-primary" />
      <button type="button" onClick={enable} className="flex-1 text-left text-sm">
        <span className="block font-medium">Activer le son des alertes</span>
        <span className="block text-xs text-muted-foreground">Pour entendre chaque étape de vos commandes, même téléphone posé.</span>
      </button>
      <button type="button" onClick={enable} className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Activer</button>
      <button type="button" aria-label="Fermer" onClick={() => setDismissed(true)} className="text-muted-foreground hover:text-foreground">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
