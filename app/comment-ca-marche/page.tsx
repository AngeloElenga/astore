import type { Metadata } from "next"
import Link from "next/link"
import {
  BadgeCheck, Bell, Bike, CreditCard, KeyRound, MapPin, MapPinned, MessageSquareWarning, PackageCheck,
  Search, ShieldCheck, ShoppingCart, Star, Store, Wallet,
} from "lucide-react"
import { CtaBand, FactTable, Features, PageHero, PublicPage, Section, Steps, type Step } from "@/components/public/blocks"
import { getPublicInfo } from "@/lib/server/public-info"
import { both } from "@/lib/public-info"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = {
  title: "Comment ça marche | AStore",
  description: "Commander, payer, suivre son livreur et recevoir son colis à Kinshasa : tout le parcours AStore, étape par étape.",
}

export default async function HowItWorksPage() {
  const { rules: r, company } = await getPublicInfo()
  const operators = r.operators.map((o) => o.label).join(", ")

  const clientSteps: Step[] = [
    { icon: Search, title: "Trouvez votre produit", text: "Cherchez par nom ou par catégorie, voyez les boutiques proches de chez vous, comparez les prix, les variantes (taille, couleur, contenance) et les avis des autres clients." },
    { icon: ShoppingCart, title: "Remplissez votre panier", text: "Vous pouvez acheter chez plusieurs boutiques à la fois. Chaque boutique prépare sa propre commande et a son propre livreur : les frais de livraison sont calculés pour chacune." },
    { icon: MapPin, title: "Placez votre adresse", text: "Indiquez votre adresse et posez l'épingle sur la carte : le livreur arrive à la bonne porte, et les frais sont calculés sur la vraie distance." },
    {
      icon: CreditCard, title: "Payez",
      text: <>Par mobile money ({operators}) : vous avez {r.paymentMinutes} minutes pour valider sur votre téléphone.{r.cashEnabled && <> Ou en espèces à la livraison, jusqu&apos;à {both(r.cashMaxPerOrder)} par commande{r.cashMinOrders > 0 ? `, après ${r.cashMinOrders} commande(s) déjà reçue(s)` : ""}.</>}</>,
    },
    { icon: Bell, title: "Suivez chaque étape", text: "Vous êtes prévenu à chaque étape : commande acceptée, en préparation, prête, livreur trouvé, colis récupéré, livreur arrivé. Avec son nom, son téléphone et l'heure d'arrivée prévue." },
    { icon: MapPinned, title: "Voyez votre livreur en direct", text: "Sur la carte : la boutique, votre adresse et votre livreur qui avance. Vous savez quand sortir, sans appeler personne." },
    { icon: KeyRound, title: "Donnez votre code à la réception", text: "Vérifiez le colis, puis donnez votre code de livraison au livreur. Sans ce code, la livraison ne peut pas être validée : personne ne peut prétendre vous avoir livré." },
    { icon: Star, title: "Donnez votre avis", text: `Vous avez ${r.reviewDays} jours pour noter la boutique et le livreur. Les notes sont publiques et aident tout le monde à choisir.` },
  ]

  const protections = [
    { icon: ShieldCheck, title: "Votre argent est protégé", text: "Quand vous payez par mobile money, l'argent est mis de côté par AStore. Le vendeur ne le reçoit qu'après la livraison, quand vous avez donné votre code." },
    { icon: BadgeCheck, title: "Boutiques et livreurs vérifiés", text: "Chaque vendeur et chaque livreur est contrôlé par notre équipe avant de pouvoir travailler. Les livreurs laissent une caution et un garant." },
    { icon: PackageCheck, title: "Remise contrôlée", text: `Le vendeur remet le colis au livreur avec un code de remise, puis vous le recevez avec votre code de livraison.${r.proofPhoto ? " Le livreur prend aussi une photo de la remise." : ""}` },
    ...(r.claimsEnabled
      ? [{ icon: MessageSquareWarning, title: "Un problème ? Signalez-le", text: `Colis abîmé, article manquant ou différent : vous avez ${r.claimDays} jours après la livraison pour le signaler depuis votre commande, photos à l'appui. Notre équipe tranche.` }]
      : [{ icon: MessageSquareWarning, title: "Un problème ? Écrivez-nous", text: "Colis abîmé, article manquant ou différent : contactez-nous depuis la page Contact ou par WhatsApp, avec le numéro de commande." }]),
  ]

  return (
    <PublicPage>
      <PageHero
        eyebrow="Le parcours, étape par étape"
        title={`Comment fonctionne ${company.name} ?`}
        intro="Vous commandez chez les commerçants de Kinshasa, un livreur vérifié récupère votre colis et vous l'apporte. Vous suivez tout en direct, et votre argent reste protégé jusqu'à ce que vous ayez votre colis en main."
        actions={[{ label: "Voir les produits", href: "/produits" }, { label: "Questions fréquentes", href: "/faq", variant: "outline" }]}
      />

      <Section title="Pour commander" intro="Huit étapes, de la recherche à la réception.">
        <Steps steps={clientSteps} />
      </Section>

      <Section id="frais" title="Ce que vous payez" intro="Pas de frais cachés : tout est affiché dans votre panier avant de payer." muted>
        <FactTable rows={[
          { label: "Prix des articles", value: "Le prix affiché par la boutique", note: "Les promotions et codes promo sont déduits directement." },
          { label: "Livraison", value: `${both(r.deliveryBaseFee)} + ${formatMoney(r.deliveryPerKm.USD, "USD")} (${formatMoney(r.deliveryPerKm.CDF, "CDF")}) par km`, note: `Calculée sur la distance entre la boutique et votre adresse, jusqu'à ${r.maxDistanceKm} km. Une livraison par boutique.` },
          { label: "Frais de service", value: `${r.clientFeePercent} % du panier`, note: `Minimum ${both(r.clientFeeMinimum)}. Ils financent la protection du paiement, le suivi et le support.` },
          { label: "Annulation", value: "Gratuite tant que le vendeur n'a pas accepté", note: "Si vous aviez payé par mobile money, vous êtes remboursé sur le même numéro." },
        ]} />
      </Section>

      <Section title="Ce qui vous protège">
        <Features items={protections} columns={2} />
      </Section>

      <Section title="Et de l'autre côté ?" intro="Deux autres métiers rendent la livraison possible." muted>
        <Features columns={2} items={[
          { icon: Store, title: "Les vendeurs", text: <>Ils ouvrent leur boutique gratuitement, préparent les commandes et sont payés après la livraison, moins {r.vendorCommission} % de commission. <Link href="/devenir-vendeur" className="font-medium text-primary hover:underline">Devenir vendeur →</Link></> },
          { icon: Bike, title: "Les livreurs", text: <>Indépendants, ils choisissent les courses proches d&apos;eux et gardent {r.driverSharePercent} % des frais de livraison. <Link href="/devenir-livreur" className="font-medium text-primary hover:underline">Devenir livreur →</Link></> },
          { icon: Wallet, title: "L'argent, en clair", text: "Client → AStore (mis de côté) → livraison confirmée → la boutique et le livreur sont crédités sur leur portefeuille, puis retirent sur leur mobile money." },
          { icon: Bell, title: "Tout le monde est prévenu", text: "Chaque étape envoie une notification, avec un son, au client, à la boutique et au livreur concernés." },
        ]} />
      </Section>

      <CtaBand
        title="Prêt à commander ?"
        text="Créez votre compte en une minute avec votre numéro de téléphone."
        actions={[{ label: "Créer mon compte", href: "/inscription" }, { label: "Parcourir les produits", href: "/produits", variant: "outline" }]}
      />
    </PublicPage>
  )
}
