'use client'

import { MessageCircle } from 'lucide-react'
import { usePublicInfo } from '@/hooks/use-public-info'

/** Ouvre une discussion WhatsApp avec le support (numéro réglé dans Admin → Paramètres → Entreprise). */
export function SupportLink({ message = "Bonjour AStore, j'ai besoin d'aide." }: { message?: string }) {
  const { company } = usePublicInfo()
  const number = company.whatsapp ?? process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP

  if (!number) return null

  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}
      target="_blank" rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 text-sm font-medium text-primary hover:underline"
    >
      <MessageCircle className="h-4 w-4" />
      Besoin d&apos;aide ? Écrivez-nous sur WhatsApp
    </a>
  )
}
