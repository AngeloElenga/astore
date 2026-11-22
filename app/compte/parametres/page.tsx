"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, CheckCircle2, Download, Loader2, ShieldAlert } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/components/providers/auth-provider"
import { useCart } from "@/components/providers/cart-provider"
import { api, ApiError, fileUrl } from "@/lib/api"

/** Premier message d'erreur lisible d'une réponse de l'API. */
function firstError(error: unknown): string {
  if (error instanceof ApiError) return Object.values(error.errors).flat()[0] ?? error.message
  return "Le serveur ne répond pas. Réessayez."
}

export default function AccountSettingsPage() {
  const router = useRouter()
  const { user, refresh } = useAuth()
  const noPassword = user?.hasPassword === false
  const { clear } = useCart()

  // Profil
  const [name, setName] = useState("")
  // Téléphone
  const [newPhone, setNewPhone] = useState("")
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState("")
  // Mot de passe
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" })
  // Suppression
  const [confirmation, setConfirmation] = useState("")
  const [deletePassword, setDeletePassword] = useState("")
  const [deleteErrors, setDeleteErrors] = useState<string[]>([])

  const [newEmail, setNewEmail] = useState("")
  const [emailPassword, setEmailPassword] = useState("")

  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (user) setName(user.name)
  }, [user])

  /** Retour à la page précédente, avec fallback si l'historique est vide. */
  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
    } else {
      router.replace("/compte")
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex flex-1 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></main>
        <Footer />
      </div>
    )
  }

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key)
    try {
      await action()
    } catch (error) {
      toast.error(firstError(error))
    } finally {
      setBusy(null)
    }
  }

  const changeEmail = () => run("email", async () => {
    await api.patch("/me/email", { email: newEmail, current_password: emailPassword || null })
    await refresh()
    setNewEmail("")
    setEmailPassword("")
    toast.success("Adresse changée. Un code de vérification vous a été envoyé.")
    router.push("/verification-email")
  })

  const saveName = () => run("name", async () => {
    await api.patch("/me/profile", { name })
    await refresh()
    toast.success("Nom mis à jour.")
  })

  const changePhone = () => run("phone", async () => {
    await api.patch("/me/phone", { phone: newPhone })
    await api.post("/me/phone/verification")
    await refresh()
    setCodeSent(true)
    toast.success("Un code a été envoyé sur WhatsApp au nouveau numéro.")
  })

  const sendCode = () => run("phone", async () => {
    await api.post("/me/phone/verification")
    setCodeSent(true)
    toast.success("Code envoyé sur WhatsApp.")
  })

  const verifyCode = () => run("verify", async () => {
    await api.post("/me/phone/verify", { code })
    await refresh()
    setCodeSent(false)
    setCode("")
    setNewPhone("")
    toast.success("Numéro vérifié.")
  })

  const changePassword = () => run("password", async () => {
    if (passwords.next !== passwords.confirm) throw new Error()
    await api.patch("/me/password", {
      current_password: passwords.current || null,
      password: passwords.next,
      password_confirmation: passwords.confirm,
    })
    setPasswords({ current: "", next: "", confirm: "" })
    toast.success(noPassword ? "Mot de passe créé : vous pouvez aussi vous connecter avec." : "Mot de passe changé. Vos autres appareils ont été déconnectés.")
    if (noPassword) await refresh()
  }).catch(() => null)

  const toggle = (setting: "whatsapp" | "push", value: boolean) => run(setting, async () => {
    // Activer les notifications : on demande aussi l'autorisation de cet appareil
    if (setting === "push" && value) {
      const { registerPush } = await import("@/lib/push")
      const result = await registerPush()
      if (result === "denied") toast.error("Notifications refusées par le navigateur : autorisez-les dans les réglages du site.")
      if (result === "unsupported") toast.message("Cet appareil ou ce navigateur ne reçoit pas les notifications application fermée. Les alertes restent visibles dans AStore.")
    }
    await api.patch("/me/notifications", { [setting]: value })
    await refresh()
  })

  const clearHistory = () => run("history", async () => {
    await api.delete("/me/history")
    toast.success("Historique de navigation effacé.")
  })

  async function deleteAccount() {
    setDeleteErrors([])
    setBusy("delete")

    try {
      await api.delete("/me", { confirmation, current_password: deletePassword || null })
      await api.post("/session/logout").catch(() => null)
      clear()
      toast.success("Votre compte a été supprimé.")
      router.replace("/")
      router.refresh()
    } catch (error) {
      setDeleteErrors(error instanceof ApiError ? (Object.values(error.errors).flat().length ? Object.values(error.errors).flat() : [error.message]) : ["Réessayez."])
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          {/* Bouton retour */}
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={goBack}
              className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </Button>
          </div>

          <h1 className="text-3xl font-bold text-foreground">Mon compte</h1>

          {/* Profil */}
          <Card>
            <CardHeader><CardTitle>Profil</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nom complet</Label>
                <div className="flex gap-2">
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
                  <Button onClick={saveName} disabled={busy === "name" || name.trim() === user.name || name.trim().length < 2}>Enregistrer</Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  Adresse email
                  {user.emailVerified
                    ? <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" />Vérifiée</Badge>
                    : <Badge variant="destructive">Non vérifiée</Badge>}
                </Label>
                <p className="text-sm">{user.email || "Aucune adresse email pour l’instant"}</p>
                <p className="text-xs text-muted-foreground">Vos reçus et documents officiels sont envoyés à cette adresse, une fois vérifiée.</p>
                {!user.emailVerified && (
                  <Button variant="outline" size="sm" className="bg-transparent" onClick={() => router.push("/verification-email")}>Vérifier mon adresse</Button>
                )}
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Input type="email" placeholder="Nouvelle adresse email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                  {!noPassword && <Input type="password" placeholder="Mot de passe actuel" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} />}
                  <Button variant="outline" className="bg-transparent" onClick={changeEmail} disabled={busy === "email" || !newEmail.includes("@")}>Changer</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Téléphone */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Téléphone
                {user.phoneVerified
                  ? <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" />Vérifié</Badge>
                  : <Badge variant="destructive">Non vérifié</Badge>}
              </CardTitle>
              <CardDescription>Votre numéro sert aux messages WhatsApp et au mot de passe oublié.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">Numéro actuel : <strong>{user.phone ? `+${user.phone}` : "aucun"}</strong></p>

              {!user.phoneVerified && !codeSent && (
                <Button variant="outline" className="bg-transparent" onClick={sendCode} disabled={busy === "phone"}>Recevoir un code de vérification</Button>
              )}

              {codeSent ? (
                <div className="flex gap-2">
                  <Input inputMode="numeric" maxLength={6} placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                  <Button onClick={verifyCode} disabled={busy === "verify" || code.length !== 6}>Vérifier</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="new-phone">Changer de numéro</Label>
                  <div className="flex gap-2">
                    <Input id="new-phone" type="tel" inputMode="tel" placeholder="+243 81 234 5678" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
                    <Button variant="outline" className="bg-transparent" onClick={changePhone} disabled={busy === "phone" || newPhone.trim().length < 7}>Changer</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Le nouveau numéro devra être vérifié avant de pouvoir commander.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Mot de passe */}
          <Card>
            <CardHeader><CardTitle>{noPassword ? "Créer un mot de passe" : "Mot de passe"}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {noPassword ? (
                <p className="text-sm text-muted-foreground">Votre compte a été créé à la commande, avec votre numéro. Un mot de passe vous permet aussi de vous connecter sans code.</p>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="current">Mot de passe actuel</Label>
                  <Input id="current" type="password" autoComplete="current-password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="next">Nouveau mot de passe</Label>
                  <Input id="next" type="password" autoComplete="new-password" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm">Confirmation</Label>
                  <Input id="confirm" type="password" autoComplete="new-password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
                </div>
              </div>
              {passwords.confirm && passwords.next !== passwords.confirm && (
                <p className="text-sm text-destructive">Les mots de passe ne correspondent pas.</p>
              )}
              <Button
                onClick={changePassword}
                disabled={busy === "password" || (!noPassword && !passwords.current) || passwords.next.length < 8 || passwords.next !== passwords.confirm}
              >
                {noPassword ? "Créer mon mot de passe" : "Changer le mot de passe"}
              </Button>
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Les notifications dans l'application restent toujours actives.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">Messages WhatsApp</p>
                  <p className="text-sm text-muted-foreground">
                    {user.role === "client" ? "Départ du livreur, code de livraison, arrivée" : "Nouvelles commandes et alertes importantes"}
                  </p>
                </div>
                <Switch checked={user.whatsappOptIn} disabled={busy === "whatsapp"} onCheckedChange={(v) => toggle("whatsapp", v)} />
              </div>
              {user.role !== "client" && !user.whatsappOptIn && (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                  Sans WhatsApp, vous risquez de manquer des commandes quand vous n'êtes pas devant l'application.
                </p>
              )}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">Notifications sur le téléphone</p>
                  <p className="text-sm text-muted-foreground">Alertes de l'application mobile</p>
                </div>
                <Switch checked={user.pushEnabled} disabled={busy === "push"} onCheckedChange={(v) => toggle("push", v)} />
              </div>
            </CardContent>
          </Card>

          {/* Mes données */}
          <Card>
            <CardHeader>
              <CardTitle>Mes données</CardTitle>
              <CardDescription>Téléchargez tout ce qu'AStore conserve sur vous.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 sm:flex-row">
              <a href={fileUrl("/me/export")} download>
                <Button variant="outline" className="w-full gap-2 bg-transparent"><Download className="h-4 w-4" />Télécharger mes données</Button>
              </a>
              <Button variant="ghost" onClick={clearHistory} disabled={busy === "history"}>Effacer mon historique de navigation</Button>
            </CardContent>
          </Card>

          {/* Suppression */}
          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive"><ShieldAlert className="h-5 w-5" />Supprimer mon compte</CardTitle>
              <CardDescription>
                Vos informations personnelles seront effacées. L'historique de vos commandes est conservé de façon anonyme pour la comptabilité.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AlertDialog onOpenChange={() => { setConfirmation(""); setDeletePassword(""); setDeleteErrors([]) }}>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive">Supprimer mon compte</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Supprimer définitivement votre compte ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Cette action est irréversible. Elle est refusée si une commande, un retrait ou de l'argent sont encore en cours sur votre compte.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="del-confirm">Écrivez SUPPRIMER pour confirmer</Label>
                      <Input id="del-confirm" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="del-password">Mot de passe</Label>
                      <Input id="del-password" type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
                      <p className="text-xs text-muted-foreground">Inutile si vous vous connectez avec Google ou Apple.</p>
                    </div>
                    {deleteErrors.map((message) => <p key={message} className="text-sm text-destructive">{message}</p>)}
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <Button variant="destructive" onClick={deleteAccount} disabled={confirmation !== "SUPPRIMER" || busy === "delete"}>
                      {busy === "delete" ? "Suppression…" : "Supprimer définitivement"}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  )
}