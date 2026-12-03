import { VerificationBadge } from "@/components/vendor/verification-badge"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  CalendarDays, ChevronLeft, ChevronRight, Clock, Facebook, Heart, Instagram, MapPin, MessageCircle, Navigation, Package, Star, Tag,
} from "lucide-react"
import { Header } from "@/components/layout/header"
import { ContactShopButton } from "@/components/chat/contact-shop-button"
import { FavoriteShopButton } from "@/components/storefront/favorite-shop-button"
import { Footer } from "@/components/layout/footer"
import { MapEmbed } from "@/components/maps/map-embed"
import { CatalogProductCard } from "@/components/products/catalog-product-card"
import { ShareButton } from "@/components/products/share-button"
import { Stars } from "@/components/products/stars"
import { BannerCarousel } from "@/components/storefront/banner-carousel"
import { StoreSearch } from "@/components/storefront/store-search"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { OpeningHours } from "@/lib/api-types"
import { directionsUrl } from "@/lib/geo"
import { getProducts, getVendor } from "@/lib/server/catalog"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const vendor = await getVendor((await params).id)
  if (!vendor) return { title: "Boutique introuvable | AStore" }
  const description = vendor.slogan ?? vendor.description ?? `Boutique ${vendor.businessName} sur AStore, livraison à ${vendor.city}.`
  return {
    title: `${vendor.businessName} | AStore`,
    description,
    openGraph: { title: vendor.businessName, description, images: vendor.banners?.[0] ?? vendor.logo ?? undefined },
  }
}

function TodayHours({ hours }: { hours?: OpeningHours }) {
  if (!hours || Object.keys(hours).length === 0) return null
  const kinshasa = new Date(Date.now() + 60 * 60 * 1000)  // heure de Kinshasa (UTC+1)
  const today = String(((kinshasa.getUTCDay() + 6) % 7) + 1) as keyof OpeningHours  // lundi = 1
  const h = hours[today]
  return <span>{h ? `Aujourd'hui : ${h.open} – ${h.close}` : "Fermé aujourd'hui"}</span>
}

