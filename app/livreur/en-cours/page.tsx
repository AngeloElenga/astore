"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Banknote, Camera, CheckCircle2, KeyRound, Loader2, MapPin, Navigation, Phone, Store, Truck, User } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { MapEmbed } from "@/components/maps/map-embed"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useLocationSharing } from "@/hooks/use-location-sharing"
import { api, ApiError } from "@/lib/api"
import type { DriverDelivery, Paginated } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { directionsUrl } from "@/lib/geo"
import { TRAFFIC, cashToCollect, formatTime } from "@/lib/labels"
import { compressImage } from "@/lib/image"

const STEPS = [
  { key: "acceptee", label: "Boutique", icon: Store },
  { key: "en_cours", label: "En route", icon: Truck },
  { key: "arrivee", label: "Remise", icon: CheckCircle2 },
]

function apiMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return Object.values(error.errors).flat()[0] ?? error.message
  return fallback
}

export default function ActiveDeliveryPage() {
  const [delivery, setDelivery] = useState<DriverDelivery | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [done, setDone] = useState<DriverDelivery | null>(null)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    api.get<Paginated<DriverDelivery>>("/driver/deliveries?active=1")
      .then((r) => setDelivery(r.data[0] ?? null))
      .catch(() => null)
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => { load() }, [load])

  const { error: gpsError } = useLocationSharing(delivery !== null)

  async function act(path: string, body?: unknown, success?: string) {
    if (!delivery) return
    setBusy(true)
    try {
      const updated = await api.post<DriverDelivery>(`/driver/deliveries/${delivery.id}/${path}`)
      setCode("")
      if (success) toast.success(success)
      return updated
    } catch (error) {
      toast.error(apiMessage(error, "Action impossible. Réessayez."))
    } finally {
      setBusy(false)
    }
  }

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || !delivery) return

    const body = new FormData()
    body.append("photo", await compressImage(file))
    const updated = await act("proof", body, "Photo enregistrée.")
    if (updated) setDelivery(updated)
  }

  async function confirm() {
    const updated = await act("confirm", { code })
    if (updated) {
      setDone(updated)
      setDelivery(null)
    }
  }

  async function release() {
    if (!delivery) return
    setBusy(true)
    try {
      await api.post(`/driver/deliveries/${delivery.id}/release`)
      toast.success("Commande libérée : un autre livreur peut la prendre.")
      setDelivery(null)
    } catch (error) {
      toast.error(apiMessage(error, "Impossible de libérer la commande."))
    } finally {
      setBusy(false)
    }
  }

  // Livraison terminée
  if (done) {
    return (
      <DashboardShell role="livreur" title="Livraison terminée">
        <Card className="mx-auto max-w-md">
          <CardContent className="space-y-4 p-8 text-center">
            <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" />
            <p className="text-xl font-bold">Bravo, commande livrée !</p>
            {done.order.driverEarning !== undefined && (
              <p>Vous gagnez <strong className="text-primary">{formatMoney(done.order.driverEarning, done.order.currency)}</strong>.</p>
            )}
            <div className="flex flex-col gap-2">
              <Button asChild><Link href="/livreur/livraisons">Prendre une autre commande</Link></Button>
              <Button asChild variant="ghost"><Link href="/livreur">Tableau de bord</Link></Button>
            </div>
          </CardContent>
        </Card>
      </DashboardShell>
    )
  }

  if (!loaded) return <DashboardShell role="livreur" title="Livraison en cours"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  if (!delivery) {
    return (
      <DashboardShell role="livreur" title="Livraison en cours">
        <div className="py-16 text-center">
          <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-muted"><Truck className="h-12 w-12 text-muted-foreground" /></div>
          <h2 className="text-2xl font-bold">Aucune livraison en cours</h2>
          <p className="mt-2 text-muted-foreground">Choisissez une commande prête près de vous.</p>
          <Button className="mt-6" asChild><Link href="/livreur/livraisons">Voir les commandes disponibles</Link></Button>
        </div>
      </DashboardShell>
    )
  }

  const order = delivery.order
  const shop = order.pickup
  const client = order.deliveryAddress
  const cash = cashToCollect(order)
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.key === delivery.status))
  const target = delivery.status === "acceptee" ? shop?.location : client.location

  return (
    <DashboardShell role="livreur" title="Livraison en cours" description={`Commande ${order.orderNumber}`}>
      {gpsError && <p role="alert" className="mb-6 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{gpsError} Le client ne peut pas vous suivre.</p>}

      {/* Étapes */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <div className="flex items-center">
            {STEPS.map((step, index) => (
              <div key={step.key} className="flex flex-1 flex-col items-center">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full ${index <= stepIndex ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"} ${index === stepIndex ? "ring-4 ring-primary/20" : ""}`}>
                  <step.icon className="h-6 w-6" />
                </div>
                <p className={`mt-2 text-sm font-medium ${index === stepIndex ? "text-primary" : index < stepIndex ? "text-foreground" : "text-muted-foreground"}`}>{step.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Espèces : rappel visible à chaque étape */}
      {cash && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <Banknote className="h-6 w-6 shrink-0" />
          <p>À encaisser auprès du client : <strong className="text-lg">{formatMoney(cash.amount, cash.currency)}</strong></p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Action de l'étape */}
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>
              {delivery.status === "acceptee" && "1. Récupérez le colis"}
              {delivery.status === "en_cours" && "2. Livrez le client"}
              {delivery.status === "arrivee" && "3. Remettez le colis"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {delivery.status === "acceptee" && (
              <>
                <p className="text-sm text-muted-foreground">À la boutique, vérifiez le colis puis demandez le <strong>code de remise</strong> au vendeur.</p>
                <div className="flex gap-2">
                  <Input inputMode="text" autoCapitalize="characters" maxLength={6} placeholder="Code du vendeur" className="text-center text-xl tracking-[0.4em]"
                    value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
                  <Button onClick={async () => { const u = await act("pickup", { pickup_code: code }, "Colis récupéré. En route !"); if (u) setDelivery(u) }}
                    disabled={busy || code.length < 4}>
                    <KeyRound className="mr-2 h-4 w-4" />Valider
                  </Button>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="w-full text-muted-foreground">Je ne peux pas faire cette livraison</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Libérer cette commande ?</AlertDialogTitle>
                      <AlertDialogDescription>Elle redevient disponible pour les autres livreurs. Des abandons répétés peuvent faire suspendre votre compte.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Garder la commande</AlertDialogCancel>
                      <AlertDialogAction onClick={release}>Libérer</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}

            {delivery.status === "en_cours" && (
              <>
                <p className="text-sm text-muted-foreground">Le client suit votre position. Prévenez-le en arrivant.</p>
                {order.estimatedDelivery && <p className="text-sm">Arrivée prévue : <strong>{formatTime(order.estimatedDelivery)}</strong></p>}
                {order.traffic?.level && <Badge className={TRAFFIC[order.traffic.level].className}>{TRAFFIC[order.traffic.level].label}</Badge>}
                <Button size="lg" className="w-full gap-2" disabled={busy}
                  onClick={async () => { const u = await act("arrived", undefined, "Le client est prévenu de votre arrivée."); if (u) setDelivery(u) }}>
                  <MapPin className="h-5 w-5" />Je suis arrivé chez le client
                </Button>
              </>
            )}

            {delivery.status === "arrivee" && (
              <>
                <div className="space-y-2">
                  <p className="text-sm font-medium">a) Photo de la remise</p>
                  <input ref={photoInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={uploadPhoto} />
                  <Button variant={delivery.hasProofPhoto ? "outline" : "default"} className={`w-full gap-2 ${delivery.hasProofPhoto ? "bg-transparent" : ""}`}
                    onClick={() => photoInput.current?.click()} disabled={busy}>
                    <Camera className="h-4 w-4" />{delivery.hasProofPhoto ? "Photo enregistrée (refaire)" : "Prendre la photo du colis remis"}
                  </Button>
                  <p className="text-xs text-muted-foreground">Elle vous protège en cas de litige. Elle n'est visible que du client et de l'équipe AStore.</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">b) Code du client</p>
                  <p className="text-xs text-muted-foreground">
                    {cash ? "Encaissez d'abord les espèces, puis demandez le code." : "Le client vous donne son code après avoir reçu le colis."}
                  </p>
                  <div className="flex gap-2">
                    <Input inputMode="text" autoCapitalize="characters" maxLength={6} placeholder="Code du client" className="text-center text-xl tracking-[0.4em]"
                      value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
                    <Button onClick={confirm} disabled={busy || code.length < 4}>Terminer</Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Carte de la destination */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Navigation className="h-5 w-5 text-primary" />{delivery.status === "acceptee" ? "Vers la boutique" : "Vers le client"}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {target ? (
              <>
                <MapEmbed latitude={target.latitude} longitude={target.longitude} title="Destination" />
                <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
                  <a href={directionsUrl(target)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire dans Google Maps</a>
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Position non disponible pour cette adresse.</p>
            )}
          </CardContent>
        </Card>

        {/* Boutique */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Store className="h-5 w-5" />Boutique</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-semibold">{shop?.businessName ?? order.vendor?.name}</p>
            <p className="text-muted-foreground">{[shop?.street, shop?.district, shop?.city].filter(Boolean).join(", ")}</p>
          </CardContent>
        </Card>

        {/* Client */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><User className="h-5 w-5" />Client</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-semibold">{order.client?.name}</p>
            <p className="text-muted-foreground">{[client.street, client.district, client.city].filter(Boolean).join(", ")}</p>
            {order.notes && <p className="rounded-md bg-muted p-2 italic">« {order.notes} »</p>}
            {order.client?.phone && delivery.status !== "acceptee" && (
              <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
                <a href={`tel:+${order.client.phone}`}><Phone className="h-4 w-4" />Appeler le client</a>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Articles */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Articles à vérifier</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {order.items?.map((item) => <p key={item.id}><strong>{item.quantity} ×</strong> {item.name}</p>)}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}