"use client"

import { useState } from "react"
import Link from "next/link"
import { Search, MapPin, Truck, Shield, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function HeroSection() {
  const [searchQuery, setSearchQuery] = useState("")

  const features = [
    {
      icon: Truck,
      title: "Livraison rapide",
      description: "Suivi GPS en temps reel",
    },
    {
      icon: Shield,
      title: "Paiement securise",
      description: "Especes ou mobile money",
    },
    {
      icon: Clock,
      title: "Service 7j/7",
      description: "Disponible a tout moment",
    },
  ]

  return (
    <section className="relative overflow-hidden bg-sidebar text-sidebar-foreground">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, var(--primary) 1px, transparent 1px),
                           radial-gradient(circle at 75% 75%, var(--primary) 1px, transparent 1px)`,
          backgroundSize: '60px 60px'
        }} />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-20 lg:py-28">
          <div className="max-w-3xl">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/20 px-4 py-2 text-sm text-primary">
              <MapPin className="h-4 w-4" />
              <span>Livraison disponible a Abidjan</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance">
              Achetez facilement,{" "}
              <span className="text-primary">livraison rapide</span>{" "}
              avec suivi GPS
            </h1>

            {/* Subheadline */}
            <p className="mt-6 text-lg sm:text-xl text-sidebar-foreground/70 max-w-2xl text-pretty">
              Decouvrez des milliers de produits de vendeurs locaux et faites-vous 
              livrer rapidement. Suivez votre commande en temps reel sur la carte.
            </p>

            {/* Search Bar */}
            <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Rechercher un produit..."
                  className="h-12 pl-12 bg-background text-foreground border-0"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button size="lg" className="h-12 px-8">
                Rechercher
              </Button>
            </div>

            {/* CTA Buttons */}
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/produits">
                <Button size="lg" variant="outline" className="border-sidebar-border text-sidebar-foreground bg-transparent hover:bg-sidebar-accent">
                  Voir tous les produits
                </Button>
              </Link>
              <Link href="/comment-ca-marche">
                <Button size="lg" variant="ghost" className="text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent">
                  Comment ca marche ?
                </Button>
              </Link>
            </div>
          </div>

          {/* Features */}
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="flex items-center gap-4 rounded-xl bg-sidebar-accent/50 p-4"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <feature.icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">{feature.title}</h3>
                  <p className="text-sm text-sidebar-foreground/70">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
