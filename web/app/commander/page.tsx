"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowLeft, Bike, Check, KeyRound, Loader2, MapPin, Plus, Smartphone, Store, Truck, Users, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/components/providers/auth-provider"
import { useFeature } from "@/components/providers/features-provider"
import { useCart } from "@/components/providers/cart-provider"
import { api, ApiError } from "@/lib/api"
import { useCurrency } from "@/components/providers/currency-provider"
import type { Address, Checkout, Currency, FulfillmentMode, MobileOperator, PaymentMethod } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { useOperators } from "@/hooks/use-operators"
import { MapPicker } from "@/components/maps/map-picker"

const EMPTY_ADDRESS = { label: "Domicile", street: "", district: "", city: "Kinshasa" }

interface ShopOption {
  vendorId: number
  name: string
  modes: FulfillmentMode[]
  vendorFee: { USD?: number | null; CDF?: number | null } | null
  /** Espèces acceptées au retrait en boutique */
  cashPickup?: boolean
  pickup: { street: string; district: string | null; commune: string | null; city: string; instructions: string | null }
}
const MODE_LABEL: Record<FulfillmentMode, string> = { driver: "Livreur AStore", pickup: "Je viens la chercher", vendor: "La boutique me livre" }

export default function CheckoutPage() {
  const operators = useOperators()
  const router = useRouter()
  const { user } = useAuth()
  const { lines, ready } = useCart()

  // Achat groupé : /commander?groupe=new|CODE&produit=ID&variante=ID&qte=N (le panier n'est pas touché)
  const [group, setGroup] = useState<{ ref: string; productId: number; variantId: number | null; quantity: number } | null>(null)
  // Cadeau d'une liste d'envies : /commander?liste=CODE&article=ID&produit=ID&variante=ID&qte=N
  const [gift, setGift] = useState<{ code: string; itemId: number; productId: number; variantId: number | null; quantity: number; mode?: "owner" | "buyer"; owner?: string; area?: string | null; title?: string } | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const ref = q.get("groupe")
    const productId = Number(q.get("produit"))
    if (ref && /^(new|[A-Za-z0-9]{6,12})$/.test(ref) && productId > 0) {
      setGroup({ ref, productId, variantId: Number(q.get("variante")) || null, quantity: Math.max(1, Number(q.get("qte")) || 1) })
    }
    const list = q.get("liste")
    const itemId = Number(q.get("article"))
    if (list && /^[A-Za-z0-9]{6,12}$/.test(list) && itemId > 0 && productId > 0) {
      const base = { code: list, itemId, productId, variantId: Number(q.get("variante")) || null, quantity: Math.max(1, Number(q.get("qte")) || 1) }
      setGift(base)
      api.get<{ data: { deliveryMode: "owner" | "buyer"; ownerName: string; deliveryArea: string | null; title: string } }>(`/wishlists/${list}`)
        .then((r) => setGift({ ...base, mode: r.data.deliveryMode, owner: r.data.ownerName, area: r.data.deliveryArea, title: r.data.title }))
        .catch(() => null)
    }
  }, [])
  // Cadeau livré chez l'organisateur : pas d'adresse à choisir
  const toOwner = gift?.mode === "owner"

  const items = useMemo(
    () => group
      ? [{ product_id: group.productId, variant_id: group.variantId ?? undefined, quantity: group.quantity, group_buy: group.ref }]
      : gift
      ? [{ product_id: gift.productId, variant_id: gift.variantId ?? undefined, quantity: gift.quantity, wishlist_item_id: gift.itemId }]
      : lines.filter((l) => !l.unavailable).map((l) => ({ product_id: l.productId, variant_id: l.variantId ?? undefined, quantity: l.quantity, offer_id: l.offerId ?? undefined })),
    [lines, group, gift],
  )
  const cartCurrencies = useMemo(
    () => group || gift ? [] : [...new Set(lines.filter((l) => !l.unavailable).map((l) => l.currency))],
    [lines, group, gift],
  )

  // Mode de remise par boutique : livreur AStore (par défaut), retrait en boutique, livraison par la boutique
  const vendorIds = useMemo(
    () => group || gift ? [] : [...new Set(lines.filter((l) => !l.unavailable).map((l) => l.vendorId))].filter(Boolean),
    [lines, group, gift],
  )
  const depositLine = group || gift ? null : lines.find((l) => !l.unavailable && l.deposit) ?? null
  const [shopOptions, setShopOptions] = useState<ShopOption[]>([])
  const [modes, setModes] = useState<Record<number, FulfillmentMode>>({})
  const vendorKey = vendorIds.join(",")
  useEffect(() => {
    if (!vendorKey) { setShopOptions([]); return }
    api.get<{ data: ShopOption[] }>(`/checkouts/options?vendors=${vendorKey}`).then((r) => setShopOptions(r.data)).catch(() => setShopOptions([]))
  }, [vendorKey])
  const modeOf = useCallback((vendorId: number): FulfillmentMode => (depositLine ? "pickup" : modes[vendorId] ?? "driver"), [modes, depositLine])
  const needsAddress = !toOwner && (vendorIds.length === 0 || vendorIds.some((v) => modeOf(v) !== "pickup"))
  // Espèces : livreur AStore, ou retrait en boutique quand l'admin l'autorise ; sinon paiement en ligne
  const onlineOnly = Boolean(depositLine) || vendorIds.some((v) => modeOf(v) === "vendor"
    || (modeOf(v) === "pickup" && !shopOptions.find((o) => o.vendorId === v)?.cashPickup))
  const fulfillment = useMemo(
    () => (vendorIds.some((v) => modes[v] && modes[v] !== "driver") ? Object.fromEntries(vendorIds.map((v) => [v, modes[v] ?? "driver"])) : undefined),
    [vendorIds, modes],
  )

  // Livraison groupée : un seul livreur pour les boutiques du panier (proposée par le devis)
  const [grouped, setGrouped] = useState(false)

  // Adresses
  const [addresses, setAddresses] = useState<Address[]>([])
  const [addressId, setAddressId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_ADDRESS)
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)

  // Paiement
  const [currency, setCurrency] = useState<Currency>("USD")
  const [method, setMethod] = useState<PaymentMethod>("mobile_money")
  const [operator, setOperator] = useState<MobileOperator>("mpesa")
  const [phone, setPhone] = useState("")
  const [notes, setNotes] = useState("")

  // Code promo
  const [promoInput, setPromoInput] = useState("")
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
  // Bons personnels (parrainage) à proposer
  const referralFlag = useFeature("referral")
  const loyaltyFlag = useFeature("loyalty")
  const referralOn = referralFlag || loyaltyFlag
  const [vouchers, setVouchers] = useState<{ code: string; amounts: Record<string, number> | null; minAmounts: Record<string, number> | null }[]>([])
  useEffect(() => {
    if (!referralOn || !user) return
    api.get<{ data: typeof vouchers }>("/me/vouchers").then((r) => setVouchers(r.data)).catch(() => null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referralOn, user?.id])

  // Devis
  const [quote, setQuote] = useState<Omit<Checkout, "id" | "payment"> | null>(null)
  const [quoteError, setQuoteError] = useState<string[] | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Valeurs de départ
  useEffect(() => {
    if (user?.phone) setPhone(`+${user.phone}`)
  }, [user?.phone])

  // Devise proposée : celle que la personne a choisie pour voir les prix, sinon celle du panier
  const { display: displayCurrency, rate } = useCurrency()
  useEffect(() => {
    if (displayCurrency) setCurrency(displayCurrency)
    else if (cartCurrencies.length === 1) setCurrency(cartCurrencies[0])
  }, [cartCurrencies, displayCurrency])

  useEffect(() => {
    api.get<Address[]>("/addresses")
      .then((list) => {
        setAddresses(list)
        const usable = list.find((a) => a.isDefault && a.location) ?? list.find((a) => a.location)
        if (usable) setAddressId(usable.id)
        if (list.length === 0) setShowForm(true)
      })
      .catch(() => toast.error("Impossible de charger vos adresses."))
  }, [])

  // Total exact, recalculé à chaque changement (300 ms après le dernier)
  const refreshQuote = useCallback(async () => {
    if ((needsAddress && !addressId) || items.length === 0 || (gift && !gift.mode)) {
      setQuote(null)
      return
    }

    setQuoting(true)
    setQuoteError(null)

    try {
      const data = await api.post<Omit<Checkout, "id" | "payment">>("/checkouts/quote", {
        address_id: needsAddress ? addressId : undefined,
        items,
        fulfillment,
        payment_method: method,
        payment_currency: currency,
        promo_code: promoCode ?? undefined,
        grouped_delivery: grouped || undefined,
      })
      setQuote(data)
    } catch (error) {
      // Livraison groupée devenue impossible (panier modifié) : on revient à la livraison normale
      if (error instanceof ApiError && error.errors.grouped_delivery) {
        toast.info(error.errors.grouped_delivery[0])
        setGrouped(false)
        return
      }
      // Erreur venant du code promo : on l'affiche sans bloquer la commande
      if (error instanceof ApiError && error.errors.promo_code) {
        setPromoError(error.errors.promo_code[0])
        // On ne touche plus à promoCode
        return
      }
      setQuote(null)
      setQuoteError(errorLines(error))
    } finally {
      setQuoting(false)
    }
  }, [addressId, items, method, currency, promoCode, grouped, needsAddress, fulfillment, gift?.mode])

  // Retrait, livraison par la boutique ou acompte : paiement en ligne seulement
  useEffect(() => {
    if (onlineOnly) setMethod("mobile_money")
  }, [onlineOnly])

  // L'achat groupé se paie d'avance
  useEffect(() => {
    if (group) setMethod("mobile_money")
  }, [group])

  useEffect(() => {
    const timer = setTimeout(refreshQuote, 300)
    return () => clearTimeout(timer)
  }, [refreshQuote])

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
      },
      () => {
        setLocating(false)
        toast.error("Impossible de vous localiser. Autorisez la localisation dans votre navigateur.")
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function saveAddress() {
    if (!form.street.trim() || !form.city.trim()) {
      toast.error("Indiquez au moins la rue et la ville.")
      return
    }
    if (!position) {
      toast.error("Placez le point sur la carte : il sert au livreur et au calcul de la livraison.")
      return
    }

    setSavingAddress(true)

    try {
      const address = await api.post<Address>("/addresses", {
        ...form, district: form.district || null, ...position, is_default: addresses.length === 0,
      })
      setAddresses((list) => [address, ...list])
      setAddressId(address.id)
      setShowForm(false)
      setForm(EMPTY_ADDRESS)
      setPosition(null)
    } catch (error) {
      toast.error(errorLines(error)[0])
    } finally {
      setSavingAddress(false)
    }
  }

  async function confirm() {
    if (!quote || (needsAddress && !addressId)) return

    setSubmitting(true)

    try {
      const checkout = await api.post<Checkout>("/checkouts", {
        address_id: needsAddress ? addressId : undefined,
        items,
        fulfillment,
        notes: notes.trim() || null,
        payment_method: method,
        payment_currency: currency,
        ...(method === "mobile_money" ? { operator, phone } : {}),
        promo_code: promoCode ?? undefined,
        grouped_delivery: grouped || undefined,
      })
      // Achat groupé : le panier du client reste intact
      router.push(`/commander/paiement/${checkout.id}${group || gift ? "?groupe=1" : ""}`)
    } catch (error) {
      if (error instanceof ApiError && error.code === "phone_not_verified") {
        router.push("/verification")
        return
      }
      setQuoteError(errorLines(error))
      toast.error("La commande n'a pas pu être créée.")
      refreshQuote()
    } finally {
      setSubmitting(false)
    }
  }

  // --- États particuliers ---
  if ((!ready && !group && !gift) || !user) return <Shell><Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" /></Shell>

  if (items.length === 0) {
    return (
      <Shell>
        <div className="text-center">
          <h1 className="text-2xl font-bold">Votre panier est vide</h1>
          <Link href="/produits"><Button className="mt-6">Parcourir les produits</Button></Link>
        </div>
      </Shell>
    )
  }

  const selected = addresses.find((a) => a.id === addressId)
  const crossCurrency = cartCurrencies.some((c) => c !== currency)

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
          <Link href="/panier" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Retour au panier
          </Link>
          <h1 className="mb-8 text-3xl font-bold text-foreground">Finaliser la commande</h1>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Réservation avec acompte */}
              {depositLine && (
                <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-950/10">
                  <CardContent className="space-y-1 p-4 text-sm">
                    <p className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4 text-amber-700" />Réservation avec acompte</p>
                    <p>Vous payez maintenant un acompte de {depositLine.deposit!.percent} % pour <span translate="no">{depositLine.name}</span>. Vous venez le voir à la boutique et vous payez le reste sur place.
                      Si la boutique annule, l&apos;acompte vous est remboursé.</p>
                  </CardContent>
                </Card>
              )}

              {/* Mode de remise (seulement si une boutique propose autre chose que le livreur AStore) */}
              {!depositLine && shopOptions.some((o) => o.modes.length > 1) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Store className="h-5 w-5 text-primary" /> Comment recevoir votre commande ?</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {shopOptions.filter((o) => o.modes.length > 1).map((o) => (
                      <div key={o.vendorId} className="space-y-2">
                        <p className="text-sm font-medium" translate="no">{o.name}</p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {o.modes.map((m) => (
                            <button key={m} type="button" onClick={() => setModes((all) => ({ ...all, [o.vendorId]: m }))}
                              className={`flex items-start gap-2 rounded-lg border p-3 text-left text-sm transition ${modeOf(o.vendorId) === m ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-primary/50"}`}>
                              {m === "driver" ? <Bike className="mt-0.5 h-4 w-4 shrink-0" /> : m === "pickup" ? <Store className="mt-0.5 h-4 w-4 shrink-0" /> : <Truck className="mt-0.5 h-4 w-4 shrink-0" />}
                              <span>
                                <span className="font-medium">{MODE_LABEL[m]}</span>
                                <span className="block text-xs text-muted-foreground">
                                  {m === "driver" ? "Livré chez vous, suivi en direct" : m === "pickup" ? "Sans frais de livraison" : `Frais de la boutique${o.vendorFee?.[currency] ? ` : ${formatMoney(Number(o.vendorFee[currency]), currency)}` : ""}`}
                                </span>
                              </span>
                            </button>
                          ))}
                        </div>
                        {modeOf(o.vendorId) === "pickup" && (
                          <p className="flex items-start gap-2 rounded-md bg-muted/50 p-2 text-xs">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            <span>{[o.pickup.street, o.pickup.district, o.pickup.commune ?? o.pickup.city].filter(Boolean).join(", ")}{o.pickup.instructions ? ` · ${o.pickup.instructions}` : ""}.
                              {" "}Vous serez prévenu quand elle sera prête ; donnez votre code à la boutique.</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* 1. Adresse */}
              {toOwner && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" /> 1. Livraison du cadeau</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm">
                    🎁 Ce cadeau est livré directement chez <strong translate="no">{gift?.owner}</strong>{gift?.area ? <> ({gift.area})</> : null}, pour la liste « <span translate="no">{gift?.title}</span> ».
                    Son adresse reste privée ; le livreur l&apos;appelle à l&apos;arrivée.
                  </CardContent>
                </Card>
              )}
              <Card className={!needsAddress ? "hidden" : ""}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" /> 1. Adresse de livraison</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {addresses.map((address) => (
                    <button
                      key={address.id}
                      type="button"
                      disabled={!address.location}
                      onClick={() => setAddressId(address.id)}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg border p-4 text-left transition-colors disabled:opacity-50 ${
                        addressId === address.id ? "border-primary bg-primary/5" : "hover:bg-muted"
                      }`}
                    >
                      <div>
                        <p className="font-medium">{address.label}</p>
                        <p className="text-sm text-muted-foreground">
                          {[address.street, address.district, address.city].filter(Boolean).join(", ")}
                        </p>
                        {!address.location && (
                          <p className="mt-1 text-xs text-destructive">Position manquante : ajoutez-la depuis votre compte.</p>
                        )}
                      </div>
                      {addressId === address.id && <Check className="h-5 w-5 shrink-0 text-primary" />}
                    </button>
                  ))}

                  {showForm ? (
                    <div className="space-y-4 rounded-lg border border-dashed p-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="label">Nom de l'adresse</Label>
                          <Input id="label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="district">Commune / quartier</Label>
                          <Input id="district" list="kinshasa-communes" autoComplete="off" placeholder="Limete" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="street">Avenue, numéro et repère</Label>
                        <Input id="street" placeholder="Av. de la Paix 12, près de l'église" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="city">Ville</Label>
                        <Input id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                      </div>

                      <div className="space-y-2">
                        <Label>Position exacte de livraison</Label>
                        <MapPicker value={position} onChange={setPosition} />
                      </div>

                      <div className="flex justify-end gap-2">
                        {addresses.length > 0 && <Button variant="ghost" onClick={() => setShowForm(false)}>Annuler</Button>}
                        <Button onClick={saveAddress} disabled={savingAddress}>{savingAddress ? "Enregistrement…" : "Enregistrer l'adresse"}</Button>
                      </div>
                    </div>
                  ) : (
                    <Button variant="outline" className="w-full gap-2 bg-transparent" onClick={() => setShowForm(true)}>
                      <Plus className="h-4 w-4" />
                      Nouvelle adresse
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* 2. Paiement */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5 text-primary" /> 2. Paiement</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label>Je paie en</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["USD", "CDF"] as Currency[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCurrency(c)}
                          className={`rounded-lg border p-3 text-center text-sm font-medium ${currency === c ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                        >
                          {c === "USD" ? "Dollars ($)" : "Francs congolais (FC)"}
                        </button>
                      ))}
                    </div>
                    {crossCurrency && (
                      <p className="text-xs text-muted-foreground">
                        {rate?.isStale
                          ? "Le paiement dans l'autre devise est momentanément indisponible : payez dans la devise de la boutique."
                          : <>Une partie du panier est dans l&apos;autre devise : elle est convertie au taux du jour
                            {rate ? <> (1 $ = {Math.round(rate.usdToCdf).toLocaleString("fr-FR")} FC{rate.marginPercent > 0 ? `, frais de conversion ${rate.marginPercent} %` : ""})</> : ""}.
                            {cartCurrencies.length === 1 && <> Payer en {cartCurrencies[0] === "CDF" ? "francs" : "dollars"} évite toute conversion.</>}</>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Moyen de paiement</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMethod("mobile_money")}
                        className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium ${method === "mobile_money" ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                      >
                        <Smartphone className="h-4 w-4" /> Mobile Money
                      </button>
                      <button
                        type="button"
                        disabled={!!group || onlineOnly}
                        onClick={() => setMethod("cash")}
                        className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${method === "cash" ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                      >
                        <Wallet className="h-4 w-4" /> Espèces
                      </button>
                    </div>
                    {onlineOnly && !group && (
                      <p className="text-xs text-muted-foreground">Livraison par la boutique et réservation avec acompte : paiement en ligne uniquement{depositLine ? "" : " (le retrait en boutique se paie en ligne sauf si la boutique accepte les espèces)"}.</p>
                    )}
                    {group && (
                      <p className="text-xs text-muted-foreground">
                        L&apos;achat groupé se paie d&apos;avance. Si le groupe n&apos;est pas complet à temps, vous êtes remboursé automatiquement.
                      </p>
                    )}
                  </div>

                  {method === "mobile_money" ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Opérateur</Label>
                        <div className="space-y-2">
                          {operators.map((op) => (
                            <button
                              key={op.value}
                              type="button"
                              onClick={() => setOperator(op.value)}
                              className={`w-full rounded-md border px-4 py-2 text-left text-sm ${operator === op.value ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                            >
                              {op.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="pay-phone">Numéro qui paie</Label>
                        <Input id="pay-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                        <p className="text-xs text-muted-foreground">Vous recevrez une demande de paiement sur ce téléphone.</p>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
                      Vous payez le livreur à la remise du colis, en {currency === "CDF" ? "francs congolais" : "dollars"}.
                      Le paiement en espèces est limité en montant et réservé aux paniers dans une seule devise.
                    </p>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="notes">Instructions pour la livraison (facultatif)</Label>
                    <Textarea id="notes" maxLength={500} placeholder="Ex. : appeler en arrivant, portail bleu" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 3. Total */}
            <div>
              <Card className="sticky top-24">
                <CardHeader><CardTitle>3. Total</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  {!selected && needsAddress && <p className="text-sm text-muted-foreground">Choisissez une adresse pour calculer la livraison.</p>}

                  {quoteError && (
                    <div role="alert" className="space-y-1 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                      <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4" /> Impossible de commander :</p>
                      {quoteError.map((message) => <p key={message}>{message}</p>)}
                    </div>
                  )}

                  {quoting && !quote && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}

                  {group && (
                    <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <p>
                        {group.ref === "new"
                          ? "Vous ouvrez un achat groupé : après le paiement, partagez le lien à vos proches pour débloquer le prix de groupe."
                          : "Vous rejoignez un achat groupé : votre commande part chez le vendeur dès que le groupe est complet."}
                      </p>
                    </div>
                  )}

                  {quote?.groupedDelivery && (
                    quote.groupedDelivery.possible ? (
                      <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm hover:bg-muted/50">
                        <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
                        <span className="space-y-0.5">
                          <span className="flex items-center gap-1.5 font-medium"><Truck className="h-4 w-4 text-primary" /> Livraison groupée</span>
                          <span className="block text-muted-foreground">
                            Un seul livreur passe dans vos {quote.groupedDelivery.shops} boutiques et vous livre tout ensemble, avec un seul code.
                            {grouped
                              ? " Frais de livraison réduits appliqués."
                              : quote.groupedDelivery.saving > 0 ? ` Économisez ${formatMoney(quote.groupedDelivery.saving, quote.paymentCurrency)}.` : ""}
                          </span>
                          <span className="block text-xs text-muted-foreground">Le livreur part quand toutes les boutiques sont prêtes : la livraison peut prendre un peu plus de temps.</span>
                        </span>
                      </label>
                    ) : quote.groupedDelivery.reason ? (
                      <p className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                        <Truck className="mt-0.5 h-4 w-4 shrink-0" /> {quote.groupedDelivery.reason}
                      </p>
                    ) : null
                  )}

                  {quote && (
                    <div className={`space-y-4 transition-opacity ${quoting ? "opacity-50" : ""}`}>
                      {quote.orders?.map((order) => (
                        <div key={order.orderNumber} className="space-y-1 text-sm">
                          <p className="font-medium">{order.vendor?.name}</p>
                          {order.fulfillment === "pickup" ? (
                            <div className="flex justify-between text-muted-foreground"><span>Retrait en boutique</span><span>{formatMoney(0, order.currency)}</span></div>
                          ) : (
                            <div className="flex justify-between text-muted-foreground">
                              <span>{order.fulfillment === "vendor" ? "Livraison par la boutique" : `Livraison (${order.distanceKm?.toLocaleString("fr-FR")} km)`}
                                {order.sizeClass && order.sizeClass !== "standard" ? " · colis volumineux" : ""}</span>
                              <span>{formatMoney(order.deliveryFee, order.currency)}</span>
                            </div>
                          )}
                          {order.isDeposit && (
                            <>
                              <div className="flex justify-between text-muted-foreground"><span>Acompte à payer maintenant</span><span>{formatMoney(order.subtotal, order.currency)}</span></div>
                              <div className="flex justify-between font-medium text-amber-700"><span>Reste à payer à la boutique</span><span>{formatMoney(order.balanceDue ?? 0, order.currency)}</span></div>
                            </>
                          )}
                        </div>
                      ))}
                      <Separator />
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-muted-foreground">Articles</span><span>{formatMoney(quote.subtotal, quote.paymentCurrency)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Livraison</span><span>{formatMoney(quote.deliveryFee, quote.paymentCurrency)}</span></div>
                        <div className="flex justify-between"><span className="text-muted-foreground">Frais de service</span><span>{formatMoney(quote.clientFee, quote.paymentCurrency)}</span></div>

                        {/* Code promo */}
                        <div className="space-y-2 pt-2">
                          <Label htmlFor="promo">Code promo</Label>
                          <div className="flex gap-2">
                            <Input
                              id="promo"
                              placeholder="Entrez un code"
                              value={promoInput}
                              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                              className={promoError ? "border-destructive" : ""}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              className="bg-transparent"
                                disabled={!promoInput.trim() || (promoInput.trim() === promoCode && !promoError)}
                              onClick={() => {
                                setPromoCode(promoInput.trim())
                              }}
                            >
                              Appliquer
                            </Button>
                          </div>
                          {vouchers.filter((v) => v.code !== promoCode).map((v) => (
                            <button key={v.code} type="button" onClick={() => { setPromoInput(v.code); setPromoCode(v.code) }}
                              className="flex w-full items-center justify-between rounded-md border border-dashed border-primary/50 bg-primary/5 px-3 py-2 text-left text-xs hover:bg-primary/10">
                              <span>🎁 Votre bon <strong translate="no">{v.code}</strong> : {v.amounts?.USD ? `${v.amounts.USD} $` : ""}{v.amounts?.USD && v.amounts?.CDF ? " ou " : ""}{v.amounts?.CDF ? `${v.amounts.CDF.toLocaleString("fr-FR")} FC` : ""}</span>
                              <span className="font-medium text-primary">Utiliser</span>
                            </button>
                          ))}
                          {promoError && <p className="text-xs text-destructive">{promoError}</p>}
                          {promoCode && !promoError && quote.discount ? (
                            <p className="text-xs text-green-700">
                              Code <strong>{quote.promoCode ?? promoCode}</strong> appliqué.
                            </p>
                          ) : null}
                        </div>

                        {/* Abonnement livraison */}
                        {quote.passDiscount ? (
                          <div className="flex justify-between text-sm text-green-700">
                            <span>Abonnement livraison</span>
                            <span>-{formatMoney(quote.passDiscount, quote.paymentCurrency)}</span>
                          </div>
                        ) : null}

                        {/* Remise */}
                        {quote.discount ? (
                          <div className="flex justify-between text-sm text-green-700">
                            <span>Remise ({quote.promoCode ?? promoCode})</span>
                            <span>-{formatMoney(quote.discount, quote.paymentCurrency)}</span>
                          </div>
                        ) : null}
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="font-semibold">Total à payer</span>
                        <span className="text-xl font-bold text-primary">{formatMoney(quote.total, currency)}</span>
                      </div>
                      {quote.exchangeRate && (
                        <p className="text-xs text-muted-foreground">
                          Taux appliqué : 1 $ = {quote.exchangeRate.toLocaleString("fr-FR")} FC
                        </p>
                      )}
                    </div>
                  )}

                  <Button className="w-full" size="lg" onClick={confirm} disabled={!quote || quoting || submitting}>
                    {submitting ? "Envoi…" : method === "mobile_money" ? "Payer maintenant" : "Confirmer la commande"}
                  </Button>
                  {method === "mobile_money" && (
                    <p className="text-center text-xs text-muted-foreground">
                      Votre argent est bloqué par AStore et n'est versé au vendeur qu'après la livraison.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

/** Page minimale pour les états de chargement et vides. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex flex-1 items-center justify-center px-4 py-16">{children}</main>
      <Footer />
    </div>
  )
}

/** Transforme une erreur de l'API en liste de messages lisibles. */
function errorLines(error: unknown): string[] {
  if (error instanceof ApiError) {
    if (error.code === "phone_not_verified") return ["Vérifiez d'abord votre numéro de téléphone."]
    if (error.code === "terms_not_accepted") return ["Acceptez les nouvelles conditions d'utilisation pour continuer."]
    const messages = Object.values(error.errors).flat()
    return messages.length > 0 ? messages : [error.message]
  }
  return ["Le serveur ne répond pas. Réessayez."]
}