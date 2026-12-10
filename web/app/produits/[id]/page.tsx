import { VerificationBadge } from "@/components/vendor/verification-badge"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft, MapPin, ShieldCheck, Smartphone, Store, Truck } from "lucide-react"
import { Header } from "@/components/layout/header"
import { ContactShopButton } from "@/components/chat/contact-shop-button"
import { Footer } from "@/components/layout/footer"
import { AddToCart } from "@/components/products/add-to-cart"
import { CatalogProductCard } from "@/components/products/catalog-product-card"
import { ProductGallery } from "@/components/products/product-gallery"
import { Stars } from "@/components/products/stars"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { formatMoney } from "@/lib/format"
import { ProductBuyBox } from "@/components/products/product-buy-box"
import { MakeOffer } from "@/components/products/make-offer"
import { GroupBuyBox } from "@/components/group-buy/group-buy-box"
import { priceLine } from "@/lib/share"
import { getProduct, getProducts, getReviews, getVendor } from "@/lib/server/catalog"
import { getHome } from "@/lib/server/catalog"
import type { Product } from "@/lib/api-types"
import { FavoriteButton } from "@/components/products/favorite-button"
import { ShareButton } from "@/components/products/share-button"
import { siteUrl } from "@/lib/server/site-url"
import { ProductViews } from "@/components/products/product-views"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).id)

  if (!product) return { title: "Produit introuvable | AStore" }

  // Ce que montre WhatsApp (ou Facebook) quand le lien est partagé : photo, nom, prix, boutique
  const description = `${priceLine(product)}${product.vendor?.name ? ` · ${product.vendor.name}` : ""} · ${product.description.slice(0, 120)}`
  return {
    metadataBase: await siteUrl(),
    title: `${product.name} | AStore`,
    description,
    openGraph: { title: `${product.name} — ${priceLine(product)}`, description, type: "website", url: `/produits/${product.id}` },
    twitter: { card: "summary_large_image", title: product.name, description },
  }
}

