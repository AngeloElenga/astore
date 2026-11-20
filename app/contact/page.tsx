"use client";

import React, { useState } from "react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Phone, Mail, Clock, MessageSquare, Send } from "lucide-react";
import { MapEmbed } from "@/components/maps/map-embed";
import { directionsUrl } from "@/lib/geo";

// Coordonnées du bureau AStore à Kinshasa
const OFFICE = { latitude: -4.325, longitude: 15.322 };

const contactInfo = [
  {
    icon: MapPin,
    title: "Adresse",
    content: "Kahemba 26, Ngampama, Nsele, Kinshasa, RDC",
  },
  {
    icon: Phone,
    title: "Téléphone",
    content: "+243 813 761 498",
  },
  {
    icon: Mail,
    title: "Email",
    content: "contact@cs-chandelier.com",
  },
  {
    icon: Clock,
    title: "Horaires",
    content: "Lun - Ven : 8h - 18h, Sam : 9h - 14h",
  },
];

const faqItems = [
  {
    question: "Comment suivre ma commande ?",
    answer:
      "Vous pouvez suivre votre commande en temps réel depuis votre espace client. Un lien de suivi GPS vous est également envoyé par WhatsApp.",
  },
  {
    question: "Quels sont les modes de paiement acceptés ?",
    answer:
      "Nous acceptons le paiement en espèces à la livraison, par Mobile Money (M-Pesa, Orange Money, Airtel Money) et par carte bancaire Visa/Mastercard.",
  },
  {
    question: "Quelle est la zone de livraison ?",
    answer:
      "Nous livrons actuellement dans 12 communes de Kinshasa : Gombe, Limete, Lemba, Ngaliema, Masina, Kintambo, Bandalungwa, Kalamu, Kasa-Vubu, Ndjili, Matete et une partie de Maluku. Vérifiez la disponibilité en entrant votre adresse lors de la commande.",
  },
  {
    question: "Comment devenir vendeur ou livreur ?",
    answer:
      "Inscrivez-vous sur notre plateforme en choisissant le rôle correspondant. Notre équipe validera votre demande sous 24 à 48 heures.",
  },
];

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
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
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                Contactez-nous
              </h1>
              <p className="text-lg text-muted-foreground">
                Une question, une suggestion ou besoin d'aide ? Notre équipe à Kinshasa est là
                pour vous accompagner.
              </p>
            </div>
          </div>
        </section>

        {/* Contact Info Cards */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {contactInfo.map((info) => (
                <Card key={info.title} className="border-0 bg-muted/50">
                  <CardContent className="p-6 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                      <info.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="mb-2 font-semibold text-foreground">{info.title}</h3>
                    <p className="text-sm text-muted-foreground">{info.content}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Contact Form & FAQ */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            <div className="grid gap-12 lg:grid-cols-2">
              {/* Contact Form */}
              <div>
                <div className="mb-8">
                  <h2 className="mb-2 text-2xl font-bold text-foreground">Envoyez-nous un message</h2>
                  <p className="text-muted-foreground">
                    Remplissez le formulaire ci-dessous et nous vous répondrons dans les plus brefs
                    délais.
                  </p>
                </div>

                {isSubmitted ? (
                  <Card className="border-success/50 bg-success/10">
                    <CardContent className="p-8 text-center">
                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
                        <Send className="h-8 w-8 text-success" />
                      </div>
                      <h3 className="mb-2 text-xl font-semibold text-foreground">
                        Message envoyé !
                      </h3>
                      <p className="text-muted-foreground">
                        Merci pour votre message. Notre équipe vous répondra sous 24 à 48 heures.
                      </p>
                      <Button
                        className="mt-6 bg-transparent"
                        variant="outline"
                        onClick={() => {
                          setIsSubmitted(false);
                          setFormData({
                            name: "",
                            email: "",
                            phone: "",
                            subject: "",
                            message: "",
                          });
                        }}
                      >
                        Envoyer un autre message
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-6">
                      <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="name">Nom complet</Label>
                            <Input
                              id="name"
                              placeholder="Votre nom"
                              value={formData.name}
                              onChange={(e) =>
                                setFormData({ ...formData, name: e.target.value })
                              }
                              required
                            />
                          </div>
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
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="phone">Téléphone</Label>
                            <Input
                              id="phone"
                              placeholder="+243 81 XXX XX XX"
                              value={formData.phone}
                              onChange={(e) =>
                                setFormData({ ...formData, phone: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="subject">Sujet</Label>
                            <Select
                              value={formData.subject}
                              onValueChange={(value) =>
                                setFormData({ ...formData, subject: value })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Choisir un sujet" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="commande">Question sur une commande</SelectItem>
                                <SelectItem value="livraison">Problème de livraison</SelectItem>
                                <SelectItem value="paiement">Paiement et facturation</SelectItem>
                                <SelectItem value="vendeur">Devenir vendeur</SelectItem>
                                <SelectItem value="livreur">Devenir livreur</SelectItem>
                                <SelectItem value="partenariat">Partenariat</SelectItem>
                                <SelectItem value="autre">Autre</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="message">Message</Label>
                          <Textarea
                            id="message"
                            placeholder="Décrivez votre demande en détail..."
                            rows={5}
                            value={formData.message}
                            onChange={(e) =>
                              setFormData({ ...formData, message: e.target.value })
                            }
                            required
                          />
                        </div>

                        <Button type="submit" className="w-full" disabled={isSubmitting}>
                          {isSubmitting ? (
                            <>
                              <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                              Envoi en cours...
                            </>
                          ) : (
                            <>
                              <Send className="mr-2 h-4 w-4" />
                              Envoyer le message
                            </>
                          )}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* FAQ Section */}
              <div>
                <div className="mb-8">
                  <h2 className="mb-2 text-2xl font-bold text-foreground">Questions fréquentes</h2>
                  <p className="text-muted-foreground">
                    Trouvez rapidement des réponses aux questions les plus courantes.
                  </p>
                </div>

                <div className="space-y-4">
                  {faqItems.map((item) => (
                    <Card key={item.question}>
                      <CardContent className="p-6">
                        <div className="flex gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                            <MessageSquare className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="mb-2 font-semibold text-foreground">{item.question}</h3>
                            <p className="text-sm text-muted-foreground">{item.answer}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Card className="mt-8 border-primary/20 bg-primary/5">
                  <CardContent className="p-6">
                    <h3 className="mb-2 font-semibold text-foreground">Besoin d'aide urgente ?</h3>
                    <p className="mb-4 text-sm text-muted-foreground">
                      Pour les problèmes urgents concernant une commande en cours, contactez notre
                      service client par téléphone ou WhatsApp.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button variant="outline" className="w-full bg-transparent" asChild>
                        <a href="tel:+243813761498">
                          <Phone className="mr-2 h-4 w-4" />
                          +243 813 761 498
                        </a>
                      </Button>
                      <Button variant="outline" className="w-full bg-transparent" asChild>
                        <a
                          href="https://wa.me/243813761498"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageSquare className="mr-2 h-4 w-4" />
                          WhatsApp
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Map Section */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-foreground">Nous trouver</h2>
              <p className="mt-1 text-muted-foreground">
                Nos bureaux sont situés à Nsele, Kinshasa. Passez nous voir pendant les heures
                d'ouverture.
              </p>
            </div>

            <Card className="overflow-hidden">
              <CardContent className="p-0">
                {/* Carte Google Maps — l'admin peut lancer l'itinéraire depuis sa position */}
                <MapEmbed
                  latitude={OFFICE.latitude}
                  longitude={OFFICE.longitude}
                  title="Bureaux AStore"
                  originKind="office"
                  showTraffic={false}
                  height={384}
                />
              </CardContent>
            </Card>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Kahemba 26, Ngampama, Nsele, Kinshasa, RDC
                </span>
              </div>
              <Button variant="outline" className="gap-2 bg-transparent" asChild>
                <a
                  href={directionsUrl({
                    latitude: OFFICE.latitude,
                    longitude: OFFICE.longitude,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="h-4 w-4" />
                  Itinéraire dans Google Maps
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}