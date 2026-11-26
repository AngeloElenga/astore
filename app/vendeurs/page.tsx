import { VerificationBadge } from "@/components/vendor/verification-badge"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight, MapPin, Package, Star, Store } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { VendorsFilters } from "@/components/storefront/vendors-filters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { laravelFetch } from "@/lib/server/laravel"

export const metadata: Metadata = {
  title: "Toutes les boutiques | AStore",
  description: "Les boutiques de Kinshasa sur AStore : trouvez celles de votre quartier, les mieux notées et les plus proches.",
}

interface VendorCard {
  id: number
  businessName: string
  slogan: string | null
  description: string
  logo: string | null
  banner: string | null
  district: string | null
  city: string
  rating: { average: number | null; count: number }
  productsCount: number
  isOpenNow: boolean | null
  isTemporarilyClosed: boolean
  /** Formule d'abonnement « mise en avant » */
  featured?: boolean
  verification?: import("@/lib/api-types").VerificationTier
  distanceKm: number | null
}

type Result = { data: VendorCard[]; meta: { current_page: number; last_page: number; total: number }; districts: string[] }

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
            {result?.data.map((v) => (
              <Link key={v.id} href={`/vendeurs/${v.id}`} className="group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md">
                <div className="relative h-28 bg-gradient-to-br from-primary/20 to-accent/20">
                  {v.banner && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.banner} alt="" className="h-full w-full object-cover" loading="lazy" />
                  )}
                  <div className="absolute -bottom-7 left-4 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-background bg-card shadow">
                    {v.logo
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={v.logo} alt="" className="h-full w-full object-cover" />
                      : <Store className="h-7 w-7 text-primary" />}
                  </div>
                  {v.isTemporarilyClosed
                    ? <Badge className="absolute right-3 top-3 bg-muted text-muted-foreground">Fermée</Badge>
                    : v.isOpenNow !== null && <Badge className={`absolute right-3 top-3 ${v.isOpenNow ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>{v.isOpenNow ? "Ouverte" : "Fermée en ce moment"}</Badge>}
                </div>
                <div className="space-y-2 p-4 pt-9">
                  <p className="flex items-center gap-1.5 truncate font-semibold text-foreground group-hover:text-primary">{v.businessName}{v.featured && <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Recommandée</span>}<VerificationBadge tier={v.verification} size="sm" /></p>
                  {(v.slogan || v.description) && <p className="line-clamp-2 text-sm text-muted-foreground">{v.slogan || v.description}</p>}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{[v.district, v.city].filter(Boolean).join(", ")}{v.distanceKm !== null && ` · ${v.distanceKm} km`}</span>
                    <span className="flex items-center gap-1"><Package className="h-3 w-3" />{v.productsCount} produit{v.productsCount > 1 ? "s" : ""}</span>
                    {v.rating.count > 0 && <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{v.rating.average?.toFixed(1)} ({v.rating.count})</span>}
                  </div>
                </div>
              </Link>
            ))}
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
