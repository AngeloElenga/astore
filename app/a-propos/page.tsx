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
    title: "Proximite",
    description:
      "Nous connectons les commercants locaux avec leur communaute, favorisant une economie de proximite.",
  },
  {
    icon: Shield,
    title: "Confiance",
    description:
      "Chaque vendeur est verifie et chaque transaction securisee pour votre tranquillite d'esprit.",
  },
  {
    icon: Clock,
    title: "Rapidite",
    description:
      "La livraison rapide est au coeur de notre service. Recevez vos achats en un temps record.",
  },
  {
    icon: Leaf,
    title: "Responsabilite",
    description:
      "Nous privilegions les circuits courts et reduisons l'empreinte carbone des livraisons.",
  },
];

const stats = [
  { value: "50K+", label: "Clients actifs", icon: Users },
  { value: "5K+", label: "Vendeurs partenaires", icon: Store },
  { value: "500+", label: "Livreurs", icon: Truck },
  { value: "15", label: "Villes couvertes", icon: Globe },
];

const milestones = [
  {
    year: "2022",
    title: "Naissance de RapidLiv",
    description:
      "Lancement de la plateforme a Dakar avec 50 vendeurs partenaires et une equipe de 20 livreurs.",
  },
  {
    year: "2023",
    title: "Expansion nationale",
    description:
      "Extension du service a 5 nouvelles villes et passage a 1000 vendeurs actifs sur la plateforme.",
  },
  {
    year: "2024",
    title: "Innovation technologique",
    description:
      "Lancement du suivi GPS en temps reel et integration des paiements Mobile Money.",
  },
  {
    year: "2025",
    title: "Aujourd'hui",
    description:
      "Plus de 5000 vendeurs, 500 livreurs et 50 000 clients font confiance a RapidLiv quotidiennement.",
  },
];

const team = [
  {
    name: "Amadou Diallo",
    role: "CEO & Co-fondateur",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Fatou Ndiaye",
    role: "CTO & Co-fondatrice",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Moussa Sarr",
    role: "Directeur Operations",
    image: "/placeholder.svg?height=200&width=200",
  },
  {
    name: "Aissatou Ba",
    role: "Directrice Marketing",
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
                  Revolutionner le commerce local en Afrique
                </h1>
                <p className="mb-8 text-lg text-muted-foreground">
                  RapidLiv est ne de la volonte de connecter les commercants locaux avec leur
                  communaute grace a une solution de livraison rapide et fiable. Notre mission :
                  rendre le commerce de proximite accessible a tous.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg">
                    <Link href="/inscription">
                      Rejoindre RapidLiv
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
                      <p className="text-2xl font-bold text-foreground">RapidLiv</p>
                      <p className="text-muted-foreground">Depuis 2022</p>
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
                    Democratiser l'acces au commerce en ligne en Afrique en offrant une plateforme
                    simple, rapide et securisee qui connecte les commercants locaux avec leurs
                    clients. Nous croyons que chaque entrepreneur merite d'avoir acces a un marche
                    elargi sans les contraintes logistiques traditionnelles.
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
                    Devenir la reference de la livraison rapide en Afrique de l'Ouest, en couvrant
                    toutes les grandes villes de la region d'ici 2027. Nous aspirons a creer un
                    ecosysteme ou vendeurs, livreurs et clients prosperent ensemble grace a la
                    technologie et l'innovation.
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
                Ces principes guident chacune de nos decisions et definissent notre facon de
                travailler avec nos partenaires et clients.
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
                De startup locale a plateforme nationale, decouvrez les etapes cles de notre
                croissance.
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
              <h2 className="mb-4 text-3xl font-bold text-foreground">Notre equipe</h2>
              <p className="mx-auto max-w-2xl text-muted-foreground">
                Une equipe passionnee et diversifiee, unie par la volonte de transformer le commerce
                local en Afrique.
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
                  Notre engagement envers l'innovation et la qualite de service a ete reconnu par
                  plusieurs organisations prestigieuses.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-warning/10">
                      <Award className="h-6 w-6 text-warning" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Meilleure Startup Tech 2024</p>
                      <p className="text-sm text-muted-foreground">Africa Tech Awards</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
                      <TrendingUp className="h-6 w-6 text-success" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Top 10 Startups a suivre</p>
                      <p className="text-sm text-muted-foreground">Forbes Africa 2024</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Prix de l'Impact Social</p>
                      <p className="text-sm text-muted-foreground">Fondation Tony Elumelu 2023</p>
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
                    <p className="text-sm text-muted-foreground">Satisfaction</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-success/10 to-success/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-success">500K+</p>
                    <p className="text-sm text-muted-foreground">Livraisons</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-warning/10 to-warning/5">
                  <CardContent className="p-6 text-center">
                    <p className="text-4xl font-bold text-warning">30min</p>
                    <p className="text-sm text-muted-foreground">Delai moyen</p>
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
                    Rejoignez l'aventure RapidLiv
                  </h2>
                  <p className="mb-8 text-primary-foreground/90">
                    Que vous soyez client, vendeur ou livreur, faites partie de la revolution du
                    commerce local en Afrique.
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
