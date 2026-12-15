"use client"

import { liveInterval } from "@/lib/data-saver"
import { use, useCallback, useEffect, useState } from "react"
import { useLive } from "@/lib/live"
import { ContactShopButton } from "@/components/chat/contact-shop-button"
import { AlertTeamButton } from "@/components/alerts/alert-team-button"
import { useRealtime } from "@/components/providers/realtime-provider"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle, CheckCircle2, ChevronLeft, Clock, Download, KeyRound, Loader2, MapPin, Navigation, Package,
  Phone, Store, Truck, User, Users, XCircle, RotateCcw,
} from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { RatingForm } from "@/components/account/rating-form"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { api, ApiError, fileUrl } from "@/lib/api"
import type { Order, OrderStatus, Product } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS, PAYMENT_STATUS, TRAFFIC, formatDateTime, formatTime } from "@/lib/labels"
import { SupportLink } from "@/components/layout/support-link"
import { useCart } from "@/components/providers/cart-provider"
import { MapEmbed } from "@/components/maps/map-embed"
import { ClaimBox } from "@/components/claims/claim-box"

const STEPS: { key: OrderStatus; label: string; icon: typeof Clock; hint: string }[] = [
  { key: "en_attente", label: "Commande reçue", icon: Clock, hint: "En attente de la boutique" },
  { key: "acceptee", label: "Acceptée", icon: CheckCircle2, hint: "La boutique a accepté votre commande" },
  { key: "en_preparation", label: "En préparation", icon: Package, hint: "Votre colis est en préparation" },
  { key: "prete", label: "Prête", icon: Store, hint: "Un livreur va récupérer votre colis" },
  { key: "en_livraison", label: "En livraison", icon: Truck, hint: "Votre livreur est en route" },
  { key: "livree", label: "Livrée", icon: CheckCircle2, hint: "Commande remise" },
]

/** Étapes selon le mode de remise : retrait en boutique (pas de livraison) ou livraison par la boutique. */
function stepsFor(order: { fulfillment?: string }) {
  if (order.fulfillment === "pickup") {
    return STEPS.filter((s) => s.key !== "en_livraison").map((s) =>
      s.key === "prete" ? { ...s, label: "Prête à retirer", hint: "Venez la chercher à la boutique avec votre code" }
        : s.key === "livree" ? { ...s, label: "Retirée", hint: "Commande remise à la boutique" }
          : s.key === "en_preparation" ? { ...s, hint: "La boutique prépare votre commande" } : s)
  }
  if (order.fulfillment === "vendor") {
    return STEPS.map((s) =>
      s.key === "prete" ? { ...s, hint: "La boutique prépare le départ" }
        : s.key === "en_livraison" ? { ...s, hint: "La boutique est en route pour vous livrer" } : s)
  }
  return STEPS
}

