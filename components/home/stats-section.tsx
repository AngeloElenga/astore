import { Users, Store, Package, Truck } from "lucide-react"

export function StatsSection() {
  const stats = [
    {
      icon: Users,
      value: "10,000+",
      label: "Clients satisfaits",
    },
    {
      icon: Store,
      value: "500+",
      label: "Vendeurs partenaires",
    },
    {
      icon: Package,
      value: "50,000+",
      label: "Produits disponibles",
    },
    {
      icon: Truck,
      value: "200+",
      label: "Livreurs actifs",
    },
  ]

  return (
    <section className="py-12 bg-primary/5">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <stat.icon className="h-6 w-6" />
              </div>
              <p className="text-3xl font-bold text-foreground">{stat.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
