"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  Menu,
  Search,
  ShoppingCart,
  Store,
  Truck,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { LegalBanner } from "@/components/layout/legal-banner"
import { NotificationBell } from "@/components/layout/notification-bell"
import { UserMenu } from "@/components/layout/user-menu"
import { useAuth } from "@/components/providers/auth-provider"
import { useCart } from "@/components/providers/cart-provider"
import { EmailBanner } from "./email-banner"

interface HeaderProps {
  /** Ancienne propriété, ignorée : le compteur vient du panier. */
  cartItemCount?: number
}

const NAVIGATION = [
  { name: "Accueil", href: "/" },
  { name: "Produits", href: "/produits" },
  { name: "Catégories", href: "/categories" },
  { name: "Comment ça marche", href: "/comment-ca-marche" },
]

export function Header(_props: HeaderProps) {
  const router = useRouter()
  const { user } = useAuth()
  const { count } = useCart()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  function search(event: FormEvent) {
    event.preventDefault()
    const q = searchQuery.trim()
    setMobileMenuOpen(false)
    router.push(q ? `/produits?search=${encodeURIComponent(q)}` : "/produits")
  }

  const searchField = (placeholder: string) => (
    <form onSubmit={search} className="relative w-full" role="search">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder={placeholder}
        className="w-full pl-10 pr-4"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        aria-label="Rechercher des produits"
      />
    </form>
  )

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <LegalBanner />
      <EmailBanner />


      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Truck className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="hidden text-xl font-bold text-foreground min-[380px]:block">
              AStore
            </span>
          </Link>

          {/* Recherche (ordinateur) */}
          <div className="hidden max-w-xl flex-1 md:flex">
            {searchField("Rechercher des produits...")}
          </div>

          {/* Navigation (ordinateur) */}
          <nav className="hidden items-center gap-6 lg:flex">
            {NAVIGATION.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            <NotificationBell />

            {(!user || user.role === "client") && (
              <Link href="/panier">
                <Button variant="ghost" size="icon" className="relative">
                  <ShoppingCart className="h-5 w-5" />
                  {count > 0 && (
                    <Badge className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary p-0 px-1 text-xs text-primary-foreground">
                      {count > 99 ? "99+" : count}
                    </Badge>
                  )}
                  <span className="sr-only">Panier</span>
                </Button>
              </Link>
            )}

            {/* UserMenu : seule source de vérité pour l'état du compte */}
            <div className="hidden sm:block">
              <UserMenu />
            </div>

            {/* Bouton menu mobile */}
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              <span className="sr-only">Menu</span>
            </Button>
          </div>
        </div>

        {/* Recherche (téléphone) */}
        <div className="pb-3 md:hidden">{searchField("Rechercher...")}</div>
      </div>

      {/* Menu (téléphone) */}
      <div
        className={cn(
          "border-t border-border bg-background lg:hidden",
          mobileMenuOpen ? "block" : "hidden",
        )}
      >
        <nav className="mx-auto max-w-7xl space-y-2 px-4 py-4">
          {NAVIGATION.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-base font-medium text-foreground hover:bg-muted"
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.name}
            </Link>
          ))}

          {/* Compte utilisateur sur mobile : un seul bloc */}
          <div className="border-t border-border pt-4 sm:hidden">
            <UserMenu />
          </div>

          {/* Liens publics : devenir vendeur/livreur */}
          {(!user || user.role === "client") && (
            <div className="space-y-2 border-t border-border pt-4">
              <Link
                href="/devenir-vendeur"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-base font-medium text-foreground hover:bg-muted"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Store className="h-5 w-5" />
                Devenir vendeur
              </Link>
              <Link
                href="/devenir-livreur"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-base font-medium text-foreground hover:bg-muted"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Truck className="h-5 w-5" />
                Devenir livreur
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}