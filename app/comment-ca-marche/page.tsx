"use client";

import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search,
  ShoppingCart,
  CreditCard,
  Truck,
  MapPin,
  Package,
  CheckCircle,
  ArrowRight,
  Store,
  Users,
  Clock,
  Shield,
  Phone,
} from "lucide-react";
import Link from "next/link";

const clientSteps = [
  {
    icon: Search,
    title: "Parcourez le catalogue",
    description:
      "Des milliers de produits de vendeurs locaux à Kinshasa : alimentation, téléphones, mode, maison. Filtrez par quartier ou par catégorie pour trouver ce qu'il vous faut.",
  },
  {
    icon: ShoppingCart,
    title: "Ajoutez au panier",
    description:
      "Sélectionnez vos articles. Vous pouvez commander chez plusieurs vendeurs en une seule fois : nous regroupons les livraisons pour vous faire économiser.",
  },
  {
    icon: CreditCard,
    title: "Payez comme vous voulez",
    description:
      "Mobile Money (M-Pesa, Orange Money, Airtel Money), espèces à la livraison ou carte bancaire. Vous choisissez, en dollars ou en francs congolais.",
  },
  {
    icon: Truck,
    title: "Recevez votre commande",
    description:
      "Un livreur récupère votre colis chez le vendeur et vous le remet à domicile. Livraison en moins de 2 heures dans les zones couvertes de Kinshasa.",
  },
  {
    icon: MapPin,
    title: "Suivez en temps réel",
    description:
      "Suivez votre livreur sur la carte, du départ de la boutique jusqu'à votre porte. Vous savez exactement quand il arrive, sans appeler personne.",
  },
];

const vendorSteps = [
  {
    icon: Store,
    title: "Créez votre boutique",
    description:
      "Inscrivez-vous gratuitement, renseignez le nom de votre boutique, sa localisation et ajoutez votre logo. Votre vitrine est en ligne en quelques minutes.",
  },
  {
    icon: Package,
    title: "Publiez vos produits",
    description:
      "Ajoutez photos, descriptions et prix en dollars ou en francs congolais. Gérez votre stock directement depuis votre tableau de bord.",
  },
  {
    icon: Users,
    title: "Recevez des commandes",
    description:
      "Chaque nouvelle commande vous est notifiée instantanément par WhatsApp et dans l'application. Acceptez-la en un clic.",
  },
  {
    icon: CheckCircle,
    title: "Préparez et remettez",
    description:
      "Préparez le colis, remettez-le au livreur avec le code de retrait. Vous êtes payé dès la livraison confirmée.",
  },
];

const driverSteps = [
  {
    icon: Users,
    title: "Inscrivez-vous",
    description:
      "Rejoignez notre réseau de livreurs à Kinshasa. Fournissez votre pièce d'identité, un garant et les informations de votre véhicule (moto, vélo, voiture).",
  },
  {
    icon: MapPin,
    title: "Activez votre disponibilité",
    description:
      "Indiquez quand vous êtes disponible et dans quelles communes vous livrez : Gombe, Limete, Lemba, Ngaliema, Masina… Vous travaillez à votre rythme.",
  },
  {
    icon: Truck,
    title: "Acceptez des livraisons",
    description:
      "Recevez des propositions de livraison proches de votre position. Acceptez celles qui vous conviennent et suivez l'itinéraire fourni.",
  },
  {
    icon: CreditCard,
    title: "Gagnez et retirez",
    description:
      "Chaque livraison vous rapporte un montant fixe plus une prime de distance. Retirez votre argent par Mobile Money quand vous le souhaitez.",
  },
];

const features = [
  {
    icon: Clock,
    title: "Livraison en moins de 2h",
    description: "Dans les communes couvertes de Kinshasa, votre colis arrive en moins de 2 heures.",
  },
  {
    icon: Shield,
    title: "Paiement sécurisé",
    description: "Mobile Money, espèces ou carte. Votre argent est protégé jusqu'à la livraison.",
  },
  {
    icon: MapPin,
    title: "Suivi GPS en direct",
    description: "Suivez votre livreur sur la carte jusqu'à votre porte, en temps réel.",
  },
  {
    icon: Users,
    title: "Vendeurs vérifiés",
    description: "Chaque boutique est contrôlée par notre équipe avant sa mise en ligne.",
  },
];

