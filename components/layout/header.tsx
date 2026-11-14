"use client"

import Link from "next/link"
import { useState } from "react"
import {
  Search,
  ShoppingCart,
  Menu,
  X,
  MapPin,
  Package,
  Store,
  Truck,
  Settings,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { UserMenu } from "@/components/layout/user-menu"
import { useAuth } from "@/components/providers/auth-provider"
import { useCart } from "@/components/providers/cart-provider"

interface HeaderProps {
  cartItemCount?: number
}

export function Header({ cartItemCount = 0 }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const { user } = useAuth()

  const navigation = [
    { name: "Accueil", href: "/" },
    { name: "Produits", href: "/produits" },
    { name: "Categories", href: "/categories" },
    { name: "Comment ca marche", href: "/comment-ca-marche" },
  ]

  // Liens supplémentaires visibles uniquement quand connecté
  const accountLinks = user
    ? [
        { name: "Mes commandes", href: "/compte/commandes", icon: Package },
        { name: "Mes adresses", href: "/compte/adresses", icon: MapPin },
        { name: "Paramètres", href: "/compte/parametres", icon: Settings },
      ]
    : []

  const { count } = useCart();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Truck className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="sm:block text-xl font-bold text-foreground">
              {/* AStore */}
            </span>
          </Link>

          {/* Search Bar - Desktop */}
          <div className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Rechercher des produits..."
                className="w-full pl-10 pr-4"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Cart */}
            <Link href="/panier">
              <Button variant="ghost" size="icon" className="relative">
                <ShoppingCart className="h-5 w-5" />
                {count > 0 && (
                  <Badge className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs bg-primary text-primary-foreground">
                    {count}
                  </Badge>
                )}
                <span className="sr-only">Panier</span>
              </Button>
            </Link>

            {/* User Menu : se met à jour tout seul via useAuth() */}
            <UserMenu />

            {/* Mobile Menu Button */}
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

        {/* Mobile Search */}
        <div className="md:hidden pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Rechercher..."
              className="w-full pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <div
        className={cn(
          "lg:hidden border-t border-border bg-background",
          mobileMenuOpen ? "block" : "hidden"
        )}
      >
        <nav className="mx-auto max-w-7xl px-4 py-4 space-y-2">
          {navigation.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className="block px-3 py-2 text-base font-medium text-foreground rounded-lg hover:bg-muted"
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.name}
            </Link>
          ))}

          {/* Liens compte : visibles uniquement si connecté */}
          {accountLinks.length > 0 && (
            <div className="pt-4 border-t border-border space-y-2">
              {accountLinks.map((link) => {
                const Icon = link.icon
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="flex items-center gap-2 px-3 py-2 text-base font-medium text-foreground rounded-lg hover:bg-muted"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Icon className="h-5 w-5" />
                    {link.name}
                  </Link>
                )
              })}
            </div>
          )}

          <div className="pt-4 border-t border-border space-y-2">
            <Link
              href="/devenir-vendeur"
              className="flex items-center gap-2 px-3 py-2 text-base font-medium text-foreground rounded-lg hover:bg-muted"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Store className="h-5 w-5" />
              Devenir vendeur
            </Link>
            <Link
              href="/devenir-livreur"
              className="flex items-center gap-2 px-3 py-2 text-base font-medium text-foreground rounded-lg hover:bg-muted"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Truck className="h-5 w-5" />
              Devenir livreur
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}