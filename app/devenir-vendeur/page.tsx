"use client";

import React from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Store,
  TrendingUp,
  Users,
  Truck,
  CreditCard,
  BarChart3,
  Shield,
  Clock,
  CheckCircle,
  ArrowRight,
  Percent,
} from "lucide-react";

const benefits = [
  {
    icon: Users,
    title: "Accès à des milliers de clients",
    description:
      "Touchez une large audience de clients actifs recherchant des produits locaux de qualité à Kinshasa.",
  },
  {
    icon: Truck,
    title: "Logistique gérée pour vous",
    description:
      "Concentrez-vous sur vos produits, nous nous occupons de la livraison avec nos livreurs partenaires.",
  },
  {
    icon: CreditCard,
    title: "Paiements sécurisés",
    description:
      "Recevez vos paiements de manière sécurisée par Mobile Money (M-Pesa, Orange Money, Airtel Money).",
  },
  {
    icon: BarChart3,
    title: "Tableau de bord complet",
    description:
      "Suivez vos ventes, gérez vos stocks et analysez vos performances en temps réel.",
  },
  {
    icon: Shield,
    title: "Protection vendeur",
    description:
      "Bénéficiez de notre protection contre les fraudes et les impayés pour vendre en toute sérénité.",
  },
  {
    icon: Clock,
    title: "Support 7j/7",
    description:
      "Notre équipe support est disponible pour vous accompagner dans le développement de votre activité.",
  },
];

const pricing = [
  {
    name: "Starter",
    commission: "10%",
    description: "Idéal pour débuter",
    features: [
      "Jusqu'à 50 produits",
      "Tableau de bord basique",
      "Support par email",
      "Paiement hebdomadaire",
    ],
    recommended: false,
  },
  {
    name: "Business",
    commission: "8%",
    description: "Pour les vendeurs actifs",
    features: [
      "Produits illimités",
      "Tableau de bord avancé",
      "Support prioritaire",
      "Paiement bi-hebdomadaire",
      "Statistiques détaillées",
      "Badge vendeur vérifié",
    ],
    recommended: true,
  },
  {
    name: "Enterprise",
    commission: "5%",
    description: "Pour les grands volumes",
    features: [
      "Tout Business +",
      "Account manager dédié",
      "API d'intégration",
      "Paiement quotidien",
      "Promotions sponsorisées",
      "Formation personnalisée",
    ],
    recommended: false,
  },
];

const steps = [
  {
    number: "01",
    title: "Créez votre compte",
    description: "Inscrivez-vous gratuitement et remplissez les informations de votre boutique.",
  },
  {
    number: "02",
    title: "Vérification",
    description: "Notre équipe vérifie vos documents sous 24 à 48 h pour garantir la confiance.",
  },
  {
    number: "03",
    title: "Configurez votre boutique",
    description: "Ajoutez vos produits, photos, descriptions et définissez vos prix.",
  },
  {
    number: "04",
    title: "Commencez à vendre",
    description: "Recevez vos premières commandes et développez votre activité.",
  },
];

