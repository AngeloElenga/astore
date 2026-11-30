"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowRight, ArrowLeft, Minus, Plus, ShoppingBag, Store, Trash2 } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/components/providers/auth-provider"
import { useFeature } from "@/components/providers/features-provider"
import { linePrice, useCart, type CartLine } from "@/components/providers/cart-provider"
import type { Currency } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { useCurrency } from "@/components/providers/currency-provider"
import { convert } from "@/lib/currency"

export default function CartPage() {
  const router = useRouter()
  const { user } = useAuth()
  const guestCheckout = useFeature("guest_checkout")
  const { lines, ready, setQuantity, remove, refresh } = useCart()
  const { price, display, rate } = useCurrency()
  const refreshed = useRef(false)

  // Vérifie une fois les prix et stocks à jour
  useEffect(() => {
    if (!ready || refreshed.current) return
    refreshed.current = true
    refresh()
  }, [ready, refresh])

  const available = lines.filter((line) => !line.unavailable)
  const unavailable = lines.filter((line) => line.unavailable)

  // Regroupement par boutique
  const byVendor = new Map<number, { name: string; lines: CartLine[] }>()
  for (const line of lines) {
    const group = byVendor.get(line.vendorId) ?? { name: line.vendorName, lines: [] }
    group.lines.push(line)
    byVendor.set(line.vendorId, group)
  }

  // Sous-totaux par devise
  const subtotals = available.reduce<Partial<Record<Currency, number>>>((totals, line) => {
    totals[line.currency] = (totals[line.currency] ?? 0) + linePrice(line) * line.quantity
    return totals
  }, {})

  const itemCount = available.reduce((sum, line) => sum + line.quantity, 0)

  function checkout() {
    router.push(user ? "/commander" : guestCheckout ? "/commande-express" : "/connexion?redirect=/commander")
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1" />
        <Footer />
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-muted mt-4">
              <ShoppingBag className="h-12 w-12 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Votre panier est vide</h1>
            <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
              Découvrez nos produits et ajoutez-les à votre panier pour passer commande.
            </p>
            <Link href="/produits" className="mb-4">
              <Button className="mt-6 gap-2">
                <ShoppingBag className="h-4 w-4" />
                Parcourir les produits
              </Button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="mb-8 text-3xl font-bold text-foreground">Mon panier</h1>

          {unavailable.length > 0 && (
            <p role="alert" className="mb-6 flex items-center gap-2 rounded-md border border-warning/50 bg-warning/10 p-3 text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {unavailable.length} produit{unavailable.length > 1 ? "s ne sont" : " n'est"} plus disponible
              {unavailable.length > 1 ? "s" : ""} : {unavailable.length > 1 ? "ils ne seront pas commandés" : "il ne sera pas commandé"}.
            </p>
          )}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Articles par boutique */}
            <div className="space-y-6 lg:col-span-2">
              {[...byVendor.entries()].map(([vendorId, group]) => (
                <Card key={vendorId}>
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Store className="h-5 w-5" />
                      </div>
                      <Link href={`/vendeurs/${vendorId}`}>
                        <CardTitle className="text-lg hover:text-primary">{group.name}</CardTitle>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {group.lines.map((line, index) => (
                      <div key={line.key} className={line.unavailable ? "opacity-50" : ""}>
                        {index > 0 && <Separator className="mb-4" />}
                        <div className="flex gap-4">
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-24 sm:w-24">
                            {line.image && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={line.image} alt={line.name} className="h-full w-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/produits/${line.productId}`}
                              className="line-clamp-2 font-medium text-foreground transition-colors hover:text-primary"
                            >
                              {line.name}
                            </Link>
                            {line.variantLabel && <p className="text-sm text-muted-foreground">{line.variantLabel}</p>}
                            <p className="mt-2 text-lg font-semibold text-primary">
                              {price(linePrice(line), line.currency).text}
                            </p>
                            {price(linePrice(line), line.currency).original && (
                              <p className="text-xs text-muted-foreground">{price(linePrice(line), line.currency).original} en boutique</p>
                            )}
                            {line.offerId && <p className="text-xs font-medium text-green-700">🤝 Prix négocié (× {line.offerQuantity} max.)</p>}
                            {line.unavailable && <p className="text-sm text-destructive">Plus disponible</p>}
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <Button
                              variant="ghost" size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => remove(line.key)}
                              aria-label="Retirer du panier"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            {!line.unavailable && (
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="outline" size="icon" className="h-8 w-8 bg-transparent"
                                  onClick={() => setQuantity(line.key, line.quantity - 1)}
                                  disabled={line.quantity <= (line.minQty ?? 1)}
                                  aria-label="Moins"
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-8 text-center text-sm font-medium">{line.quantity}</span>
                                <Button
                                  variant="outline" size="icon" className="h-8 w-8 bg-transparent"
                                  onClick={() => setQuantity(line.key, line.quantity + 1)}
                                  disabled={line.quantity >= line.stock}
                                  aria-label="Plus"
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
              <div className="flex justify-center pt-2 sm:justify-start">
                <Link href="/produits">
                  <Button variant="outline" className="gap-2 bg-transparent">
                    <ArrowLeft className="h-4 w-4" />
                    Continuer mes achats
                  </Button>
                </Link>
              </div>
            </div>

            {/* Résumé */}
            <div>
              <Card className="sticky top-24">
                <CardHeader>
                  <CardTitle>Résumé</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {(Object.entries(subtotals) as [Currency, number][]).map(([currency, amount]) => (
                      <div key={currency} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Sous-total en {currency === "CDF" ? "francs" : "dollars"}</span>
                        <span className="font-medium">{formatMoney(amount, currency)}</span>
                      </div>
                    ))}
                    {(() => {
                      // Total indicatif dans la devise choisie (ou en dollars si le panier mélange les devises)
                      const entries = Object.entries(subtotals) as [Currency, number][]
                      const target: Currency | null = display ?? (entries.length > 1 ? "USD" : null)
                      if (!target || !rate || rate.isStale || (entries.length === 1 && entries[0][0] === target)) return null
                      const total = entries.reduce((sum, [c, amount]) => sum + convert(amount, c, target, rate), 0)
                      return (
                        <div className="flex justify-between rounded-md bg-muted/60 px-2 py-1.5 text-sm">
                          <span className="text-muted-foreground">Soit environ</span>
                          <span className="font-semibold">{formatMoney(total, target)}</span>
                        </div>
                      )
                    })()}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Livraison</span>
                      <span className="text-muted-foreground">selon votre adresse</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Frais de service</span>
                      <span className="text-muted-foreground">à l'étape suivante</span>
                    </div>
                  </div>
                  <Separator />
                  <p className="text-sm text-muted-foreground">
                    {itemCount} article{itemCount > 1 ? "s" : ""}. Le total exact, livraison comprise, s'affiche avant le paiement.
                  </p>
                  <Button className="w-full gap-2" size="lg" onClick={checkout} disabled={available.length === 0}>
                    Passer la commande
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                                    <Link
                    href="/produits"
                    className="block text-center text-sm font-medium text-primary hover:underline"
                  >
                    Continuer mes achats
                  </Link>
                  <p className="text-center text-xs text-muted-foreground">Paiement Mobile Money ou espèces à la livraison</p>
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