"use client";

import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Target,
  Eye,
  Heart,
  Users,
  Truck,
  Store,
  Globe,
  Award,
  TrendingUp,
  Shield,
  Clock,
  Leaf,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

const values = [
  {
    icon: Heart,
    title: "Proximité",
    description:
      "Nous connectons les commerçants de Kinshasa avec leur communauté, en favorisant une économie de quartier et des circuits courts.",
  },
  {
    icon: Shield,
    title: "Confiance",
    description:
      "Chaque vendeur est vérifié et chaque transaction sécurisée, pour votre tranquillité d'esprit du premier clic à la livraison.",
  },
  {
    icon: Clock,
    title: "Rapidité",
    description:
      "La livraison rapide est au cœur de notre service. Recevez vos achats en moins de deux heures dans les zones couvertes.",
  },
  {
    icon: Leaf,
    title: "Responsabilité",
    description:
      "Nous privilégions les circuits courts et optimisons les tournées de livraison pour réduire l'empreinte carbone.",
  },
];

const stats = [
  { value: "10K+", label: "Clients actifs", icon: Users },
  { value: "500+", label: "Vendeurs partenaires", icon: Store },
  { value: "200+", label: "Livreurs", icon: Truck },
  { value: "12", label: "Communes couvertes", icon: Globe },
];

const milestones = [
  {
    year: "2023",
    title: "Naissance d'AStore",
    description:
      "Lancement de la plateforme à Kinshasa avec 20 vendeurs partenaires et une petite équipe de livreurs dans la commune de Gombe.",
  },
  {
    year: "2024",
    title: "Extension dans la capitale",
    description:
      "Déploiement du service dans 12 communes de Kinshasa et passage à 500 vendeurs actifs sur la plateforme.",
  },
  {
    year: "2025",
    title: "Innovation technologique",
    description:
      "Lancement du suivi GPS en temps réel et intégration des paiements Mobile Money (M-Pesa, Orange Money, Airtel Money).",
  },
  {
    year: "2026",
    title: "Aujourd'hui",
    description:
      "Plus de 500 vendeurs, 200 livreurs et 10 000 clients font confiance à AStore chaque jour à Kinshasa.",
  },
];

const team = [
  {
    name: "Jean Kabasele",
    role: "Directeur général",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Marie Lukusa",
    role: "Directrice technique",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Patrick Mbuyi",
    role: "Directeur des opérations",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Sarah Nsimba",
    role: "Directrice marketing",
    image: "/placeholder.svg?height=200&width=200",
  },
];

