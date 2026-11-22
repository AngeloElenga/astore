import type { Metadata } from "next"
import {
  BadgeCheck, Banknote, Bell, Bike, ClipboardCheck, Clock, FileText, IdCard, KeyRound, MapPinned, Navigation,
  ShieldCheck, Smartphone, Star, UserPlus, Users, Wallet,
} from "lucide-react"
import { CtaBand, FactTable, Features, PageHero, PublicPage, Section, Steps, type Step } from "@/components/public/blocks"
import { getPublicInfo } from "@/lib/server/public-info"
import { both } from "@/lib/public-info"

export const metadata: Metadata = {
  title: "Devenir livreur AStore | Gagnez de l'argent à Kinshasa",
  description: "Livreur indépendant à moto, à vélo ou en voiture : choisissez vos courses près de vous et gardez l'essentiel des frais de livraison.",
}

export default async function BecomeDriverPage() {
  const { rules: r, company } = await getPublicInfo()
  const delay = company.validationDelay ?? "quelques jours"
  const vehicles = r.vehicles.map((v) => v.label.toLowerCase()).join(", ")

  const steps: Step[] = [
    { icon: UserPlus, title: "Créez votre compte livreur", text: "Avec votre numéro de téléphone, confirmé par un code WhatsApp ou SMS." },
    { icon: FileText, title: "Envoyez votre dossier", text: "Votre véhicule (et sa plaque), une pièce d'identité (carte d'électeur, passeport ou permis), un garant joignable et votre numéro mobile money pour être payé." },
    { icon: Banknote, title: "Déposez votre caution", text: `Une caution d'au moins ${both(r.driverDeposit)} est demandée avant la validation. Elle protège les clients et les vendeurs, et reste à vous.` },
    { icon: ClipboardCheck, title: "Validation par notre équipe", text: `Nous vérifions votre dossier sous ${delay}. Vous êtes prévenu dès que vous pouvez travailler.` },
    { icon: Navigation, title: "Passez en mode disponible", text: "Activez votre position : vous voyez les commandes prêtes autour de vous, avec la distance, le quartier de livraison et ce que vous gagnez." },
    { icon: Bell, title: "Acceptez une course", text: "Une alerte sonore vous prévient d'une nouvelle course proche. Le premier qui accepte la prend. Vous pouvez mener jusqu'à 3 livraisons en même temps." },
    { icon: KeyRound, title: "Récupérez, livrez, validez", text: "Le vendeur vous donne le code de remise, la carte vous guide jusqu'au client, et le client vous donne son code à la réception : la course est terminée." },
    { icon: Wallet, title: "Encaissez vos gains", text: `Votre part est créditée sur votre portefeuille à chaque livraison. Vous la retirez sur votre mobile money, à partir de ${both(r.payoutMinimum)}.` },
  ]

  return (
    <PublicPage>
      <PageHero
        eyebrow="Pour les livreurs"
        title="Livrez quand vous voulez, gagnez à chaque course"
        intro={<>Devenez livreur indépendant {company.name} ({vehicles}). Vous choisissez vos courses près de vous et vous gardez <strong className="text-foreground">{r.driverSharePercent} % des frais de livraison</strong>. Pas d&apos;horaires imposés : vous travaillez quand vous êtes disponible.</>}
        actions={[{ label: "Devenir livreur", href: "/inscription?role=livreur" }, { label: "Poser une question", href: "/contact", variant: "outline" }]}
      />

      <Section title="Commencer, étape par étape">
        <Steps steps={steps} />
      </Section>

      <Section id="gains" title="Combien je gagne ?" intro="Chaque course est payée selon sa distance. Le montant que vous touchez est affiché avant d'accepter." muted>
        <FactTable rows={[
          { label: "Frais de livraison payés par le client", value: `${both(r.deliveryBaseFee)} + ${both(r.deliveryPerKm)} par km` },
          { label: "Votre part", value: `${r.driverSharePercent} % des frais de livraison`, note: `${company.name} garde ${Math.round((100 - r.driverSharePercent) * 100) / 100} % pour la plateforme, le suivi et le support.` },
          { label: "Retrait", value: `À partir de ${both(r.payoutMinimum)}`, note: `Sur votre mobile money. Les gains d'une course sont disponibles ${r.payoutHoldHours} h après la livraison.` },
          ...(r.cashEnabled ? [{ label: "Commandes payées en espèces", value: `Vous encaissez, puis vous reversez`, note: `Vous pouvez détenir au plus ${both(r.driverCashCap)} d'espèces non reversées. Au-delà, reversez-les pour recevoir de nouvelles courses en espèces.` }] : []),
          { label: "Grosses commandes", value: `À partir de ${both(r.driverHighValue)}`, note: `Réservées aux livreurs confirmés, après ${r.driverTrustedAfter} livraisons réussies.` },
        ]} />
      </Section>

      <Section title="Ce qu'il vous faut">
        <Features columns={4} items={[
          { icon: Bike, title: "Un véhicule", text: `${r.vehicles.map((v) => v.label).join(", ")}. Plaque obligatoire pour les engins motorisés.` },
          { icon: Smartphone, title: "Un smartphone", text: "Avec internet et la localisation activée : la carte vous guide et le client vous suit." },
          { icon: IdCard, title: "Une pièce d'identité", text: "Carte d'électeur, passeport ou permis de conduire, avec une photo lisible." },
          { icon: Users, title: "Un garant", text: "Une personne de confiance, joignable par téléphone, autre que vous." },
        ]} />
      </Section>

      <Section title="Pourquoi rouler avec nous" muted>
        <Features items={[
          { icon: Clock, title: "Libre de vos horaires", text: "Disponible ou non : un bouton suffit. Aucun minimum de courses." },
          { icon: MapPinned, title: "Des courses près de vous", text: "Seules les commandes proches vous sont proposées, avec l'itinéraire sur la carte." },
          { icon: ShieldCheck, title: "Des codes qui vous protègent", text: "Le code de remise et le code du client prouvent que vous avez bien récupéré puis livré le colis." },
          { icon: Star, title: "Une réputation qui compte", text: "Les clients vous notent. Une bonne note et des livraisons réussies vous ouvrent les grosses commandes." },
          { icon: BadgeCheck, title: "Un statut confirmé", text: `Après ${r.driverTrustedAfter} livraisons réussies, vous devenez livreur confirmé.` },
          { icon: Wallet, title: "Un suivi de votre argent", text: "Gains, espèces à reverser et retraits : tout est dans votre espace, en clair." },
        ]} />
      </Section>

      <CtaBand
        title="Prêt à prendre la route ?"
        text={`Inscrivez-vous et envoyez votre dossier : notre équipe vous répond sous ${delay}.`}
        actions={[{ label: "Devenir livreur", href: "/inscription?role=livreur" }, { label: "Nous contacter", href: "/contact", variant: "outline" }]}
      />
    </PublicPage>
  )
}
