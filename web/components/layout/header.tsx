"use client"

import Link from "next/link"
import { useState, useEffect, type FormEvent } from "react"
import { usePathname, useRouter } from "next/navigation"
import { LogIn, Menu, Search, ShoppingCart, Store, Truck, UserPlus, X } from "lucide-react"
import { BrandLogo } from "@/components/brand/brand-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { LegalBanner } from "@/components/layout/legal-banner"
import { NotificationBell } from "@/components/layout/notification-bell"
import { AppearanceButton } from "@/components/layout/appearance-picker"
import { CityPicker } from "@/components/layout/city-picker"
import { UserMenu } from "@/components/layout/user-menu"
import { useAuth } from "@/components/providers/auth-provider"
import { useCart } from "@/components/providers/cart-provider"
import { EmailBanner } from "./email-banner"

const NAVIGATION = [
  { name: "Accueil", href: "/" },
  { name: "Produits", href: "/produits" },
  { name: "Catégories", href: "/categories" },
  { name: "Boutiques", href: "/vendeurs" },
  { name: "Comment ça marche", href: "/comment-ca-marche" },
  { name: "À propos", href: "/a-propos" },
]

export function Header() {
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()
  const { count } = useCart()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (typeof document === "undefined") return
    document.body.style.overflow = mobileMenuOpen ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [mobileMenuOpen])

  function search(event: FormEvent) {
    event.preventDefault()
    const q = searchQuery.trim()
    setMobileMenuOpen(false)
    router.push(q ? `/produits?search=${encodeURIComponent(q)}` : "/produits")
  }

  function isActive(href: string) {
    if (href === "/") return pathname === "/"
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const searchField = (placeholder: string) => (
    <form onSubmit={search} className="relative w-full" role="search">
      <Search
        aria-hidden="true"
        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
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
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Logo */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="AStore — Accueil"
          >
            <BrandLogo variant="horizontal" size={26} className="hidden min-[380px]:inline-flex" />
            <BrandLogo variant="icon" size={32} className="min-[380px]:hidden" />
          </Link>

          {/* Recherche (desktop) */}
          <div className="hidden max-w-xl flex-1 md:flex">
            {searchField("Rechercher des produits…")}
          </div>

          {/* Navigation (desktop) */}
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Navigation principale">
            {NAVIGATION.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-foreground",
                  isActive(item.href) ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            <CityPicker className="hidden md:flex" />
            <AppearanceButton />
            <NotificationBell />

            {(!user || user.role === "client") && (
              <Button asChild variant="ghost" size="icon" className="relative">
                <Link href="/panier">
                  <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                  {count > 0 && (
                    <Badge className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary p-0 px-1 text-xs text-primary-foreground">
                      {count > 99 ? "99+" : count}
                    </Badge>
                  )}
                  <span className="sr-only">
                    Panier{count > 0 ? ` (${count} article${count > 1 ? "s" : ""})` : ""}
                  </span>
                </Link>
              </Button>
            )}

            {/* ⚠️ UserMenu : une seule fois, visible sur mobile ET desktop */}
            {user ? (
              <UserMenu />
            ) : (
              // Non connecté : boutons Connexion/Inscription (desktop)
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button asChild variant="ghost" size="sm" className="gap-1.5">
                  <Link href="/connexion">
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Connexion
                  </Link>
                </Button>
                <Button asChild size="sm" className="gap-1.5">
                  <Link href="/inscription">
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    S'inscrire
                  </Link>
                </Button>
              </div>
            )}

            {/* Bouton menu mobile */}
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Recherche (mobile) */}
        <div className="pb-3 md:hidden">{searchField("Rechercher…")}</div>
      </div>

      {/* Menu (mobile) */}
      <div
        id="mobile-menu"
        className={cn(
          "border-t border-border bg-background lg:hidden",
          mobileMenuOpen ? "block" : "hidden",
        )}
      >
        <nav className="mx-auto max-w-7xl space-y-2 px-4 py-4" aria-label="Navigation mobile">
          {/* Connexion/Inscription en haut du menu mobile, uniquement si non connecté */}
          {!user && (
            <div className="mb-4 grid grid-cols-2 gap-2 border-b border-border pb-4">
              <Button asChild variant="outline" className="w-full gap-1.5 bg-transparent">
                <Link href="/connexion" onClick={() => setMobileMenuOpen(false)}>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Connexion
                </Link>
              </Button>
              <Button asChild className="w-full gap-1.5">
                <Link href="/inscription" onClick={() => setMobileMenuOpen(false)}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  S'inscrire
                </Link>
              </Button>
            </div>
          )}

          {NAVIGATION.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "block rounded-lg px-3 py-2 text-base font-medium transition-colors hover:bg-muted active:bg-muted/70",
                isActive(item.href) ? "bg-muted text-foreground" : "text-foreground",
              )}
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.name}
            </Link>
          ))}

          {/* ⚠️ Plus de UserMenu ici : il est déjà visible en haut, à droite */}

          {(!user || user.role === "client") && (
            <div className="space-y-2 border-t border-border pt-4">
              <Link
                href="/devenir-vendeur"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-base font-medium text-foreground transition-colors hover:bg-muted active:bg-muted/70"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Store className="h-5 w-5" aria-hidden="true" />
                Devenir vendeur
              </Link>
              <Link
                href="/devenir-livreur"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-base font-medium text-foreground transition-colors hover:bg-muted active:bg-muted/70"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Truck className="h-5 w-5" aria-hidden="true" />
                Devenir livreur
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}
