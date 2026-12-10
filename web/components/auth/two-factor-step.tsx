'use client'

import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/components/providers/auth-provider'
import { ApiError } from '@/lib/api'
import type { User } from '@/lib/api-types'

export function TwoFactorStep({ challenge, onDone, onCancel }: { challenge: string; onDone: (u: User) => void; onCancel: () => void }) {
  const { completeTwoFactor } = useAuth()
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      onDone(await completeTwoFactor(challenge, code))
    } catch (e) {
      setError(e instanceof ApiError ? (e.errors.code?.[0] ?? e.message) : 'Vérification impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="flex items-center gap-3 rounded-lg bg-primary/5 p-3 text-sm">
        <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
        {recovery ? 'Entrez un de vos codes de secours.' : 'Entrez le code à 6 chiffres affiché par votre application d’authentification.'}
      </div>
      {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Input
        autoFocus autoComplete="one-time-code"
        inputMode={recovery ? 'text' : 'numeric'} maxLength={recovery ? 11 : 6}
        placeholder={recovery ? 'XXXXX-XXXXX' : '123456'}
        className="text-center text-2xl tracking-[0.3em]"
        value={code}
        onChange={(e) => setCode(recovery ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, ''))}
      />
      <Button type="submit" className="w-full" disabled={busy || code.length < 6}>{busy ? 'Vérification…' : 'Valider'}</Button>
      <div className="flex justify-between text-sm">
        <button type="button" className="text-primary hover:underline" onClick={() => { setRecovery(!recovery); setCode('') }}>
          {recovery ? 'Utiliser l’application' : 'Utiliser un code de secours'}
        </button>
        <button type="button" className="text-muted-foreground hover:underline" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  )
}