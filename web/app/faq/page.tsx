import type { Metadata } from "next"
import { CtaBand, PageHero, PublicPage, Section } from "@/components/public/blocks"
import { FaqList, type FaqGroup } from "@/components/public/faq-list"
import { getPublicInfo } from "@/lib/server/public-info"
import { both, formatPhone } from "@/lib/public-info"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = {
  title: "Questions fréquentes | AStore",
  description: "Livraison, paiement, remboursement, vendeurs, livreurs : toutes les réponses sur AStore à Kinshasa.",
}

export default async function FaqPage() {
  const { rules: r, company } = await getPublicInfo()
  const operators = r.operators.map((o) => o.label).join(", ")
  const delay = company.validationDelay ?? "quelques jours"
  const contact = [company.whatsapp && `WhatsApp (${formatPhone(company.whatsapp)})`, company.email, "le formulaire de la page Contact"].filter(Boolean).join(", ")

  const groups: FaqGroup[] = [
    {
      id: "commander", title: "Commander",
      items: [
        { q: "Faut-il un compte pour commander ?", a: "Oui : un compte avec votre numéro de téléphone, confirmé par un code. Il permet de suivre vos commandes, d'être prévenu à chaque étape et d'être remboursé si besoin. L'inscription prend une minute." },
        { q: "Puis-je acheter chez plusieurs boutiques en une fois ?", a: "Oui. Vous payez tout en une fois, mais chaque boutique prépare sa commande et a son propre livreur : vous pouvez donc recevoir plusieurs colis, chacun avec ses frais de livraison." },
        { q: "Comment choisir une taille, une couleur ou une contenance ?", a: "Sur la fiche du produit, choisissez la variante : le prix et le stock affichés sont ceux de cette variante. Elle est rappelée dans votre panier et sur votre commande." },
        { q: "Puis-je annuler ma commande ?", a: "Oui, gratuitement, tant que la boutique ne l'a pas acceptée : depuis la page de suivi de la commande. Si vous aviez payé par mobile money, vous êtes remboursé sur le même numéro." },
        ...(r.promoCodes ? [{ q: "Où saisir un code promo ?", a: "Au moment de commander, dans la case « Code promo ». La réduction s'affiche dans le total avant de payer. Certains codes sont réservés à une première commande ou à une boutique." }] : []),
      ],
    },
    {
      id: "paiement", title: "Paiement",
      items: [
        { q: "Quels moyens de paiement acceptez-vous ?", a: `Le mobile money : ${operators}.${r.cashEnabled ? ` Et les espèces à la livraison, jusqu'à ${both(r.cashMaxPerOrder)} par commande${r.cashMinOrders > 0 ? `, après ${r.cashMinOrders} commande(s) déjà reçue(s)` : ""}.` : ""}` },
        { q: "Comment se passe le paiement mobile money ?", a: `Après avoir validé la commande, vous recevez une demande de paiement sur votre téléphone. Vous avez ${r.paymentMinutes} minutes pour la confirmer avec votre code secret. Passé ce délai, la commande est annulée et rien n'est prélevé.` },
        { q: "Mon argent est-il en sécurité ?", a: "Oui. Quand vous payez, l'argent est mis de côté par AStore. La boutique et le livreur ne sont payés qu'après la livraison, quand vous avez donné votre code de livraison." },
        { q: "Puis-je payer en dollars ou en francs congolais ?", a: "Les prix sont affichés dans la devise de la boutique. Si vous payez dans l'autre devise, le montant est converti au taux du jour, affiché avant de payer." },
      ],
    },
    {
      id: "frais", title: "Frais et tarifs",
      items: [
        { q: "Combien coûte la livraison ?", a: `${both(r.deliveryBaseFee)}, plus ${formatMoney(r.deliveryPerKm.USD, "USD")} (ou ${formatMoney(r.deliveryPerKm.CDF, "CDF")}) par kilomètre entre la boutique et votre adresse. Le montant exact s'affiche dans votre panier dès que vous avez choisi l'adresse.` },
        { q: "Qu'est-ce que les frais de service ?", a: `${r.clientFeePercent} % du panier, avec un minimum de ${both(r.clientFeeMinimum)}. Ils financent la protection du paiement, le suivi en direct et le support.` },
        { q: "Jusqu'où livrez-vous ?", a: `Jusqu'à ${r.maxDistanceKm} km de la boutique. Si votre adresse est trop loin, on vous le dit avant de payer : choisissez une boutique plus proche.` },
        { q: "Combien coûte l'inscription pour un vendeur ou un livreur ?", a: `Rien. Le vendeur paie une commission de ${r.vendorCommission} % sur ses ventes livrées. Le livreur garde ${r.driverSharePercent} % des frais de livraison et dépose une caution d'au moins ${both(r.driverDeposit)}, qui reste à lui.` },
      ],
    },
    {
      id: "livraison", title: "Livraison et suivi",
      items: [
        { q: "Comment suivre ma commande ?", a: "Depuis « Mes commandes ». Vous êtes prévenu à chaque étape (acceptée, en préparation, prête, livreur trouvé, en route, arrivé), et vous voyez votre livreur avancer sur la carte avec l'heure d'arrivée prévue." },
        { q: "À quoi sert le code de livraison ?", a: "C'est votre preuve de réception. Donnez-le au livreur seulement quand vous avez le colis en main et que vous l'avez vérifié. Sans ce code, la livraison ne peut pas être validée." },
        { q: "Je n'entends pas les alertes, que faire ?", a: "Les navigateurs coupent le son tant que vous n'avez pas touché la page. Touchez « Activer le son des alertes » quand le bandeau apparaît, et autorisez les notifications. Vous pouvez aussi couper ou remettre le son depuis la cloche des notifications." },
        { q: "Et si je ne suis pas chez moi ?", a: "Appelez le livreur depuis la page de suivi (son numéro y est affiché) pour convenir d'un autre endroit proche, ou faites réceptionner par une personne de confiance à qui vous donnez le code." },
      ],
    },
    {
      id: "probleme", title: "Un problème avec une commande",
      items: [
        r.claimsEnabled
          ? { q: "Mon colis est abîmé, incomplet ou différent", a: `Ouvrez la commande et touchez « Signaler un problème », dans les ${r.claimDays} jours qui suivent la livraison. Décrivez le souci et ajoutez des photos. La boutique donne sa version, puis notre équipe tranche et vous prévient.` }
          : { q: "Mon colis est abîmé, incomplet ou différent", a: `Contactez-nous avec le numéro de commande et des photos : ${contact}. Notre équipe vérifie avec la boutique et vous répond rapidement.` },
        { q: "Comment suis-je remboursé ?", a: "Sur le numéro mobile money qui a servi à payer. Vous recevez une notification quand le remboursement est envoyé. Une commande payée en espèces et annulée ne vous coûte rien." },
        { q: "La boutique a refusé ma commande", a: "Cela arrive quand un produit n'est plus disponible. La commande est annulée, le stock est remis à jour et, si vous aviez payé, vous êtes remboursé automatiquement." },
        { q: "Comment noter une boutique ou un livreur ?", a: `Après la livraison, vous avez ${r.reviewDays} jours pour donner une note et un avis depuis votre commande.` },
      ],
    },
    {
      id: "vendeurs", title: "Vendeurs",
      items: [
        { q: "Comment ouvrir ma boutique ?", a: `Créez un compte vendeur, présentez votre boutique (nom, adresse et position sur la carte), puis ajoutez vos produits. Notre équipe valide la boutique sous ${delay}.` },
        { q: "Quand suis-je payé ?", a: `Dès que le client a reçu sa commande, votre part (le montant des articles moins ${r.vendorCommission} % de commission) est créditée sur votre portefeuille. Elle peut être retirée ${r.payoutHoldHours} h plus tard sur votre mobile money, à partir de ${both(r.payoutMinimum)}.` },
        { q: "Dois-je livrer moi-même ?", a: "Non. Quand la commande est prête, un livreur proche vient la chercher. Vous la lui remettez en lui donnant le code de remise affiché sur la commande." },
      ],
    },
    {
      id: "livreurs", title: "Livreurs",
      items: [
        { q: "Quelles sont les conditions pour devenir livreur ?", a: `Un véhicule (${r.vehicles.map((v) => v.label.toLowerCase()).join(", ")}), un smartphone, une pièce d'identité, un garant joignable, un numéro mobile money et une caution d'au moins ${both(r.driverDeposit)}. Notre équipe valide le dossier sous ${delay}.` },
        { q: "Combien je gagne par course ?", a: `${r.driverSharePercent} % des frais de livraison de la course, affichés avant d'accepter. Vos gains sont crédités à chaque livraison et retirables sur votre mobile money.` },
        ...(r.cashEnabled ? [{ q: "Comment fonctionnent les commandes en espèces ?", a: `Vous encaissez le client, puis vous reversez l'argent à AStore. Vous pouvez détenir au plus ${both(r.driverCashCap)} d'espèces non reversées : au-delà, reversez-les pour recevoir de nouvelles courses en espèces.` }] : []),
        { q: "Pourquoi certaines courses sont verrouillées ?", a: `Les commandes de plus de ${both(r.driverHighValue)} sont réservées aux livreurs confirmés (${r.driverTrustedAfter} livraisons réussies). Une course en espèces peut aussi être verrouillée si vous avez trop d'espèces à reverser. La raison est toujours affichée.` },
      ],
    },
    {
      id: "compte", title: "Compte et sécurité",
      items: [
        { q: "Je n'ai pas reçu mon code de confirmation", a: "Le code arrive par WhatsApp, ou par SMS si WhatsApp n'est pas disponible. Vérifiez le numéro saisi (format 243…), patientez une minute, puis redemandez un code." },
        { q: "Puis-je me connecter avec Google ou Apple ?", a: "Oui, quand le bouton est affiché sur la page de connexion. Votre numéro de téléphone vous sera demandé une fois pour terminer l'inscription." },
        { q: "Mes données sont-elles partagées ?", a: "Seulement ce qui est nécessaire à la livraison : le livreur voit votre nom, votre téléphone et votre adresse pendant la course ; la boutique voit votre nom et votre quartier, pas votre adresse exacte. Tout est expliqué dans la politique de confidentialité." },
      ],
    },
  ]

  return (
    <PublicPage>
      <PageHero
        eyebrow="Aide"
        title="Questions fréquentes"
        intro="Les réponses aux questions qu'on nous pose le plus. Les montants et délais affichés sont ceux qui s'appliquent aujourd'hui."
      />
      <Section title="Toutes les réponses">
        <FaqList groups={groups} />
      </Section>
      <CtaBand
        title="Vous n'avez pas trouvé votre réponse ?"
        text={`Écrivez-nous : ${contact}.`}
        actions={[{ label: "Nous contacter", href: "/contact" }]}
      />
    </PublicPage>
  )
}
