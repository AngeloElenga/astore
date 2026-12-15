import { WifiOff } from "lucide-react"
import { BrandLogo } from "@/components/brand/brand-logo"

export const metadata = { title: "Hors connexion | AStore" }

/** Affichée par l'application installée quand il n'y a pas de connexion. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <BrandLogo variant="horizontal" size={30} className="mb-8" />
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary">
        <WifiOff className="h-10 w-10" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">Pas de connexion</h1>
      <p className="mt-3 max-w-sm text-muted-foreground">
        Vérifiez vos données mobiles ou votre Wi-Fi. Vos commandes et votre panier sont en sécurité : tout reprend dès que la connexion revient.
      </p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-8 rounded-md bg-primary px-6 py-3 font-medium text-primary-foreground">Réessayer</a>
    </main>
  )
}
