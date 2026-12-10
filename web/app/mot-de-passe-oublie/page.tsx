"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/forms/form-field"
import { api, ApiError } from "@/lib/api"

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [mode, setMode] = useState<"phone" | "email">("phone")
  const [step, setStep] = useState<"request" | "reset">("request")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const target = mode === "phone" ? { phone } : { email }

  function showErrors(error: unknown) {
    if (error instanceof ApiError && error.status === 422) {
      setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
    } else {
      toast.error(error instanceof ApiError ? error.message : "Une erreur est survenue.")
    }
  }

  async function sendCode(channel?: "whatsapp" | "sms") {
    setErrors({})
    setSubmitting(true)
    try {
      await api.post("/auth/forgot-password", { ...target, ...(channel ? { channel } : {}) })
      toast.success(
        mode === "email" ? "Si cette adresse a un compte vérifié, un code a été envoyé par email."
          : channel === "sms" ? "Si ce numéro a un compte vérifié, un code a été envoyé par SMS."
          : "Si ce numéro a un compte vérifié, un code a été envoyé sur WhatsApp.",
      )
      setStep("reset")
    } catch (error) {
      showErrors(error)
    } finally {
      setSubmitting(false)
    }
  }

  async function reset(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})
    if (password !== confirmation) return setErrors({ password_confirmation: "Les mots de passe ne correspondent pas." })

    setSubmitting(true)
    try {
      await api.post("/auth/reset-password", { ...target, code, password, password_confirmation: confirmation })
      toast.success("Mot de passe changé. Connectez-vous.")
      router.replace("/connexion")
    } catch (error) {
      showErrors(error)
    } finally {
      setSubmitting(false)
    }
  }

  const empty = mode === "phone" ? phone.trim() === "" : email.trim() === ""

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-8 sm:py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center sm:text-left">
          <CardTitle className="text-xl sm:text-2xl">Mot de passe oublié</CardTitle>
          <CardDescription className="break-words">
            {step === "request"
              ? "Recevez un code sur WhatsApp, ou par email si vous n'avez plus votre téléphone."
              : `Entrez le code reçu (${mode === "phone" ? phone : email}) et votre nouveau mot de passe.`}
          </CardDescription>
        </CardHeader>

        {step === "request" ? (
          <form onSubmit={(e) => { e.preventDefault(); sendCode() }} noValidate>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={mode === "phone" ? "default" : "outline"}
                  className={mode === "phone" ? "" : "bg-transparent"}
                  onClick={() => setMode("phone")}
                >
                  Par téléphone
                </Button>
                <Button
                  type="button"
                  variant={mode === "email" ? "default" : "outline"}
                  className={mode === "email" ? "" : "bg-transparent"}
                  onClick={() => setMode("email")}
                >
                  Par email
                </Button>
              </div>
              {mode === "phone" ? (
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
              ) : (
                <FormField id="email" label="Adresse email" error={errors.email}>
                  <Input
                    id="email"
                    type="email"
                    placeholder="votre@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormField>
              )}
            </CardContent>
            <CardFooter className="mt-4 flex flex-col gap-2">
              <Button type="submit" className="w-full" disabled={submitting || empty}>
                {mode === "phone" ? "Recevoir un code sur WhatsApp" : "Recevoir un code par email"}
              </Button>
              {mode === "phone" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  disabled={submitting || empty}
                  onClick={() => sendCode("sms")}
                >
                  Pas de WhatsApp ? Recevoir par SMS
                </Button>
              )}
              <Link href="/connexion" className="text-sm text-primary hover:underline">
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
                  placeholder="123456"
                  className="text-center text-xl tracking-[0.3em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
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
            <CardFooter className="mt-4 flex flex-col gap-2">
              <Button type="submit" className="w-full" disabled={submitting}>
                Changer le mot de passe
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("request")}>
                Recommencer
              </Button>
            </CardFooter>
          </form>
        )}
      </Card>
    </main>
  )
}