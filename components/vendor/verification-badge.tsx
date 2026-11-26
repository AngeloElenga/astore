import { BadgeCheck, ShieldCheck } from 'lucide-react'
import type { VerificationTier } from '@/lib/api-types'

/** Badge de confiance d'une boutique : « Vendeur Vérifié » (documents officiels) ou « Vendeur Approuvé ». */
export function VerificationBadge({ tier, size = 'md' }: { tier?: VerificationTier | null; size?: 'sm' | 'md' }) {
  if (tier !== 'official' && tier !== 'simplified') return null
  const official = tier === 'official'
  const Icon = official ? BadgeCheck : ShieldCheck
  const label = official ? 'Vendeur Vérifié' : 'Vendeur Approuvé'
  const title = official
    ? 'Commerce officiel : identité, adresse, RCCM et numéro d’identification nationale vérifiés par AStore'
    : 'Téléphone vérifié et position de la boutique confirmée par AStore'

  return (
    <span title={title}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full font-medium ${size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'} ${official ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200'}`}>
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden />
      {label}
    </span>
  )
}
