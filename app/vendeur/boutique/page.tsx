"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Circle, Clock, ExternalLink, Loader2, MapPin } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { MapEmbed } from "@/components/maps/map-embed"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/components/providers/auth-provider"
import { api, ApiError } from "@/lib/api"
import type { VendorProfileData } from "@/lib/api-types"

const EMPTY = { business_name: "", business_description: "", street: "", district: "", city: "Kinshasa" }

export default function VendorShopPage() {
  const { user, refresh } = useAuth()
  const [profile, setProfile] = useState<VendorProfileData | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get<VendorProfileData>("/vendor/profile")
      .then((data) => {
        setProfile(data)
        setForm({
          business_name: data.businessName,
          business_description: data.businessDescription ?? "",
          street: data.businessAddress.street,
          district: data.businessAddress.district ?? "",
          city: data.businessAddress.city,
        })
        setPosition(data.businessAddress.location)
      })
      .catch((error) => {
        // 404 = boutique pas encore créée : formulaire vide
        if (!(error instanceof ApiError && error.status === 404)) toast.error("Impossible de charger votre boutique.")
      })
      .finally(() => setLoaded(true))
  }, [])

  function locate() {
    if (!("geolocation" in navigator)) {
      toast.error("La localisation n'est pas disponible sur cet appareil.")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ latitude: coords.latitude, longitude: coords.longitude })
        setLocating(false)
        toast.success("Position relevée. Vérifiez-la sur la carte, puis enregistrez.")
      },
      () => {
        setLocating(false)
        toast.error("Impossible de vous localiser. Autorisez la localisation dans votre navigateur.")
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})

    if (!position) {
      setErrors({ latitude: "La position de la boutique est obligatoire : elle sert aux livreurs et au calcul des livraisons." })
      return
    }

    setSaving(true)
    try {
      const saved = await api.put<VendorProfileData>("/vendor/profile", {
        ...form,
        business_description: form.business_description.trim() || null,
        district: form.district.trim() || null,
        ...position,
      })
      setProfile(saved)
      await refresh()   // le nom de la boutique apparaît dans la barre latérale
      toast.success("Boutique enregistrée.")
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
      } else {
        toast.error(error instanceof ApiError ? error.message : "Enregistrement impossible.")
      }
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [key]: e.target.value })
  const error = (key: string) => errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>

  // Ce qu'il faut pour être validé
  const steps = [
    { done: !!user?.phoneVerified, label: "Numéro de téléphone vérifié", href: "/verification" },
    { done: !!user?.emailVerified, label: "Adresse email vérifiée", href: "/verification-email" },
    { done: !!profile, label: "Boutique renseignée avec sa position" },
  ]

  return (
    <DashboardShell
      role="vendeur"
      title="Ma boutique"
      description="Ces informations sont visibles par vos clients"
      actions={profile && user ? (
        <Button variant="outline" className="gap-2 bg-transparent" asChild>
          <Link href={`/vendeurs/${user.id}`} target="_blank">Voir ma page publique<ExternalLink className="h-4 w-4" /></Link>
        </Button>
      ) : undefined}
    >
      {!loaded ? (
        <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />
      ) : (
        <form onSubmit={save} noValidate className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader><CardTitle>Présentation</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="business_name">Nom de la boutique</Label>
                  <Input id="business_name" maxLength={255} value={form.business_name} onChange={field("business_name")} />
                  {error("business_name")}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="business_description">Description</Label>
                  <Textarea id="business_description" rows={4} maxLength={1000} placeholder="Ce que vous vendez, vos horaires, ce qui vous distingue…"
                    value={form.business_description} onChange={field("business_description")} />
                  <p className="text-right text-xs text-muted-foreground">{form.business_description.length}/1000</p>
                  {error("business_description")}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Adresse et position</CardTitle>
                <CardDescription>Le livreur vient chercher les colis ici. La position sert aussi à calculer les frais de livraison.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="street">Avenue, numéro et repère</Label>
                  <Input id="street" placeholder="Av. de la Justice 10, en face de la pharmacie" value={form.street} onChange={field("street")} />
                  {error("street")}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="district">Commune / quartier</Label>
                    <Input id="district" placeholder="Gombe" value={form.district} onChange={field("district")} />
                    {error("district")}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="city">Ville</Label>
                    <Input id="city" value={form.city} onChange={field("city")} />
                    {error("city")}
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    {position ? `Position : ${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}` : "Placez-vous dans votre boutique, puis relevez la position."}
                  </p>
                  <Button type="button" variant="outline" size="sm" className="gap-2 bg-transparent" onClick={locate} disabled={locating}>
                    <MapPin className="h-4 w-4" />{locating ? "Localisation…" : position ? "Relever à nouveau" : "Je suis à ma boutique"}
                  </Button>
                </div>
                {error("latitude")}
                {error("longitude")}

                {position && <MapEmbed latitude={position.latitude} longitude={position.longitude} title="Position de la boutique" />}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="text-base">État de la boutique</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {profile?.isValidated ? (
                  <Badge className="gap-1 bg-green-100 text-green-800"><CheckCircle2 className="h-3 w-3" />Validée : vos produits sont en vente</Badge>
                ) : (
                  <Badge className="gap-1 bg-amber-100 text-amber-900"><Clock className="h-3 w-3" />En attente de validation</Badge>
                )}
                <ul className="space-y-2 text-sm">
                  {steps.map((step) => (
                    <li key={step.label} className="flex items-center gap-2">
                      {step.done ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                      {!step.done && step.href
                        ? <Link href={step.href} className="text-primary hover:underline">{step.label}</Link>
                        : <span className={step.done ? "" : "text-muted-foreground"}>{step.label}</span>}
                    </li>
                  ))}
                </ul>
                {!profile?.isValidated && steps.every((s) => s.done) && (
                  <p className="text-xs text-muted-foreground">Tout est prêt : notre équipe vérifie votre boutique, en général sous 48 heures.</p>
                )}
              </CardContent>
            </Card>

            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving ? "Enregistrement…" : profile ? "Enregistrer les modifications" : "Créer ma boutique"}
            </Button>
          </div>
        </form>
      )}
    </DashboardShell>
  )
}