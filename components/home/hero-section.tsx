"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, MapPin, Truck, Shield, Clock, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const features = [
  {
    icon: Truck,
    title: "Livraison rapide",
    description: "Suivi GPS en temps réel",
  },
  {
    icon: Shield,
    title: "Paiement sécurisé",
    description: "Espèces ou mobile money",
  },
  {
    icon: Clock,
    title: "Service 7j/7",
    description: "Disponible à tout moment",
  },
]

export function HeroSection() {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    // ⚠️ Même paramètre que le Header : ?search=
    router.push(q ? `/produits?search=${encodeURIComponent(q)}` : "/produits")
  }

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      {/* Background Pattern */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-10">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, var(--primary) 1px, transparent 1px),
                             radial-gradient(circle at 75% 75%, var(--primary) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-16 sm:py-20 lg:py-28">
          <div className="max-w-3xl">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/20 px-4 py-2 text-sm text-primary ring-1 ring-primary/30">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Livraison disponible partout à Kinshasa</span>
            </div>

            {/* Headline */}
            <h1
              id="hero-title"
              className="text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
            >
              Achetez facilement,{" "}
              <span className="text-primary">livraison rapide</span>{" "}
              avec suivi GPS
            </h1>

            {/* Subheadline */}
            <p className="mt-6 max-w-2xl text-lg text-pretty text-sidebar-foreground/70 sm:text-xl">
              Découvrez des milliers de produits de vendeurs locaux et faites-vous
              livrer rapidement. Suivez votre commande en temps réel sur la carte.
            </p>

            {/* Search Bar */}
            <form
              onSubmit={handleSearch}
              role="search"
              className="mt-8 flex flex-col gap-3 sm:flex-row max-w-xl"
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

            {/* CTA Buttons */}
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
                className="border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
              >
                <Link href="/comment-ca-marche">Comment ça marche ?</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <Link href="/a-propos">À propos de nous</Link>
              </Button>
            </div>
          </div>

          {/* Features */}
          <ul
            aria-label="Points forts du service"
            className="mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:mt-16 sm:grid-cols-3 sm:gap-6"
          >
            {features.map((feature) => (
              <li
                key={feature.title}
                className="flex items-center gap-4 rounded-xl bg-sidebar-accent/50 p-4 ring-1 ring-sidebar-border/40"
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
        </div>
      </div>
    </section>
  )
}