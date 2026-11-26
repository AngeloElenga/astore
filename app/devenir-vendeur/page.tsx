import type { Metadata } from "next"
import {
  BadgeCheck, BarChart3, Bell, ClipboardCheck, ImagePlus, KeyRound, Mail, Megaphone, PackagePlus, Palette,
  ShieldCheck, Smartphone, Store, Tags, Truck, UserPlus, Wallet,
} from "lucide-react"
import { CtaBand, FactTable, Features, PageHero, PublicPage, Section, Steps, type Step } from "@/components/public/blocks"
import { getPublicInfo } from "@/lib/server/public-info"
import { laravelUrl } from "@/lib/server/laravel"
import { PlansTable } from "@/components/public/plans-table"
import type { SubscriptionPlan } from "@/lib/api-types"

/** Formules d'abonnement publiées (vide si les abonnements sont éteints). */
async function getPlans(): Promise<SubscriptionPlan[]> {
  try {
    const r = await fetch(laravelUrl("/subscription-plans"), { headers: { Accept: "application/json" }, next: { revalidate: 300 } })
    if (!r.ok) return []
    const body = (await r.json()) as { enabled: boolean; data: SubscriptionPlan[] }
    return body.enabled && Array.isArray(body.data) ? body.data : []
  } catch {
    return []
  }
}
import { both } from "@/lib/public-info"

export const metadata: Metadata = {
  title: "Vendre sur AStore | Ouvrez votre boutique en ligne à Kinshasa",
  description: "Ouvrez gratuitement votre boutique en ligne, recevez des commandes et laissez nos livreurs livrer vos clients. Payé après chaque livraison.",
}

