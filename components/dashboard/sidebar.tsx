"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  Users,
  Settings,
  Store,
  BarChart3,
  LogOut,
  ChevronLeft,
  Menu,
  MapPin,
  CheckCircle,
  Clock,
  Shield,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import type { UserRole } from "@/lib/types"

interface SidebarProps {
  userRole: UserRole
  userName: string
  businessName?: string
}

const menuItems = {
  vendeur: [
    { name: "Tableau de bord", href: "/vendeur", icon: LayoutDashboard },
    { name: "Mes produits", href: "/vendeur/produits", icon: Package },
    { name: "Commandes", href: "/vendeur/commandes", icon: ShoppingCart },
    { name: "Livraisons", href: "/vendeur/livraisons", icon: Truck },
    { name: "Statistiques", href: "/vendeur/statistiques", icon: BarChart3 },
    { name: "Parametres", href: "/vendeur/parametres", icon: Settings },
  ],
  livreur: [
    { name: "Tableau de bord", href: "/livreur", icon: LayoutDashboard },
    { name: "Livraisons", href: "/livreur/livraisons", icon: Truck },
    { name: "En cours", href: "/livreur/en-cours", icon: MapPin },
    { name: "Historique", href: "/livreur/historique", icon: CheckCircle },
    { name: "Mes revenus", href: "/livreur/revenus", icon: BarChart3 },
    { name: "Parametres", href: "/livreur/parametres", icon: Settings },
  ],
  admin: [
    { name: "Tableau de bord", href: "/admin", icon: LayoutDashboard },
    { name: "Vendeurs", href: "/admin/vendeurs", icon: Store },
    { name: "Livreurs", href: "/admin/livreurs", icon: Truck },
    { name: "Utilisateurs", href: "/admin/utilisateurs", icon: Users },
    { name: "Commandes", href: "/admin/commandes", icon: ShoppingCart },
    { name: "Validations", href: "/admin/validations", icon: Clock },
    { name: "Suivi GPS", href: "/admin/suivi-gps", icon: MapPin },
    { name: "Parametres", href: "/admin/parametres", icon: Settings },
  ],
  client: [],
}

const roleLabels: Record<UserRole, string> = {
  vendeur: "Espace Vendeur",
  livreur: "Espace Livreur",
  admin: "Administration",
  client: "Mon compte",
}

const roleIcons: Record<UserRole, typeof Store> = {
  vendeur: Store,
  livreur: Truck,
  admin: Shield,
  client: Users,
}

export function DashboardSidebar({ userRole, userName, businessName }: SidebarProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const items = menuItems[userRole] || []
  const RoleIcon = roleIcons[userRole]

  return (
    <>
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-screen bg-sidebar text-sidebar-foreground transition-all duration-300",
          collapsed ? "w-20" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
            {!collapsed && (
              <Link href="/" className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                  <Truck className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="font-bold text-lg">RapidLiv</span>
              </Link>
            )}
            {collapsed && (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary mx-auto">
                <Truck className="h-5 w-5 text-primary-foreground" />
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:flex text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={() => setCollapsed(!collapsed)}
            >
              <ChevronLeft
                className={cn(
                  "h-5 w-5 transition-transform",
                  collapsed && "rotate-180"
                )}
              />
            </Button>
          </div>

          {/* User Info */}
          <div className={cn(
            "p-4 border-b border-sidebar-border",
            collapsed && "px-2"
          )}>
            <div className={cn(
              "flex items-center gap-3",
              collapsed && "justify-center"
            )}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
                <RoleIcon className="h-5 w-5" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="font-medium truncate">{businessName || userName}</p>
                  <p className="text-xs text-sidebar-foreground/70 truncate">
                    {roleLabels[userRole]}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {items.map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{item.name}</span>}
                </Link>
              )
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-sidebar-border">
            <Link
              href="/"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors",
                collapsed && "justify-center px-2"
              )}
            >
              <LogOut className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Deconnexion</span>}
            </Link>
          </div>
        </div>
      </aside>
    </>
  )
}
