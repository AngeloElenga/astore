import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, MapPin, Store } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { CatalogProductCard } from "@/components/products/catalog-product-card"
import { Stars } from "@/components/products/stars"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getProducts, getVendor } from "@/lib/server/catalog"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const vendor = await getVendor((await params).id)
  return { title: vendor ? `${vendor.businessName} | AStore` : "Boutique introuvable | AStore" }
}

export default async function VendorPage({ params }: Props) {
  const { id } = await params
  const vendor = await getVendor(id)

  if (!vendor) notFound()

  const { page } = await getProducts({ vendor: id })
  const products = page?.data ?? []

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-12">
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Store className="h-8 w-8" />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <h1 className="text-2xl font-bold text-foreground">{vendor.businessName}</h1>
                {vendor.description && <p className="text-muted-foreground">{vendor.description}</p>}
                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {[vendor.district, vendor.city].filter(Boolean).join(", ")}
                  </span>
                  {vendor.rating.count > 0 ? (
                    <span className="flex items-center gap-2">
                      <Stars value={vendor.rating.average ?? 0} />
                      {vendor.rating.average?.toFixed(1)} ({vendor.rating.count} avis)
                    </span>
                  ) : (
                    <span>Nouvelle boutique</span>
                  )}
                  <span>{vendor.productsCount} produit{vendor.productsCount > 1 ? "s" : ""}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <section>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-foreground">Produits</h2>
              {(page?.meta.total ?? 0) > products.length && (
                <Link href={`/produits?vendor=${vendor.id}`}>
                  <Button variant="ghost" className="gap-2">Voir tout <ArrowRight className="h-4 w-4" /></Button>
                </Link>
              )}
            </div>
            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
                {products.map((product) => (
                  <CatalogProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">Cette boutique n'a pas encore de produit en ligne.</p>
            )}
          </section>

          {vendor.reviews.length > 0 && (
            <section>
              <h2 className="mb-6 text-2xl font-bold text-foreground">Avis des clients</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {vendor.reviews.map((review, index) => (
                  <Card key={index}>
                    <CardContent className="space-y-2 p-4">
                      <Stars value={review.score} />
                      {review.comment && <p className="text-sm text-foreground">{review.comment}</p>}
                      <p className="text-xs text-muted-foreground">
                        {review.author} · {new Date(review.createdAt).toLocaleDateString("fr-FR")}
                      </p>
                    </CardContent>
                  </Card>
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