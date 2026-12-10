'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/providers/auth-provider'
import { api } from '@/lib/api'

export function LegalBanner() {
  const { user, refresh } = useAuth()
  const [saving, setSaving] = useState(false)

  if (!user?.legalPending?.length) return null

  async function accept() {
    setSaving(true)
    try {
      await api.post('/me/legal/accept')
      await refresh()
      toast.success('Merci, les nouvelles conditions sont acceptées.')
    } catch {
      toast.error('Réessayez dans un instant.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="border-b bg-amber-50 text-amber-900">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          Nos <Link href="/legal/cgu" className="font-medium underline">conditions d'utilisation</Link> ont changé.
          Acceptez-les pour continuer à commander.
        </p>
        <Button size="sm" onClick={accept} disabled={saving}>{saving ? 'Un instant…' : "J'accepte"}</Button>
      </div>
    </div>
  )
}