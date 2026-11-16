"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/forms/form-field"
import { useAuth } from "@/components/providers/auth-provider"
import { api, ApiError } from "@/lib/api"
import { homeFor } from "@/lib/auth"

const WAIT_SECONDS = 60

export default function VerificationPage() {
  const router = useRouter()
  const { user, loading, refresh } = useAuth()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(WAIT_SECONDS)

  useEffect(() => {
    if (loading) return
    if (!user) router.replace("/connexion")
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
    if (!/^\d{6}$/.test(code)) return setError("Le code contient 6 chiffres.")

    setSubmitting(true)
    try {
      await api.post("/me/phone/verify", { code })
      const updated = await refresh()
      toast.success("Numéro vérifié.")
      if (updated) router.replace(homeFor(updated))
    } catch (e) {
      setError(e instanceof ApiError ? (e.errors.code?.[0] ?? e.message) : "Vérification impossible.")
    } finally {
      setSubmitting(false)
    }
  }

  async function resend(channel?: "whatsapp" | "sms") {
    try {
      const result = await api.post<{ channel: "whatsapp" | "sms" }>("/me/phone/verification", channel ? { channel } : {})
      toast.success(result.channel === "sms" ? "Nouveau code envoyé par SMS." : "Nouveau code envoyé sur WhatsApp.")
      setWait(WAIT_SECONDS)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Envoi impossible.")
    }
  }

  if (loading || !user) return null

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-8 sm:py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center sm:text-left">
          <CardTitle className="text-xl sm:text-2xl">Vérifiez votre numéro</CardTitle>
          <CardDescription className="break-words">
            Entrez le code à 6 chiffres envoyé sur WhatsApp au{" "}
            <strong className="break-all">+{user.phone}</strong>. Sans WhatsApp, demandez-le par SMS.
          </CardDescription>
        </CardHeader>

        <form onSubmit={verify} noValidate>
          <CardContent>
            <FormField id="code" label="Code de vérification" error={error}>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="text-center text-2xl tracking-[0.4em] sm:tracking-[0.5em]"
              />
            </FormField>
          </CardContent>

          <CardFooter className="mt-4 flex flex-col gap-2">
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Vérification…" : "Vérifier"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={wait > 0}
              onClick={() => resend("whatsapp")}
            >
              {wait > 0 ? `Renvoyer dans ${wait} s` : "Renvoyer sur WhatsApp"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={wait > 0}
              onClick={() => resend("sms")}
            >
              Pas de WhatsApp ou pas d'internet ? Recevoir par SMS
            </Button>
          </CardFooter>
        </form>
      </Card>
    </main>
  )
}