export default function DevenirVendeurPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <span className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                  Partenaire vendeur
                </span>
                <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                  Développez votre activité avec AStore
                </h1>
                <p className="mb-8 text-lg text-muted-foreground">
                  Rejoignez les vendeurs qui font confiance à AStore pour atteindre de nouveaux
                  clients à Kinshasa et développer leur chiffre d'affaires.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg">
                    <Link href="/inscription?role=vendeur">
                      Devenir vendeur
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/contact">En savoir plus</Link>
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Card className="border-0 bg-gradient-to-br from-primary/10 to-primary/5">
                  <CardContent className="p-6 text-center">
                    <Store className="mx-auto mb-2 h-8 w-8 text-primary" />
                    <p className="text-3xl font-bold text-foreground">500+</p>
                    <p className="text-sm text-muted-foreground">Vendeurs actifs</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-accent/10 to-accent/5">
                  <CardContent className="p-6 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-accent" />
                    <p className="text-3xl font-bold text-foreground">10K+</p>
                    <p className="text-sm text-muted-foreground">Clients potentiels</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-success/10 to-success/5">
                  <CardContent className="p-6 text-center">
                    <TrendingUp className="mx-auto mb-2 h-8 w-8 text-success" />
                    <p className="text-3xl font-bold text-foreground">+40%</p>
                    <p className="text-sm text-muted-foreground">Croissance moyenne</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-warning/10 to-warning/5">
                  <CardContent className="p-6 text-center">
                    <Percent className="mx-auto mb-2 h-8 w-8 text-warning" />
                    <p className="text-3xl font-bold text-foreground">5-10%</p>
                    <p className="text-sm text-muted-foreground">Commission</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">
                Pourquoi vendre sur AStore ?
              </h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Profitez d'une plateforme complète pour développer votre activité sans contraintes
                logistiques.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {benefits.map((benefit) => (
                <Card key={benefit.title}>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                      <benefit.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">{benefit.title}</h3>
                    <p className="text-sm text-muted-foreground">{benefit.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Steps Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Comment commencer ?</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Lancez votre boutique en ligne en quelques étapes simples.
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <div key={step.number} className="relative">
                  {index < steps.length - 1 && (
                    <div className="absolute left-1/2 top-12 hidden h-0.5 w-full bg-border lg:block" />
                  )}
                  <Card className="relative">
                    <CardContent className="p-6 text-center">
                      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                        {step.number}
                      </div>
                      <h3 className="mb-2 font-semibold text-foreground">{step.title}</h3>
                      <p className="text-sm text-muted-foreground">{step.description}</p>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Tarification transparente</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Pas de frais cachés. Vous ne payez qu'une commission sur vos ventes réussies.
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {pricing.map((plan) => (
                <Card
                  key={plan.name}
                  className={`relative overflow-hidden ${plan.recommended ? "border-primary shadow-lg" : ""}`}
                >
                  {plan.recommended && (
                    <div className="absolute right-0 top-0 rounded-bl-lg bg-primary px-4 py-1 text-xs font-medium text-primary-foreground">
                      Recommandé
                    </div>
                  )}
                  <CardContent className="p-6">
                    <h3 className="mb-1 text-xl font-bold text-foreground">{plan.name}</h3>
                    <p className="mb-4 text-sm text-muted-foreground">{plan.description}</p>
                    <div className="mb-6">
                      <span className="text-4xl font-bold text-primary">{plan.commission}</span>
                      <span className="text-muted-foreground"> de commission</span>
                    </div>
                    <ul className="mb-6 space-y-3">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-center gap-2 text-sm">
                          <CheckCircle className="h-4 w-4 text-success" />
                          <span className="text-foreground">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={plan.recommended ? "default" : "outline"}
                      asChild
                    >
                      <Link href="/inscription?role=vendeur">Choisir {plan.name}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section — remplace le formulaire factice */}
        <section id="inscription" className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl">
              <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
                <CardContent className="p-8 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/15">
                    <Store className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="mb-3 text-2xl font-bold text-foreground">
                    Créez votre boutique en ligne
                  </h2>
                  <p className="mb-6 text-muted-foreground">
                    L'inscription se fait en ligne, en quelques minutes. Vous créez votre compte
                    vendeur, puis notre équipe vérifie votre dossier sous 24 à 48 heures pour
                    activer votre boutique.
                  </p>
                  <div className="flex flex-col justify-center gap-3 sm:flex-row">
                    <Button asChild size="lg">
                      <Link href="/inscription?role=vendeur">
                        Créer mon compte vendeur
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <Link href="/connexion">J'ai déjà un compte</Link>
                    </Button>
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    En créant un compte, vous acceptez les{" "}
                    <Link href="/legal/cgu" className="text-primary hover:underline">
                      conditions générales
                    </Link>{" "}
                    et la{" "}
                    <Link href="/legal/confidentialite" className="text-primary hover:underline">
                      politique de confidentialité
                    </Link>
                    .
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}