'use client'

import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'
import type { User } from '@/lib/api-types'

export function CodeLogin({ onDone }: { onDone: (user: User) => void }) {
  const { loginWithCode } = useAuth()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [wait, setWait] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function request(channel?: 'whatsapp' | 'sms') {
    setError(null)
    setBusy(true)
    try {
      await api.post('/auth/otp/request', { phone, ...(channel ? { channel } : {}) })
      setSent(true)
      setWait(60)
      toast.success(channel === 'sms' ? 'Code envoyé par SMS.' : 'Code envoyé sur WhatsApp.')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Le serveur ne répond pas. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!sent) return request()

    setError(null)
    setBusy(true)
    try {
      onDone(await loginWithCode(phone, code))
    } catch (e) {
      setError(e instanceof ApiError ? (e.errors.code?.[0] ?? e.message) : 'Connexion impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
      )}

      <div className="space-y-2">
        <Label htmlFor="otp-phone">Téléphone</Label>
        <div className="relative">
          <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="otp-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+243 81 234 5678" className="pl-10"
            value={phone} onChange={(e) => { setPhone(e.target.value); setSent(false) }}
          />
        </div>
      </div>

      {sent && (
        <div className="space-y-2">
          <Label htmlFor="otp-code">Code reçu</Label>
          <Input
            id="otp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            className="text-center text-2xl tracking-[0.5em]"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <p className="text-xs text-muted-foreground">Si ce numéro a un compte, le code arrive sur WhatsApp en quelques secondes.</p>
        </div>
      )}

      <Button type="submit" className="w-full" disabled={busy || phone.trim().length < 7 || (sent && code.length !== 6)}>
        {busy ? 'Un instant…' : sent ? 'Se connecter' : 'Recevoir un code sur WhatsApp'}
      </Button>

      {sent && (
        <Button type="button" variant="ghost" size="sm" className="w-full" disabled={wait > 0 || busy} onClick={() => request('sms')}>
          {wait > 0 ? `Pas reçu ? Code par SMS dans ${wait} s` : 'Pas reçu ? Recevoir le code par SMS'}
        </Button>
      )}
    </form>
  )
}