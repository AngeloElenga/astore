"use client"

import { useDataSaver } from "@/components/providers/data-saver-provider"
import { useCities } from "@/components/providers/city-provider"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, MapPin, Truck, Shield, Clock, ArrowRight, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const features = [
  { icon: Truck, title: "Livraison rapide", description: "Suivi GPS en temps réel" },
  { icon: Shield, title: "Paiement sécurisé", description: "Espèces ou Mobile Money" },
  { icon: Clock, title: "Service 7j/7", description: "Disponible à tout moment" },
]

const SLIDE_INTERVAL = 5000

export function HeroSection({ images = [] }: { images?: string[] }) {
  const { saving } = useDataSaver()
  const { city, multiCity } = useCities()
  const SLIDES = saving ? [] : images
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [current, setCurrent] = useState(0)
  const [loaded, setLoaded] = useState<Record<number, boolean>>({})

  useEffect(() => {
    if (SLIDES.length <= 1) return
    const timer = setInterval(() => {
      setCurrent((i) => (i + 1) % SLIDES.length)
    }, SLIDE_INTERVAL)
    return () => clearInterval(timer)
  }, [SLIDES.length])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    router.push(q ? `/produits?search=${encodeURIComponent(q)}` : "/produits")
  }

  // Texte du badge : « Livraison disponible partout à <ville> »
  // — si multi-villes : la ville sélectionnée
  // — si une seule ville : son nom (ou un texte générique si city est vide)
  const deliveryLabel = city
    ? `Livraison disponible partout à ${city}`
    : "Livraison disponible dans votre ville"

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      {/* Images en arrière-plan, avec un léger voile sombre pour la lisibilité */}
      <div aria-hidden="true" className="saver-hide absolute inset-0">
        {SLIDES.map((src, index) => (
          <div
            key={src}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              index === current ? "opacity-100" : "opacity-0"
            }`}
          >
            {!loaded[index] && index === current && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-sidebar-foreground/40" />
              </div>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
              onLoad={() => setLoaded((s) => ({ ...s, [index]: true }))}
              onError={(e) => {
                e.currentTarget.style.display = "none"
              }}
            />
          </div>
        ))}

        <div className="absolute inset-0 bg-black/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-16 sm:py-20 lg:py-28">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm text-white ring-1 ring-white/30 backdrop-blur-sm">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{deliveryLabel}</span>
            </div>

            <h1
              id="hero-title"
              className="text-4xl font-bold tracking-tight text-balance text-white drop-shadow-2xl sm:text-5xl lg:text-6xl"
            >
              Achetez facilement,{" "}
              <span className="text-primary drop-shadow-lg">livraison rapide</span>{" "}
              avec suivi GPS
            </h1>

            <p className="mt-6 max-w-2xl text-lg text-pretty text-white/90 drop-shadow-lg sm:text-xl">
              Découvrez des milliers de produits de vendeurs locaux et faites-vous
              livrer rapidement. Suivez votre commande en temps réel sur la carte.
            </p>

            <form
              onSubmit={handleSearch}
              role="search"
              className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  placeholder="Rechercher un produit…"
                  aria-label="Rechercher un produit"
                  className="h-12 border-0 bg-background pl-12 text-foreground"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" className="h-12 px-8">
                Rechercher
              </Button>
            </form>

            <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
              <Button asChild size="lg">
                <Link href="/produits">
                  Voir tous les produits
                  <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/40 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
              >
                <Link href="/comment-ca-marche">Comment ça marche ?</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-white/90 hover:bg-white/15 hover:text-white"
              >
                <Link href="/a-propos">À propos de nous</Link>
              </Button>
            </div>
          </div>

          <ul
            aria-label="Points forts du service"
            className="mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:mt-16 sm:grid-cols-3 sm:gap-6"
          >
            {features.map((feature) => (
              <li
                key={feature.title}
                className="flex items-center gap-4 rounded-xl bg-white/15 p-4 ring-1 ring-white/20 backdrop-blur-md"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-white">{feature.title}</h2>
                  <p className="truncate text-sm text-white/80">
                    {feature.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {SLIDES.length > 1 && (
            <div className="mt-8 flex items-center gap-2">
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCurrent(i)}
                  aria-label={`Image ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === current
                      ? "w-8 bg-white"
                      : "w-1.5 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}