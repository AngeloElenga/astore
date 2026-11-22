import Link from "next/link"
import { ArrowRight, Sparkles } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { HeroSection } from "@/components/home/hero-section"
import { StatsSection } from "@/components/home/stats-section"
import { HowItWorks } from "@/components/home/how-it-works"
import { CTASection } from "@/components/home/cta-section"
import { ProductSection } from "@/components/home/product-section"
import { NearbyProducts } from "@/components/home/nearby-products"
import { CategoryCard } from "@/components/products/category-card"
import { Button } from "@/components/ui/button"
import { toLegacyCategory } from "@/lib/adapters"
import { getCategories, getHome } from "@/lib/server/catalog"
import { getPublicInfo } from "@/lib/server/public-info"

export default async function HomePage() {
  const [home, categories, info] = await Promise.all([getHome(), getCategories(), getPublicInfo()])

  return (
    <div className="min-h-screen flex flex-col">
      {/* Le panier sera branché à l'étape suivante */}
      <Header cartItemCount={0} />

      <main className="flex-1">
        <HeroSection
          images={[...home.popular, ...home.forYou]
            .map((p) => p.images?.[0])
            .filter((src): src is string => Boolean(src))
            .filter((src, i, all) => all.indexOf(src) === i)
            .slice(0, 5)}
        />

        <StatsSection info={info} />

        {/* Invitation à choisir ses catégories (personne connectée, sans préférences) */}
        {home.needsPreferences && (
          <section className="bg-primary/5 py-6">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
              <p className="flex items-center gap-2 text-foreground">
                <Sparkles className="h-5 w-5 text-primary" />
                Choisissez vos catégories préférées pour des suggestions faites pour vous.
              </p>
              <Link href="/compte/preferences">
                <Button size="sm">Choisir mes catégories</Button>
              </Link>
            </div>
          </section>
        )}

        {/* Catégories */}
        {categories.length > 0 && (
          <section className="py-16 bg-background">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Catégories populaires</h2>
                  <p className="mt-2 text-muted-foreground">Explorez nos différentes catégories de produits</p>
                </div>
                <Link href="/categories" className="hidden sm:block">
                  <Button variant="ghost" className="gap-2">
                    Voir tout
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {categories.slice(0, 6).map((category) => (
                  <CategoryCard key={category.id} category={toLegacyCategory(category)} />
                ))}
              </div>
            </div>
          </section>
        )}

        <ProductSection
          title="Pour vous"
          description="Sélectionnés selon vos goûts et vos visites"
          products={home.forYou}
          href="/produits"
          muted
        />

        <ProductSection
          title="Récemment vus"
          description="Reprenez là où vous vous êtes arrêté"
          products={home.recentlyViewed}
        />

        <NearbyProducts />

        <ProductSection
          title="Populaires"
          description="Les produits les plus commandés en ce moment"
          products={home.popular}
          href="/produits"
          muted
          empty={
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Aucun produit pour le moment. Revenez bientôt !
            </p>
          }
        />

        <HowItWorks />

        <CTASection />
      </main>

      <Footer />
    </div>
  )
}