export default async function ProductPage({ params }: Props) {
  
  const product = await getProduct((await params).id)

  if (!product) notFound()

    const [reviews, vendor, sameCategory, sameVendor, home] = await Promise.all([
      getReviews(product.id),
      product.vendor ? getVendor(String(product.vendor.id)) : Promise.resolve(null),
      product.category ? getProducts({ category: String(product.category.id) }) : Promise.resolve({ page: null, error: null }),
      product.vendor ? getProducts({ vendor: String(product.vendor.id) }) : Promise.resolve({ page: null, error: null }),
      getHome(),
    ])

    // Suggestions : même catégorie d'abord, puis même boutique, puis populaires (sans doublon ni le produit lui-même)
    const seen = new Set<number>([product.id])
    const similar: Product[] = []

    for (const candidate of [
      ...(sameCategory.page?.data ?? []),
      ...(sameVendor.page?.data ?? []),
      ...home.popular,
    ]) {
      if (similar.length >= 8) break
      if (seen.has(candidate.id) || candidate.stock <= 0) continue

      seen.add(candidate.id)
      similar.push(candidate)
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <nav className="mb-6">
            <Link
              href="/produits"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
              Retour aux produits
            </Link>
          </nav>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
            <ProductGallery images={product.images} name={product.name} stock={product.stock} />

            <div className="space-y-6">
              <div>
                {product.category && (
                  <Link href={`/produits?category=${product.category.id}`}>
                    <Badge variant="secondary" className="mb-3">{product.category.name}</Badge>
                  </Link>
                )}
                <h1 translate="no" className="text-3xl font-bold text-foreground">{product.name}</h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  {product.rating.count > 0 && (
                    <a href="#avis" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                      <Stars value={product.rating.average ?? 0} />
                      {product.rating.average?.toFixed(1)} · {product.rating.count} avis
                    </a>
                  )}
                  <ProductViews count={product.viewsCount} />
                </div>

                <p translate="no" className="mt-4 whitespace-pre-line text-lg text-muted-foreground">{product.description}</p>
              </div>

              <ProductBuyBox product={product} />
              <div className="mt-3"><MakeOffer product={product} /></div>
              <GroupBuyBox product={product} />

              {/* Caractéristiques du produit */}
              {product.specList && product.specList.length > 0 && (
                <div>
                  <h2 className="mb-3 text-lg font-semibold text-foreground">Caractéristiques</h2>
                  <dl className="divide-y rounded-lg border text-sm">
                    {product.specList.map((spec) => (
                      <div key={spec.label} className="grid grid-cols-2 gap-4 px-4 py-2">
                        <dt className="text-muted-foreground">{spec.label}</dt>
                        <dd className="font-medium text-foreground">{spec.value}{spec.unit ? ` ${spec.unit}` : ""}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Engagements réels de la plateforme */}
              <div className="grid grid-cols-1 gap-4 border-y border-border py-6 sm:grid-cols-3">
                <div className="flex items-center gap-3">
                  <Truck className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Livraison suivie</p>
                    <p className="text-xs text-muted-foreground">Position du livreur en direct</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Paiement sécurisé</p>
                    <p className="text-xs text-muted-foreground">Mobile Money ou espèces</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Vendeur vérifié</p>
                    <p className="text-xs text-muted-foreground">Validé par AStore</p>
                  </div>
                </div>
              </div>

              {vendor && (
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Store className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/vendeurs/${vendor.id}`} className="font-semibold text-foreground transition-colors hover:text-primary">
                          {vendor.businessName}
                        </Link>{" "}
                        <VerificationBadge tier={vendor.verification} size="sm" />
                        {vendor.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{vendor.description}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            {[vendor.district, vendor.city].filter(Boolean).join(", ")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Truck className="h-4 w-4" />
                            {vendor.deliveryCommunes && vendor.deliveryCommunes.length > 0
                              ? `Livre à : ${vendor.deliveryCommunes.join(", ")}`
                              : "Livre dans toute la ville"}
                          </span>
                          {vendor.rating.count > 0 && (
                            <span className="flex items-center gap-1">
                              <Stars value={vendor.rating.average ?? 0} size="h-3.5 w-3.5" />
                              ({vendor.rating.count})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 sm:items-end">
                        <ContactShopButton vendorId={vendor.id} productId={product.id} label="Poser une question" />
                        <Link href={`/vendeurs/${vendor.id}`} className="hidden sm:block">
                          <Button variant="outline" size="sm">Voir la boutique</Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Avis */}
          <section id="avis" className="mt-16">
            <h2 className="mb-6 text-2xl font-bold text-foreground">Avis des clients</h2>
            {reviews && reviews.data.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {reviews.data.map((review) => (
                  <Card key={review.id}>
                    <CardContent className="space-y-2 p-4">
                      <div className="flex items-center justify-between">
                        <Stars value={review.score} />
                        <span className="text-xs text-muted-foreground">
                          {new Date(review.createdAt).toLocaleDateString("fr-FR")}
                        </span>
                      </div>
                      {review.comment && <p translate="no" className="text-sm text-foreground">{review.comment}</p>}
                      {review.photos && review.photos.length > 0 && (
                        <div className="flex gap-2">
                          {review.photos.map((photo) => (
                            <a key={photo.url} href={photo.url} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photo.thumb} alt={`Photo de ${review.author}`} className="h-20 w-20 rounded-md object-cover" loading="lazy" />
                            </a>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">{review.author} · achat vérifié</p>
                      {review.reply && (
                        <div className="rounded-md border-l-2 border-primary bg-muted/50 p-3 text-sm">
                          <p className="mb-1 text-xs font-medium text-muted-foreground">Réponse de {review.reply.shop}</p>
                          <p translate="no" className="text-foreground">{review.reply.text}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">Pas encore d'avis. Les avis sont laissés par des clients qui ont reçu ce produit.</p>
            )}
          </section>

          {similar.length > 0 && (
            <section className="mt-16">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-2xl font-bold text-foreground">Vous aimerez aussi</h2>
                {product.category && (
                  <Link href={`/produits?category=${product.category.id}`}>
                    <Button variant="ghost" size="sm">Voir la catégorie</Button>
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                {similar.map((p) => (
                  <CatalogProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}