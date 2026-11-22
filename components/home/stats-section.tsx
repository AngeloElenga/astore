import { BadgeCheck, Clock, KeyRound, MapPinned, Package, ShieldCheck, Store, Truck, Users } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { formatCount, type PublicInfo } from "@/lib/public-info"

type Item = { icon: LucideIcon; value: string; label: string }

/**
 * Chiffres réels quand l'admin les publie (et qu'ils dépassent le seuil) ;
 * sinon nos garanties, qui sont vraies dès le premier jour.
 */
export function StatsSection({ info }: { info: PublicInfo }) {
  const s = info.stats
  const real: Item[] = s
    ? ([
        s.deliveries !== null && { icon: Truck, value: formatCount(s.deliveries), label: "Commandes livrées" },
        s.vendors !== null && { icon: Store, value: formatCount(s.vendors), label: "Boutiques vérifiées" },
        s.products !== null && { icon: Package, value: formatCount(s.products), label: "Produits en ligne" },
        s.drivers !== null && { icon: Truck, value: formatCount(s.drivers), label: "Livreurs vérifiés" },
        s.clients !== null && { icon: Users, value: formatCount(s.clients), label: "Clients inscrits" },
        s.averageDeliveryMinutes !== null && { icon: Clock, value: `${s.averageDeliveryMinutes} min`, label: "Trajet moyen du livreur" },
      ].filter(Boolean) as Item[]).slice(0, 4)
    : []

  const promises: Item[] = [
    { icon: ShieldCheck, value: "Paiement protégé", label: "Le vendeur est payé après votre réception" },
    { icon: KeyRound, value: "Code de livraison", label: "Vous le donnez seulement colis en main" },
    { icon: MapPinned, value: "Suivi en direct", label: "Votre livreur sur la carte, jusqu'à votre porte" },
    { icon: BadgeCheck, value: "Vendeurs vérifiés", label: "Chaque boutique est contrôlée par notre équipe" },
  ]

  const items = real.length >= 3 ? real : promises
  const isNumbers = items === real

  return (
    <section className="bg-primary/5 py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <item.icon className="h-6 w-6" />
              </div>
              <p className={isNumbers ? "text-3xl font-bold text-foreground" : "text-lg font-bold text-foreground"}>{item.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
