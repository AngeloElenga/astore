"use client"

import { useEffect, useRef, useState } from "react"
import { CheckCircle2, Clock, FileImage, Loader2, Lock } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/components/providers/auth-provider"
import { api, ApiError } from "@/lib/api"
import type { DriverProfileData } from "@/lib/api-types"
import { compressImage } from "@/lib/image"
import { ID_DOCUMENTS, VEHICLE_TYPES } from "@/lib/labels"
import { useOperators } from "@/hooks/use-operators"

const show = (phone: string | null) => (phone ? `+${phone}` : "")

export default function DriverProfilePage() {
  const operators = useOperators()
  const { refresh } = useAuth()
  const photoInput = useRef<HTMLInputElement>(null)
  const [profile, setProfile] = useState<DriverProfileData | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [form, setForm] = useState({
    vehicle_type: "moto", license_plate: "",
    id_document_type: "carte_electeur", id_document_number: "",
    guarantor_name: "", guarantor_phone: "",
    mobile_money_provider: "mpesa", mobile_money_number: "",
  })
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get<DriverProfileData>("/driver/profile")
      .then((p) => {
        setProfile(p)
        setForm({
          vehicle_type: p.vehicleType ?? "moto",
          license_plate: p.licensePlate ?? "",
          id_document_type: p.idDocumentType ?? "carte_electeur",
          id_document_number: p.idDocumentNumber ?? "",
          guarantor_name: p.guarantorName ?? "",
          guarantor_phone: show(p.guarantorPhone),
          mobile_money_provider: p.mobileMoneyProvider ?? "mpesa",
          mobile_money_number: show(p.mobileMoneyNumber),
        })
      })
      .catch((e) => { if (!(e instanceof ApiError && e.status === 404)) toast.error("Impossible de charger votre profil.") })
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const locked = !!profile?.isValidated
  const vehicle = VEHICLE_TYPES.find((v) => v.value === form.vehicle_type)

  async function pickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (file) setPhoto(await compressImage(file))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})
    setSaving(true)

    // POST + _method=PUT : seule façon d'envoyer un fichier avec une modification
    const body = new FormData()
    body.append("_method", "PUT")
    body.append("vehicle_type", form.vehicle_type)
    body.append("license_plate", vehicle?.needsPlate ? form.license_plate : "")
    body.append("mobile_money_provider", form.mobile_money_provider)
    body.append("mobile_money_number", form.mobile_money_number)

    if (!locked) {
      body.append("id_document_type", form.id_document_type)
      body.append("id_document_number", form.id_document_number)
      body.append("guarantor_name", form.guarantor_name)
      body.append("guarantor_phone", form.guarantor_phone)
      if (photo) body.append("id_document_photo", photo)
    }

    try {
      const saved = await api.post<DriverProfileData>("/driver/profile", body)
      setProfile(saved)
      setPhoto(null)
      await refresh()
      toast.success(locked ? "Profil mis à jour." : "Profil enregistré. Notre équipe va vérifier votre dossier.")
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
        toast.error("Vérifiez les champs en rouge.")
      } else {
        toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.")
      }
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value })
  const error = (key: string) => errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>
  const select = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"

  if (!loaded) return <DashboardShell role="livreur" title="Mon profil livreur"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  return (
    <DashboardShell
      role="livreur"
      title="Mon profil livreur"
      description="Votre véhicule, votre dossier et votre numéro pour recevoir vos gains"
      actions={locked
        ? <Badge className="gap-1 bg-green-100 text-green-800"><CheckCircle2 className="h-3 w-3" />Profil validé</Badge>
        : <Badge className="gap-1 bg-amber-100 text-amber-900"><Clock className="h-3 w-3" />{profile ? "En cours de vérification" : "Dossier à compléter"}</Badge>}
    >
      <form onSubmit={save} noValidate className="grid gap-6 lg:grid-cols-2">
        {/* Véhicule */}
        <Card>
          <CardHeader><CardTitle>Véhicule</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vehicle_type">Moyen de livraison</Label>
              <select id="vehicle_type" className={select} value={form.vehicle_type} onChange={field("vehicle_type")}>
                {VEHICLE_TYPES.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
              </select>
              {error("vehicle_type")}
            </div>
            {vehicle?.needsPlate && (
              <div className="space-y-2">
                <Label htmlFor="license_plate">Plaque d'immatriculation</Label>
                <Input id="license_plate" maxLength={20} value={form.license_plate} onChange={field("license_plate")} />
                {error("license_plate")}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Mobile money */}
        <Card>
          <CardHeader>
            <CardTitle>Recevoir mes gains</CardTitle>
            <CardDescription>Le numéro proposé par défaut pour vos retraits.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="mobile_money_provider">Opérateur</Label>
              <select id="mobile_money_provider" className={select} value={form.mobile_money_provider} onChange={field("mobile_money_provider")}>
                {operators.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
              </select>
              {error("mobile_money_provider")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobile_money_number">Numéro mobile money</Label>
              <Input id="mobile_money_number" type="tel" inputMode="tel" placeholder="+243 81 234 5678" value={form.mobile_money_number} onChange={field("mobile_money_number")} />
              {error("mobile_money_number")}
            </div>
          </CardContent>
        </Card>

        {/* Identité */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">Identité et garant {locked && <Lock className="h-4 w-4 text-muted-foreground" />}</CardTitle>
            <CardDescription>
              {locked
                ? "Votre identité a été vérifiée : elle ne peut plus être modifiée ici. Contactez le support en cas d'erreur."
                : "Ces informations servent uniquement à vérifier votre identité. Elles ne sont jamais montrées aux clients."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="id_document_type">Pièce d'identité</Label>
              <select id="id_document_type" className={select} disabled={locked} value={form.id_document_type} onChange={field("id_document_type")}>
                {ID_DOCUMENTS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
              {error("id_document_type")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="id_document_number">Numéro de la pièce</Label>
              <Input id="id_document_number" disabled={locked} maxLength={50} value={form.id_document_number} onChange={field("id_document_number")} />
              {error("id_document_number")}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Photo de la pièce</Label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                {preview
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={preview} alt="Aperçu" className="h-24 w-36 rounded-md object-cover" />
                  : profile?.hasIdDocumentPhoto
                    ? <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 className="h-4 w-4" />Photo déjà envoyée</p>
                    : <p className="text-sm text-muted-foreground">Aucune photo pour l'instant.</p>}
                {!locked && (
                  <>
                    <input ref={photoInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
                    <Button type="button" variant="outline" className="gap-2 bg-transparent" onClick={() => photoInput.current?.click()}>
                      <FileImage className="h-4 w-4" />{profile?.hasIdDocumentPhoto || photo ? "Changer la photo" : "Photographier la pièce"}
                    </Button>
                  </>
                )}
              </div>
              {!locked && <p className="text-xs text-muted-foreground">Posez la pièce à plat, à la lumière : tout le texte doit être lisible.</p>}
              {error("id_document_photo")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guarantor_name">Nom du garant</Label>
              <Input id="guarantor_name" disabled={locked} maxLength={100} value={form.guarantor_name} onChange={field("guarantor_name")} />
              {error("guarantor_name")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="guarantor_phone">Téléphone du garant</Label>
              <Input id="guarantor_phone" type="tel" inputMode="tel" disabled={locked} placeholder="+243 89 000 1111" value={form.guarantor_phone} onChange={field("guarantor_phone")} />
              <p className="text-xs text-muted-foreground">Une personne qui vous connaît et peut être jointe, différente de vous.</p>
              {error("guarantor_phone")}
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={saving}>
            {saving ? "Enregistrement…" : profile ? "Enregistrer" : "Envoyer mon dossier"}
          </Button>
        </div>
      </form>
    </DashboardShell>
  )
}