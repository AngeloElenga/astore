'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AppearanceOptions, CurrencyOptions, LanguageOptions } from '@/components/layout/appearance-picker'
import { hasChosenAppearance, markAppearanceChosen } from '@/lib/appearance'

/** Au tout premier passage : la personne choisit sa couleur et son thème (une seule fois). */
export function WelcomeAppearance() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    // Pas sur les pages techniques (paiement, partage WhatsApp, pont)
    if (pathname?.startsWith('/bff') || pathname?.startsWith('/commander/paiement')) return
    if (!hasChosenAppearance()) {
      const t = setTimeout(() => setOpen(true), 600)
      return () => clearTimeout(t)
    }
  }, [pathname])

  function close() {
    markAppearanceChosen()
    setOpen(false)
    window.dispatchEvent(new Event('astore:appearance-chosen'))
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Bienvenue sur AStore 👋</DialogTitle>
          <DialogDescription>Choisissez la couleur, l&apos;affichage et la devise de vos prix. Vous pourrez changer à tout moment avec le bouton palette, en haut.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <LanguageOptions />
          <AppearanceOptions />
          <CurrencyOptions />
        </div>
        <DialogFooter>
          <Button className="w-full" onClick={close}>C&apos;est parti</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
