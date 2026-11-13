"use client";

import React from "react"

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
import { useState } from "react";

const contactInfo = [
  {
    icon: MapPin,
    title: "Adresse",
    content: "123 Avenue de la Republique, Dakar, Senegal",
  },
  {
    icon: Phone,
    title: "Telephone",
    content: "+221 33 123 45 67",
  },
  {
    icon: Mail,
    title: "Email",
    content: "contact@rapidliv.com",
  },
  {
    icon: Clock,
    title: "Horaires",
    content: "Lun - Ven: 8h - 20h, Sam: 9h - 18h",
  },
];

const faqItems = [
  {
    question: "Comment suivre ma commande ?",
    answer:
      "Vous pouvez suivre votre commande en temps reel depuis votre espace client. Un lien de suivi GPS vous est egalement envoye par SMS.",
  },
  {
    question: "Quels sont les modes de paiement acceptes ?",
    answer:
      "Nous acceptons le paiement en especes a la livraison, Orange Money, MTN Money, Wave, et les cartes bancaires Visa/Mastercard.",
  },
  {
    question: "Quelle est la zone de livraison ?",
    answer:
      "Nous livrons actuellement dans les principales villes du Senegal. Verifiez la disponibilite en entrant votre adresse lors de la commande.",
  },
  {
    question: "Comment devenir vendeur ou livreur ?",
    answer:
      "Inscrivez-vous sur notre plateforme en choisissant le role correspondant. Notre equipe validera votre demande sous 24-48h.",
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
    // Simulate API call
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
                Une question, une suggestion ou besoin d'aide ? Notre equipe est la pour vous
                accompagner.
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
                    Remplissez le formulaire ci-dessous et nous vous repondrons dans les plus brefs
                    delais.
                  </p>
                </div>

                {isSubmitted ? (
                  <Card className="border-success/50 bg-success/10">
                    <CardContent className="p-8 text-center">
                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
                        <Send className="h-8 w-8 text-success" />
                      </div>
                      <h3 className="mb-2 text-xl font-semibold text-foreground">
                        Message envoye !
                      </h3>
                      <p className="text-muted-foreground">
                        Merci pour votre message. Notre equipe vous repondra sous 24-48h.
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
                            <Label htmlFor="phone">Telephone</Label>
                            <Input
                              id="phone"
                              placeholder="+221 XX XXX XX XX"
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
                                <SelectItem value="livraison">Probleme de livraison</SelectItem>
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
                            placeholder="Decrivez votre demande en detail..."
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
                  <h2 className="mb-2 text-2xl font-bold text-foreground">Questions frequentes</h2>
                  <p className="text-muted-foreground">
                    Trouvez rapidement des reponses aux questions les plus courantes.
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
                      Pour les problemes urgents concernant une commande en cours, contactez notre
                      service client par telephone.
                    </p>
                    <Button variant="outline" className="w-full bg-transparent">
                      <Phone className="mr-2 h-4 w-4" />
                      +221 33 123 45 67
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Map Section */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            <Card className="overflow-hidden">
              <div className="relative h-80 w-full bg-muted">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <MapPin className="mx-auto mb-4 h-12 w-12 text-primary" />
                    <p className="text-lg font-medium text-foreground">
                      123 Avenue de la Republique, Dakar
                    </p>
                    <p className="text-muted-foreground">Senegal</p>
                  </div>
                </div>
                {/* Simulated map background pattern */}
                <div className="absolute inset-0 opacity-10">
                  <div className="grid h-full w-full grid-cols-12 gap-px bg-border">
                    {Array.from({ length: 48 }).map((_, i) => (
                      <div key={i} className="bg-muted" />
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
