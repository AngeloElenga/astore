'use client'

import Link from 'next/link'
import { AlertTriangle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/providers/auth-provider'

/** Dit au vendeur ce qui lui manque pour que ses produits soient en vente. */
export function VendorStatusBanner() {
  const { user } = useAuth()

  if (!user || user.role !== 'vendeur') return null

  const step = !user.phoneVerified
    ? { text: 'Vérifiez votre numéro de téléphone pour activer votre espace.', href: '/verification', action: 'Vérifier' }
    : !user.emailVerified
      ? { text: "Vérifiez votre adresse email : c'est obligatoire pour être validé.", href: '/verification-email', action: 'Vérifier' }
      : !user.vendorProfile
        ? { text: 'Renseignez votre boutique (nom, adresse et position) pour pouvoir vendre.', href: '/vendeur/boutique', action: 'Créer ma boutique' }
        : null

  if (step) {
    return (
      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{step.text}</p>
        <Button size="sm" asChild><Link href={step.href}>{step.action}</Link></Button>
      </div>
    )
  }

  if (!user.vendorProfile?.isValidated) {
    return (
      <div className="mb-6 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Votre boutique est <strong>en attente de validation</strong> par notre équipe. Vous pouvez déjà préparer vos produits :
          ils seront visibles par les clients dès la validation.
        </p>
      </div>
    )
  }

  return null
}