export default async function BecomeVendorPage() {
  const [{ rules: r, company }, plans] = await Promise.all([getPublicInfo(), getPlans()])
  const free = plans.find((p) => p.code === "free")
  const commission = free ? free.commissionPercent : r.vendorCommission
  const delay = company.validationDelay ?? "quelques jours"

  const steps: Step[] = [
    { icon: UserPlus, title: "Créez votre compte vendeur", text: "Avec votre numéro de téléphone (code de confirmation par WhatsApp ou SMS). L'inscription est gratuite." },
    { icon: Store, title: "Présentez votre boutique", text: "Nom, description, adresse et position exacte sur la carte : c'est là que les livreurs viendront chercher les colis." },
    { icon: ClipboardCheck, title: "Validation par notre équipe", text: `Nous vérifions chaque boutique sous ${delay}. Vous êtes prévenu dès que c'est fait.` },
    { icon: PackagePlus, title: "Ajoutez vos produits", text: "Photos, prix, stock, caractéristiques (marque, matière, année…) et variantes (taille, couleur, contenance) avec leur propre prix et stock." },
    { icon: Bell, title: "Recevez les commandes", text: "Une alerte sonore et une notification à chaque commande, avec les articles, le montant et le quartier du client. Vous acceptez, préparez, puis indiquez « prête »." },
    { icon: KeyRound, title: "Remettez au livreur", text: "Un livreur proche prend la course. Vous lui remettez le colis en lui donnant le code de remise : sans ce code, il ne peut pas partir avec." },
    { icon: Wallet, title: "Soyez payé", text: `Dès la livraison confirmée par le client, votre part est créditée sur votre portefeuille. Vous la retirez sur votre mobile money, à partir de ${both(r.payoutMinimum)}.` },
  ]

  return (
    <PublicPage>
      <PageHero
        eyebrow="Pour les commerçants"
        title="Vendez en ligne, sans vous occuper de la livraison"
        intro={<>Ouvrez votre boutique sur {company.name} gratuitement. Vos clients commandent depuis leur téléphone, un livreur vérifié vient chercher le colis, et vous êtes payé après chaque livraison. {plans.length > 0
          ? <> Commencez gratuitement (commission de <strong className="text-foreground">{commission} %</strong>), puis choisissez une formule pour payer moins de commission et débloquer plus d&apos;outils.</>
          : <> Vous ne payez qu&apos;une commission de <strong className="text-foreground">{r.vendorCommission} %</strong> sur ce que vous vendez.</>}</>}
        actions={[{ label: "Ouvrir ma boutique", href: "/inscription?role=vendeur" }, { label: "Poser une question", href: "/contact", variant: "outline" }]}
      />

      <Section title="Ouvrir sa boutique, étape par étape">
        <Steps steps={steps} />
      </Section>

      {plans.length > 0 && (
        <Section id="formules" title="Nos formules" intro="Sans engagement : à la semaine, au mois ou à l'année, payées avec votre portefeuille AStore ou par mobile money. Sans renouvellement, vous revenez simplement à la formule Gratuit.">
          <PlansTable plans={plans} />
        </Section>
      )}

      <Section id="frais" title="Combien ça coûte ?" intro={plans.length > 0 ? "Aucun frais d'inscription. La formule Gratuit ne coûte qu'une commission sur vos ventes." : "Aucun abonnement, aucun frais d'inscription. Vous ne payez que lorsque vous vendez."} muted>
        <FactTable rows={[
          { label: "Inscription et boutique", value: "Gratuites" },
          { label: "Commission", value: plans.length > 0
            ? `De ${Math.min(...plans.map((p) => p.commissionPercent))} à ${Math.max(...plans.map((p) => p.commissionPercent))} % selon la formule`
            : `${r.vendorCommission} % du montant des articles`, note: "Prélevée seulement sur les commandes livrées. Une commande annulée ne vous coûte rien." },
          { label: "Livraison", value: "Payée par le client", note: "Vous n'avez ni livreur à payer ni course à organiser." },
          { label: "Retrait de vos gains", value: `À partir de ${both(r.payoutMinimum)}`, note: `Sur votre mobile money (${r.operators.map((o) => o.label).join(", ")}). L'argent d'une vente est disponible ${r.payoutHoldHours} h après la livraison.` },
          { label: "Paiement en espèces", value: r.cashEnabled ? "Encaissé par le livreur" : "Non proposé pour le moment", note: r.cashEnabled ? "Le livreur encaisse et reverse à AStore : votre part arrive sur votre portefeuille comme pour le mobile money." : undefined },
        ]} />
      </Section>

      <Section title="Tout ce que vous avez pour bien vendre">
        <Features items={[
          { icon: Palette, title: "Une vraie vitrine", text: "Logo, bannières qui défilent, slogan, horaires d'ouverture, WhatsApp et réseaux sociaux, sur votre page publique à partager." },
          { icon: Tags, title: "Promotions", text: `Prix barrés avec dates de début et de fin${r.promoCodes ? ", et codes promo pour vos clients fidèles" : ""}.` },
          { icon: Smartphone, title: "Partage WhatsApp", text: "Chaque produit a sa fiche à partager sur WhatsApp, avec photo et prix, pour vendre à vos contacts." },
          { icon: BarChart3, title: "Statistiques", text: "Ventes, produits les plus vendus et commandes en cours, sur votre tableau de bord." },
          { icon: Mail, title: "Rapport par email", text: "Un rapport régulier de vos ventes, directement dans votre boîte mail." },
          { icon: Bell, title: "Alertes de stock", text: "Prévenu quand un produit est presque épuisé. Les clients en attente sont prévenus quand il revient." },
        ]} />
      </Section>

      <Section title="Vous êtes protégé aussi" muted>
        <Features columns={3} items={[
          { icon: ShieldCheck, title: "Paiement garanti", text: "Le client paie avant la livraison (ou au livreur, en espèces). Vous ne courez pas après votre argent." },
          { icon: KeyRound, title: "Remise tracée", text: "Le code de remise prouve que le colis a été confié au bon livreur, à telle heure." },
          { icon: BadgeCheck, title: "Livreurs vérifiés", text: "Pièce d'identité, garant et caution pour chaque livreur, et une note après chaque course." },
        ]} />
      </Section>

      <Section title="Ce qu'il vous faut">
        <Features columns={4} items={[
          { icon: Smartphone, title: "Un téléphone", text: "Avec WhatsApp de préférence, pour recevoir les codes et les alertes." },
          { icon: Store, title: "Une adresse de retrait", text: "Votre boutique, votre dépôt ou votre maison, où le livreur viendra chercher." },
          { icon: ImagePlus, title: "De bonnes photos", text: "Prises de jour, sur fond clair. Elles font vendre plus que tout le reste." },
          { icon: Truck, title: "Des produits en stock", text: "Indiquez le vrai stock : une commande refusée faute de stock déçoit le client." },
        ]} />
      </Section>

      <CtaBand
        title="Votre boutique peut être en ligne aujourd'hui"
        text={`Inscrivez-vous, présentez votre boutique, et notre équipe la valide sous ${delay}.`}
        actions={[{ label: "Ouvrir ma boutique", href: "/inscription?role=vendeur" }, { label: "Nous contacter", href: "/contact", variant: "outline" }]}
      />
    </PublicPage>
  )
}
