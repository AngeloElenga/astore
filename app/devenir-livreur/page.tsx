"use client";

import React from "react"

import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bike,
  Car,
  Clock,
  CreditCard,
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
import Link from "next/link";
import { useState } from "react";

const benefits = [
  {
    icon: Clock,
    title: "Horaires flexibles",
    description:
      "Travaillez quand vous voulez. Activez votre disponibilite selon votre emploi du temps.",
  },
  {
    icon: Banknote,
    title: "Revenus attractifs",
    description:
      "Gagnez jusqu'a 150 000 FCFA par semaine selon votre engagement et votre zone.",
  },
  {
    icon: Zap,
    title: "Paiements rapides",
    description:
      "Retraits hebdomadaires automatiques sur votre compte bancaire ou Mobile Money.",
  },
  {
    icon: Smartphone,
    title: "Application intuitive",
    description:
      "Une application simple pour gerer vos livraisons, navigation GPS integree.",
  },
  {
    icon: Shield,
    title: "Assurance incluse",
    description:
      "Beneficiez d'une assurance responsabilite civile pendant vos livraisons.",
  },
  {
    icon: Users,
    title: "Communaute active",
    description:
      "Rejoignez une communaute de livreurs et partagez vos experiences.",
  },
];

const requirements = [
  "Avoir au moins 18 ans",
  "Posseder un smartphone Android ou iPhone",
  "Disposer d'un vehicule (moto, velo ou voiture)",
  "Avoir un casier judiciaire vierge",
  "Fournir une piece d'identite valide",
  "Permis de conduire (pour moto/voiture)",
];

const vehicleTypes = [
  { value: "velo", label: "Velo", icon: Bike },
  { value: "moto", label: "Moto / Scooter", icon: Bike },
  { value: "voiture", label: "Voiture", icon: Car },
];

const earnings = [
  {
    vehicle: "Velo",
    perDelivery: "500 - 1 500 FCFA",
    weekly: "40 000 - 80 000 FCFA",
  },
  {
    vehicle: "Moto",
    perDelivery: "800 - 2 500 FCFA",
    weekly: "70 000 - 120 000 FCFA",
  },
  {
    vehicle: "Voiture",
    perDelivery: "1 500 - 4 000 FCFA",
    weekly: "100 000 - 180 000 FCFA",
  },
];

const steps = [
  {
    number: "01",
    title: "Inscrivez-vous",
    description: "Remplissez le formulaire avec vos informations et documents.",
  },
  {
    number: "02",
    title: "Verification",
    description: "Nous verifions vos documents sous 24-48h.",
  },
  {
    number: "03",
    title: "Formation",
    description: "Suivez une courte formation en ligne sur l'application.",
  },
  {
    number: "04",
    title: "Commencez",
    description: "Activez-vous et commencez a livrer !",
  },
];

const cities = [
  "Dakar",
  "Thies",
  "Saint-Louis",
  "Kaolack",
  "Ziguinchor",
  "Touba",
  "Mbour",
  "Rufisque",
  "Autre",
];

