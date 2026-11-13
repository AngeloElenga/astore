"use client";

import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Search, ShoppingCart, Truck, CreditCard, Store, Users, HelpCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const faqCategories = [
  {
    id: "commandes",
    title: "Commandes",
    icon: ShoppingCart,
    questions: [
      {
        q: "Comment passer une commande ?",
        a: "Parcourez notre catalogue, ajoutez les produits au panier, puis procedez au paiement. Vous pouvez choisir votre adresse de livraison et votre mode de paiement prefere.",
      },
      {
        q: "Puis-je modifier ou annuler ma commande ?",
        a: "Vous pouvez modifier ou annuler votre commande tant qu'elle n'a pas ete prise en charge par le vendeur. Rendez-vous dans 'Mes commandes' pour effectuer des modifications.",
      },
      {
        q: "Comment suivre ma commande ?",
        a: "Apres avoir passe commande, vous recevrez un lien de suivi par SMS et email. Vous pouvez egalement suivre votre commande en temps reel depuis votre espace client.",
      },
      {
        q: "Que faire si je ne recois pas ma commande ?",
        a: "Contactez notre service client immediatement. Nous enqueterons et vous proposerons un remboursement ou une nouvelle livraison selon la situation.",
      },
      {
        q: "Comment retourner un produit ?",
        a: "Vous disposez de 7 jours apres reception pour retourner un produit. Contactez le vendeur via l'application pour initier le retour.",
      },
    ],
  },
  {
    id: "livraison",
    title: "Livraison",
    icon: Truck,
    questions: [
      {
        q: "Quels sont les delais de livraison ?",
        a: "Les delais varient selon votre localisation. En zone urbaine, la livraison peut se faire en moins de 2 heures. Pour les zones plus eloignees, comptez 24 a 48 heures.",
      },
      {
        q: "Combien coute la livraison ?",
        a: "Les frais de livraison dependent de la distance et du poids de votre commande. Ils sont calcules automatiquement et affiches avant le paiement.",
      },
      {
        q: "Dans quelles zones livrez-vous ?",
        a: "Nous livrons actuellement dans les principales villes du Senegal : Dakar, Thies, Saint-Louis, Kaolack, Ziguinchor, et plus encore.",
      },
      {
        q: "Puis-je choisir un creneau de livraison ?",
        a: "Oui, vous pouvez choisir un creneau de livraison lors de la commande. Nous faisons notre maximum pour respecter vos preferences.",
      },
      {
        q: "Que se passe-t-il si je suis absent lors de la livraison ?",
        a: "Le livreur vous contactera par telephone. Vous pouvez convenir d'un nouveau creneau ou demander la livraison chez un voisin.",
      },
    ],
  },
  {
    id: "paiement",
    title: "Paiement",
    icon: CreditCard,
    questions: [
      {
        q: "Quels modes de paiement acceptez-vous ?",
        a: "Nous acceptons le paiement en especes a la livraison, Orange Money, MTN Money, Wave, et les cartes bancaires Visa et Mastercard.",
      },
      {
        q: "Le paiement est-il securise ?",
        a: "Oui, toutes nos transactions sont securisees. Nous utilisons des protocoles de cryptage pour proteger vos informations bancaires.",
      },
      {
        q: "Comment obtenir un remboursement ?",
        a: "En cas de probleme avec votre commande, contactez le support. Le remboursement sera effectue sous 3 a 5 jours ouvrables via votre mode de paiement initial.",
      },
      {
        q: "Puis-je payer en plusieurs fois ?",
        a: "Cette option n'est pas disponible pour le moment, mais nous travaillons a l'integrer prochainement.",
      },
    ],
  },
  {
    id: "vendeurs",
    title: "Vendeurs",
    icon: Store,
    questions: [
      {
        q: "Comment devenir vendeur sur RapidLiv ?",
        a: "Inscrivez-vous sur notre page 'Devenir vendeur', fournissez les documents requis, et notre equipe validera votre compte sous 24-48 heures.",
      },
      {
        q: "Quels sont les frais pour les vendeurs ?",
        a: "Nous prelevons une commission de 5% a 10% sur chaque vente, selon votre plan. Aucun frais mensuel fixe.",
      },
      {
        q: "Comment sont geres les paiements pour les vendeurs ?",
        a: "Les paiements sont verses hebdomadairement sur votre compte bancaire ou Mobile Money, apres deduction de la commission.",
      },
      {
        q: "Puis-je gerer mes propres livraisons ?",
        a: "Vous pouvez choisir d'utiliser nos livreurs partenaires ou de gerer vous-meme vos livraisons selon vos preferences.",
      },
    ],
  },
  {
    id: "livreurs",
    title: "Livreurs",
    icon: Users,
    questions: [
      {
        q: "Comment devenir livreur RapidLiv ?",
        a: "Rendez-vous sur notre page 'Devenir livreur', remplissez le formulaire d'inscription et fournissez les documents requis (piece d'identite, permis si applicable).",
      },
      {
        q: "Quels vehicules sont acceptes ?",
        a: "Nous acceptons les velos, motos, scooters et voitures. Chaque type de vehicule correspond a differentes categories de livraison.",
      },
      {
        q: "Comment sont calculees les remunerations ?",
        a: "La remuneration depend de la distance parcourue et du type de livraison. Vous gagnez entre 500 et 4000 FCFA par livraison.",
      },
      {
        q: "Quand suis-je paye ?",
        a: "Les paiements sont effectues chaque semaine. Vous pouvez choisir un virement bancaire ou un transfert Mobile Money.",
      },
    ],
  },
  {
    id: "compte",
    title: "Compte & Securite",
    icon: HelpCircle,
    questions: [
      {
        q: "Comment creer un compte ?",
        a: "Cliquez sur 'S'inscrire', renseignez vos informations (nom, email, telephone) et verifiez votre numero par SMS.",
      },
      {
        q: "J'ai oublie mon mot de passe, que faire ?",
        a: "Cliquez sur 'Mot de passe oublie' sur la page de connexion. Vous recevrez un lien de reinitialisation par email.",
      },
      {
        q: "Comment modifier mes informations personnelles ?",
        a: "Connectez-vous a votre compte, puis accedez a 'Mon profil' pour modifier vos informations personnelles et adresses.",
      },
      {
        q: "Comment supprimer mon compte ?",
        a: "Contactez notre service client pour demander la suppression de votre compte. Cette action est irreversible.",
      },
    ],
  },
];

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredCategories = faqCategories.map((category) => ({
    ...category,
    questions: category.questions.filter(
      (q) =>
        q.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
        q.a.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter((category) => category.questions.length > 0);

  const displayedCategories = selectedCategory
    ? filteredCategories.filter((c) => c.id === selectedCategory)
    : filteredCategories;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                Questions frequentes
              </h1>
              <p className="mb-8 text-lg text-muted-foreground">
                Trouvez rapidement des reponses a vos questions sur RapidLiv.
              </p>

              {/* Search Bar */}
              <div className="relative mx-auto max-w-xl">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Rechercher une question..."
                  className="h-14 pl-12 pr-4 text-lg"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Category Filters */}
        <section className="border-b py-6">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                variant={selectedCategory === null ? "default" : "outline"}
                onClick={() => setSelectedCategory(null)}
              >
                Tout
              </Button>
              {faqCategories.map((category) => (
                <Button
                  key={category.id}
                  variant={selectedCategory === category.id ? "default" : "outline"}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  <category.icon className="mr-2 h-4 w-4" />
                  {category.title}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Content */}
        <section className="py-12">
          <div className="container mx-auto px-4">
            {displayedCategories.length === 0 ? (
              <div className="text-center py-12">
                <HelpCircle className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
                <h3 className="mb-2 text-xl font-semibold text-foreground">Aucun resultat</h3>
                <p className="text-muted-foreground">
                  Aucune question ne correspond a votre recherche. Essayez avec d'autres mots-cles.
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-4xl space-y-8">
                {displayedCategories.map((category) => (
                  <Card key={category.id}>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <category.icon className="h-5 w-5 text-primary" />
                        </div>
                        {category.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Accordion type="single" collapsible className="w-full">
                        {category.questions.map((item, index) => (
                          <AccordionItem key={index} value={`item-${index}`}>
                            <AccordionTrigger className="text-left">
                              {item.q}
                            </AccordionTrigger>
                            <AccordionContent className="text-muted-foreground">
                              {item.a}
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Contact CTA */}
        <section className="bg-muted/30 py-12">
          <div className="container mx-auto px-4">
            <Card className="mx-auto max-w-2xl border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
              <CardContent className="p-8 text-center">
                <HelpCircle className="mx-auto mb-4 h-12 w-12 text-primary" />
                <h2 className="mb-2 text-2xl font-bold text-foreground">
                  Vous n'avez pas trouve votre reponse ?
                </h2>
                <p className="mb-6 text-muted-foreground">
                  Notre equipe support est disponible pour vous aider. Contactez-nous et nous vous
                  repondrons rapidement.
                </p>
                <div className="flex flex-col justify-center gap-4 sm:flex-row">
                  <Button asChild>
                    <Link href="/contact">Nous contacter</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <a href="tel:+221331234567">+221 33 123 45 67</a>
                  </Button>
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