export default function TrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  // ⚠️ TOUS les hooks en haut, avant tout return conditionnel
  const router = useRouter()
  const { addMany } = useCart()
  const [order, setOrder] = useState<Order | null>(null)
  const [missing, setMissing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reordering, setReordering] = useState(false)
  const load = useCallback(async () => {
    try {
      setOrder(await api.get<Order>(`/orders/${id}`))
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) setMissing(true)
    }
  }, [id])

  const finished = order?.status === "livree" || order?.status === "annulee"

  // Temps réel : abonnement au suivi de cette commande
  const { watchOrder } = useRealtime()
  useEffect(() => (finished ? undefined : watchOrder(Number(id))), [watchOrder, id, finished])
  useLive(["astore:order"], () => load())
  useLive(["astore:driver-moved"], (detail) => {
    const d = detail as { orderId: number; latitude: number; longitude: number; estimatedDelivery?: string | null }
    if (d.orderId !== Number(id)) return
    setOrder((o) => o && o.delivery ? {
      ...o,
      estimatedDelivery: d.estimatedDelivery ?? o.estimatedDelivery,
      delivery: { ...o.delivery, currentLocation: { latitude: d.latitude, longitude: d.longitude, updatedAt: new Date().toISOString() } },
    } : o)
  })

  useEffect(() => {
    load()
    if (finished) return
    const timer = setInterval(load, liveInterval(10000))
    return () => clearInterval(timer)
  }, [load, finished])

  async function cancel() {
    setCancelling(true)
    try {
      setOrder(await api.post<Order>(`/orders/${id}/cancel`, {}))
      toast.success("Commande annulée. Si vous aviez payé, le remboursement est en cours.")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Annulation impossible.")
    } finally {
      setCancelling(false)
    }
  }

  async function reorder() {
    const items = order?.items ?? []
    if (items.length === 0) return

    setReordering(true)
    const results = await Promise.allSettled(items.map((item) => api.get<Product>(`/products/${item.productId}`)))
    setReordering(false)

    const available = results.flatMap((result, index) => {
      if (result.status !== "fulfilled") return []
      const product = result.value
      const variantId = items[index].variantId
      const variant = variantId ? product.variants?.find((v) => v.id === variantId && v.isActive) ?? null : null
      const stock = variant ? variant.stock : product.stock
      if (stock <= 0 || (product.hasVariants && !variant)) return []
      return [{ product, quantity: items[index].quantity, variant }]
    })

    if (available.length === 0) {
      toast.error("Ces produits ne sont plus disponibles pour le moment.")
      return
    }

    addMany(available)

    const missingCount = items.length - available.length
    toast.success(
      missingCount > 0
        ? `${available.length} produit(s) ajouté(s) au panier, ${missingCount} indisponible(s).`
        : "Produits ajoutés au panier.",
    )
    router.push("/panier")
  }

  // Maintenant on peut faire les returns conditionnels
  if (missing) {
    return (
      <Page>
        <div className="py-16 text-center">
          <h1 className="text-2xl font-bold text-foreground">Commande introuvable</h1>
          <p className="mt-2 text-muted-foreground">Cette commande n'existe pas ou n'est pas la vôtre.</p>
          <Link href="/compte/commandes"><Button className="mt-4">Voir mes commandes</Button></Link>
        </div>
      </Page>
    )
  }

  if (!order) {
    return <Page><Loader2 className="mx-auto my-16 h-8 w-8 animate-spin text-muted-foreground" /></Page>
  }

  const steps = stepsFor(order)
  const currentIndex = steps.findIndex((s) => s.key === order.status)
  const reachedAt = (status: OrderStatus) =>
    [...(order.statusHistory ?? [])].reverse().find((h) => h.status === status)?.at
  const cancelNote = [...(order.statusHistory ?? [])].reverse().find((h) => h.status === "annulee")?.note
  const delivery = order.delivery
  const position = delivery?.currentLocation
  const amount = order.chargeAmount ?? order.total
  const payCurrency = order.paymentCurrency ?? order.currency
  const canCancel = order.status === "en_attente" && order.paymentStatus !== "unpaid"

  // Adresse de livraison : on peut afficher l'itinéraire livreur → client
  const dest = order.deliveryAddress.location
  const shopPoint = order.pickup?.location ? { lat: order.pickup.location.latitude, lng: order.pickup.location.longitude } : null
  const trackingMapTitle = order.status === "en_livraison" ? "Suivi du livreur" : "Suivi de la commande"
  const trackingMapStatus = (order.driver || (order.status === "en_livraison" && (order.estimatedDelivery || order.traffic?.level))) ? (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {order.driver && <span>Livreur : <strong className="text-foreground">{order.driver.name}</strong></span>}
      {order.status === "en_livraison" && order.estimatedDelivery && <span>Arrivée estimée : <strong className="text-foreground">{formatTime(order.estimatedDelivery)}</strong></span>}
      {order.status === "en_livraison" && order.traffic?.level && (
        <span className={`rounded-full px-2 py-0.5 font-medium ${TRAFFIC[order.traffic.level].className}`}>{TRAFFIC[order.traffic.level].label}</span>
      )}
    </div>
  ) : null

  return (
    <Page>
      <nav className="mb-6">
        <Link
          href="/compte/commandes"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Retour aux commandes
        </Link>
      </nav>

      <div className="flex flex-col gap-8 lg:flex-row">
        <div className="flex-1 space-y-6">
          {/* En-tête */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-xl">Commande {order.orderNumber}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Passée le {formatDateTime(order.createdAt)} · {order.vendor?.name}
                  </p>
                </div>
                <Badge
                  variant={order.status === "annulee" ? "destructive" : "default"}
                  className="self-start sm:self-auto"
                >
                  {ORDER_STATUS[order.status]}
                </Badge>
              </div>
            </CardHeader>
          </Card>

          {/* Annulée */}
          {order.status === "annulee" && (
            <Card className="border-destructive/50">
              <CardContent className="flex items-start gap-3 p-6">
                <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">Cette commande a été annulée.</p>
                  {cancelNote && <p className="mt-1 text-muted-foreground">Motif : {cancelNote}</p>}
                  {order.paymentStatus === "refunded" && (
                    <p className="mt-1 text-muted-foreground">
                      Le remboursement a été envoyé sur votre mobile money.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Achat groupé en attente : la commande part chez le vendeur quand le groupe est complet */}
          {order.groupHold && order.status === "en_attente" && order.groupBuyCode && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-sm">
                  <Users className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span>Achat groupé en cours : votre commande part chez le vendeur dès que le groupe est complet. Sinon, vous êtes remboursé.</span>
                </p>
                <Link href={`/groupe/${order.groupBuyCode}`}><Button size="sm" className="gap-2"><Users className="h-4 w-4" /> Voir et partager</Button></Link>
              </CardContent>
            </Card>
          )}

          {/* Livraison groupée : les autres boutiques du même panier */}
          {order.deliveryGroup && order.deliveryGroup.size > 1 && order.status !== "annulee" && (
            <Card>
              <CardContent className="space-y-2 p-6 text-sm">
                <p className="flex items-center gap-2 font-medium"><Truck className="h-5 w-5 text-primary" /> Livraison groupée · {order.deliveryGroup.size} boutiques, un seul livreur</p>
                <p className="text-muted-foreground">Le livreur part quand toutes les boutiques sont prêtes et vous livre tout ensemble. Le même code de livraison vaut pour toutes vos commandes du groupe.</p>
                <ul className="space-y-1">
                  {order.deliveryGroup.orders.map((o) => (
                    <li key={o.id} className="flex justify-between gap-2">
                      {o.id === order.id
                        ? <span className="font-medium" translate="no">{o.shop}</span>
                        : <Link href={`/suivi/${o.id}`} className="text-primary hover:underline" translate="no">{o.shop}</Link>}
                      <span className="text-muted-foreground">{ORDER_STATUS[o.status] ?? o.status}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Retrait en boutique : où aller, et ce qu'il reste à payer (acompte) */}
          {order.fulfillment === "pickup" && order.pickup && !["livree", "annulee"].includes(order.status) && (
            <Card>
              <CardContent className="space-y-2 p-6 text-sm">
                <p className="flex items-center gap-2 font-medium"><Store className="h-5 w-5 text-primary" />À retirer chez <span translate="no">{order.pickup.businessName}</span></p>
                <p className="text-muted-foreground">{[order.pickup.street, order.pickup.district, order.pickup.city].filter(Boolean).join(", ")}{order.pickup.instructions ? ` · ${order.pickup.instructions}` : ""}</p>
                {order.pickup.location && (
                  <a className="text-primary hover:underline" target="_blank" rel="noreferrer"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${order.pickup.location.latitude},${order.pickup.location.longitude}`}>Itinéraire vers la boutique</a>
                )}
                {order.isDeposit && (
                  <p className="rounded-md bg-amber-50 p-2 text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                    Acompte payé : {formatMoney(order.subtotal, order.currency)}. Reste à payer à la boutique lors de la remise : <strong>{formatMoney(order.balanceDue ?? 0, order.currency)}</strong>.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Code de livraison */}
          {order.deliveryCode && ["acceptee", "en_preparation", "prete", "en_livraison"].includes(order.status) && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="space-y-3 p-6">
                <p className="flex items-center gap-2 font-medium text-foreground">
                  <KeyRound className="h-5 w-5 text-primary" />
                  {order.fulfillment === "pickup" ? "Votre code de retrait" : "Votre code de livraison"}
                </p>
                <p className="text-center text-4xl font-bold tracking-[0.4em] text-primary">{order.deliveryCode}</p>
                <p className="flex items-start gap-2 text-sm text-foreground">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>Ne donnez ce code {order.fulfillment && order.fulfillment !== "driver" ? "à la boutique" : "au livreur"} <strong>qu'après</strong> avoir reçu et vérifié votre {order.isDeposit ? "article" : "colis"}.</span>
                </p>
              </CardContent>
            </Card>
          )}

          {/* Étapes */}
          {order.status !== "annulee" && (
            <Card>
              <CardHeader><CardTitle>Suivi de la commande</CardTitle></CardHeader>
              <CardContent>
                <div className="relative">
                  <div className="absolute bottom-4 left-[15px] top-4 w-0.5 bg-border" />
                  <div
                    className="absolute left-[15px] top-4 w-0.5 bg-primary transition-all"
                    style={{ height: `calc(${(Math.max(currentIndex, 0) / (steps.length - 1)) * 100}% - 2rem)` }}
                  />
                  <div className="space-y-6">
                    {steps.map((step, index) => {
                      const done = index <= currentIndex
                      const current = index === currentIndex
                      const Icon = step.icon
                      const at = reachedAt(step.key)

                      return (
                        <div key={step.key} className="relative flex gap-4">
                          <div
                            className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                            } ${current ? "ring-4 ring-primary/20" : ""}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex flex-1 items-start justify-between gap-2 pt-1">
                            <div>
                              <p className={`font-medium ${done ? "text-foreground" : "text-muted-foreground"}`}>
                                {step.label}
                              </p>
                              {current && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {step.key === "en_livraison" && delivery?.status === "arrivee"
                                    ? "Votre livreur est arrivé : sortez récupérer votre colis"
                                    : step.hint}
                                </p>
                              )}
                            </div>
                            {at && <span className="text-xs text-muted-foreground">{formatTime(at)}</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Livraison ratée : le client sait ce qui se passe */}
          {delivery?.failedAt && order.status === "en_livraison" && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              Livraison impossible{delivery.failureLabel ? ` : ${delivery.failureLabel}` : ""}. Le colis retourne à la boutique et la commande sera annulée.
              Si vous aviez payé, vous serez remboursé{order.paymentStatus === "paid" ? " (hors frais de livraison si vous étiez absent ou avez refusé le colis)" : ""}.
            </p>
          )}

          {/* Carte : boutique, livreur, adresse de livraison et la personne elle-même, à chaque étape */}
          {["acceptee", "en_preparation", "prete", "en_livraison"].includes(order.status) && (dest || shopPoint || position) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Navigation className="h-5 w-5 text-primary" />
                  {order.status === "en_livraison" ? "Position du livreur" : position ? "Le livreur va à la boutique" : "Trajet de votre commande"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {position ? (
                  // Livreur en chemin : vers la boutique d'abord, puis vers vous
                  <MapEmbed
                    latitude={position.latitude}
                    longitude={position.longitude}
                    title="Votre livreur"
                    fullscreenTitle={trackingMapTitle}
                    fullscreenHeader={trackingMapStatus}
                    originKind="driver"
                    destination={
                      order.status === "en_livraison"
                        ? (dest ? { lat: dest.latitude, lng: dest.longitude } : undefined)
                        : (shopPoint ?? undefined)
                    }
                    destinationTitle={order.status === "en_livraison" ? "Votre adresse" : order.pickup?.businessName ?? "Boutique"}
                    destinationKind={order.status === "en_livraison" ? "home" : "shop"}
                    follow
                    extraMarkers={[
                      ...(order.status === "en_livraison" && shopPoint ? [{ ...shopPoint, kind: "shop" as const, title: order.pickup?.businessName ?? "Boutique" }] : []),
                      ...(order.status !== "en_livraison" && dest ? [{ lat: dest.latitude, lng: dest.longitude, kind: "home" as const, title: "Votre adresse" }] : []),
                    ]}
                  />
                ) : shopPoint ? (
                  // Pas encore de livreur : la boutique et votre adresse
                  <MapEmbed
                    latitude={shopPoint.lat}
                    longitude={shopPoint.lng}
                    title={order.pickup?.businessName ?? "Boutique"}
                    fullscreenTitle={trackingMapTitle}
                    fullscreenHeader={trackingMapStatus}
                    originKind="shop"
                    destination={dest ? { lat: dest.latitude, lng: dest.longitude } : undefined}
                    destinationTitle="Votre adresse"
                    destinationKind="home"
                    showTraffic={false}
                  />
                ) : dest ? (
                  <MapEmbed latitude={dest.latitude} longitude={dest.longitude} title="Votre adresse" fullscreenTitle={trackingMapTitle} fullscreenHeader={trackingMapStatus} originKind="home" showTraffic={false} />
                ) : null}

                {order.status === "en_livraison" && !position && (
                  <p className="text-sm text-muted-foreground">La position du livreur apparaîtra dès qu&apos;il la partagera.</p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
                  {order.estimatedDelivery && order.status === "en_livraison" && (
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      Arrivée estimée : <strong>{formatTime(order.estimatedDelivery)}</strong>
                    </span>
                  )}
                  {order.traffic?.level && order.status === "en_livraison" && (
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${TRAFFIC[order.traffic.level].className}`}>
                      {TRAFFIC[order.traffic.level].label}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Livreur */}
          {order.driver && ["prete", "en_livraison"].includes(order.status) && (
            <Card>
              <CardHeader><CardTitle>Votre livreur</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="h-7 w-7" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">{order.driver.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {delivery?.driver?.vehicleType ? `À ${delivery.driver.vehicleType}` : "Livreur vérifié"}
                      {order.driver.rating?.count
                        ? ` · ${order.driver.rating.average?.toFixed(1)} ★`
                        : ""}
                    </p>
                  </div>
                  {order.driver.phone && (
                    <a href={`tel:+${order.driver.phone}`}>
                      <Button variant="outline" size="sm" className="gap-2 bg-transparent">
                        <Phone className="h-4 w-4" />Appeler
                      </Button>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Après la livraison */}
          {order.status === "livree" && (
            <>
              {delivery?.hasProofPhoto && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Photo de la remise</CardTitle></CardHeader>
                  <CardContent>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fileUrl(`/orders/${order.id}/proof-photo`)}
                      alt="Photo de la remise du colis"
                      className="max-h-80 rounded-lg object-contain"
                    />
                  </CardContent>
                </Card>
              )}
              <RatingForm orderId={order.id} items={order.items ?? []} />
            </>
          )}
        </div>

        {/* Colonne de droite */}
        <div className="w-full space-y-6 lg:w-80">
          <Card>
            <CardHeader><CardTitle className="text-base">Adresse de livraison</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="text-sm">
                  <p className="text-foreground">{order.deliveryAddress.street}</p>
                  <p className="text-muted-foreground">
                    {[order.deliveryAddress.district, order.deliveryAddress.city].filter(Boolean).join(", ")}
                  </p>
                  {order.notes && <p className="mt-2 italic text-muted-foreground">« {order.notes} »</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Articles ({order.items?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <Link
                      href={`/produits/${item.productId}`}
                      className="line-clamp-1 font-medium text-foreground hover:text-primary"
                    >
                      {item.name}
                    </Link>
                    {item.variant && <p className="text-muted-foreground">{item.variant}</p>}
                    <p className="text-muted-foreground">Qté : {item.quantity}</p>
                  </div>
                  <p className="shrink-0 font-medium text-foreground">{formatMoney(item.total, order.currency)}</p>
                </div>
              ))}
              <Separator />
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sous-total</span>
                  <span>{formatMoney(order.subtotal, order.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Livraison</span>
                  <span>{formatMoney(order.deliveryFee, order.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Frais de service</span>
                    {order.discountAmount ? (
                      <div className="flex justify-between text-green-700">
                        <span>Remise</span>
                        <span>-{formatMoney(order.discountAmount, order.currency)}</span>
                      </div>
                    ) : null}
                  <span>{formatMoney(order.serviceFee, order.currency)}</span>
                </div>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>{order.paymentStatus === "cash_due" ? "À payer au livreur" : "Total payé"}</span>
                <span className="text-primary">{formatMoney(amount, payCurrency)}</span>
              </div>
              <p className="text-xs text-muted-foreground">{PAYMENT_STATUS[order.paymentStatus]}</p>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="space-y-2">
            {order.paymentStatus === "unpaid" && order.status === "en_attente" && (
              <Link href={`/commander/paiement/${order.checkoutId}`}>
                <Button className="w-full">Finaliser le paiement</Button>
              </Link>
            )}

            {order.status !== "annulee" && <ContactShopButton orderId={order.id} className="mb-2 w-full" />}
            {["en_preparation", "prete", "en_livraison", "livree"].includes(order.status) && <AlertTeamButton orderId={order.id} className="mb-2 w-full" />}

            {order.paymentStatus !== "unpaid" && (
              <a href={fileUrl(`/orders/${order.id}/receipt`)} download>
                <Button variant="outline" className="w-full gap-2 bg-transparent mb-2">
                  <Download className="h-4 w-4" />Télécharger le reçu
                </Button>
              </a>
            )}

            {canCancel && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full text-destructive hover:text-destructive"
                    disabled={cancelling}
                  >
                    Annuler la commande
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Annuler cette commande ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Vous pouvez annuler tant que la boutique n'a pas accepté. Si vous avez payé par mobile money, vous serez remboursé.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Garder ma commande</AlertDialogCancel>
                    <AlertDialogAction onClick={cancel}>Oui, annuler</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            {/* Réclamation : uniquement pour une commande livrée */}
            {order.status === "livree" && <ClaimBox orderId={order.id} />}

            {(order.status === "livree" || order.status === "annulee") && (
              <Button className="w-full gap-2" onClick={reorder} disabled={reordering}>
                <RotateCcw className="h-4 w-4" />
                {reordering ? "Un instant…" : "Commander à nouveau"}
              </Button>
            )}
          </div>

          <SupportLink message={`Bonjour AStore, j'ai besoin d'aide pour la commande ${order.orderNumber}.`} />
        </div>
      </div>
    </Page>
  )
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">{children}</div>
      </main>
      <Footer />
    </div>
  )
}
