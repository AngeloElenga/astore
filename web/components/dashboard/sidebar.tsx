"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import {
  BarChart3, TicketPercent, MessageSquareWarning, Inbox, UserCog, History, Tag,  UserCircle, CheckCircle, ChevronLeft, Clock, ExternalLink, LayoutDashboard, LogOut, MapPin, Menu, Package,
  Settings, Shield, ShoppingCart, Store, Truck, Users, Wallet, Activity, Star, MessagesSquare, HandCoins, Siren, MapPinned, Crown, BadgeCheck, CloudRain } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandLogo } from "@/components/brand/brand-logo"
import { useAuth } from "@/components/providers/auth-provider"
import type { UserRole } from "@/lib/api-types"
import { cn } from "@/lib/utils"
import { adminCan } from "@/lib/admin-permissions"
import { canUseVendorArea, vendorPageArea } from "@/lib/vendor-staff"
import { useFeatures } from "@/components/providers/features-provider"
import { useChatUnread } from "@/hooks/use-chat-unread"
import { useSidebarCounts, type CountKey } from "@/hooks/use-sidebar-counts"

interface SidebarProps {
  /** Anciennes propriétés, ignorées : tout vient du compte connecté. */
  userRole?: string
  userName?: string
  businessName?: string
}

/** perm : l'une de ces permissions suffit (équipe admin) */
/** feature : « a|b » = l'une des deux suffit */
type Item = { name: string; href: string; icon: typeof Store; perm?: string[]; feature?: string; badge?: "chat" | CountKey }

/** Ce que compte chaque pastille (infobulle) */
const BADGE_HINT: Record<"chat" | CountKey, string> = {
  chat: "Discussions non lues",
  orders: "Commandes à traiter",
  products: "Produits en stock faible ou épuisés",
  reviews: "Avis du mois sans réponse",
  offers: "Offres de prix en attente de votre réponse",
  claims: "Réclamations à traiter",
  validations: "Vendeurs et livreurs à valider",
  verifications: "Dossiers officiels à examiner",
  users: "Inscriptions des dernières 24 heures",
  alerts: "Alertes pas encore prises en charge",
  messages: "Messages de contact non traités",
  finances: "Retraits échoués à relancer (30 jours)",
  catalog: "Fiches signalées par l’IA à examiner",
}

/** Pastilles urgentes : en rouge */
const URGENT: ReadonlySet<string> = new Set(["alerts"])

