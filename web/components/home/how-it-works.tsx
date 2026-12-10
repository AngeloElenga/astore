import { Search, ShoppingCart, MapPin, Package, CheckCircle2 } from "lucide-react"

export function HowItWorks() {
  const steps = [
    {
      icon: Search,
      step: "01",
      title: "Parcourez les produits",
      description:
        "Explorez notre catalogue de milliers de produits proposés par des vendeurs locaux vérifiés à Kinshasa.",
    },
    {
      icon: ShoppingCart,
      step: "02",
      title: "Ajoutez au panier",
      description:
        "Sélectionnez vos articles et ajoutez-les à votre panier en un clic. Vous pouvez commander chez plusieurs vendeurs à la fois.",
    },
    {
      icon: MapPin,
      step: "03",
      title: "Suivez en temps réel",
      description:
        "Une fois la commande acceptée, suivez la position de votre livreur sur la carte, jusqu'à votre porte.",
    },
    {
      icon: Package,
      step: "04",
      title: "Recevez et confirmez",
      description:
        "Recevez votre colis, vérifiez-le, puis confirmez la livraison avec le code à 4 chiffres pour finaliser la commande.",
    },
  ]

  return (
    <section className="bg-background py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
            Comment ça marche ?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Commandez en quelques clics et suivez votre livraison en temps réel
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((item, index) => (
            <div key={item.step} className="relative">
              {/* Ligne de connexion entre les étapes (desktop uniquement) */}
              {index < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className="absolute left-[calc(50%+3rem)] top-12 hidden h-0.5 w-[calc(100%-6rem)] bg-border lg:block"
                />
              )}

              <div className="relative flex flex-col items-center text-center">
                {/* Icône + numéro */}
                <div className="relative mb-6">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10">
                    <item.icon className="h-10 w-10 text-primary" aria-hidden="true" />
                  </div>
                  <div className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {item.step}
                  </div>
                </div>

                {/* Contenu */}
                <h3 className="mb-2 text-xl font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="text-muted-foreground">{item.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Ligne de rappel : code de livraison */}
        <div className="mx-auto mt-12 flex max-w-2xl items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-foreground">
            <strong>Astuce :</strong> ne donnez le code de livraison au livreur
            qu'après avoir reçu et vérifié votre colis. Il protège votre commande
            jusqu'à la remise.
          </p>
        </div>
      </div>
    </section>
  )
}