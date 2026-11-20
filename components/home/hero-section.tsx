"use client"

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

// ⚠️ REMPLACE ces 3 chemins par les tiens.
// Ils doivent pointer vers des fichiers existants dans storage/app/public/products/
// et être accessibles via /storage/products/<nom>
const SLIDES = [
  "/storage/products/image-1.jpg",
  "/storage/products/image-2.jpg",
  "/storage/products/image-3.jpg",
]

const SLIDE_INTERVAL = 5000

export function HeroSection() {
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
  }, [])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    router.push(q ? `/produits?search=${encodeURIComponent(q)}` : "/produits")
  }

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      <div aria-hidden="true" className="absolute inset-0">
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
              loading={index === 0 ? "eager" : "lazy"}
              onLoad={() => setLoaded((s) => ({ ...s, [index]: true }))}
              onError={(e) => {
                console.error("[HeroSection] image introuvable :", src)
                e.currentTarget.style.display = "none"
              }}
            />
          </div>
        ))}

        <div className="absolute inset-0 bg-sidebar/80" />
        <div className="absolute inset-0 bg-gradient-to-r from-sidebar/95 via-sidebar/70 to-sidebar/40" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-16 sm:py-20 lg:py-28">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/20 px-4 py-2 text-sm text-primary ring-1 ring-primary/30 backdrop-blur-sm">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Livraison disponible partout à Kinshasa</span>
            </div>

            <h1
              id="hero-title"
              className="text-4xl font-bold tracking-tight text-balance drop-shadow-lg sm:text-5xl lg:text-6xl"
            >
              Achetez facilement,{" "}
              <span className="text-primary">livraison rapide</span>{" "}
              avec suivi GPS
            </h1>

            <p className="mt-6 max-w-2xl text-lg text-pretty text-sidebar-foreground/80 drop-shadow sm:text-xl">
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
                className="border-sidebar-border bg-transparent text-sidebar-foreground backdrop-blur-sm hover:bg-sidebar-accent"
              >
                <Link href="/comment-ca-marche">Comment ça marche ?</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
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
                className="flex items-center gap-4 rounded-xl bg-sidebar-accent/60 p-4 ring-1 ring-sidebar-border/40 backdrop-blur-sm"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{feature.title}</h2>
                  <p className="truncate text-sm text-sidebar-foreground/70">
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
                      ? "w-8 bg-primary"
                      : "w-1.5 bg-sidebar-foreground/40 hover:bg-sidebar-foreground/70"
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