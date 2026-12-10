import type { Metadata } from "next"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { CategoryCard } from "@/components/products/category-card"
import { toLegacyCategory } from "@/lib/adapters"
import { getCategories } from "@/lib/server/catalog"

export const metadata: Metadata = {
  title: "Catégories | AStore",
  description: "Toutes les catégories de produits disponibles sur AStore.",
}

export default async function CategoriesPage() {
  const categories = await getCategories()

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Toutes les catégories</h1>
            <p className="mt-2 text-muted-foreground">Trouvez rapidement ce que vous cherchez</p>
          </div>

          {categories.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={toLegacyCategory(category)} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Les catégories ne sont pas disponibles pour le moment.
            </p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}