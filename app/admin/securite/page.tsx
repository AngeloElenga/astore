"use client"

import { useState } from "react"
import QRCode from "qrcode"
import { CheckCircle2, Copy, Download, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/components/providers/auth-provider"
import { api, ApiError } from "@/lib/api"

export default function AdminSecurityPage() {
  const { user, refresh } = useAuth()
  const [password, setPassword] = useState("")
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [code, setCode] = useState("")
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  const fail = (e: unknown, fallback: string) => toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)

  async function start() {
    setBusy(true)
    try {
      const data = await api.post<{ secret: string; otpauthUrl: string }>("/me/2fa/setup", { current_password: password })
      setSetup({ secret: data.secret, qr: await QRCode.toDataURL(data.otpauthUrl, { width: 220, margin: 1 }) })
      setPassword("")
    } catch (e) {
      fail(e, "Mot de passe incorrect.")
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    setBusy(true)
    try {
      const data = await api.post<{ recoveryCodes: string[] }>("/me/2fa/confirm", { code })
      setRecoveryCodes(data.recoveryCodes)
      setSetup(null)
      await refresh()
    } catch (e) {
      fail(e, "Code incorrect.")
    } finally {
      setBusy(false)
    }
  }

  function downloadCodes() {
    const blob = new Blob([`Codes de secours AStore (${user?.email})\nChaque code ne sert qu'une fois.\n\n${recoveryCodes?.join("\n")}\n`], { type: "text/plain" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = "astore-codes-de-secours.txt"
    link.click()
  }

  return (
    <DashboardShell role="admin" title="Sécurité" description="Double authentification de votre compte administrateur">
      <div className="max-w-2xl space-y-6">
        {recoveryCodes ? (
          <Card className="border-amber-300">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-green-600" />Activée. Gardez ces codes de secours</CardTitle>
              <CardDescription>
                Ils permettent de vous connecter si vous perdez votre téléphone. <strong>Ils ne s'afficheront plus jamais.</strong> Imprimez-les ou rangez-les hors de ce téléphone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-sm">
                {recoveryCodes.map((c) => <span key={c}>{c}</span>)}
              </div>
              <div className="flex gap-2">
                <Button className="gap-2" onClick={downloadCodes}><Download className="h-4 w-4" />Télécharger</Button>
                <Button variant="outline" className="gap-2 bg-transparent" onClick={() => navigator.clipboard.writeText(recoveryCodes.join("\n")).then(() => toast.success("Codes copiés."))}><Copy className="h-4 w-4" />Copier</Button>
              </div>
            </CardContent>
          </Card>
        ) : user?.twoFactorEnabled ? (
          <Card>
            <CardContent className="flex items-center gap-3 p-6">
              <ShieldCheck className="h-8 w-8 text-green-600" />
              <div>
                <p className="font-medium">Double authentification active</p>
                <p className="text-sm text-muted-foreground">Chaque connexion demande le code de votre application.</p>
              </div>
            </CardContent>
          </Card>
        ) : setup ? (
          <Card>
            <CardHeader>
              <CardTitle>2. Scannez ce QR code</CardTitle>
              <CardDescription>Avec Google Authenticator, Microsoft Authenticator, ou sur iPhone avec l'app Mots de passe.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="QR code de configuration" className="mx-auto rounded-lg border bg-white p-2" />
              <p className="text-center text-xs text-muted-foreground">Impossible de scanner ? Saisissez cette clé : <code className="break-all">{setup.secret}</code></p>
              <Label htmlFor="otp">3. Entrez le code affiché par l'application</Label>
              <div className="flex gap-2">
                <Input id="otp" inputMode="numeric" maxLength={6} className="text-center text-xl tracking-[0.3em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                <Button onClick={confirm} disabled={busy || code.length !== 6}>Activer</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>1. Confirmez votre mot de passe</CardTitle>
              <CardDescription>
                La double authentification est <strong>obligatoire</strong> pour les administrateurs : sans elle, l'administration reste fermée.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input type="password" autoComplete="current-password" placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button onClick={start} disabled={busy || !password}>Continuer</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  )
}