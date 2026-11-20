"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import {
  BarChart3, TicketPercent, MessageSquareWarning, Tag,  UserCircle, CheckCircle, ChevronLeft, Clock, ExternalLink, LayoutDashboard, LogOut, MapPin, Menu, Package,
  Settings, Shield, ShoppingCart, Store, Truck, Users, Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/providers/auth-provider"
import type { UserRole } from "@/lib/api-types"
import { cn } from "@/lib/utils"

interface SidebarProps {
  /** Anciennes propriétés, ignorées : tout vient du compte connecté. */
  userRole?: string
  userName?: string
  businessName?: string
}

type Item = { name: string; href: string; icon: typeof Store }

const MENU: Record<UserRole, Item[]> = {
  vendeur: [
    { name: "Tableau de bord", href: "/vendeur", icon: LayoutDashboard },
    { name: "Mes produits", href: "/vendeur/produits", icon: Package },
    { name: "Commandes", href: "/vendeur/commandes", icon: ShoppingCart },
    { name: "Réclamations", href: "/vendeur/reclamations", icon: MessageSquareWarning },
    { name: "Portefeuille", href: "/vendeur/portefeuille", icon: Wallet },
    { name: "Ma boutique", href: "/vendeur/boutique", icon: Store },
    { name: "Codes promo", href: "/vendeur/promotions", icon: TicketPercent },
    { name: "Mon compte", href: "/compte/parametres", icon: Settings },
  ],
  livreur: [
    { name: "Tableau de bord", href: "/livreur", icon: LayoutDashboard },
    { name: "Commandes disponibles", href: "/livreur/livraisons", icon: Package },
    { name: "En cours", href: "/livreur/en-cours", icon: MapPin },
    { name: "Historique", href: "/livreur/historique", icon: CheckCircle },
    { name: "Mes revenus", href: "/livreur/revenus", icon: Wallet },
    { name: "Mon profil livreur", href: "/livreur/profil", icon: Truck },
    { name: "Mon compte", href: "/compte/parametres", icon: UserCircle },
  ],    
  admin: [
    { name: "Tableau de bord", href: "/admin", icon: LayoutDashboard },
    { name: "Validations", href: "/admin/validations", icon: Clock },
    { name: "Utilisateurs", href: "/admin/utilisateurs", icon: Users },
    { name: "Commandes", href: "/admin/commandes", icon: ShoppingCart },
    { name: "Réclamations", href: "/admin/reclamations", icon: MessageSquareWarning },
    { name: "Finances", href: "/admin/finances", icon: Wallet },
    { name: "Catalogue", href: "/admin/catalogue", icon: Tag },
    { name: "Codes promo", href: "/admin/promotions", icon: TicketPercent },
    { name: "Sécurité", href: "/admin/securite", icon: Shield },
    { name: "Paramètres", href: "/admin/parametres", icon: Settings },
    
  ],
  client: [],
}

const ROLE_LABEL: Record<UserRole, string> = {
  vendeur: "Espace vendeur",
  livreur: "Espace livreur",
  admin: "Administration",
  client: "Mon compte",
}

const ROLE_ICON: Record<UserRole, typeof Store> = { vendeur: Store, livreur: Truck, admin: Shield, client: Users }

export function DashboardSidebar(_props: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!user) return null

  const items = MENU[user.role]
  const RoleIcon = ROLE_ICON[user.role]
  const displayName = user.vendorProfile?.businessName ?? user.name
  const root = `/${user.role}`

  // La page d'accueil de l'espace n'est active que sur son adresse exacte ; les autres le restent sur leurs sous-pages
  const isActive = (href: string) => (href === root ? pathname === href : pathname === href || pathname.startsWith(`${href}/`))

  async function signOut() {
    await logout()
    router.replace("/")
    router.refresh()
  }

  const linkClass = (active: boolean) => cn(
    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
    active
      ? "bg-sidebar-primary text-sidebar-primary-foreground"
      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
    collapsed && "justify-center px-2",
  )

  return (
    <>
      <Button
        variant="ghost" size="icon"
        className="fixed left-4 top-3 z-50 lg:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-screen bg-sidebar text-sidebar-foreground transition-all duration-300",
          collapsed ? "w-20" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
            <Link href="/" className={cn("flex items-center gap-2", collapsed && "mx-auto")}>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                <Truck className="h-5 w-5 text-primary-foreground" />
              </div>
              {!collapsed && <span className="text-lg font-bold">AStore</span>}
            </Link>
            <Button
              variant="ghost" size="icon"
              className="hidden text-sidebar-foreground hover:bg-sidebar-accent lg:flex"
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Réduire le menu"
            >
              <ChevronLeft className={cn("h-5 w-5 transition-transform", collapsed && "rotate-180")} />
            </Button>
          </div>

          {/* Compte */}
          <div className={cn("border-b border-sidebar-border p-4", collapsed && "px-2")}>
            <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
                {user.avatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={user.avatar} alt="" className="h-full w-full object-cover" />
                  : <RoleIcon className="h-5 w-5" />}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate font-medium">{displayName}</p>
                  <p className="truncate text-xs text-sidebar-foreground/70">{ROLE_LABEL[user.role]}</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto p-4">
            {items.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={linkClass(isActive(item.href))}>
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            ))}
          </nav>

          {/* Pied */}
          <div className="space-y-1 border-t border-sidebar-border p-4">
            <Link href="/" className={linkClass(false)}>
              <ExternalLink className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Voir le site</span>}
            </Link>
            <button type="button" onClick={signOut} className={linkClass(false)}>
              <LogOut className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Déconnexion</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}