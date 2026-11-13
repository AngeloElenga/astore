import { z } from "zod"
import Link from "next/link"
import { Suspense } from "react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { categories } from "@/lib/mock-data"
import { Card, CardContent } from "@/components/ui/card"
import { Package, SearchX } from "lucide-react"
import { CategoriesSearch } from "@/components/categories/categories-search"
import { CategoriesFilters } from "@/components/categories/categories-filters"

const SearchSchema = z.object({
  q: z.string().optional().default(""),
  sort: z.enum(["name-asc", "name-desc", "count-desc", "count-asc"]).optional().default("name-asc"),
  min: z.coerce.number().optional().default(0),
  max: z.coerce.number().optional().default(100000),
})

type SearchParams = Promise<z.infer<typeof SearchSchema>>

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const { q, sort, min, max } = SearchSchema.parse(await searchParams)

  // 1. Filtrage
  let filtered = categories.filter((c) => {
    const matchQuery = q
      ? c.name.toLowerCase().includes(q.toLowerCase())
      : true
    const matchCount = c.productCount >= min && c.productCount <= max
    return matchQuery && matchCount
  })

  // 2. Tri
  filtered = [...filtered].sort((a, b) => {
    switch (sort) {
      case "name-asc":
        return a.name.localeCompare(b.name)
      case "name-desc":
        return b.name.localeCompare(a.name)
      case "count-desc":
        return b.productCount - a.productCount
      case "count-asc":
        return a.productCount - b.productCount
      default:
        return 0
    }
  })

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header cartItemCount={2} />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          {/* En-tête */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">
              Toutes les catégories
            </h1>
            <p className="mt-2 text-muted-foreground">
              {filtered.length} catégorie{filtered.length > 1 ? "s" : ""} trouvée{filtered.length > 1 ? "s" : ""}
              {q && ` pour « ${q} »`}
            </p>
          </div>

          {/* Barre de recherche + filtres */}
          <div className="mb-8 space-y-4">
            <Suspense fallback={<div className="h-10 animate-pulse rounded-md bg-muted" />}>
              <CategoriesSearch />
            </Suspense>

            <Suspense fallback={<div className="h-24 animate-pulse rounded-md bg-muted" />}>
              <CategoriesFilters />
            </Suspense>
          </div>

          {/* Grille de catégories */}
          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filtered.map((category) => (
                <Link
                  key={category.id}
                  href={`/categories/${category.id}`}
                  className="group"
                >
                  <Card className="h-full transition-all hover:shadow-lg hover:border-primary/40">
                    <CardContent className="p-6 flex flex-col items-center text-center gap-3">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 group-hover:bg-primary/20 transition-colors">
                        <Package className="h-7 w-7 text-primary" />
                      </div>
                      <h2 className="font-semibold text-lg text-foreground">
                        {category.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {category.productCount} produit
                        {category.productCount > 1 ? "s" : ""}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <SearchX className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-medium text-foreground">
                Aucune catégorie trouvée
              </p>
              <p className="text-muted-foreground mt-2">
                Essayez de modifier vos critères de recherche ou de filtrage.
              </p>
              <Link
                href="/categories"
                className="inline-block mt-6 text-sm font-medium text-primary hover:underline"
              >
                Réinitialiser tous les filtres
              </Link>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}