"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/components/providers/auth-provider"
import { homeFor } from "@/lib/auth"
import { ROLE } from "@/lib/labels"
import { cn } from "@/lib/utils"

export function UserMenu() {
  const router = useRouter()
  const { user, loading, logout } = useAuth()

  // Pendant le chargement : placeholder pour éviter un flash
  if (loading) return <div className="h-9 w-24" />

  // Non connecté : boutons Connexion / Inscription
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/connexion">Connexion</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/inscription">Inscription</Link>
        </Button>
      </div>
    )
  }

  const role = ROLE[user.role]
  const initials = user.name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()

  // Connecté : menu déroulant
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
            {initials || <UserIcon className="h-4 w-4 text-primary" />}
          </div>
          <p className="truncate text-sm font-medium">{user.name}</p>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          {role && (
            <Badge className={cn("mt-1 text-[10px]", role.className)}>
              {role.label}
            </Badge>
          )}
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* Tableau de bord : libellé dépend du rôle */}
        <DropdownMenuItem asChild>
          <Link href={homeFor(user)} className="flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" />
            {user.role === "client" ? "Mon espace" : "Mon tableau de bord"}
          </Link>
        </DropdownMenuItem>

        {/* Liens spécifiques au client */}
        {user.role === "client" && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/compte/commandes" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Mes commandes
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/compte/adresses" className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Mes adresses
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuItem asChild>
          <Link href="/compte/parametres" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Paramètres
          </Link>
        </DropdownMenuItem>

        {/* Lien sécurité : uniquement admin */}
        {user.role === "admin" && (
          <DropdownMenuItem asChild>
            <Link href="/admin/securite" className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Sécurité
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={async () => {
            await logout()
            router.replace("/")
            router.refresh()
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}