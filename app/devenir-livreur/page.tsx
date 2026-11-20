"use client";

import React from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Bike,
  Car,
  Clock,
  MapPin,
  Shield,
  Smartphone,
  Users,
  CheckCircle,
  ArrowRight,
  Banknote,
  Calendar,
  Zap,
} from "lucide-react";

const benefits = [
  {
    icon: Clock,
    title: "Horaires flexibles",
    description:
      "Travaillez quand vous voulez. Activez votre disponibilité selon votre emploi du temps, sans engagement.",
  },
  {
    icon: Banknote,
    title: "Revenus attractifs",
    description:
      "Gagnez jusqu'à 150 000 FC par semaine selon votre engagement et votre zone de livraison.",
  },
  {
    icon: Zap,
    title: "Paiements rapides",
    description:
      "Retirez votre argent par Mobile Money (M-Pesa, Orange Money, Airtel Money) quand vous le souhaitez.",
  },
  {
    icon: Smartphone,
    title: "Application intuitive",
    description:
      "Une application simple pour gérer vos livraisons, avec navigation GPS intégrée et itinéraires optimisés.",
  },
  {
    icon: Shield,
    title: "Assurance incluse",
    description:
      "Bénéficiez d'une assurance responsabilité civile pendant vos livraisons, sans frais supplémentaires.",
  },
  {
    icon: Users,
    title: "Communauté active",
    description:
      "Rejoignez une communauté de livreurs à Kinshasa et partagez vos expériences, astuces et bons plans.",
  },
];

const requirements = [
  "Avoir au moins 18 ans",
  "Posséder un smartphone Android ou iPhone",
  "Disposer d'un véhicule (moto, vélo ou voiture)",
  "Avoir un casier judiciaire vierge",
  "Fournir une pièce d'identité valide",
  "Permis de conduire (pour moto/voiture)",
];

const vehicleTypes = [
  { value: "velo", label: "Vélo", icon: Bike, hint: "Idéal pour les courtes distances dans le quartier" },
  { value: "moto", label: "Moto / Scooter", icon: Bike, hint: "Le plus populaire à Kinshasa" },
  { value: "voiture", label: "Voiture", icon: Car, hint: "Pour les gros volumes et les longues distances" },
];

const earnings = [
  { vehicle: "Vélo", perDelivery: "1 000 - 2 500 FC", weekly: "50 000 - 90 000 FC" },
  { vehicle: "Moto", perDelivery: "1 500 - 4 000 FC", weekly: "80 000 - 130 000 FC" },
  { vehicle: "Voiture", perDelivery: "2 500 - 6 000 FC", weekly: "120 000 - 180 000 FC" },
];

const steps = [
  {
    number: "01",
    title: "Inscrivez-vous",
    description:
      "Remplissez le formulaire avec vos informations et documents (pièce d'identité, permis, photo du véhicule).",
  },
  {
    number: "02",
    title: "Vérification",
    description:
      "Nous vérifions vos documents sous 24 à 48 heures. Vous recevez une réponse par WhatsApp.",
  },
  {
    number: "03",
    title: "Formation",
    description:
      "Suivez une courte formation en ligne sur l'application et les bonnes pratiques de livraison.",
  },
  {
    number: "04",
    title: "Commencez",
    description:
      "Activez votre disponibilité et commencez à livrer dès le lendemain !",
  },
];

