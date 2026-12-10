"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Loader2, Send } from "lucide-react"
import { useAuth } from "@/components/providers/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"

const SUBJECTS = [
  { value: "commande", label: "Une commande" },
  { value: "paiement", label: "Paiement ou remboursement" },
  { value: "vendeur", label: "Vendre sur AStore" },
  { value: "livreur", label: "Devenir livreur" },
  { value: "partenariat", label: "Partenariat ou presse" },
  { value: "autre", label: "Autre" },
]

const EMPTY = { name: "", email: "", phone: "", subject: "", message: "", website: "" }

export function ContactForm({ defaultSubject }: { defaultSubject?: string }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ ...EMPTY, subject: defaultSubject ?? "" })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  // Personne connectée : on pré-remplit ce qu'on connaît déjà
  useEffect(() => {
    if (!user) return
    setForm((f) => ({
      ...f,
      name: f.name || user.name,
      email: f.email || (user.email?.includes("@") && !user.email.endsWith(".local") ? user.email : ""),
      phone: f.phone || (user.phone ?? ""),
    }))
  }, [user])

  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: "" }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.subject) return setErrors({ subject: "Choisissez un sujet." })
    setBusy(true)
    setErrors({})
    try {
      await api.post("/contact", {
        ...form,
        email: form.email || null,
        phone: form.phone || null,
      })
      setSent(true)
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors ?? {}).length > 0) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, (v as string[])[0]])))
      } else if (error instanceof ApiError && error.status === 429) {
        setErrors({ message: "Vous avez envoyé plusieurs messages en peu de temps. Réessayez dans un moment, ou écrivez-nous sur WhatsApp." })
      } else {
        setErrors({ message: "Envoi impossible pour le moment. Réessayez, ou écrivez-nous sur WhatsApp." })
      }
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="py-10 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-success" />
        <h3 className="mb-2 text-xl font-semibold text-foreground">Message envoyé</h3>
        <p className="mx-auto max-w-sm text-muted-foreground">Merci ! Notre équipe l&apos;a reçu et vous répond {form.phone ? "par téléphone ou WhatsApp" : "par email"} au plus vite.</p>
        <Button variant="outline" className="mt-6 bg-transparent" onClick={() => { setSent(false); setForm((f) => ({ ...f, subject: "", message: "" })) }}>Envoyer un autre message</Button>
      </div>
    )
  }

  const err = (k: string) => errors[k] ? <p className="text-sm text-destructive">{errors[k]}</p> : null

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {/* Piège à robots : invisible pour les humains */}
      <input type="text" name="website" value={form.website} onChange={(e) => set("website")(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <div className="space-y-2">
        <Label htmlFor="c-name">Nom complet</Label>
        <Input id="c-name" value={form.name} onChange={(e) => set("name")(e.target.value)} required maxLength={100} autoComplete="name" />
        {err("name")}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="c-phone">Téléphone ou WhatsApp</Label>
          <Input id="c-phone" type="tel" inputMode="tel" placeholder="0812345678" value={form.phone} onChange={(e) => set("phone")(e.target.value)} autoComplete="tel" />
          {err("phone")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="c-email">Email</Label>
          <Input id="c-email" type="email" placeholder="vous@exemple.com" value={form.email} onChange={(e) => set("email")(e.target.value)} autoComplete="email" />
          {err("email")}
        </div>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">Indiquez au moins l&apos;un des deux pour que nous puissions vous répondre.</p>

      <div className="space-y-2">
        <Label htmlFor="c-subject">Sujet</Label>
        <select id="c-subject" value={form.subject} onChange={(e) => set("subject")(e.target.value)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Choisir un sujet</option>
          {SUBJECTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        {err("subject")}
      </div>

      <div className="space-y-2">
        <Label htmlFor="c-message">Message</Label>
        <Textarea id="c-message" rows={6} maxLength={3000} value={form.message} onChange={(e) => set("message")(e.target.value)}
          placeholder={form.subject === "commande" ? "Indiquez le numéro de la commande (ex. CMD-…) et décrivez le souci." : "Votre message…"} />
        <div className="flex justify-between">{err("message") ?? <span />}<span className="text-xs text-muted-foreground">{form.message.length}/3000</span></div>
      </div>

      <Button type="submit" size="lg" className="w-full gap-2" disabled={busy || form.name.trim().length < 2 || form.message.trim().length < 10}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {busy ? "Envoi…" : "Envoyer le message"}
      </Button>
    </form>
  )
}
