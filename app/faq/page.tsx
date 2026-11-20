"use client";

import { useState } from "react";
import Link from "next/link";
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
import {
  Search,
  ShoppingCart,
  Truck,
  CreditCard,
  Store,
  Users,
  HelpCircle,
  ShieldCheck,
} from "lucide-react";

const faqCategories = [
  {
    id: "commandes",
    title: "Commandes",
    icon: ShoppingCart,
    questions: [
      {
        q: "Comment passer une commande sur AStore ?",
        a: "Parcourez le catalogue, ajoutez les produits au panier, puis validez votre commande. Vous choisissez votre adresse de livraison (avec position GPS) et votre mode de paiement. Un code de retrait est généré pour chaque commande.",
      },
      {
        q: "Puis-je commander chez plusieurs vendeurs en une seule fois ?",
        a: "Oui. Votre panier peut contenir des produits de plusieurs boutiques. Chaque vendeur prépare sa commande séparément, mais vous payez une seule fois et un seul livreur peut tout récupérer.",
      },
      {
        q: "Puis-je modifier ou annuler ma commande ?",
        a: "Vous pouvez annuler gratuitement tant que le vendeur n'a pas accepté la commande. Une fois acceptée, contactez le support : l'annulation dépend de l'état de préparation du colis.",
      },
      {
        q: "Comment suivre ma commande ?",
        a: "Depuis « Mes commandes », cliquez sur la commande concernée. Vous voyez l'état en temps réel (reçue, acceptée, en préparation, prête, en livraison, livrée) et, dès que le livreur partage sa position, sa position GPS sur la carte.",
      },
      {
        q: "Que faire si je ne reçois pas ma commande ?",
        a: "Contactez d'abord le livreur via le bouton « Appeler » sur la page de suivi. Si le problème persiste, ouvrez une réclamation depuis la page de la commande. Notre équipe enquête sous 48 h.",
      },
      {
        q: "Comment retourner un produit ?",
        a: "Ouvrez une réclamation dans les 48 h suivant la livraison depuis la page de la commande. Joignez une photo si le produit est endommagé. Le vendeur répond, puis notre équipe tranche.",
      },
      {
        q: "Qu'est-ce que le code de livraison ?",
        a: "C'est un code à 4 chiffres affiché sur votre page de suivi. Vous le donnez au livreur uniquement après avoir reçu et vérifié le colis. Il protège les deux parties : sans code, le livreur ne peut pas clôturer la livraison.",
      },
    ],
  },
  {
    id: "livraison",
    title: "Livraison",
    icon: Truck,
    questions: [
      {
        q: "Quels sont les délais de livraison à Kinshasa ?",
        a: "En zone urbaine couverte, la livraison se fait en moins de 2 heures après l'acceptation du vendeur. Pour les zones plus éloignées (Nsele, Maluku), comptez 2 à 4 heures.",
      },
      {
        q: "Combien coûte la livraison ?",
        a: "Les frais dépendent de la distance entre la boutique et votre adresse, calculée automatiquement à partir des positions GPS. Le montant exact s'affiche avant le paiement, en USD ou en FC.",
      },
      {
        q: "Dans quelles communes livrez-vous ?",
        a: "Nous livrons actuellement dans 12 communes de Kinshasa : Gombe, Limete, Lemba, Ngaliema, Masina, Kintambo, Bandalungwa, Kalamu, Kasa-Vubu, Ndjili, Matete et une partie de Nsele. Vérifiez la disponibilité en saisissant votre adresse au moment de la commande.",
      },
      {
        q: "Puis-je choisir un créneau de livraison ?",
        a: "Vous pouvez ajouter une instruction (« livrer après 18 h », « appeler avant d'arriver ») au moment de la commande. Le livreur en tient compte autant que possible, mais le trafic à Kinshasa peut modifier l'heure d'arrivée.",
      },
      {
        q: "Que se passe-t-il si je suis absent à la livraison ?",
        a: "Le livreur vous appelle via le bouton « Appeler » de sa page. Vous pouvez convenir d'un rendez-vous, demander le dépôt chez un voisin de confiance, ou laisser la commande au gardien. Sans réponse après 15 minutes, le livreur peut être amené à repartir.",
      },
      {
        q: "Puis-je suivre le livreur en temps réel ?",
        a: "Oui, dès que le livreur a récupéré le colis et activé le partage de position, une carte apparaît sur votre page de suivi avec sa position et l'itinéraire vers vous.",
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
        a: "Mobile Money (M-Pesa, Orange Money, Airtel Money), espèces à la livraison, et carte bancaire Visa/Mastercard. Vous pouvez payer en dollars (USD) ou en francs congolais (FC).",
      },
      {
        q: "Le paiement est-il sécurisé ?",
        a: "Oui. Pour Mobile Money, votre argent est bloqué par AStore et n'est versé au vendeur qu'après confirmation de la livraison. En cas de problème, le remboursement est traité par l'équipe AStore.",
      },
      {
        q: "Puis-je payer en espèces à la livraison ?",
        a: "Oui, si votre compte le permet (au moins une commande livrée auparavant) et si le montant reste sous le plafond autorisé. Le paiement en espèces n'est possible que si tous les articles du panier sont dans la même devise.",
      },
      {
        q: "Comment obtenir un remboursement ?",
        a: "Ouvrez une réclamation depuis la page de la commande concernée. Si elle est acceptée, le remboursement est effectué sous 3 à 5 jours ouvrables par Mobile Money ou sur votre carte, selon votre mode de paiement initial.",
      },
      {
        q: "Puis-je payer en plusieurs fois ?",
        a: "Pas encore. Cette option est en cours d'étude pour les commandes supérieures à un certain montant. Nous vous tiendrons informés.",
      },
      {
        q: "Que faire si mon paiement Mobile Money échoue ?",
        a: "Vérifiez votre solde et le numéro saisi. Vous pouvez relancer le paiement depuis la page de la commande tant que le panier n'a pas expiré (généralement 30 minutes). Le support peut aussi vous aider par WhatsApp.",
      },
    ],
  },
  {
    id: "vendeurs",
    title: "Vendeurs",
    icon: Store,
    questions: [
      {
        q: "Comment devenir vendeur sur AStore ?",
        a: "Inscrivez-vous sur la page « Devenir vendeur », renseignez le nom de votre boutique, sa localisation GPS et vos coordonnées. Notre équipe valide votre compte sous 24 à 48 h.",
      },
      {
        q: "Quels sont les frais pour les vendeurs ?",
        a: "AStore prélève une commission de 5 % à 10 % sur chaque vente, selon votre volume. Aucun abonnement mensuel, aucun frais d'inscription.",
      },
      {
        q: "Comment sont gérés les paiements pour les vendeurs ?",
        a: "Les gains sont versés chaque semaine par Mobile Money (M-Pesa, Orange Money ou Airtel Money), après déduction de la commission AStore. Vous pouvez suivre vos revenus dans votre tableau de bord.",
      },
      {
        q: "Puis-je gérer moi-même mes livraisons ?",
        a: "Vous pouvez utiliser nos livreurs partenaires (recommandé) ou livrer vous-même vos clients. Dans les deux cas, la commande doit être marquée « prête » avant la remise au livreur.",
      },
      {
        q: "Comment gérer mon stock ?",
        a: "Depuis votre tableau de bord, chaque produit a un champ « stock ». Le stock est automatiquement décrémenté à chaque commande, et une alerte vous est envoyée quand il passe sous 5 unités.",
      },
    ],
  },
  {
    id: "livreurs",
    title: "Livreurs",
    icon: Users,
    questions: [
      {
        q: "Comment devenir livreur AStore ?",
        a: "Inscrivez-vous sur la page « Devenir livreur », fournissez votre pièce d'identité, un garant et les informations de votre véhicule (moto, vélo, voiture). Notre équipe valide votre dossier sous 24 à 48 h.",
      },
      {
        q: "Quels véhicules sont acceptés ?",
        a: "Vélo, moto/scooter et voiture. Chaque type correspond à une capacité et à une zone de livraison différentes. La moto est le mode le plus courant à Kinshasa.",
      },
      {
        q: "Comment sont calculées mes rémunérations ?",
        a: "Chaque livraison vous rapporte un montant fixe, plus une prime selon la distance parcourue. Vous voyez le montant exact avant d'accepter une livraison.",
      },
      {
        q: "Quand suis-je payé ?",
        a: "Vos gains sont disponibles dès la livraison confirmée. Vous pouvez demander un retrait par Mobile Money quand vous le souhaitez, ou attendre le versement hebdomadaire automatique.",
      },
      {
        q: "Que se passe-t-il si je ne peux pas faire une livraison ?",
        a: "Sur la page de livraison active, cliquez sur « Je ne peux pas faire cette livraison » pour libérer la commande. Elle redevient disponible pour les autres livreurs. Des abandons répétés peuvent entraîner une suspension du compte.",
      },
      {
        q: "Comment fonctionne le code de retrait chez le vendeur ?",
        a: "À la boutique, demandez au vendeur son code de retrait à 4 chiffres et saisissez-le dans l'application. Cela confirme que vous avez bien récupéré le colis, et vous protège en cas de litige.",
      },
    ],
  },
  {
    id: "compte",
    title: "Compte & Sécurité",
    icon: ShieldCheck,
    questions: [
      {
        q: "Comment créer un compte ?",
        a: "Cliquez sur « S'inscrire », choisissez votre rôle (client, vendeur ou livreur), renseignez vos informations et vérifiez votre numéro de téléphone par WhatsApp ou SMS.",
      },
      {
        q: "J'ai oublié mon mot de passe, que faire ?",
        a: "Cliquez sur « Mot de passe oublié » sur la page de connexion. Vous recevrez un lien de réinitialisation par email ou un code par WhatsApp si votre email n'est pas vérifié.",
      },
      {
        q: "Comment modifier mes informations personnelles ?",
        a: "Depuis « Mon compte », vous pouvez changer votre nom, votre email, votre numéro de téléphone et votre mot de passe. Le changement de numéro nécessite une vérification par WhatsApp.",
      },
      {
        q: "Comment supprimer mon compte ?",
        a: "Depuis « Mon compte », section « Supprimer mon compte ». Cette action est refusée si une commande, un retrait ou de l'argent sont encore en cours sur votre compte.",
      },
      {
        q: "Pourquoi dois-je vérifier mon numéro de téléphone ?",
        a: "La vérification WhatsApp est obligatoire pour les vendeurs et livreurs (communication des commandes), et recommandée pour les clients (suivi de livraison, réinitialisation de mot de passe).",
      },
      {
        q: "Mes données sont-elles protégées ?",
        a: "Oui. Nous ne partageons vos données qu'avec le vendeur et le livreur concernés par votre commande. Vous pouvez télécharger l'ensemble de vos données depuis « Mon compte → Mes données ».",
      },
    ],
  },
];

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredCategories = faqCategories
    .map((category) => ({
      ...category,
      questions: category.questions.filter(
        (q) =>
          q.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.a.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    }))
    .filter((category) => category.questions.length > 0);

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
                Questions fréquentes
              </h1>
              <p className="mb-8 text-lg text-muted-foreground">
                Trouvez rapidement des réponses à vos questions sur AStore.
              </p>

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
                className={selectedCategory === null ? "" : "bg-transparent"}
                onClick={() => setSelectedCategory(null)}
              >
                Tout
              </Button>
              {faqCategories.map((category) => (
                <Button
                  key={category.id}
                  variant={selectedCategory === category.id ? "default" : "outline"}
                  className={selectedCategory === category.id ? "" : "bg-transparent"}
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
              <div className="py-12 text-center">
                <HelpCircle className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
                <h3 className="mb-2 text-xl font-semibold text-foreground">Aucun résultat</h3>
                <p className="text-muted-foreground">
                  Aucune question ne correspond à votre recherche. Essayez avec d'autres mots-clés.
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
                            <AccordionTrigger className="text-left">{item.q}</AccordionTrigger>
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
                  Vous n'avez pas trouvé votre réponse ?
                </h2>
                <p className="mb-6 text-muted-foreground">
                  Notre équipe support est disponible pour vous aider. Contactez-nous et nous vous
                  répondrons rapidement.
                </p>
                <div className="flex flex-col justify-center gap-4 sm:flex-row">
                  <Button asChild>
                    <Link href="/contact">Nous contacter</Link>
                  </Button>
                  <Button asChild variant="outline" className="bg-transparent">
                    <a href="tel:+243813761498">+243 813 761 498</a>
                  </Button>
                  <Button asChild variant="outline" className="bg-transparent">
                    <a
                      href="https://wa.me/243813761498"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp
                    </a>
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