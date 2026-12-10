"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2, MessageCircle, ShieldCheck, Smartphone, UserRound } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { useAuth } from "@/components/providers/auth-provider"
import { useFeature } from "@/components/providers/features-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, ApiError } from "@/lib/api"
import { clearReferral, storedReferral } from "@/lib/referral"

/**
 * Commander sans compte : nom + numéro, un code WhatsApp (ou SMS) et c'est parti.
 * Un compte client est créé en coulisse pour suivre la commande ; un mot de passe pourra être ajouté plus tard.
 */
export default function ExpressCheckoutPage() {
  const router = useRouter()
  const { user, refresh } = useAuth()
  const enabled = useFeature("guest_checkout")
  const [step, setStep] = useState<"info" | "code">("info")
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [terms, setTerms] = useState(false)
  const [whatsapp, setWhatsapp] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (user) router.replace("/commander") }, [user, router])

  const error = (e: unknown, fallback: string) =>
    toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)

  async function send(channel?: "sms") {
    setBusy(true)
    try {
      await api.post("/auth/express/request", { phone, channel })
      setStep("code")
      toast.success(channel === "sms" ? "Code envoyé par SMS." : "Code envoyé sur WhatsApp.")
    } catch (e) {
      error(e, "Envoi du code impossible.")
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    setBusy(true)
    try {
      await api.post("/session/express", {
        phone, code, name, accept_terms: terms, accept_whatsapp: whatsapp, referral_code: storedReferral(),
      })
      clearReferral()
      await refresh()
      router.replace("/commander")
    } catch (e) {
      error(e, "Vérification impossible.")
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-md px-4 py-10">
          <Link href="/panier" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />Retour au panier
          </Link>

          {!enabled ? (
            <Card><CardContent className="space-y-4 p-6 text-center">
              <p>Connectez-vous pour commander.</p>
              <Button asChild><Link href="/connexion?redirect=/commander">Connexion</Link></Button>
            </CardContent></Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Commander sans compte</CardTitle>
                <p className="text-sm text-muted-foreground">Votre nom et votre numéro suffisent : le livreur vous appelle, et vous suivez votre commande ici.</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {step === "info" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="name">Votre nom</Label>
                      <div className="relative">
                        <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="name" className="pl-9" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Marie Kabongo" autoComplete="name" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Téléphone (WhatsApp)</Label>
                      <div className="relative">
                        <Smartphone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="phone" className="pl-9" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="081 234 5678" autoComplete="tel" />
                      </div>
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox checked={whatsapp} onCheckedChange={(v) => setWhatsapp(Boolean(v))} className="mt-0.5" />
                      <span>Recevoir le suivi de ma commande sur WhatsApp</span>
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox checked={terms} onCheckedChange={(v) => setTerms(Boolean(v))} className="mt-0.5" />
                      <span>J&apos;accepte les <Link href="/legal/cgu" className="text-primary underline" target="_blank">conditions d&apos;utilisation</Link> et la <Link href="/legal/confidentialite" className="text-primary underline" target="_blank">politique de confidentialité</Link></span>
                    </label>
                    <Button className="w-full gap-2" disabled={busy || name.trim().length < 2 || phone.replace(/\D/g, "").length < 9 || !terms} onClick={() => send()}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}Recevoir mon code
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">Entrez le code à 6 chiffres envoyé au <strong className="text-foreground">{phone}</strong>.</p>
                    <Input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="000000" className="text-center text-2xl tracking-[0.5em]" autoFocus />
                    <Button className="w-full" disabled={busy || code.length !== 6} onClick={confirm}>
                      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continuer vers l&apos;adresse
                    </Button>
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <button className="text-muted-foreground hover:text-foreground" onClick={() => setStep("info")}>Changer de numéro</button>
                      <button className="text-primary hover:underline disabled:opacity-50" disabled={busy} onClick={() => send("sms")}>Recevoir par SMS</button>
                    </div>
                  </>
                )}

                <p className="flex items-start gap-2 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                  Votre argent reste protégé jusqu&apos;à la livraison. Vous pourrez ajouter un mot de passe plus tard, dans « Mon compte ».
                </p>
                <p className="text-center text-sm text-muted-foreground">
                  Déjà un compte ? <Link href="/connexion?redirect=/commander" className="text-primary hover:underline">Connexion</Link>
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  )
}
