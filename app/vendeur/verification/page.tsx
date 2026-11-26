"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, BadgeCheck, Check, Circle, FileText, Loader2, MapPin, ShieldCheck, Upload } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { VerificationBadge } from "@/components/vendor/verification-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, ApiError } from "@/lib/api"
import type { VerificationTier } from "@/lib/api-types"

interface KybDocument { key: string; label: string; required: boolean; expires: boolean; uploaded: boolean; mime: string | null; size: number | null; uploadedAt: string | null; expiresAt: string | null }
interface Kyb {
  enabled: boolean
  tier: VerificationTier
  status: "pending" | "approved" | "rejected" | null
  rejectionReason: string | null
  legalName: string | null
  idType: string | null
  rccmNumber: string | null
  taxId: string | null
  idNumber: string | null
  submittedAt: string | null
  shopName: string | null
  phoneVerified: boolean
  locationConfirmed: boolean
  locationConfirmedAt: string | null
  hasLocation: boolean
  idTypes: { value: string; label: string }[]
  documents: KybDocument[]
}

const MAX = 5 * 1024 * 1024
const ACCEPT = "application/pdf,image/png,image/jpeg"

/** Vérification de la boutique : « Vendeur Approuvé » (simplifié) puis « Vendeur Vérifié » (documents officiels). */
export default function VendorVerificationPage() {
  const [kyb, setKyb] = useState<Kyb | null>(null)
  const [failed, setFailed] = useState(false)
  const [form, setForm] = useState({ legal_name: "", rccm_number: "", tax_id: "", id_type: "carte_electeur", id_number: "", id_expires_at: "" })
  const [files, setFiles] = useState<Record<string, File>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    api.get<Kyb>("/vendor/verification").then((k) => {
      setKyb(k)
      setForm((f) => ({ ...f, legal_name: k.legalName ?? "", id_type: k.idType ?? "carte_electeur" }))
    }).catch(() => setFailed(true))
  }, [])

  function pick(key: string, file: File | undefined) {
    if (!file) return
    if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type)) {
      setErrors((e) => ({ ...e, [key]: "Format refusé : PDF, PNG ou JPEG." }))
      return
    }
    if (file.size > MAX) {
      setErrors((e) => ({ ...e, [key]: "Fichier trop lourd : 5 Mo au maximum." }))
      return
    }
    setErrors((e) => { const { [key]: _drop, ...rest } = e; return rest })
    setFiles((f) => ({ ...f, [key]: file }))
  }

  function confirmLocation() {
    if (!navigator.geolocation) {
      toast.error("Ce téléphone ne donne pas sa position.")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        setKyb(await api.post<Kyb>("/vendor/verification/location", {
          latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy,
        }))
        toast.success("Position de la boutique confirmée.")
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Confirmation impossible.")
      } finally {
        setLocating(false)
      }
    }, () => {
      setLocating(false)
      toast.error("Position refusée : autorisez la localisation pour ce site, puis réessayez.")
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  }

  async function submit() {
    setBusy(true)
    setErrors({})
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => { if (v.trim()) body.append(k, v.trim()) })
    Object.entries(files).forEach(([k, f]) => body.append(k, f))
    try {
      setKyb(await api.post<Kyb>("/vendor/verification", body))
      setFiles({})
      setForm((f) => ({ ...f, rccm_number: "", tax_id: "", id_number: "" }))
      toast.success("Dossier envoyé : notre équipe l'examine, en général sous 48 heures.")
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.errors).length) {
        setErrors(Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, v[0]])))
        toast.error("Vérifiez les champs signalés.")
      } else {
        toast.error(e instanceof ApiError ? e.message : "Envoi impossible.")
      }
    } finally {
      setBusy(false)
    }
  }

  if (failed) {
    return (
      <DashboardShell role="vendeur" title="Vérification">
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Renseignez d&apos;abord votre boutique (nom, adresse et position) dans <Link href="/vendeur/boutique" className="text-primary hover:underline">Ma boutique</Link>.
        </p>
      </DashboardShell>
    )
  }
  if (!kyb) return <DashboardShell role="vendeur" title="Vérification"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></DashboardShell>

  const hasNumbers = Boolean(kyb.rccmNumber)
  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>
  const Step = ({ done, children }: { done: boolean; children: React.ReactNode }) => (
    <li className="flex items-start gap-2 text-sm">
      {done ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <span className={done ? "" : "text-muted-foreground"}>{children}</span>
    </li>
  )

  return (
    <DashboardShell role="vendeur" title="Vérification" description="Un badge de confiance sur votre boutique et vos produits : les clients achètent plus facilement">
      <Card className="mb-6">
        <CardContent className="flex flex-wrap items-center gap-3 p-6">
          <p className="text-sm text-muted-foreground">Niveau actuel :</p>
          {kyb.tier === "unverified" ? <span className="text-sm font-medium">Pas encore vérifiée</span> : <VerificationBadge tier={kyb.tier} />}
          {kyb.status === "pending" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Dossier officiel en cours d&apos;examen</span>}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Palier 1 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-5 w-5 text-green-600" /> Vendeur Approuvé</CardTitle>
            <p className="text-sm text-muted-foreground">Pour toutes les boutiques, même sans documents officiels.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2">
              <Step done={kyb.phoneVerified}>Numéro de téléphone vérifié {!kyb.phoneVerified && <Link href="/verification" className="text-primary hover:underline">(vérifier)</Link>}</Step>
              <Step done={kyb.hasLocation}>Boutique placée sur la carte {!kyb.hasLocation && <Link href="/vendeur/boutique" className="text-primary hover:underline">(Ma boutique)</Link>}</Step>
              <Step done={kyb.locationConfirmed}>Position confirmée sur place{kyb.locationConfirmedAt ? ` le ${new Date(kyb.locationConfirmedAt).toLocaleDateString("fr-FR")}` : ""}</Step>
              <Step done={kyb.tier !== "unverified"}>Boutique validée par l&apos;équipe AStore</Step>
            </ul>
            {!kyb.locationConfirmed && kyb.hasLocation && (
              <div className="space-y-2 rounded-md bg-muted/50 p-3 text-sm">
                <p>Depuis votre boutique, avec votre téléphone : la position doit être à moins de 200 m de l&apos;adresse enregistrée.</p>
                <Button size="sm" className="gap-2" onClick={confirmLocation} disabled={locating}>
                  {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} Je suis à ma boutique : confirmer
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Palier 2 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><BadgeCheck className="h-5 w-5 text-blue-600" /> Vendeur Vérifié</CardTitle>
            <p className="text-sm text-muted-foreground">Pour les commerces officiels : la confiance maximale des acheteurs.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {kyb.status === "rejected" && kyb.rejectionReason && (
              <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Dossier refusé : {kyb.rejectionReason}
              </p>
            )}
            {kyb.status === "approved" && (
              <p className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-100">
                Dossier validé. Pour changer un document (pièce renouvelée…), envoyez-le ci-dessous : il sera examiné à nouveau.
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="legal_name">Raison sociale ou nom complet du responsable</Label>
                <Input id="legal_name" value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} />
                {err("legal_name")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="rccm">Numéro RCCM</Label>
                <Input id="rccm" placeholder={kyb.rccmNumber ?? "CD/KNG/RCCM/24-B-01234"} value={form.rccm_number} onChange={(e) => setForm({ ...form, rccm_number: e.target.value })} />
                {err("rccm_number")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="tax">Numéro d&apos;identification nationale</Label>
                <Input id="tax" placeholder={kyb.taxId ?? "01-A1234-N12345B"} value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
                {err("tax_id")}
              </div>
              <div className="space-y-1">
                <Label>Pièce d&apos;identité</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.id_type} onChange={(e) => setForm({ ...form, id_type: e.target.value })}>
                  {kyb.idTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="idn">Numéro de la pièce</Label>
                <Input id="idn" placeholder={kyb.idNumber ?? ""} value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} />
                {err("id_number")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="exp">Pièce valable jusqu&apos;au (facultatif)</Label>
                <Input id="exp" type="date" value={form.id_expires_at} onChange={(e) => setForm({ ...form, id_expires_at: e.target.value })} />
                {err("id_expires_at")}
              </div>
            </div>
            {hasNumbers && <p className="text-xs text-muted-foreground">Vos numéros enregistrés sont masqués. Pour renvoyer le dossier, saisissez-les à nouveau.</p>}

            <div className="space-y-2">
              <Label>Documents (PDF, PNG ou JPEG, 5 Mo maximum chacun)</Label>
              {kyb.documents.map((d) => (
                <div key={d.key} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-muted-foreground" /> {d.label}{d.required && <span className="text-destructive">*</span>}
                    </p>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs hover:bg-muted">
                      <Upload className="h-3.5 w-3.5" /> {files[d.key] ? "Changer" : d.uploaded ? "Remplacer" : "Choisir"}
                      <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(d.key, e.target.files?.[0])} />
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {files[d.key] ? `À envoyer : ${files[d.key].name}` : d.uploaded ? `Envoyé le ${d.uploadedAt ? new Date(d.uploadedAt).toLocaleDateString("fr-FR") : ""}${d.expiresAt ? ` · valable jusqu'au ${new Date(d.expiresAt).toLocaleDateString("fr-FR")}` : ""}` : "Pas encore envoyé"}
                  </p>
                  {err(d.key)}
                </div>
              ))}
            </div>

            <Button className="w-full" onClick={submit} disabled={busy || !form.legal_name.trim() || !form.rccm_number.trim() || !form.tax_id.trim() || !form.id_number.trim()}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Envoyer mon dossier
            </Button>
            <p className="text-xs text-muted-foreground">
              Vos documents sont conservés de façon privée : seule l&apos;équipe de vérification AStore peut les ouvrir. Vos numéros sont chiffrés.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
