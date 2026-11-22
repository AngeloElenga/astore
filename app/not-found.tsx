import Link from "next/link"
import { Home, Search, Store } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Page introuvable | AStore" }

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-16 text-center">
        <p className="text-6xl font-bold text-primary">404</p>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Cette page n’existe pas (ou plus)</h1>
          <p className="max-w-md text-muted-foreground">Le produit a peut-être été retiré, ou le lien est incomplet.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button className="gap-2" asChild><Link href="/"><Home className="h-4 w-4" />Accueil</Link></Button>
          <Button variant="outline" className="gap-2 bg-transparent" asChild><Link href="/produits"><Search className="h-4 w-4" />Produits</Link></Button>
          <Button variant="outline" className="gap-2 bg-transparent" asChild><Link href="/vendeurs"><Store className="h-4 w-4" />Boutiques</Link></Button>
        </div>
      </main>
      <Footer />
    </div>
  )
}