export default async function VendorPage({ params, searchParams }: Props) {
  const { id } = await params
  const query = await searchParams
  const vendor = await getVendor(id)

  if (!vendor) notFound()

  const category = one(query.category)
  const promo = one(query.promo) === "1"
  const page = one(query.page)

  const { page: result } = await getProducts({
    vendor: id,
    search: one(query.search),
    category,
    sort: one(query.sort),
    on_sale: promo ? "1" : undefined,
    page,
  })
  const products = result?.data ?? []
  const meta = result?.meta

  const link = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams()
    const merged = { search: one(query.search), sort: one(query.sort), category, promo: promo ? "1" : undefined, ...changes }
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v)
    const qs = next.toString()
    return `/vendeurs/${vendor.id}${qs ? `?${qs}` : ""}#produits`
  }

  const whatsapp = vendor.whatsapp
    ? `https://wa.me/${vendor.whatsapp}?text=${encodeURIComponent(`Bonjour ${vendor.businessName}, je vous écris depuis AStore.`)}`
    : null
  const hours = vendor.openingHours ?? {}
  const hasHours = Object.keys(hours).length > 0
  const since = vendor.memberSince ? new Date(vendor.memberSince).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : null

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1">
        {/* Couverture qui défile */}
        <BannerCarousel images={vendor.banners ?? []} alt={vendor.businessName} />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* En-tête de la boutique */}
          <div className="relative -mt-12 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-background bg-primary/10 shadow-lg sm:h-32 sm:w-32">
              {vendor.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={vendor.logo} alt={`Logo ${vendor.businessName}`} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-primary">{vendor.businessName.charAt(0)}</div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{vendor.businessName}</h1>
                <VerificationBadge tier={vendor.verification} />
                {vendor.isTemporarilyClosed ? (
                  <Badge variant="destructive">Fermée temporairement</Badge>
                ) : vendor.isOpenNow === true ? (
                  <Badge className="bg-green-100 text-green-800">Ouverte</Badge>
                ) : vendor.isOpenNow === false ? (
                  <Badge variant="secondary">Fermée en ce moment</Badge>
                ) : null}
              </div>
              {vendor.slogan && <p className="text-muted-foreground">{vendor.slogan}</p>}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {vendor.rating.count > 0 ? (
                  <a href="#avis" className="flex items-center gap-1 hover:text-foreground">
                    <Stars value={vendor.rating.average ?? 0} /> {vendor.rating.average?.toFixed(1)} ({vendor.rating.count} avis)
                  </a>
                ) : <span>Nouvelle boutique</span>}
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{[vendor.district, vendor.city].filter(Boolean).join(", ")}</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" /><TodayHours hours={hours} /></span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              <FavoriteShopButton vendorId={vendor.id} variant="button" />
              <ContactShopButton vendorId={vendor.id} variant="default" />
              {whatsapp && (
                <Button asChild className="gap-2 bg-green-600 hover:bg-green-700">
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" />WhatsApp</a>
                </Button>
              )}
              <ShareButton title={vendor.businessName} />
            </div>
          </div>

          {vendor.isTemporarilyClosed && (
            <p className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {vendor.closedMessage || "Cette boutique est fermée pour le moment : vos commandes seront traitées à sa réouverture."}
            </p>
          )}

          {/* Chiffres de confiance */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { icon: Package, label: "Produits en ligne", value: vendor.productsCount },
              { icon: Star, label: "Note des clients", value: vendor.rating.count > 0 ? `${vendor.rating.average?.toFixed(1)} / 5` : "—" },
              { icon: Navigation, label: "Commandes livrées", value: vendor.deliveredOrders ?? 0 },
              { icon: Heart, label: "Clients qui suivent", value: vendor.followersCount ?? 0 },
              { icon: CalendarDays, label: "Sur AStore depuis", value: since ?? "—" },
            ].map(({ icon: Icon, label, value }) => (
              <Card key={label}>
                <CardContent className="flex items-center gap-3 p-4">
                  <Icon className="h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Navigation dans la page */}
          <nav className="sticky top-16 z-30 -mx-4 mt-8 flex gap-1 overflow-x-auto border-b bg-background/95 px-4 backdrop-blur sm:mx-0 sm:px-0">
            {[["#produits", "Produits"], ["#apropos", "À propos"], ["#avis", "Avis"]].map(([href, label]) => (
              <a key={href} href={href} className="whitespace-nowrap border-b-2 border-transparent px-4 py-3 text-sm font-medium text-muted-foreground hover:border-primary hover:text-foreground">{label}</a>
            ))}
          </nav>

          {/* Produits */}
          <section id="produits" className="scroll-mt-32 space-y-5 py-8">
            <StoreSearch />

            <div className="flex flex-wrap gap-2">
              <Link href={link({ category: undefined, promo: undefined })}>
                <Badge variant={!category && !promo ? "default" : "outline"} className="cursor-pointer px-3 py-1 text-sm">Tout ({vendor.productsCount})</Badge>
              </Link>
              {(vendor.onSaleCount ?? 0) > 0 && (
                <Link href={link({ promo: promo ? undefined : "1", category: undefined })}>
                  <Badge variant={promo ? "default" : "outline"} className={`cursor-pointer gap-1 px-3 py-1 text-sm ${promo ? "bg-red-600" : "border-red-300 text-red-700"}`}>
                    <Tag className="h-3 w-3" />Promos ({vendor.onSaleCount})
                  </Badge>
                </Link>
              )}
              {vendor.categories?.map((c) => (
                <Link key={c.id} href={link({ category: String(c.id), promo: undefined })}>
                  <Badge variant={category === String(c.id) ? "default" : "outline"} className="cursor-pointer px-3 py-1 text-sm">{c.name} ({c.count})</Badge>
                </Link>
              ))}
            </div>

            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
                {products.map((product) => <CatalogProductCard key={product.id} product={product} />)}
              </div>
            ) : (
              <p className="py-8 text-center text-muted-foreground">
                {one(query.search) || category || promo ? "Aucun produit ne correspond." : "Cette boutique n'a pas encore de produit en ligne."}
              </p>
            )}

            {meta && meta.last_page > 1 && (
              <nav className="flex items-center justify-center gap-4">
                <Button variant="outline" size="sm" className="bg-transparent" asChild disabled={meta.current_page <= 1}>
                  <Link href={link({ page: String(Math.max(1, meta.current_page - 1)) })}><ChevronLeft className="h-4 w-4" />Précédent</Link>
                </Button>
                <span className="text-sm text-muted-foreground">Page {meta.current_page} sur {meta.last_page}</span>
                <Button variant="outline" size="sm" className="bg-transparent" asChild disabled={meta.current_page >= meta.last_page}>
                  <Link href={link({ page: String(Math.min(meta.last_page, meta.current_page + 1)) })}>Suivant<ChevronRight className="h-4 w-4" /></Link>
                </Button>
              </nav>
            )}
          </section>

          {/* À propos */}
          <section id="apropos" className="scroll-mt-32 grid gap-6 border-t py-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader><CardTitle>À propos</CardTitle></CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <p className="whitespace-pre-line text-muted-foreground">{vendor.description || "La boutique n'a pas encore ajouté de présentation."}</p>
                  {(vendor.socials?.facebook || vendor.socials?.instagram || vendor.socials?.tiktok) && (
                    <div className="flex flex-wrap gap-2">
                      {vendor.socials?.facebook && <Button variant="outline" size="sm" className="gap-2 bg-transparent" asChild><a href={vendor.socials.facebook} target="_blank" rel="noopener noreferrer"><Facebook className="h-4 w-4" />Facebook</a></Button>}
                      {vendor.socials?.instagram && <Button variant="outline" size="sm" className="gap-2 bg-transparent" asChild><a href={vendor.socials.instagram} target="_blank" rel="noopener noreferrer"><Instagram className="h-4 w-4" />Instagram</a></Button>}
                      {vendor.socials?.tiktok && <Button variant="outline" size="sm" className="bg-transparent" asChild><a href={vendor.socials.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a></Button>}
                    </div>
                  )}
                </CardContent>
              </Card>

              {vendor.location && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <CardTitle>Adresse</CardTitle>
                    <Button variant="outline" size="sm" className="gap-2 bg-transparent" asChild>
                      <a href={directionsUrl(vendor.location)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire</a>
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{[vendor.street, vendor.district, vendor.city].filter(Boolean).join(", ")}</p>
                    <MapEmbed latitude={vendor.location.latitude} longitude={vendor.location.longitude} title={vendor.businessName} originKind="shop" height={260} showTraffic={false} />
                  </CardContent>
                </Card>
              )}
            </div>

            <Card className="h-fit">
              <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5" />Horaires</CardTitle></CardHeader>
              <CardContent>
                {hasHours ? (
                  <dl className="space-y-1.5 text-sm">
                    {DAYS.map((label, i) => {
                      const h = hours[String(i + 1) as keyof OpeningHours]
                      return (
                        <div key={label} className="flex justify-between">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className={h ? "font-medium" : "text-muted-foreground"}>{h ? `${h.open} – ${h.close}` : "Fermé"}</dd>
                        </div>
                      )
                    })}
                  </dl>
                ) : <p className="text-sm text-muted-foreground">Horaires non renseignés.</p>}
              </CardContent>
            </Card>
          </section>

          {/* Avis */}
          <section id="avis" className="scroll-mt-32 border-t py-8">
            <h2 className="mb-6 text-2xl font-bold text-foreground">Avis des clients</h2>
            {vendor.reviews.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {vendor.reviews.map((review, index) => (
                  <Card key={index}>
                    <CardContent className="space-y-2 p-4">
                      <Stars value={review.score} />
                      {review.comment && <p className="text-sm text-foreground">{review.comment}</p>}
                      <p className="text-xs text-muted-foreground">{review.author} · {new Date(review.createdAt).toLocaleDateString("fr-FR")}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : <p className="text-muted-foreground">Pas encore d'avis écrit.</p>}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
