"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useLive } from "@/lib/live"
import { RatingForm } from "@/components/account/rating-form"
import Link from "next/link"
import { AlertTriangle, Banknote, Camera, CheckCircle2, KeyRound, Loader2, MapPin, Navigation, Phone, Store, Truck, User } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { AlertTeamButton } from "@/components/alerts/alert-team-button"
import { MapEmbed } from "@/components/maps/map-embed"
import { FailDeliveryDialog } from "@/components/driver/fail-delivery-dialog"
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
import { compressImage } from "@/lib/image"
import { TRAFFIC, cashToCollect, formatTime } from "@/lib/labels"

const STEPS = [
  { key: "acceptee", label: "Boutique", icon: Store },
  { key: "en_cours", label: "En route", icon: Truck },
  { key: "arrivee", label: "Remise", icon: CheckCircle2 },
]

const STEP_LABEL: Record<string, string> = { acceptee: "À récupérer", en_cours: "En route", arrivee: "Arrivé", retour: "À rapporter" }

/** Lettres et chiffres seulement, en majuscules (le code peut contenir les deux). */
const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "")

function apiMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return Object.values(error.errors).flat()[0] ?? error.message
  return fallback
}

export default function ActiveDeliveryPage() {
  const [deliveries, setDeliveries] = useState<DriverDelivery[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [done, setDone] = useState<DriverDelivery | null>(null)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    api.get<Paginated<DriverDelivery>>("/driver/deliveries?active=1")
      .then((r) => setDeliveries(r.data))
      .catch(() => null)
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => { load() }, [load])

  // La livraison affichée : celle choisie, sinon la première
  const delivery = deliveries.find((d) => d.id === selectedId) ?? deliveries[0] ?? null

  // Livraison groupée : le client a un seul code ; une fois saisi, il est repris pour les autres commandes du groupe
  const [groupCodes, setGroupCodes] = useState<Record<string, string>>({})

  // Changer de livraison efface le code et l'erreur précédents
  useEffect(() => {
    const shared = delivery?.order.deliveryGroup && delivery.status !== "acceptee" ? groupCodes[delivery.order.checkoutId] : undefined
    setCode(shared ?? "")
    setLastError(null)
  }, [delivery?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const { position: myPosition, error: gpsError } = useLocationSharing(deliveries.length > 0)

  /** Met à jour une livraison dans la liste après une action. */
  const replace = (updated: DriverDelivery) => setDeliveries((list) => list.map((d) => (d.id === updated.id ? updated : d)))

  async function act(path: string, body?: Record<string, unknown> | FormData, success?: string) {
    if (!delivery) return null
    setBusy(true)
    setLastError(null)
    try {
      const updated = await api.post<DriverDelivery>(`/driver/deliveries/${delivery.id}/${path}`, body)
      setCode("")
      if (success) toast.success(success)
      return updated
    } catch (error) {
      const message = apiMessage(error, "Action impossible. Vérifiez votre connexion et réessayez.")
      setLastError(message)   // visible dans la page, pas seulement dans une notification
      toast.error(message)
      return null
    } finally {
      setBusy(false)
    }
  }

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    const body = new FormData()
    body.append("photo", await compressImage(file))
    const updated = await act("proof", body, "Photo enregistrée.")
    if (updated) replace(updated)
  }

  async function pickup() {
    const updated = await act("pickup", { code }, "Colis récupéré. En route !")
    if (updated) replace(updated)
  }

  async function arrived() {
    const updated = await act("arrived", undefined, "Le client est prévenu de votre arrivée.")
    if (updated) replace(updated)
  }

  async function confirm() {
    // Position au moment de la remise : contrôle anti-fraude (si l'équipe l'a activé)
    const used = code
    const updated = await act("confirm", { code, ...(myPosition ? { latitude: myPosition.latitude, longitude: myPosition.longitude } : {}) })
    if (updated) {
      if (updated.order.deliveryGroup) setGroupCodes((c) => ({ ...c, [updated.order.checkoutId]: used }))
      setDone(updated)
      setDeliveries((list) => list.filter((d) => d.id !== updated.id))
    }
  }

  async function fail(reason: string, note: string): Promise<boolean> {
    const updated = await act("fail", { reason, note: note || null, ...(myPosition ? { latitude: myPosition.latitude, longitude: myPosition.longitude } : {}) },
      "Signalé. Rapportez maintenant le colis à la boutique.")
    if (updated) replace(updated)
    return Boolean(updated)
  }

  async function release() {
    if (!delivery) return
    setBusy(true)
    try {
      await api.post(`/driver/deliveries/${delivery.id}/release`)
      toast.success("Commande libérée : un autre livreur peut la prendre.")
      setDeliveries((list) => list.filter((d) => d.id !== delivery.id))
    } catch (error) {
      setLastError(apiMessage(error, "Impossible de libérer la commande."))
    } finally {
      setBusy(false)
    }
  }

  useLive(["astore:notification", "astore:order"], () => load())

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
            <div className="text-left">
              <RatingForm orderId={done.order.id} items={[]} title="Notez le client" thanks="Merci : votre avis protège les autres livreurs." />
            </div>
            <div className="flex flex-col gap-2">
              {deliveries.length > 0 && (
                <Button onClick={() => setDone(null)}>Livraison suivante ({deliveries.length} en cours)</Button>
              )}
              <Button asChild variant={deliveries.length > 0 ? "outline" : "default"}><Link href="/livreur/livraisons">Prendre une autre commande</Link></Button>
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
  const target = delivery.status === "acceptee" || delivery.status === "retour" ? shop?.location : client.location
  const fullscreenMapHeader = (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span>Étape : <strong className="text-foreground">{STEP_LABEL[delivery.status] ?? delivery.status}</strong></span>
      {delivery.status === "en_cours" && order.estimatedDelivery && <span>Arrivée prévue : <strong className="text-foreground">{formatTime(order.estimatedDelivery)}</strong></span>}
      {delivery.status === "en_cours" && order.traffic?.level && (
        <span className={`rounded-full px-2 py-0.5 font-medium ${TRAFFIC[order.traffic.level].className}`}>{TRAFFIC[order.traffic.level].label}</span>
      )}
    </div>
  )
  const fullscreenNextAction = (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">Prochaine action</p>
      {delivery.status === "acceptee" && (
        <div className="flex gap-2">
          <Input inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={12} placeholder="Code du vendeur"
            className="text-center tracking-[0.2em]" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} />
          <Button className="shrink-0" onClick={pickup} disabled={busy || code.length < 4}><KeyRound className="h-4 w-4" />Valider le retrait</Button>
        </div>
      )}
      {delivery.status === "en_cours" && (
        <Button size="lg" className="w-full gap-2" disabled={busy} onClick={arrived}>
          <MapPin className="h-5 w-5" />Je suis arrivé chez le client
        </Button>
      )}
      {delivery.status === "arrivee" && (
        <div className="space-y-2">
          <Button variant={delivery.hasProofPhoto ? "outline" : "default"} className="w-full gap-2" onClick={() => photoInput.current?.click()} disabled={busy}>
            <Camera className="h-4 w-4" />{busy ? "Envoi…" : delivery.hasProofPhoto ? "Photo enregistrée (refaire)" : "Prendre la photo du colis remis"}
          </Button>
          <div className="flex gap-2">
            <Input inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={12} placeholder="Code du client"
              className="text-center tracking-[0.2em]" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} />
            <Button onClick={confirm} disabled={busy || code.length < 4}>Terminer</Button>
          </div>
          <FailDeliveryDialog busy={busy} onSubmit={fail} />
        </div>
      )}
      {delivery.status === "retour" && <p className="text-sm">Rapportez le colis à la boutique.</p>}
      {target && (
        <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
          <a href={directionsUrl(target)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire dans Google Maps</a>
        </Button>
      )}
    </div>
  )

  return (
    <DashboardShell role="livreur" title="Livraison en cours" description={`${deliveries.length} livraison${deliveries.length > 1 ? "s" : ""} en cours`}
      actions={<AlertTeamButton variant="sos" orderId={delivery?.order.id} />}>
      {/* Plusieurs livraisons : un onglet par commande */}
      {deliveries.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {deliveries.map((d) => (
            <Button key={d.id} variant={d.id === delivery.id ? "default" : "outline"} className={d.id === delivery.id ? "" : "bg-transparent"} onClick={() => setSelectedId(d.id)}>
              {d.order.orderNumber} · {STEP_LABEL[d.status] ?? d.status}
            </Button>
          ))}
        </div>
      )}

      {/* Le numéro de commande, bien visible : c'est lui qui correspond au code du vendeur */}
      <div className="mb-6 rounded-lg border bg-muted/40 p-4">
        <p className="text-sm text-muted-foreground">Commande affichée</p>
        <p className="text-2xl font-bold tracking-wide">{order.orderNumber}</p>
        <p className="text-sm text-muted-foreground">{shop?.businessName ?? order.vendor?.name} → {client.district ?? client.city}</p>
      </div>

      {order.deliveryGroup && order.deliveryGroup.size > 1 && (
        <div className="mb-6 space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium"><Truck className="h-4 w-4 text-primary" /> Course groupée : {order.deliveryGroup.size} commandes pour le même client</p>
          <p className="text-muted-foreground">
            Récupérez chaque colis avec le code de remise de sa boutique. Chez le client, un seul code de livraison vaut pour toutes les commandes :
            saisissez-le pour la première, il est repris pour les suivantes.
          </p>
          <ul className="flex flex-wrap gap-2">
            {order.deliveryGroup.orders.map((o) => (
              <li key={o.id} className="rounded-full border bg-background px-2.5 py-0.5 text-xs"><span translate="no">{o.shop}</span> · {o.orderNumber}</li>
            ))}
          </ul>
        </div>
      )}

      {gpsError && <p role="alert" className="mb-6 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{gpsError} Le client ne peut pas vous suivre.</p>}

      {lastError && (
        <p role="alert" className="mb-6 flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{lastError}
        </p>
      )}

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

      {cash && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <Banknote className="h-6 w-6 shrink-0" />
          <p>À encaisser auprès du client : <strong className="text-lg">{formatMoney(cash.amount, cash.currency)}</strong></p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>
              {delivery.status === "acceptee" && "1. Récupérez le colis"}
              {delivery.status === "en_cours" && "2. Livrez le client"}
              {delivery.status === "arrivee" && "3. Remettez le colis"}
              {delivery.status === "retour" && "Rapportez le colis à la boutique"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {delivery.status === "acceptee" && (
              <>
                <p className="text-sm text-muted-foreground">
                  Demandez au vendeur le <strong>code de remise de la commande {order.orderNumber}</strong>.
                </p>
                <div className="flex gap-2">
                  <Input inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={12} placeholder="Code du vendeur"
                    className="text-center text-xl tracking-[0.3em]" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} />
                  <Button onClick={pickup} disabled={busy || code.length < 4}><KeyRound className="mr-2 h-4 w-4" />Valider</Button>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="w-full text-muted-foreground">Je ne peux pas faire cette livraison</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Libérer la commande {order.orderNumber} ?</AlertDialogTitle>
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

            {delivery.status === "retour" && (
              <div className="space-y-3 text-sm">
                <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  Livraison impossible{delivery.failureLabel ? ` : ${delivery.failureLabel}` : ""}. Rapportez le colis {order.orderNumber} à <strong>{shop?.businessName ?? "la boutique"}</strong>.
                </p>
                <p className="text-muted-foreground">{[shop?.street, shop?.district, shop?.city].filter(Boolean).join(", ")}</p>
                <p className="text-muted-foreground">La boutique confirme la réception dans son espace : la course est alors close{cash ? " (rien à encaisser)" : ""}.</p>
              </div>
            )}

            {delivery.status === "en_cours" && (
              <>
                <p className="text-sm text-muted-foreground">Le client suit votre position. Prévenez-le en arrivant.</p>
                {order.estimatedDelivery && <p className="text-sm">Arrivée prévue : <strong>{formatTime(order.estimatedDelivery)}</strong></p>}
                {order.traffic?.level && <Badge className={TRAFFIC[order.traffic.level].className}>{TRAFFIC[order.traffic.level].label}</Badge>}
                <Button size="lg" className="w-full gap-2" disabled={busy} onClick={arrived}>
                  <MapPin className="h-5 w-5" />Je suis arrivé chez le client
                </Button>
                <FailDeliveryDialog busy={busy} onSubmit={fail} />
              </>
            )}

            {delivery.status === "arrivee" && (
              <>
                <div className="space-y-2">
                  <p className="text-sm font-medium">a) Photo de la remise</p>
                  <input ref={photoInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={uploadPhoto} />
                  <Button variant={delivery.hasProofPhoto ? "outline" : "default"} className={`w-full gap-2 ${delivery.hasProofPhoto ? "bg-transparent" : ""}`}
                    onClick={() => photoInput.current?.click()} disabled={busy}>
                    <Camera className="h-4 w-4" />{busy ? "Envoi…" : delivery.hasProofPhoto ? "Photo enregistrée (refaire)" : "Prendre la photo du colis remis"}
                  </Button>
                  <p className="text-xs text-muted-foreground">Elle vous protège en cas de litige. Elle n'est visible que du client et de l'équipe AStore.</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">b) Code du client</p>
                  <p className="text-xs text-muted-foreground">
                    {cash ? "Encaissez d'abord les espèces, puis demandez le code." : "Le client vous donne son code après avoir reçu le colis."}
                  </p>
                  <div className="flex gap-2">
                    <Input inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={12} placeholder="Code du client"
                      className="text-center text-xl tracking-[0.3em]" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} />
                    <Button onClick={confirm} disabled={busy || code.length < 4}>Terminer</Button>
                  </div>
                </div>
                <FailDeliveryDialog busy={busy} onSubmit={fail} />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Navigation className="h-5 w-5 text-primary" />{delivery.status === "acceptee" || delivery.status === "retour" ? "Vers la boutique" : "Vers le client"}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {target ? (
              <>
                {myPosition ? (
                  <MapEmbed
                    latitude={myPosition.latitude}
                    longitude={myPosition.longitude}
                    title="Vous"
                    fullscreenTitle={`${order.orderNumber} · ${STEP_LABEL[delivery.status] ?? delivery.status}`}
                    fullscreenHeader={fullscreenMapHeader}
                    fullscreenFooter={fullscreenNextAction}
                    originKind="driver"
                    destination={{ lat: target.latitude, lng: target.longitude }}
                    destinationTitle={(delivery.status === "acceptee" || delivery.status === "retour") ? "Boutique" : "Client"}
                    destinationKind={(delivery.status === "acceptee" || delivery.status === "retour") ? "shop" : "home"}
                    follow
                    locateViewer={false}
                    extraMarkers={
                      (delivery.status === "acceptee" || delivery.status === "retour")
                        ? (client.location ? [{ lat: client.location.latitude, lng: client.location.longitude, kind: "home" as const, title: "Client (étape suivante)" }] : [])
                        : (shop?.location ? [{ lat: shop.location.latitude, lng: shop.location.longitude, kind: "shop" as const, title: "Boutique" }] : [])
                    }
                  />
                ) : (
                  // GPS pas encore reçu : la boutique et le client, et le bouton « Me situer »
                  <MapEmbed
                    latitude={target.latitude}
                    longitude={target.longitude}
                    title={(delivery.status === "acceptee" || delivery.status === "retour") ? "Boutique" : "Client"}
                    fullscreenTitle={`${order.orderNumber} · ${STEP_LABEL[delivery.status] ?? delivery.status}`}
                    fullscreenHeader={fullscreenMapHeader}
                    fullscreenFooter={fullscreenNextAction}
                    originKind={(delivery.status === "acceptee" || delivery.status === "retour") ? "shop" : "home"}
                    showRoute={false}
                    extraMarkers={
                      (delivery.status === "acceptee" || delivery.status === "retour")
                        ? (client.location ? [{ lat: client.location.latitude, lng: client.location.longitude, kind: "home" as const, title: "Client (étape suivante)" }] : [])
                        : (shop?.location ? [{ lat: shop.location.latitude, lng: shop.location.longitude, kind: "shop" as const, title: "Boutique" }] : [])
                    }
                  />
                )}
                
                <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
                  <a href={directionsUrl(target)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire dans Google Maps</a>
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Position non disponible pour cette adresse.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Store className="h-5 w-5" />Boutique</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-semibold">{shop?.businessName ?? order.vendor?.name}</p>
            <p className="text-muted-foreground">{[shop?.street, shop?.district, shop?.city].filter(Boolean).join(", ")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><User className="h-5 w-5" />Client</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {order.recipient ? (
              <div className="space-y-1 rounded-md border border-pink-200 bg-pink-50 p-2 dark:bg-pink-950/20">
                <p className="font-medium">🎁 Cadeau : à remettre à <strong translate="no">{order.recipient.name}</strong></p>
                <p className="text-xs text-muted-foreground">Offert par {order.client?.name}. Le code de livraison est donné par la personne qui reçoit.</p>
              </div>
            ) : <p className="font-semibold">{order.client?.name}</p>}
            <p className="text-muted-foreground">{[client.street, client.district, client.city].filter(Boolean).join(", ")}</p>
            {order.recipient?.phone && delivery.status !== "acceptee" && (
              <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
                <a href={`tel:+${order.recipient.phone}`}><Phone className="h-4 w-4" />Appeler {order.recipient.name}</a>
              </Button>
            )}
            {order.notes && <p className="rounded-md bg-muted p-2 italic">« {order.notes} »</p>}
            {order.client?.phone && delivery.status !== "acceptee" && (
              <Button variant="outline" className="w-full gap-2 bg-transparent" asChild>
                <a href={`tel:+${order.client.phone}`}><Phone className="h-4 w-4" />Appeler le client</a>
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Articles à vérifier</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {order.items?.map((item) => <p key={item.id}><strong>{item.quantity} ×</strong> {item.name}{item.variant ? ` (${item.variant})` : ""}</p>)}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