export default function DevenirLivreurPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-success/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <span className="mb-4 inline-block rounded-full bg-success/10 px-4 py-1.5 text-sm font-medium text-success">
                  Partenaire livreur
                </span>
                <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                  Gagnez de l'argent en livrant avec AStore
                </h1>
                <p className="mb-8 text-lg text-muted-foreground">
                  Rejoignez notre réseau de livreurs à Kinshasa et travaillez à votre rythme.
                  Revenus attractifs, horaires flexibles et paiements rapides par Mobile Money.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg" className="bg-success text-success-foreground hover:bg-success/90">
                    <Link href="/inscription?role=livreur">
                      Devenir livreur
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/contact">En savoir plus</Link>
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Card className="border-0 bg-gradient-to-br from-success/10 to-success/5">
                  <CardContent className="p-6 text-center">
                    <Bike className="mx-auto mb-2 h-8 w-8 text-success" />
                    <p className="text-3xl font-bold text-foreground">500+</p>
                    <p className="text-sm text-muted-foreground">Livreurs actifs</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-primary/10 to-primary/5">
                  <CardContent className="p-6 text-center">
                    <MapPin className="mx-auto mb-2 h-8 w-8 text-primary" />
                    <p className="text-3xl font-bold text-foreground">12</p>
                    <p className="text-sm text-muted-foreground">Communes couvertes</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-warning/10 to-warning/5">
                  <CardContent className="p-6 text-center">
                    <Banknote className="mx-auto mb-2 h-8 w-8 text-warning" />
                    <p className="text-3xl font-bold text-foreground">150K</p>
                    <p className="text-sm text-muted-foreground">FC/semaine max</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-accent/10 to-accent/5">
                  <CardContent className="p-6 text-center">
                    <Calendar className="mx-auto mb-2 h-8 w-8 text-accent" />
                    <p className="text-3xl font-bold text-foreground">7j/7</p>
                    <p className="text-sm text-muted-foreground">Disponibilité</p>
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
                Pourquoi devenir livreur AStore ?
              </h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Rejoignez une équipe dynamique et profitez de nombreux avantages.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {benefits.map((benefit) => (
                <Card key={benefit.title}>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-success/10">
                      <benefit.icon className="h-6 w-6 text-success" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">{benefit.title}</h3>
                    <p className="text-sm text-muted-foreground">{benefit.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Earnings Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Combien pouvez-vous gagner ?</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Vos revenus dépendent de votre véhicule, votre zone et votre disponibilité.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {earnings.map((item) => (
                <Card key={item.vehicle}>
                  <CardContent className="p-6 text-center">
                    <div className="mb-4 flex items-center justify-center gap-2">
                      {item.vehicle === "Vélo" && <Bike className="h-8 w-8 text-success" />}
                      {item.vehicle === "Moto" && <Bike className="h-8 w-8 text-primary" />}
                      {item.vehicle === "Voiture" && <Car className="h-8 w-8 text-accent" />}
                      <h3 className="text-xl font-bold text-foreground">{item.vehicle}</h3>
                    </div>
                    <div className="mb-4 space-y-2">
                      <p className="text-sm text-muted-foreground">Par livraison</p>
                      <p className="text-lg font-semibold text-foreground">{item.perDelivery}</p>
                    </div>
                    <div className="rounded-lg bg-success/10 p-4">
                      <p className="text-sm text-muted-foreground">Revenu hebdomadaire</p>
                      <p className="text-xl font-bold text-success">{item.weekly}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <p className="mt-8 text-center text-sm text-muted-foreground">
              * Estimations basées sur une activité à temps plein. Les revenus réels peuvent varier.
            </p>
          </div>
        </section>

        {/* Requirements Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <h2 className="mb-4 text-3xl font-bold text-foreground">Conditions requises</h2>
                <p className="mb-8 text-muted-foreground">
                  Pour devenir livreur AStore, vous devez remplir les conditions suivantes :
                </p>
                <ul className="space-y-4">
                  {requirements.map((req) => (
                    <li key={req} className="flex items-start gap-3">
                      <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                      <span className="text-foreground">{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <Card className="border-success/20 bg-gradient-to-br from-success/5 to-transparent">
                  <CardContent className="p-8">
                    <h3 className="mb-6 text-xl font-bold text-foreground">Véhicules acceptés</h3>
                    <div className="space-y-4">
                      {vehicleTypes.map((vehicle) => (
                        <div
                          key={vehicle.value}
                          className="flex items-center gap-4 rounded-lg bg-background p-4"
                        >
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
                            <vehicle.icon className="h-6 w-6 text-success" />
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">{vehicle.label}</p>
                            <p className="text-sm text-muted-foreground">{vehicle.hint}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Steps Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Comment s'inscrire ?</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Rejoignez notre équipe en quelques étapes simples.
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
                      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success text-lg font-bold text-success-foreground">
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

        {/* CTA Section — remplace le formulaire factice */}
        <section id="inscription" className="py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl">
              <Card className="border-success/30 bg-gradient-to-br from-success/5 to-transparent">
                <CardContent className="p-8 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
                    <Bike className="h-8 w-8 text-success" />
                  </div>
                  <h2 className="mb-3 text-2xl font-bold text-foreground">
                    Prêt à commencer ?
                  </h2>
                  <p className="mb-6 text-muted-foreground">
                    L'inscription se fait en ligne, en quelques minutes. Vous créez votre compte
                    livreur, puis notre équipe vérifie votre dossier sous 24 à 48 heures.
                  </p>
                  <div className="flex flex-col justify-center gap-3 sm:flex-row">
                    <Button asChild size="lg" className="bg-success text-success-foreground hover:bg-success/90">
                      <Link href="/inscription?role=livreur">
                        Créer mon compte livreur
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