'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/forms/form-field'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'
import { homeFor } from '@/lib/auth'

const WAIT_SECONDS = 60

export default function VerificationPage() {
  const router = useRouter()
  const { user, loading, refresh } = useAuth()

  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(WAIT_SECONDS) // un code vient d'être envoyé à l'inscription

  useEffect(() => {
    if (loading) return
    if (!user) router.replace('/connexion')
    else if (user.phoneVerified) router.replace(homeFor(user))
  }, [loading, user, router])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function verify(event: React.FormEvent) {
    event.preventDefault()
    setError(undefined)

    if (!/^\d{6}$/.test(code)) {
      setError('Le code contient 6 chiffres.')
      return
    }

    setSubmitting(true)

    try {
      await api.post('/me/phone/verify', { code })
      const updated = await refresh()
      toast.success('Numéro vérifié.')
      if (updated) router.replace(homeFor(updated))
    } catch (e) {
      setError(e instanceof ApiError ? (e.errors.code?.[0] ?? e.message) : 'Vérification impossible.')
    } finally {
      setSubmitting(false)
    }
  }

  async function resend() {
    try {
      await api.post('/me/phone/verification')
      toast.success('Nouveau code envoyé sur WhatsApp.')
      setWait(WAIT_SECONDS)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Envoi impossible.')
    }
  }

  if (loading || !user) return null

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-primary/5">
      {/* Header : logo + bouton retour */}
      <header className="container mx-auto flex items-center justify-between p-4">
        {/* <Link href="/" className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Zap className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground">AStore</span>
        </Link> */}
        <Button variant="ghost" size="sm" asChild>
          <Link href="/connexion">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Link>
        </Button>
      </header>

      {/* Main : card centrée verticalement et horizontalement */}
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-sm sm:max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Vérifiez votre numéro</CardTitle>
            <CardDescription>
              Entrez le code à 6 chiffres envoyé sur WhatsApp au{' '}
              <span className="font-medium text-foreground">{user.phone}</span>.
            </CardDescription>
          </CardHeader>

          <form onSubmit={verify} noValidate>
            <CardContent className="space-y-4">
              <FormField id="code" label="Code de vérification" error={error}>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  className="text-center text-2xl tracking-[0.5em]"
                  aria-invalid={!!error}
                />
              </FormField>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={submitting || code.length !== 6}
              >
                {submitting ? 'Vérification…' : 'Vérifier'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={wait > 0}
                onClick={resend}
              >
                {wait > 0 ? `Renvoyer un code dans ${wait} s` : 'Renvoyer un code'}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </main>
    </div>
  )
}