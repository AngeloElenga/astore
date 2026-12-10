import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProductBrowser } from "@/components/products/product-browser"
import { getCategories, getCategory, getProducts, pickFilters } from "@/lib/server/catalog"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await getCategory((await params).id)

  return category
    ? { title: `${category.name} | AStore`, description: category.description ?? `Les produits ${category.name} sur AStore.` }
    : { title: "Catégorie introuvable | AStore" }
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { id } = await params
  const category = await getCategory(id)

  if (!category) notFound()

  const current = { ...pickFilters(await searchParams), category: String(category.id) }
  const [categories, { page, error }] = await Promise.all([getCategories(), getProducts(current)])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <nav className="mb-6">
            <Link
              href="/categories"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
              Toutes les catégories
            </Link>
          </nav>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">{category.name}</h1>
            {category.description && <p className="mt-2 text-muted-foreground">{category.description}</p>}
          </div>

          {/* <ProductBrowser
            current={current}
            categories={categories}
            result={page}
            error={error}
            basePath={`/categories/${id}`}
            lockedCategory
          /> */}
        </div>
      </main>
      <Footer />
    </div>
  )
}