export default function DevenirLivreurPage() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    vehicleType: "",
    hasLicense: false,
    acceptTerms: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setIsSubmitting(false);
    setIsSubmitted(true);
  };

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
                  Rejoignez notre reseau de 500+ livreurs et travaillez a votre rythme. Revenus
                  attractifs, horaires flexibles et paiements rapides.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg" className="bg-success text-success-foreground hover:bg-success/90">
                    <a href="/inscription?role=livreur">
                      Devenir livreur
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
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
                    <p className="text-3xl font-bold text-foreground">15</p>
                    <p className="text-sm text-muted-foreground">Villes couvertes</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-warning/10 to-warning/5">
                  <CardContent className="p-6 text-center">
                    <Banknote className="mx-auto mb-2 h-8 w-8 text-warning" />
                    <p className="text-3xl font-bold text-foreground">150K</p>
                    <p className="text-sm text-muted-foreground">FCFA/semaine max</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-accent/10 to-accent/5">
                  <CardContent className="p-6 text-center">
                    <Calendar className="mx-auto mb-2 h-8 w-8 text-accent" />
                    <p className="text-3xl font-bold text-foreground">7j/7</p>
                    <p className="text-sm text-muted-foreground">Disponibilite</p>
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
                Rejoignez une equipe dynamique et profitez de nombreux avantages.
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
                Vos revenus dependent de votre vehicule, votre zone et votre disponibilite.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {earnings.map((item) => (
                <Card key={item.vehicle}>
                  <CardContent className="p-6 text-center">
                    <div className="mb-4 flex items-center justify-center gap-2">
                      {item.vehicle === "Velo" && <Bike className="h-8 w-8 text-success" />}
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
              * Estimations basees sur une activite a temps plein. Les revenus reels peuvent varier.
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
                    <h3 className="mb-6 text-xl font-bold text-foreground">Vehicules acceptes</h3>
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
                            <p className="text-sm text-muted-foreground">
                              {vehicle.value === "velo"
                                ? "Ideal pour les courtes distances"
                                : vehicle.value === "moto"
                                  ? "Le plus populaire"
                                  : "Pour les gros volumes"}
                            </p>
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
                Rejoignez notre equipe en quelques etapes simples.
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

        {/* Registration Form Section */}
        <section id="inscription" className="py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl">
              <div className="mb-8 text-center">
                <h2 className="mb-4 text-3xl font-bold text-foreground">
                  Postulez maintenant
                </h2>
                <p className="text-muted-foreground">
                  Remplissez le formulaire et commencez a livrer des demain !
                </p>
              </div>

              {isSubmitted ? (
                <Card className="border-success/50 bg-success/10">
                  <CardContent className="p-8 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
                      <CheckCircle className="h-8 w-8 text-success" />
                    </div>
                    <h3 className="mb-2 text-xl font-semibold text-foreground">
                      Candidature envoyee !
                    </h3>
                    <p className="mb-6 text-muted-foreground">
                      Merci pour votre candidature ! Notre equipe va examiner votre dossier et vous
                      contactera sous 24-48h pour les prochaines etapes.
                    </p>
                    <Button asChild className="bg-success text-success-foreground hover:bg-success/90">
                      <Link href="/">Retour a l'accueil</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="space-y-2">
                        <Label htmlFor="fullName">Nom complet</Label>
                        <Input
                          id="fullName"
                          placeholder="Votre nom et prenom"
                          value={formData.fullName}
                          onChange={(e) =>
                            setFormData({ ...formData, fullName: e.target.value })
                          }
                          required
                        />
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="votre@email.com"
                            value={formData.email}
                            onChange={(e) =>
                              setFormData({ ...formData, email: e.target.value })
                            }
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="phone">Telephone</Label>
                          <Input
                            id="phone"
                            placeholder="+221 XX XXX XX XX"
                            value={formData.phone}
                            onChange={(e) =>
                              setFormData({ ...formData, phone: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="city">Ville</Label>
                          <Select
                            value={formData.city}
                            onValueChange={(value) =>
                              setFormData({ ...formData, city: value })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Selectionnez votre ville" />
                            </SelectTrigger>
                            <SelectContent>
                              {cities.map((city) => (
                                <SelectItem key={city} value={city.toLowerCase()}>
                                  {city}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="vehicleType">Type de vehicule</Label>
                          <Select
                            value={formData.vehicleType}
                            onValueChange={(value) =>
                              setFormData({ ...formData, vehicleType: value })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Selectionnez votre vehicule" />
                            </SelectTrigger>
                            <SelectContent>
                              {vehicleTypes.map((vehicle) => (
                                <SelectItem key={vehicle.value} value={vehicle.value}>
                                  {vehicle.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-start space-x-3">
                          <Checkbox
                            id="license"
                            checked={formData.hasLicense}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, hasLicense: checked as boolean })
                            }
                          />
                          <Label htmlFor="license" className="text-sm leading-relaxed">
                            Je possede un permis de conduire valide (requis pour moto/voiture)
                          </Label>
                        </div>

                        <div className="flex items-start space-x-3">
                          <Checkbox
                            id="terms"
                            checked={formData.acceptTerms}
                            onCheckedChange={(checked) =>
                              setFormData({ ...formData, acceptTerms: checked as boolean })
                            }
                          />
                          <Label htmlFor="terms" className="text-sm leading-relaxed">
                            J'accepte les{" "}
                            <Link href="/conditions" className="text-primary hover:underline">
                              conditions generales
                            </Link>{" "}
                            et la{" "}
                            <Link href="/confidentialite" className="text-primary hover:underline">
                              politique de confidentialite
                            </Link>{" "}
                            de AStore.
                          </Label>
                        </div>
                      </div>

                      <Button
                        type="submit"
                        className="w-full bg-success text-success-foreground hover:bg-success/90"
                        size="lg"
                        disabled={!formData.acceptTerms || isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            Envoi en cours...
                          </>
                        ) : (
                          <>
                            <Bike className="mr-2 h-4 w-4" />
                            Envoyer ma candidature
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
