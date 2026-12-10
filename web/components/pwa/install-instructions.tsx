'use client'

import { Plus, Share, SquarePlus } from 'lucide-react'

/** Les trois gestes pour installer sur iPhone / iPad (Safari). */
export function IosInstallSteps() {
  return (
    <ol className="space-y-3 text-sm text-foreground">
      <li className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">1</span>
        <span>Touchez le bouton <Share className="mx-1 inline h-4 w-4 align-text-bottom text-primary" /> <strong>Partager</strong>, en bas de Safari (en haut sur iPad).</span>
      </li>
      <li className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">2</span>
        <span>Faites défiler et touchez <SquarePlus className="mx-1 inline h-4 w-4 align-text-bottom text-primary" /> <strong>Sur l&apos;écran d&apos;accueil</strong>.</span>
      </li>
      <li className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">3</span>
        <span>Touchez <Plus className="mx-1 inline h-4 w-4 align-text-bottom text-primary" /> <strong>Ajouter</strong> : l&apos;icône AStore apparaît avec vos applications.</span>
      </li>
    </ol>
  )
}
