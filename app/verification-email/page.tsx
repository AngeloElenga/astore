"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Mail } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/forms/form-field"
import { useAuth } from "@/components/providers/auth-provider"
import { api, ApiError } from "@/lib/api"
import { homeFor } from "@/lib/auth"

export default function EmailVerificationPage() {
  const router = useRouter()
  const { user, loading, refresh } = useAuth()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (loading) return
    if (!user) router.replace("/connexion")
    else if (user.emailVerified) router.replace(homeFor(user))
  }, [loading, user, router])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const required = user?.role === "vendeur" || user?.role === "livreur"

  function goBack() {
    // Si l'utilisateur vient d'une page interne, on revient en arrière.
    // Sinon (accès direct, historique vide), on le renvoie vers son espace.
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
    } else if (user) {
      router.replace(homeFor(user))
    } else {
      router.replace("/connexion")
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault()
    setError(undefined)
    if (!/^\d{6}$/.test(code)) return setError("Le code contient 6 chiffres.")

    setSubmitting(true)
    try {
      await api.post("/me/email/verify", { code })
      const updated = await refresh()
      toast.success("Adresse email vérifiée.")
      if (updated) router.replace(homeFor(updated))
    } catch (e) {
      setError(e instanceof ApiError ? (e.errors.code?.[0] ?? e.message) : "Vérification impossible.")
    } finally {
      setSubmitting(false)
    }
  }

  async function resend() {
    try {
      await api.post("/me/email/verification")
      toast.success("Nouveau code envoyé par email.")
      setWait(60)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Envoi impossible.")
    }
  }

  if (loading || !user) return null

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {/* Bouton retour, aligné avec la carte */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={goBack}
          className="mb-3 -ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>

        <Card className="w-full">
          <CardHeader className="space-y-2 text-center sm:text-left">
            <Mail className="mx-auto mb-2 h-10 w-10 text-primary sm:mx-0" />
            <CardTitle className="text-xl sm:text-2xl">Vérifiez votre adresse email</CardTitle>
            <CardDescription className="break-words">
              Entrez le code à 6 chiffres envoyé à{" "}
              <strong className="break-all">{user.email}</strong>. Regardez aussi dans les courriers indésirables.
              {required
                ? " Cette étape est obligatoire pour les vendeurs et les livreurs."
                : " Vous recevrez ensuite vos reçus de commande par email."}
            </CardDescription>
          </CardHeader>
          <form onSubmit={verify} noValidate>
            <CardContent>
              <FormField id="email-code" label="Code reçu par email" error={error}>
                <Input
                  id="email-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="text-center text-2xl tracking-[0.4em] sm:tracking-[0.5em]"
                  aria-invalid={!!error}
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
                onClick={resend}
              >
                {wait > 0 ? `Renvoyer dans ${wait} s` : "Renvoyer le code"}
              </Button>
              {!required && (
                <Button
                  type="button"
                  variant="link"
                  className="w-full"
                  onClick={() => router.replace(homeFor(user))}
                >
                  Plus tard
                </Button>
              )}
            </CardFooter>
          </form>
        </Card>
      </div>
    </main>
  )
}