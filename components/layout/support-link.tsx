import { MessageCircle } from 'lucide-react'

/** Ouvre une discussion WhatsApp avec le support. Invisible tant que le numéro n'est pas configuré. */
export function SupportLink({ message = "Bonjour AStore, j'ai besoin d'aide." }: { message?: string }) {
  const number = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP

  if (!number) return null

  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}
      target="_blank" rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 text-sm font-medium text-primary hover:underline"
    >
      <MessageCircle className="h-4 w-4" />
      Besoin d'aide ? Écrivez-nous sur WhatsApp
    </a>
  )
}