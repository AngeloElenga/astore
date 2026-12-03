import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { VendorsFilters } from "@/components/storefront/vendors-filters"
import { ShopCard } from "@/components/storefront/shop-card"
import { Button } from "@/components/ui/button"
import { laravelFetch } from "@/lib/server/laravel"
import type { ShopCard as Shop } from "@/lib/api-types"

export const metadata: Metadata = {
  title: "Toutes les boutiques | AStore",
  description: "Les boutiques de Kinshasa sur AStore : trouvez celles de votre quartier, les mieux notées et les plus proches.",
}


type Result = { data: Shop[]; meta: { current_page: number; last_page: number; total: number }; districts: string[] }

const KEYS = ["search", "district", "category", "sort", "lat", "lng", "page"] as const

export default async function VendorsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams
  const current = Object.fromEntries(KEYS.filter((k) => raw[k]).map((k) => [k, raw[k]])) as Record<string, string | undefined>

  const response = await laravelFetch(`/vendors?${new URLSearchParams(current as Record<string, string>)}`).catch(() => null)
  const result: Result | null = response?.ok ? await response.json() : null

  const pageLink = (page: number) => `/vendeurs?${new URLSearchParams({ ...(current as Record<string, string>), page: String(page) })}`

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground">Toutes les boutiques</h1>
            <p className="mt-2 text-muted-foreground">
              {result ? `${result.meta.total} boutique${result.meta.total > 1 ? "s" : ""} vérifiée${result.meta.total > 1 ? "s" : ""} à Kinshasa` : "Les boutiques vérifiées de Kinshasa"}
            </p>
          </div>

          <div className="mb-8">
            <VendorsFilters current={current} districts={result?.districts ?? []} />
          </div>

          {!result && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Les boutiques ne sont pas disponibles pour le moment.</p>}
          {result?.data.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucune boutique ne correspond à votre recherche.</p>}

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result?.data.map((shop) => <ShopCard key={shop.id} shop={shop} />)}
          </div>

          {result && result.meta.last_page > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              {result.meta.current_page > 1 && <Button variant="outline" className="gap-1 bg-transparent" asChild><Link href={pageLink(result.meta.current_page - 1)}><ChevronLeft className="h-4 w-4" />Précédent</Link></Button>}
              <span className="text-sm text-muted-foreground">Page {result.meta.current_page} / {result.meta.last_page}</span>
              {result.meta.current_page < result.meta.last_page && <Button variant="outline" className="gap-1 bg-transparent" asChild><Link href={pageLink(result.meta.current_page + 1)}>Suivant<ChevronRight className="h-4 w-4" /></Link></Button>}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
