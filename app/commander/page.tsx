"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowLeft, Check, Loader2, MapPin, Plus, Smartphone, Wallet } from "lucide-react"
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
import type { Address, Checkout, Currency, MobileOperator, PaymentMethod } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { useOperators } from "@/hooks/use-operators"
import { MapPicker } from "@/components/maps/map-picker"

const EMPTY_ADDRESS = { label: "Domicile", street: "", district: "", city: "Kinshasa" }

export default function CheckoutPage() {
  const operators = useOperators()
  const router = useRouter()
  const { user } = useAuth()
  const { lines, ready } = useCart()

  const items = useMemo(
    () => lines.filter((l) => !l.unavailable).map((l) => ({ product_id: l.productId, variant_id: l.variantId ?? undefined, quantity: l.quantity, offer_id: l.offerId ?? undefined })),
    [lines],
  )
  const cartCurrencies = useMemo(
    () => [...new Set(lines.filter((l) => !l.unavailable).map((l) => l.currency))],
    [lines],
  )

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
  const referralOn = useFeature("referral")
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
    if (!addressId || items.length === 0) {
      setQuote(null)
      return
    }

    setQuoting(true)
    setQuoteError(null)

    try {
      const data = await api.post<Omit<Checkout, "id" | "payment">>("/checkouts/quote", {
        address_id: addressId,
        items,
        payment_method: method,
        payment_currency: currency,
        promo_code: promoCode ?? undefined,
      })
      setQuote(data)
    } catch (error) {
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
  }, [addressId, items, method, currency, promoCode])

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
    if (!quote || !addressId) return

    setSubmitting(true)

    try {
      const checkout = await api.post<Checkout>("/checkouts", {
        address_id: addressId,
        items,
        notes: notes.trim() || null,
        payment_method: method,
        payment_currency: currency,
        ...(method === "mobile_money" ? { operator, phone } : {}),
        promo_code: promoCode ?? undefined,
      })
      router.push(`/commander/paiement/${checkout.id}`)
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
  if (!ready || !user) return <Shell><Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" /></Shell>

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
              {/* 1. Adresse */}
              <Card>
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
                          <Input id="district" placeholder="Limete" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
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
                        onClick={() => setMethod("cash")}
                        className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium ${method === "cash" ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                      >
                        <Wallet className="h-4 w-4" /> Espèces
                      </button>
                    </div>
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
                  {!selected && <p className="text-sm text-muted-foreground">Choisissez une adresse pour calculer la livraison.</p>}

                  {quoteError && (
                    <div role="alert" className="space-y-1 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                      <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4" /> Impossible de commander :</p>
                      {quoteError.map((message) => <p key={message}>{message}</p>)}
                    </div>
                  )}

                  {quoting && !quote && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}

                  {quote && (
                    <div className={`space-y-4 transition-opacity ${quoting ? "opacity-50" : ""}`}>
                      {quote.orders?.map((order) => (
                        <div key={order.orderNumber} className="space-y-1 text-sm">
                          <p className="font-medium">{order.vendor?.name}</p>
                          <div className="flex justify-between text-muted-foreground">
                            <span>Livraison ({order.distanceKm?.toLocaleString("fr-FR")} km)</span>
                            <span>{formatMoney(order.deliveryFee, order.currency)}</span>
                          </div>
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