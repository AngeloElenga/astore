import { Search, ShoppingCart, MapPin, Package } from "lucide-react"

export function HowItWorks() {
  const steps = [
    {
      icon: Search,
      step: "01",
      title: "Parcourez les produits",
      description: "Explorez notre catalogue de milliers de produits de vendeurs locaux verifies.",
    },
    {
      icon: ShoppingCart,
      step: "02",
      title: "Ajoutez au panier",
      description: "Selectionnez vos articles et ajoutez-les a votre panier en un clic.",
    },
    {
      icon: MapPin,
      step: "03",
      title: "Suivez en temps reel",
      description: "Une fois commandee, suivez la position de votre livreur sur la carte GPS.",
    },
    {
      icon: Package,
      step: "04",
      title: "Recevez et confirmez",
      description: "Recevez votre commande et confirmez la livraison pour la finaliser.",
    },
  ]

  return (
    <section className="py-20 bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
            Comment ca marche ?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Commandez en quelques clics et suivez votre livraison en temps reel
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((item, index) => (
            <div key={item.step} className="relative">
              {/* Connector Line */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-12 left-[calc(50%+2rem)] w-[calc(100%-4rem)] h-0.5 bg-border" />
              )}
              
              <div className="relative flex flex-col items-center text-center">
                {/* Icon */}
                <div className="relative mb-6">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10">
                    <item.icon className="h-10 w-10 text-primary" />
                  </div>
                  <div className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                    {item.step}
                  </div>
                </div>

                {/* Content */}
                <h3 className="text-xl font-semibold text-foreground mb-2">
                  {item.title}
                </h3>
                <p className="text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
