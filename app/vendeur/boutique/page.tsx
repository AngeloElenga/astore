"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Circle, Clock, ExternalLink, Loader2, MapPin } from "lucide-react"
import { toast } from "sonner"
import { useFeature } from "@/components/providers/features-provider"
import { CommunesPicker } from "@/components/communes/communes-picker"
import { CityField } from "@/components/layout/city-picker"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { MapPicker } from "@/components/maps/map-picker"
import { ShopAiHelper } from "@/components/vendor/shop-ai-helper"
import { StorefrontEditor, storefrontFrom, storefrontPayload, type StorefrontValue } from "@/components/vendor/storefront-editor"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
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
  const [store, setStore] = useState<StorefrontValue>(storefrontFrom(null))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deliveryCommunes, setDeliveryCommunes] = useState<string[]>([])
  const zonesOn = useFeature("work_zones")
  const pickupOn = useFeature("store_pickup")
  const ownDeliveryOn = useFeature("vendor_delivery")
  const [handover, setHandover] = useState({ offers_pickup: false, pickup_instructions: "", offers_own_delivery: false, fee_usd: "", fee_cdf: "" })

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
        setDeliveryCommunes(data.deliveryCommunes ?? [])
        setStore(storefrontFrom(data))
        setHandover({
          offers_pickup: data.offersPickup ?? false,
          pickup_instructions: data.pickupInstructions ?? "",
          offers_own_delivery: data.offersOwnDelivery ?? false,
          fee_usd: data.ownDeliveryFee?.USD != null ? String(data.ownDeliveryFee.USD) : "",
          fee_cdf: data.ownDeliveryFee?.CDF != null ? String(data.ownDeliveryFee.CDF) : "",
        })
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
        ...storefrontPayload(store),
        ...(zonesOn ? { delivery_communes: deliveryCommunes } : {}),
        ...(pickupOn ? { offers_pickup: handover.offers_pickup, pickup_instructions: handover.pickup_instructions.trim() || null } : {}),
        ...(ownDeliveryOn ? {
          offers_own_delivery: handover.offers_own_delivery,
          own_delivery_fee: { USD: handover.fee_usd.trim() ? Number(handover.fee_usd.replace(",", ".")) : null, CDF: handover.fee_cdf.trim() ? Number(handover.fee_cdf) : null },
        } : {}),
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
                <ShopAiHelper name={form.business_name} district={form.district} current={form.business_description}
                  onApply={(d) => {
                    setForm((f) => ({ ...f, business_description: d.description }))
                    if (d.slogan) setStore((v) => ({ ...v, slogan: d.slogan! }))
                  }} />
              </CardContent>
            </Card>

            <StorefrontEditor value={store} onChange={setStore} profile={profile} onProfile={setProfile} errors={errors} />

            {(pickupOn || ownDeliveryOn) && (
              <Card>
                <CardHeader>
                  <CardTitle>Retrait et livraison</CardTitle>
                  <CardDescription>En plus des livreurs AStore, proposez à vos clients de venir chercher leur commande ou de la livrer vous-même.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {pickupOn && (
                    <div className="space-y-2">
                      <label className="flex items-start gap-3 text-sm">
                        <Switch checked={handover.offers_pickup} onCheckedChange={(v) => setHandover({ ...handover, offers_pickup: v })} />
                        <span><span className="font-medium">Retrait en boutique</span><span className="block text-muted-foreground">Pas de frais de livraison. Le client vous donne son code quand il récupère sa commande. Paiement en ligne uniquement.</span></span>
                      </label>
                      {handover.offers_pickup && (
                        <Input maxLength={300} placeholder="Indications pour trouver la boutique (ex. : 2e étage, porte bleue, demandez Mama Nicole)" value={handover.pickup_instructions}
                          onChange={(e) => setHandover({ ...handover, pickup_instructions: e.target.value })} />
                      )}
                    </div>
                  )}
                  {ownDeliveryOn && (
                    <div className="space-y-2">
                      <label className="flex items-start gap-3 text-sm">
                        <Switch checked={handover.offers_own_delivery} onCheckedChange={(v) => setHandover({ ...handover, offers_own_delivery: v })} />
                        <span><span className="font-medium">Je livre moi-même</span><span className="block text-muted-foreground">Pour les gros volumes (meubles, matériaux…). Vous gardez vos frais de livraison ; le client vous donne son code à la remise. Paiement en ligne uniquement.</span></span>
                      </label>
                      {handover.offers_own_delivery && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1"><Label className="text-xs">Mes frais de livraison (FC)</Label><Input type="number" min={0} inputMode="numeric" value={handover.fee_cdf} onChange={(e) => setHandover({ ...handover, fee_cdf: e.target.value })} /></div>
                          <div className="space-y-1"><Label className="text-xs">Mes frais de livraison ($)</Label><Input type="number" min={0} step="0.5" inputMode="decimal" value={handover.fee_usd} onChange={(e) => setHandover({ ...handover, fee_usd: e.target.value })} /></div>
                        </div>
                      )}
                      {error("own_delivery_fee")}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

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
                    <Input id="district" list="kinshasa-communes" autoComplete="off" placeholder="Gombe" value={form.district} onChange={field("district")} />
                    {error("district")}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="city">Ville</Label>
                    <CityField id="city" value={form.city} onChange={(city) => {
                      // Autre ville : les communes livrées de l'ancienne ville ne valent plus
                      if (city !== form.city) setDeliveryCommunes([])
                      setForm({ ...form, city })
                    }} />
                    {error("city")}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Position exacte de la boutique</Label>
                  <MapPicker value={position} onChange={setPosition} city={form.city} />
                </div>
                {error("latitude")}
                {error("longitude")}

                {zonesOn && (
                  <div className="space-y-2 border-t pt-4">
                    <Label>Communes où vous acceptez de livrer</Label>
                    <p className="text-xs text-muted-foreground">Les clients des autres communes ne pourront pas commander chez vous. Laissez « Toute la ville » si vous livrez partout.</p>
                    <CommunesPicker value={deliveryCommunes} onChange={setDeliveryCommunes} city={form.city} />
                    {error("delivery_communes")}
                  </div>
                )}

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