export default function AProposPage() {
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
                  Notre histoire
                </span>
                <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                  Révolutionner le commerce local à Kinshasa
                </h1>
                <p className="mb-8 text-lg text-muted-foreground">
                  AStore est né de la volonté de connecter les commerçants locaux de Kinshasa avec
                  leur communauté, grâce à une solution de livraison rapide et fiable. Notre
                  mission : rendre le commerce de proximité accessible à tous, partout dans la
                  capitale.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg">
                    <Link href="/inscription">
                      Rejoindre AStore
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/contact">Nous contacter</Link>
                  </Button>
                </div>
              </div>
              <div className="relative">
                <div className="aspect-square overflow-hidden rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20">
                  <div className="flex h-full items-center justify-center">
                    <div className="text-center">
                      <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-primary">
                        <Truck className="h-12 w-12 text-primary-foreground" />
                      </div>
                      <p className="text-2xl font-bold text-foreground">AStore</p>
                      <p className="text-muted-foreground">Depuis 2023 · Kinshasa</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="border-y bg-muted/30 py-12">
          <div className="container mx-auto px-4">
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                    <stat.icon className="h-7 w-7 text-primary" />
                  </div>
                  <p className="text-3xl font-bold text-foreground">{stat.value}</p>
                  <p className="text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Mission & Vision */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid gap-8 md:grid-cols-2">
              <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
                <CardContent className="p-8">
                  <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                    <Target className="h-7 w-7 text-primary" />
                  </div>
                  <h2 className="mb-4 text-2xl font-bold text-foreground">Notre mission</h2>
                  <p className="text-muted-foreground">
                    Démocratiser l'accès au commerce en ligne à Kinshasa en offrant une plateforme
                    simple, rapide et sécurisée qui connecte les commerçants locaux avec leurs
                    clients. Nous croyons que chaque entrepreneur congolais mérite d'avoir accès à
                    un marché élargi, sans les contraintes logistiques traditionnelles.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-accent/20 bg-gradient-to-br from-accent/5 to-transparent">
                <CardContent className="p-8">
                  <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-accent/10">
                    <Eye className="h-7 w-7 text-accent" />
                  </div>
                  <h2 className="mb-4 text-2xl font-bold text-foreground">Notre vision</h2>
                  <p className="text-muted-foreground">
                    Devenir la référence de la livraison rapide en République Démocratique du
                    Congo, en couvrant toutes les grandes villes du pays d'ici 2030. Nous aspirons
                    à créer un écosystème où vendeurs, livreurs et clients prospèrent ensemble
                    grâce à la technologie et à l'innovation locale.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Nos valeurs</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Ces principes guident chacune de nos décisions et définissent notre façon de
                travailler avec nos partenaires et nos clients.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {values.map((value) => (
                <Card key={value.title}>
                  <CardContent className="p-6 text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                      <value.icon className="h-7 w-7 text-primary" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">{value.title}</h3>
                    <p className="text-sm text-muted-foreground">{value.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Timeline Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Notre parcours</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                De startup locale à plateforme de référence à Kinshasa, découvrez les étapes clés
                de notre croissance.
              </p>
            </div>

            <div className="relative">
              <div className="absolute left-1/2 top-0 hidden h-full w-0.5 -translate-x-1/2 bg-border md:block" />
              <div className="space-y-8">
                {milestones.map((milestone, index) => (
                  <div
                    key={milestone.year}
                    className={`flex flex-col gap-8 md:flex-row ${index % 2 === 1 ? "md:flex-row-reverse" : ""}`}
                  >
                    <div className="flex-1">
                      <Card className={index % 2 === 0 ? "md:mr-8" : "md:ml-8"}>
                        <CardContent className="p-6">
                          <span className="mb-2 inline-block rounded-full bg-primary px-3 py-1 text-sm font-medium text-primary-foreground">
                            {milestone.year}
                          </span>
                          <h3 className="mb-2 text-xl font-semibold text-foreground">
                            {milestone.title}
                          </h3>
                          <p className="text-muted-foreground">{milestone.description}</p>
                        </CardContent>
                      </Card>
                    </div>
                    <div className="relative hidden w-8 items-center justify-center md:flex">
                      <div className="z-10 flex h-4 w-4 rounded-full bg-primary" />
                    </div>
                    <div className="flex-1" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Team Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mb-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Notre équipe</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Une équipe passionnée et diversifiée, unie par la volonté de transformer le
                commerce local à Kinshasa et en RDC.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {team.map((member) => (
                <Card key={member.name} className="overflow-hidden">
                  <div className="aspect-square bg-gradient-to-br from-primary/10 to-accent/10">
                    <Image
                      src={member.image || "/placeholder.svg"}
                      alt={member.name}
                      width={200}
                      height={200}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <CardContent className="p-4 text-center">
                    <h3 className="font-semibold text-foreground">{member.name}</h3>
                    <p className="text-sm text-muted-foreground">{member.role}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Awards Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <h2 className="mb-4 text-3xl font-bold text-foreground">
                  Reconnus pour notre excellence
                </h2>
                <p className="mb-8 text-muted-foreground">
                  Notre engagement envers l'innovation et la qualité de service a été reconnu par
                  plusieurs organisations.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-warning/10">
                      <Award className="h-6 w-6 text-warning" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Meilleure startup tech 2025</p>
                      <p className="text-sm text-muted-foreground">Africa Tech Awards · Kinshasa</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
                      <TrendingUp className="h-6 w-6 text-success" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Top 10 startups à suivre</p>
                      <p className="text-sm text-muted-foreground">Forum économique de la RDC</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Prix de l'impact social</p>
                      <p className="text-sm text-muted-foreground">Fondation pour l'entrepreneuriat congolais</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Card className="border-0 bg-gradient-to-br from-primary/10 to-primary/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-primary">4.8</p>
                    <p className="text-sm text-muted-foreground">Note moyenne</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-accent/10 to-accent/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-accent">98%</p>
                    <p className="text-sm text-muted-foreground">Satisfaction client</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-success/10 to-success/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-success">50K+</p>
                    <p className="text-sm text-muted-foreground">Livraisons effectuées</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-warning/10 to-warning/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-warning">2h</p>
                    <p className="text-sm text-muted-foreground">Délai moyen</p>
                  </CardContent>
                </Card>
              </div>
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
                    Rejoignez l'aventure AStore
                  </h2>
                  <p className="mb-8 text-primary-foreground/90">
                    Que vous soyez client, vendeur ou livreur à Kinshasa, faites partie de la
                    révolution du commerce local en RDC.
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
                      <Link href="/contact">Nous contacter</Link>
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