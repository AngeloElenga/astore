"use client";

import React from "react"

import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import Link from "next/link";
import { useState } from "react";

const benefits = [
  {
    icon: Users,
    title: "Acces a des milliers de clients",
    description:
      "Touchez une large audience de clients actifs recherchant des produits locaux de qualite.",
  },
  {
    icon: Truck,
    title: "Logistique geree pour vous",
    description:
      "Concentrez-vous sur vos produits, nous nous occupons de la livraison avec nos livreurs partenaires.",
  },
  {
    icon: CreditCard,
    title: "Paiements securises",
    description:
      "Recevez vos paiements de maniere securisee, directement sur votre compte bancaire ou Mobile Money.",
  },
  {
    icon: BarChart3,
    title: "Tableau de bord complet",
    description:
      "Suivez vos ventes, gerez vos stocks et analysez vos performances en temps reel.",
  },
  {
    icon: Shield,
    title: "Protection vendeur",
    description:
      "Beneficiez de notre protection contre les fraudes et les impayés pour vendre en toute serenite.",
  },
  {
    icon: Clock,
    title: "Support 7j/7",
    description:
      "Notre equipe support est disponible pour vous accompagner dans le developpement de votre activite.",
  },
];

const pricing = [
  {
    name: "Starter",
    commission: "10%",
    description: "Ideal pour debuter",
    features: [
      "Jusqu'a 50 produits",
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
      "Produits illimites",
      "Tableau de bord avance",
      "Support prioritaire",
      "Paiement bi-hebdomadaire",
      "Statistiques detaillees",
      "Badge vendeur verifie",
    ],
    recommended: true,
  },
  {
    name: "Enterprise",
    commission: "5%",
    description: "Pour les grands volumes",
    features: [
      "Tout Business +",
      "Account manager dedie",
      "API d'integration",
      "Paiement quotidien",
      "Promotions sponsorisees",
      "Formation personnalisee",
    ],
    recommended: false,
  },
];

const steps = [
  {
    number: "01",
    title: "Creez votre compte",
    description: "Inscrivez-vous gratuitement et remplissez les informations de votre boutique.",
  },
  {
    number: "02",
    title: "Verification",
    description: "Notre equipe verifie vos documents sous 24-48h pour garantir la confiance.",
  },
  {
    number: "03",
    title: "Configurez votre boutique",
    description: "Ajoutez vos produits, photos, descriptions et definissez vos prix.",
  },
  {
    number: "04",
    title: "Commencez a vendre",
    description: "Recevez vos premieres commandes et developpez votre activite.",
  },
];

const categories = [
  "Electronique",
  "Mode et vetements",
  "Maison et decoration",
  "Alimentation",
  "Beaute et sante",
  "Sport et loisirs",
  "Artisanat",
  "Autre",
];

export default function DevenirVendeurPage() {
  const [formData, setFormData] = useState({
    businessName: "",
    ownerName: "",
    email: "",
    phone: "",
    category: "",
    description: "",
    city: "",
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
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <span className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                  Partenaire vendeur
                </span>
                <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                  Developpez votre activite avec AStore
                </h1>
                <p className="mb-8 text-lg text-muted-foreground">
                  Rejoignez plus de 5 000 vendeurs qui font confiance a AStore pour atteindre de
                  nouveaux clients et developper leur chiffre d'affaires.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button asChild size="lg">
                    <a href="/inscription?role=vendeur">
                      Devenir vendeur
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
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
                    <p className="text-3xl font-bold text-foreground">5K+</p>
                    <p className="text-sm text-muted-foreground">Vendeurs actifs</p>
                  </CardContent>
                </Card>
                <Card className="border-0 bg-gradient-to-br from-accent/10 to-accent/5">
                  <CardContent className="p-6 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-accent" />
                    <p className="text-3xl font-bold text-foreground">50K+</p>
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
                Profitez d'une plateforme complete pour developper votre activite sans contraintes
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
                Lancez votre boutique en ligne en quelques etapes simples.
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
                Pas de frais caches. Vous ne payez qu'une commission sur vos ventes reussies.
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
                      Recommande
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
                      <a href="#inscription">Choisir {plan.name}</a>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Registration Form Section */}
        <section id="inscription" className="bg-muted/30 py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-2xl">
              <div className="mb-8 text-center">
                <h2 className="mb-4 text-3xl font-bold text-foreground">
                  Inscrivez-vous maintenant
                </h2>
                <p className="text-muted-foreground">
                  Remplissez le formulaire ci-dessous pour commencer l'aventure AStore.
                </p>
              </div>

              {isSubmitted ? (
                <Card className="border-success/50 bg-success/10">
                  <CardContent className="p-8 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
                      <CheckCircle className="h-8 w-8 text-success" />
                    </div>
                    <h3 className="mb-2 text-xl font-semibold text-foreground">
                      Demande envoyee !
                    </h3>
                    <p className="mb-6 text-muted-foreground">
                      Merci pour votre interet ! Notre equipe va examiner votre demande et vous
                      contactera sous 24-48h pour finaliser votre inscription.
                    </p>
                    <Button asChild>
                      <Link href="/">Retour a l'accueil</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="businessName">Nom de la boutique</Label>
                          <Input
                            id="businessName"
                            placeholder="Ma Boutique"
                            value={formData.businessName}
                            onChange={(e) =>
                              setFormData({ ...formData, businessName: e.target.value })
                            }
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ownerName">Nom du gerant</Label>
                          <Input
                            id="ownerName"
                            placeholder="Votre nom complet"
                            value={formData.ownerName}
                            onChange={(e) =>
                              setFormData({ ...formData, ownerName: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="email">Email professionnel</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="contact@maboutique.com"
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
                          <Label htmlFor="category">Categorie principale</Label>
                          <Select
                            value={formData.category}
                            onValueChange={(value) =>
                              setFormData({ ...formData, category: value })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Selectionnez une categorie" />
                            </SelectTrigger>
                            <SelectContent>
                              {categories.map((cat) => (
                                <SelectItem key={cat} value={cat.toLowerCase()}>
                                  {cat}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="city">Ville</Label>
                          <Input
                            id="city"
                            placeholder="Dakar"
                            value={formData.city}
                            onChange={(e) =>
                              setFormData({ ...formData, city: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="description">Decrivez votre activite</Label>
                        <Textarea
                          id="description"
                          placeholder="Parlez-nous de vos produits, votre experience..."
                          rows={4}
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({ ...formData, description: e.target.value })
                          }
                        />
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
                          de Astore.
                        </Label>
                      </div>

                      <Button
                        type="submit"
                        className="w-full"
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
                            <Store className="mr-2 h-4 w-4" />
                            Envoyer ma demande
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
