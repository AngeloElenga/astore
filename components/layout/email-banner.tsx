'use client'

import { useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'

export function EmailBanner() {
  const { user } = useAuth()
  const [hidden, setHidden] = useState(false)

  if (hidden || !user || user.role !== 'client' || !user.phoneVerified || user.emailVerified) return null

  return (
    <div className="border-b bg-primary/5">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <p>
          Vérifiez votre email pour recevoir vos reçus de commande.{' '}
          <Link href="/verification-email" className="font-medium text-primary underline">Vérifier</Link>
        </p>
        <button onClick={() => setHidden(true)} aria-label="Masquer" className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}