export default function CommentCaMarchePage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                Comment ça marche ?
              </h1>
              <p className="text-lg text-muted-foreground md:text-xl">
                AStore connecte clients, vendeurs et livreurs à Kinshasa pour une expérience
                d'achat simple, rapide et fiable. Découvrez comment utiliser la plateforme,
                que vous soyez acheteur, commerçant ou livreur.
              </p>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title} className="border-0 bg-muted/50">
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="mb-2 font-semibold text-foreground">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Client Steps */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <span className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                Pour les clients
              </span>
              <h2 className="mb-4 text-3xl font-bold text-foreground">Commandez en quelques clics</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Achetez auprès des commerçants de votre quartier et faites-vous livrer à domicile,
                au bureau ou chez un proche.
              </p>
            </div>

            <div className="relative">
              <div className="absolute left-1/2 top-0 hidden h-full w-0.5 -translate-x-1/2 bg-border md:block" />
              <div className="space-y-8">
                {clientSteps.map((step, index) => (
                  <div
                    key={step.title}
                    className={`flex flex-col gap-8 md:flex-row ${index % 2 === 1 ? "md:flex-row-reverse" : ""}`}
                  >
                    <div className="flex-1">
                      <Card className={`h-full ${index % 2 === 0 ? "md:mr-8" : "md:ml-8"}`}>
                        <CardContent className="p-6">
                          <div className="mb-4 flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <step.icon className="h-6 w-6" />
                            </div>
                            <span className="text-sm font-medium text-muted-foreground">
                              Étape {index + 1}
                            </span>
                          </div>
                          <h3 className="mb-2 text-xl font-semibold text-foreground">{step.title}</h3>
                          <p className="text-muted-foreground">{step.description}</p>
                        </CardContent>
                      </Card>
                    </div>
                    <div className="relative hidden w-8 items-center justify-center md:flex">
                      <div className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                        {index + 1}
                      </div>
                    </div>
                    <div className="flex-1" />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-12 text-center">
              <Button asChild size="lg">
                <Link href="/produits">
                  Commencer mes achats
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Vendor Steps */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <span className="mb-4 inline-block rounded-full bg-accent/10 px-4 py-1.5 text-sm font-medium text-accent">
                Pour les vendeurs
              </span>
              <h2 className="mb-4 text-3xl font-bold text-foreground">Vendez vos produits facilement</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Rejoignez la marketplace et touchez des milliers de clients à Kinshasa, sans vous
                soucier de la livraison ni des paiements.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {vendorSteps.map((step, index) => (
                <Card key={step.title} className="relative overflow-hidden">
                  <div className="absolute right-4 top-4 text-6xl font-bold text-muted/20">
                    {index + 1}
                  </div>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-accent/10">
                      <step.icon className="h-6 w-6 text-accent" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">{step.title}</h3>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-12 text-center">
              <Button asChild variant="outline" size="lg">
                <Link href="/devenir-vendeur">
                  Devenir vendeur
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Driver Steps */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <span className="mb-4 inline-block rounded-full bg-success/10 px-4 py-1.5 text-sm font-medium text-success">
                Pour les livreurs
              </span>
              <h2 className="mb-4 text-3xl font-bold text-foreground">Livrez et gagnez de l'argent</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Travaillez à votre rythme et générez un revenu complémentaire en livrant dans
                votre commune. Inscription gratuite, paiement rapide.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {driverSteps.map((step, index) => (
                <Card key={step.title} className="relative overflow-hidden">
                  <div className="absolute right-4 top-4 text-6xl font-bold text-muted/20">
                    {index + 1}
                  </div>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-success/10">
                      <step.icon className="h-6 w-6 text-success" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">{step.title}</h3>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-12 text-center">
              <Button asChild variant="outline" size="lg">
                <Link href="/devenir-livreur">
                  Devenir livreur
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <Card className="overflow-hidden bg-gradient-to-r from-primary to-primary/80">
              <CardContent className="p-8 md:p-12">
                <div className="mx-auto max-w-2xl text-center">
                  <h2 className="mb-4 text-3xl font-bold text-primary-foreground">
                    Prêt à commencer ?
                  </h2>
                  <p className="mb-8 text-primary-foreground/90">
                    Rejoignez les milliers d'utilisateurs à Kinshasa qui achètent, vendent et livrent
                    chaque jour avec AStore.
                  </p>
                  <div className="flex flex-col justify-center gap-4 sm:flex-row">
                    <Button asChild size="lg" variant="secondary">
                      <Link href="/inscription">Créer un compte</Link>
                    </Button>
                    <Button
                      asChild
                      size="lg"
                      variant="outline"
                      className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                    >
                      <Link href="/produits">Explorer les produits</Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}