import Link from "next/link"
import { Store, Truck, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function CTASection() {
  return (
    <section className="py-20 bg-muted/50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
            Rejoignez notre plateforme
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Devenez partenaire et developpez votre activite avec RapidLiv
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Vendor CTA */}
          <Card className="relative overflow-hidden border-2 hover:border-primary transition-colors">
            <CardContent className="p-8">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Store className="h-8 w-8" />
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-3">
                Devenir vendeur
              </h3>
              <p className="text-muted-foreground mb-6">
                Vendez vos produits a des milliers de clients et beneficiez 
                de notre reseau de livraison rapide.
              </p>
              <ul className="space-y-2 mb-8 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Inscription gratuite
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Gestion simplifiee des commandes
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Paiement securise et regulier
                </li>
              </ul>
              <Link href="/devenir-vendeur">
                <Button className="w-full gap-2">
                  Commencer maintenant
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Driver CTA */}
          <Card className="relative overflow-hidden border-2 hover:border-accent transition-colors">
            <CardContent className="p-8">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Truck className="h-8 w-8" />
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-3">
                Devenir livreur
              </h3>
              <p className="text-muted-foreground mb-6">
                Travaillez a votre rythme et gagnez de l&apos;argent en 
                effectuant des livraisons dans votre ville.
              </p>
              <ul className="space-y-2 mb-8 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                  Horaires flexibles
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                  Revenus attractifs
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                  Application mobile dediee
                </li>
              </ul>
              <Link href="/devenir-livreur">
                <Button variant="outline" className="w-full gap-2 border-accent text-accent hover:bg-accent hover:text-accent-foreground bg-transparent">
                  Rejoindre l&apos;equipe
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}
