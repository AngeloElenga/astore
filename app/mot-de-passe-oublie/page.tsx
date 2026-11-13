'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/forms/form-field'
import { api, ApiError } from '@/lib/api'

export default function ForgotPasswordPage() {
  const router = useRouter()

  const [step, setStep] = useState<'phone' | 'reset'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  function showErrors(error: unknown) {
    if (error instanceof ApiError && error.status === 422) {
      setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
    } else {
      toast.error(error instanceof ApiError ? error.message : 'Une erreur est survenue.')
    }
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})
    setSubmitting(true)

    try {
      await api.post('/auth/forgot-password', { phone })
      toast.success('Si ce numéro a un compte vérifié, un code a été envoyé sur WhatsApp.')
      setStep('reset')
    } catch (error) {
      showErrors(error)
    } finally {
      setSubmitting(false)
    }
  }

  async function reset(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})

    if (password !== confirmation) {
      setErrors({ password_confirmation: 'Les mots de passe ne correspondent pas.' })
      return
    }

    setSubmitting(true)

    try {
      await api.post('/auth/reset-password', { phone, code, password, password_confirmation: confirmation })
      toast.success('Mot de passe changé. Connectez-vous.')
      router.replace('/connexion')
    } catch (error) {
      showErrors(error)
    } finally {
      setSubmitting(false)
    }
  }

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
            <CardTitle className="text-2xl font-bold">Mot de passe oublié</CardTitle>
            <CardDescription>
              {step === 'phone'
                ? 'Indiquez le numéro de votre compte : nous vous envoyons un code sur WhatsApp.'
                : `Entrez le code reçu au ${phone} et votre nouveau mot de passe.`}
            </CardDescription>
          </CardHeader>

          {step === 'phone' ? (
            <form onSubmit={sendCode} noValidate>
              <CardContent className="space-y-4">
                <FormField id="phone" label="Téléphone" error={errors.phone}>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="+243 81 234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </FormField>
              </CardContent>
              <CardFooter className="flex flex-col gap-3 pt-2">
                <Button type="submit" className="w-full" disabled={submitting || phone.trim() === ''}>
                  {submitting ? 'Envoi…' : 'Recevoir un code'}
                </Button>
                <Link
                  href="/connexion"
                  className="text-sm text-muted-foreground hover:text-foreground text-center"
                >
                  Retour à la connexion
                </Link>
              </CardFooter>
            </form>
          ) : (
            <form onSubmit={reset} noValidate>
              <CardContent className="space-y-4">
                <FormField id="code" label="Code reçu" error={errors.code}>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    className="text-center text-2xl tracking-[0.5em]"
                  />
                </FormField>
                <FormField id="password" label="Nouveau mot de passe" error={errors.password}>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </FormField>
                <FormField id="password_confirmation" label="Confirmation" error={errors.password_confirmation}>
                  <Input
                    id="password_confirmation"
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </FormField>
              </CardContent>
              <CardFooter className="flex flex-col gap-3 pt-2">
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Enregistrement…' : 'Changer le mot de passe'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setStep('phone')}>
                  Changer de numéro
                </Button>
              </CardFooter>
            </form>
          )}
        </Card>
      </main>
    </div>
  )
}