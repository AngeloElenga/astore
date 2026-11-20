import Link from "next/link"
import { Store, Truck, ArrowRight, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function CTASection() {
  return (
    <section className="bg-muted/50 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
            Rejoignez notre plateforme
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Devenez partenaire et développez votre activité avec AStore à Kinshasa
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8 md:grid-cols-2">
          {/* Vendor CTA */}
          <Card className="relative overflow-hidden border-2 transition-colors hover:border-primary">
            <CardContent className="p-8">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Store className="h-8 w-8" />
              </div>
              <h3 className="mb-3 text-2xl font-bold text-foreground">
                Devenir vendeur
              </h3>
              <p className="mb-6 text-muted-foreground">
                Vendez vos produits à des milliers de clients à Kinshasa et bénéficiez
                de notre réseau de livraison rapide.
              </p>
              <ul className="mb-8 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  Inscription gratuite, en quelques minutes
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  Gestion simplifiée des commandes et du stock
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  Paiements sécurisés par Mobile Money, chaque semaine
                </li>
              </ul>
              <Button asChild className="w-full gap-2">
                <Link href="/inscription?role=vendeur">
                  Commencer maintenant
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Driver CTA */}
          <Card className="relative overflow-hidden border-2 transition-colors hover:border-accent">
            <CardContent className="p-8">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Truck className="h-8 w-8" />
              </div>
              <h3 className="mb-3 text-2xl font-bold text-foreground">
                Devenir livreur
              </h3>
              <p className="mb-6 text-muted-foreground">
                Travaillez à votre rythme et gagnez de l'argent en effectuant des
                livraisons dans votre commune.
              </p>
              <ul className="mb-8 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                  Horaires flexibles, sans engagement
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                  Revenus attractifs versés par Mobile Money
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                  Application mobile avec navigation GPS intégrée
                </li>
              </ul>
              <Button
                asChild
                variant="outline"
                className="w-full gap-2 border-accent bg-transparent text-accent hover:bg-accent hover:text-accent-foreground"
              >
                <Link href="/inscription?role=livreur">
                  Rejoindre l'équipe
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}