const MENU: Record<UserRole, Item[]> = {
  vendeur: [
    { name: "Tableau de bord", href: "/vendeur", icon: LayoutDashboard },
    { name: "Mes produits", href: "/vendeur/produits", icon: Package, badge: "products" },
    { name: "Commandes", href: "/vendeur/commandes", icon: ShoppingCart, badge: "orders" },
    { name: "Ventes", href: "/vendeur/statistiques", icon: BarChart3, feature: "sales_charts" },
    { name: "Avis clients", href: "/vendeur/avis", icon: Star, badge: "reviews" },
    { name: "Messages", href: "/vendeur/messages", icon: MessagesSquare, badge: "chat" },
    { name: "Offres de prix", href: "/vendeur/offres", icon: HandCoins, feature: "price_offers", badge: "offers" },
    { name: "Achats groupés", href: "/vendeur/groupes", icon: Users, feature: "group_buy" },
    { name: "Réclamations", href: "/vendeur/reclamations", icon: MessageSquareWarning, badge: "claims" },
    { name: "Portefeuille", href: "/vendeur/portefeuille", icon: Wallet },
    { name: "Abonnement", href: "/vendeur/abonnement", icon: Crown, feature: "subscriptions" },
    { name: "Vérification", href: "/vendeur/verification", icon: BadgeCheck, feature: "vendor_kyb" },
    { name: "Ma boutique", href: "/vendeur/boutique", icon: Store },
    { name: "Codes promo", href: "/vendeur/promotions", icon: TicketPercent },
    { name: "Employés", href: "/vendeur/employes", icon: UserCog, feature: "vendor_staff" },
    { name: "Mon compte", href: "/compte/parametres", icon: Settings },
  ],
  livreur: [
    { name: "Tableau de bord", href: "/livreur", icon: LayoutDashboard },
    { name: "Commandes disponibles", href: "/livreur/livraisons", icon: Package },
    { name: "En cours", href: "/livreur/en-cours", icon: MapPin },
    { name: "Historique", href: "/livreur/historique", icon: CheckCircle },
    { name: "Mes revenus", href: "/livreur/revenus", icon: Wallet },
    { name: "Zones et horaires", href: "/livreur/zones", icon: MapPinned, feature: "work_zones" },
    { name: "Mon profil livreur", href: "/livreur/profil", icon: Truck },
    { name: "Mon compte", href: "/compte/parametres", icon: UserCircle },
  ],    
  admin: [
    { name: "Tableau de bord", href: "/admin", icon: LayoutDashboard },
    { name: "Validations", href: "/admin/validations", icon: Clock, perm: ["users.manage"], badge: "validations" },
    { name: "Vérification boutiques", href: "/admin/verifications", icon: BadgeCheck, perm: ["users.view", "users.manage"], feature: "vendor_kyb", badge: "verifications" },
    { name: "Utilisateurs", href: "/admin/utilisateurs", icon: Users, perm: ["users.view", "users.manage"], badge: "users" },
    { name: "Commandes", href: "/admin/commandes", icon: ShoppingCart, perm: ["orders.view", "orders.manage"], badge: "orders" },
    { name: "Alertes", href: "/admin/alertes", icon: Siren, perm: ["orders.manage"], feature: "team_alerts", badge: "alerts" },
    { name: "Réclamations", href: "/admin/reclamations", icon: MessageSquareWarning, perm: ["claims.manage"], badge: "claims" },
    { name: "Discussions", href: "/admin/discussions", icon: MessagesSquare, feature: "chat_admin", badge: "chat" },
    { name: "Messages", href: "/admin/messages", icon: Inbox, perm: ["messages.manage"], badge: "messages" },
    { name: "Finances", href: "/admin/finances", icon: Wallet, perm: ["finance.view", "finance.manage"], badge: "finances" },
    { name: "Catalogue", href: "/admin/catalogue", icon: Tag, perm: ["catalog.manage", "reviews.manage"], badge: "catalog" },
    { name: "Codes promo", href: "/admin/promotions", icon: TicketPercent, perm: ["promo.manage"] },
    { name: "Abonnements", href: "/admin/abonnements", icon: Crown, perm: ["finance.view", "finance.manage", "settings.manage"], feature: "subscriptions" },
    { name: "Bonus et niveaux livreurs", href: "/admin/bonus-livreurs", icon: CloudRain, perm: ["settings.manage", "orders.manage"], feature: "surge_bonus|driver_levels" },
    { name: "Équipe", href: "/admin/equipe", icon: UserCog, perm: ["team.manage"] },
    { name: "Journal d'audit", href: "/admin/journal", icon: History, perm: ["audit.view"] },
    { name: "Sécurité", href: "/admin/securite", icon: Shield },
    { name: "Paramètres", href: "/admin/parametres", icon: Settings, perm: ["settings.manage"] },
    { name: "Santé du système", href: "/admin/systeme", icon: Activity, perm: ["settings.manage"] },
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
  const features = useFeatures()
  const chatUnread = useChatUnread()
  const counts = useSidebarCounts(
    user?.role === "admin" ? "admin" : user?.role === "vendeur" || user?.staffOf ? "vendeur" : null,
  )
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!user) return null

  // Employé d'une boutique : le menu vendeur, limité à son rôle
  const staff = user.role === "client" && user.staffOf ? user.staffOf : null
  const menuRole = staff ? "vendeur" : user.role
  // Équipe admin et employés : chacun ne voit que ce que son rôle permet
  const items = MENU[menuRole].filter((item) =>
    (!item.perm || adminCan(user, ...item.perm))
    && (!item.feature || item.feature.split("|").some((f) => features[f]))
    && (!staff || item.href === "/compte/parametres" || canUseVendorArea(user, vendorPageArea(item.href))))
  const RoleIcon = ROLE_ICON[menuRole]
  const displayName = staff ? `${staff.businessName} · ${staff.roleLabel}` : (user.vendorProfile?.businessName ?? user.name)
  const root = `/${menuRole}`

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
              <BrandLogo size={36} />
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
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={cn(linkClass(isActive(item.href)), "relative")}
                title={collapsed ? item.name : undefined}>
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="flex-1">{item.name}</span>}
                <CountBadge
                  count={item.badge === "chat" ? chatUnread : item.badge ? counts[item.badge] ?? 0 : 0}
                  hint={item.badge ? BADGE_HINT[item.badge] : ""}
                  urgent={!!item.badge && URGENT.has(item.badge)}
                  collapsed={collapsed}
                />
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

/** Pastille du menu : rien à zéro, « 99+ » au-delà ; posée sur l'icône quand le menu est réduit. */
function CountBadge({ count, hint, urgent, collapsed }: { count: number; hint: string; urgent: boolean; collapsed: boolean }) {
  if (count <= 0) return null
  return (
    <span
      title={`${hint} : ${count}`}
      aria-label={`${hint} : ${count}`}
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
        urgent ? "bg-destructive text-white" : "bg-primary text-primary-foreground",
        collapsed ? "absolute right-1 top-1" : "ml-auto",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  )
}
