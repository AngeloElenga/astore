import type { Metadata } from "next"
import { Bike, Eye, HandCoins, Heart, MapPinned, ShieldCheck, Store, Target, Truck, Users } from "lucide-react"
import { CtaBand, Features, PageHero, PublicPage, Section } from "@/components/public/blocks"
import { getPublicInfo } from "@/lib/server/public-info"
import { formatCount } from "@/lib/public-info"

export const metadata: Metadata = {
  title: "À propos | AStore",
  description: "AStore relie les commerçants de Kinshasa à leurs clients, avec des livreurs vérifiés et un paiement protégé jusqu'à la livraison.",
}

export default async function AboutPage() {
  const { company, stats, rules: r } = await getPublicInfo()
  const paragraphs = (company.about ?? "").split(/\n+/).map((p) => p.trim()).filter(Boolean)

  const figures = stats
    ? ([
        stats.deliveries !== null && { label: "Commandes livrées", value: formatCount(stats.deliveries), icon: Truck },
        stats.vendors !== null && { label: "Boutiques vérifiées", value: formatCount(stats.vendors), icon: Store },
        stats.drivers !== null && { label: "Livreurs vérifiés", value: formatCount(stats.drivers), icon: Bike },
        stats.clients !== null && { label: "Clients inscrits", value: formatCount(stats.clients), icon: Users },
      ].filter(Boolean) as { label: string; value: string; icon: typeof Truck }[])
    : []

  return (
    <PublicPage>
      <PageHero
        eyebrow={`Qui est ${company.name} ?`}
        title="Le commerce de quartier, livré à domicile"
        intro={paragraphs.length > 0
          ? <div className="space-y-4">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
          : company.tagline}
        actions={[{ label: "Découvrir les produits", href: "/produits" }, { label: "Nous contacter", href: "/contact", variant: "outline" }]}
      />

      {figures.length >= 2 && (
        <section className="border-y bg-muted/30 py-10">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
            {figures.map((f) => (
              <div key={f.label} className="text-center">
                <f.icon className="mx-auto mb-2 h-6 w-6 text-primary" />
                <p className="text-3xl font-bold text-foreground">{f.value}</p>
                <p className="text-sm text-muted-foreground">{f.label}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Section title="Notre mission et notre ambition">
        <Features columns={2} items={[
          { icon: Target, title: "Notre mission", text: "Permettre à chaque commerçant de Kinshasa de vendre en ligne sans investir dans un site, des livreurs ou un système de paiement, et à chaque client de commander en confiance depuis son téléphone." },
          { icon: Eye, title: "Notre ambition", text: "Devenir le réflexe des Kinois pour acheter local : des boutiques de quartier visibles par toute la ville, des livreurs qui vivent dignement de leur travail, et un argent qui circule en sécurité." },
        ]} />
      </Section>

      <Section title="Nos engagements" intro="Ils sont inscrits dans le fonctionnement même de la plateforme, pas seulement sur cette page." muted>
        <Features items={[
          { icon: ShieldCheck, title: "Un paiement protégé", text: "L'argent du client est mis de côté jusqu'à la livraison. Le vendeur et le livreur sont payés quand le client a reçu son colis et donné son code." },
          { icon: Users, title: "Des personnes vérifiées", text: "Chaque boutique et chaque livreur est contrôlé par notre équipe avant de travailler. Les notes des clients restent visibles." },
          { icon: MapPinned, title: "La transparence", text: "Le client voit son livreur sur la carte et reçoit une notification à chaque étape. Les frais sont affichés avant de payer." },
          { icon: HandCoins, title: "Des frais justes", text: `Une commission de ${r.vendorCommission} % pour les vendeurs, ${r.driverSharePercent} % des frais de livraison pour les livreurs, et des frais de service de ${r.clientFeePercent} % pour le client.` },
          { icon: Heart, title: "Le commerce local d'abord", text: "Nous mettons en avant les boutiques proches de chez vous : moins de route, des livraisons plus rapides, et l'argent qui reste dans le quartier." },
          { icon: Truck, title: "Un vrai support", text: `Une question, un souci avec une commande ? ${company.hours ? `Notre équipe répond ${company.hours.charAt(0).toLowerCase()}${company.hours.slice(1)}.` : "Notre équipe vous répond rapidement."}` },
        ]} />
      </Section>

      {stats && stats.districts.length > 0 && (
        <Section title="Où nous livrons déjà" intro="Les quartiers où nos livreurs ont déjà déposé des colis. Vous n'y êtes pas ? Placez votre adresse au moment de commander : nous livrons partout dans le rayon des boutiques.">
          <ul className="flex flex-wrap gap-2">
            {stats.districts.map((d) => <li key={d} className="rounded-full border bg-card px-4 py-1.5 text-sm text-foreground">{d}</li>)}
          </ul>
        </Section>
      )}

      <CtaBand
        title="Rejoignez l'aventure"
        text="Client, commerçant ou livreur : il y a une place pour vous."
        actions={[{ label: "Créer un compte", href: "/inscription" }, { label: "Devenir vendeur", href: "/devenir-vendeur", variant: "outline" }, { label: "Devenir livreur", href: "/devenir-livreur", variant: "outline" }]}
      />
    </PublicPage>
  )
}
