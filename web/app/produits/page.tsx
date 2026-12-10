import type { Metadata } from "next"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProductBrowser } from "@/components/products/product-browser"
import { getCategories, getProducts, pickFilters } from "@/lib/server/catalog"

export const metadata: Metadata = {
  title: "Tous les produits | AStore",
  description: "Achetez auprès de vendeurs vérifiés à Kinshasa, livraison suivie en direct.",
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const current = pickFilters(await searchParams)
  const [categories, { page, error }] = await Promise.all([getCategories(), getProducts(current)])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Tous les produits</h1>
            <p className="mt-2 text-muted-foreground">Découvrez les produits de nos vendeurs vérifiés</p>
          </div>

          <ProductBrowser current={current} categories={categories} result={page} error={error} />
        </div>
      </main>

      <Footer />
    </div>
  )
}