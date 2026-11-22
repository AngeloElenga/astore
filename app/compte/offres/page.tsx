"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { OfferCard } from "@/components/offers/offer-card"
import { useCart } from "@/components/providers/cart-provider"
import { api } from "@/lib/api"
import type { PriceOffer, Product } from "@/lib/api-types"

/** Mes négociations de prix : réponses des boutiques et prix convenus à commander. */
export default function MyOffersPage() {
  const { addOffer } = useCart()
  const [offers, setOffers] = useState<PriceOffer[] | null>(null)

  useEffect(() => { api.get<{ data: PriceOffer[] }>("/me/offers").then((r) => setOffers(r.data)).catch(() => setOffers([])) }, [])

  async function toCart(offer: PriceOffer) {
    if (!offer.product) return
    try {
      addOffer(offer, await api.get<Product>(`/products/${offer.product.id}`))
    } catch {
      toast.error("Ce produit n’est plus disponible.")
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Mes offres de prix</h1>
            <p className="mt-2 text-muted-foreground">Sur les produits marqués « Proposer un prix », négociez avec la boutique. Le prix convenu s’applique à votre commande.</p>
          </div>
          {!offers && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {offers?.length === 0 && (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Aucune offre pour l’instant. <Link href="/produits" className="text-primary hover:underline">Voir les produits</Link>
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {offers?.map((o) => (
              <OfferCard key={o.id} offer={o} side="client" onAddToCart={toCart}
                onChange={(n) => setOffers((cur) => cur?.map((x) => (x.id === n.id ? n : x)) ?? null)} />
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
