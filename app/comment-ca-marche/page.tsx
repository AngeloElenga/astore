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
} from "lucide-react";
import Link from "next/link";

const clientSteps = [
  {
    icon: Search,
    title: "Parcourez les produits",
    description:
      "Explorez notre catalogue de milliers de produits provenant de vendeurs locaux verifies. Utilisez les filtres pour trouver exactement ce que vous cherchez.",
  },
  {
    icon: ShoppingCart,
    title: "Ajoutez au panier",
    description:
      "Selectionnez vos articles et ajoutez-les a votre panier. Vous pouvez commander aupres de plusieurs vendeurs en une seule commande.",
  },
  {
    icon: CreditCard,
    title: "Choisissez votre paiement",
    description:
      "Payez en especes a la livraison, par Mobile Money (Orange Money, MTN Money, Wave) ou par carte bancaire selon votre preference.",
  },
  {
    icon: Truck,
    title: "Recevez votre commande",
    description:
      "Un livreur se charge de recuperer votre commande et vous la livre a l'adresse de votre choix. Livraison rapide garantie.",
  },
  {
    icon: MapPin,
    title: "Suivez en temps reel",
    description:
      "Suivez votre livreur sur la carte en temps reel grace au GPS. Vous savez exactement quand votre commande arrivera.",
  },
];

const vendorSteps = [
  {
    icon: Store,
    title: "Creez votre boutique",
    description:
      "Inscrivez-vous en tant que vendeur et configurez votre boutique en quelques minutes. Ajoutez vos informations et logo.",
  },
  {
    icon: Package,
    title: "Ajoutez vos produits",
    description:
      "Listez vos produits avec photos, descriptions et prix. Gerez votre stock facilement depuis votre tableau de bord.",
  },
  {
    icon: Users,
    title: "Recevez des commandes",
    description:
      "Les clients passent commande sur la plateforme. Vous etes notifie instantanement de chaque nouvelle commande.",
  },
  {
    icon: CheckCircle,
    title: "Preparez et confirmez",
    description:
      "Preparez la commande et confirmez qu'elle est prete. Un livreur viendra la recuperer automatiquement.",
  },
];

const driverSteps = [
  {
    icon: Users,
    title: "Inscrivez-vous",
    description:
      "Rejoignez notre reseau de livreurs. Fournissez vos documents et informations sur votre vehicule.",
  },
  {
    icon: MapPin,
    title: "Activez votre disponibilite",
    description:
      "Indiquez quand vous etes disponible pour effectuer des livraisons dans votre zone geographique.",
  },
  {
    icon: Truck,
    title: "Acceptez des livraisons",
    description:
      "Recevez des notifications de livraisons a proximite. Acceptez celles qui vous conviennent.",
  },
  {
    icon: CreditCard,
    title: "Gagnez de l'argent",
    description:
      "Effectuez les livraisons et gagnez de l'argent. Retraits hebdomadaires automatiques sur votre compte.",
  },
];

const features = [
  {
    icon: Clock,
    title: "Livraison rapide",
    description: "Recevez vos commandes en moins de 2 heures dans les zones couvertes.",
  },
  {
    icon: Shield,
    title: "Paiement securise",
    description: "Vos transactions sont protegees. Payez en especes ou en ligne en toute securite.",
  },
  {
    icon: MapPin,
    title: "Suivi GPS",
    description: "Suivez votre commande en temps reel sur la carte jusqu'a la livraison.",
  },
  {
    icon: Users,
    title: "Vendeurs verifies",
    description: "Tous nos vendeurs sont verifies pour garantir la qualite des produits.",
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
                Comment ca marche ?
              </h1>
              <p className="text-lg text-muted-foreground md:text-xl">
                RapidLiv connecte clients, vendeurs et livreurs pour une experience d'achat fluide et
                rapide. Decouvrez comment utiliser notre plateforme.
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
                Achetez aupres de vendeurs locaux et faites-vous livrer rapidement a domicile.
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
                      <Card
                        className={`h-full ${index % 2 === 0 ? "md:mr-8" : "md:ml-8"}`}
                      >
                        <CardContent className="p-6">
                          <div className="mb-4 flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <step.icon className="h-6 w-6" />
                            </div>
                            <span className="text-sm font-medium text-muted-foreground">
                              Etape {index + 1}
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
                Rejoignez notre marketplace et touchez des milliers de clients sans vous soucier de la
                livraison.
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
                Travaillez a votre rythme et gagnez de l'argent en effectuant des livraisons dans votre
                ville.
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
                    Pret a commencer ?
                  </h2>
                  <p className="mb-8 text-primary-foreground/90">
                    Rejoignez des milliers d'utilisateurs qui font confiance a RapidLiv pour leurs achats
                    et livraisons quotidiens.
                  </p>
                  <div className="flex flex-col justify-center gap-4 sm:flex-row">
                    <Button asChild size="lg" variant="secondary">
                      <Link href="/inscription">Creer un compte</Link>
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
