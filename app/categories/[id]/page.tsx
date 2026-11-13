"use client"

import { useMemo } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProductCard } from "@/components/products/product-card"
import { products, categories } from "@/lib/mock-data"
import { Button } from "@/components/ui/button"
import { ChevronLeft, Package } from "lucide-react"

export default function CategoryPage() {
  const params = useParams<{ id: string }>()
  const categoryId = params.id

  const category = categories.find((c) => c.id === categoryId)
  const categoryProducts = products.filter((p) => p.category.id === categoryId)

  if (!category) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header cartItemCount={2} />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Catégorie introuvable</h1>
            <Button asChild className="mt-6">
              <Link href="/categories">Retour aux catégories</Link>
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header cartItemCount={2} />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <Link
            href="/categories"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
          >
            <ChevronLeft className="h-4 w-4" />
            Toutes les catégories
          </Link>

          <div className="mb-8 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <Package className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">{category.name}</h1>
              <p className="text-muted-foreground">
                {categoryProducts.length} produit{categoryProducts.length > 1 ? "s" : ""}
              </p>
            </div>
          </div>

          {categoryProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {categoryProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <p className="text-center py-12 text-muted-foreground">
              Aucun produit dans cette catégorie.
            </p>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}