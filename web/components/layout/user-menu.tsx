"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Bike, ChevronDown, Gift, HandCoins, LayoutDashboard, ListChecks, LogOut, MapPin, Star,
  MessagesSquare, Package, Settings, ShieldCheck, Store, User as UserIcon, Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/components/providers/auth-provider"
import { useFeatures } from "@/components/providers/features-provider"
import { useChatUnread } from "@/hooks/use-chat-unread"
import { homeFor } from "@/lib/auth"
import { ROLE } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { staffHome } from "@/lib/vendor-staff"

export function UserMenu() {
  const router = useRouter()
  const { user, loading, logout } = useAuth()
  const features = useFeatures()
  const chatUnread = useChatUnread()

  if (loading) return <div className="h-9 w-24" />

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link href="/connexion">
            <UserIcon className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Connexion</span>
            <span className="sm:hidden">Connexion</span>
          </Link>
        </Button>
        <Button asChild size="sm" className="gap-1.5">
          <Link href="/inscription">S'inscrire</Link>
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {initials || <UserIcon className="h-4 w-4" />}
          </div>
          <p className="hidden max-w-[120px] truncate text-sm font-medium sm:block">
            {user.name}
          </p>
          <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="space-y-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          {role && (
            <Badge className={cn("mt-1 text-[10px]", role.className)}>
              {role.label}
            </Badge>
          )}
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* ⚠️ Liens essentiels en HAUT du menu, avec boutons pleine largeur */}
        <div className="space-y-1 p-1">
          <Button asChild variant="default" className="w-full justify-start gap-2" size="sm">
            <Link href={user.staffOf ? "/compte" : homeFor(user)}>
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              {user.role === "client" ? "Mon espace" : "Mon tableau de bord"}
            </Link>
          </Button>

          {user.role === "client" && (
            <Button asChild variant="outline" className="w-full justify-start gap-2 bg-transparent" size="sm">
              <Link href="/compte/commandes">
                <Package className="h-4 w-4" aria-hidden="true" />
                Mes commandes
              </Link>
            </Button>
          )}

          {user.staffOf && (
            <Button asChild variant="outline" className="w-full justify-start gap-2 bg-transparent" size="sm">
              <Link href={staffHome(user)}>
                <Store className="h-4 w-4" aria-hidden="true" />
                {user.staffOf.businessName}
              </Link>
            </Button>
          )}
        </div>

        <DropdownMenuSeparator />

        {/* Liens secondaires */}
        {user.role === "client" && (
          <>
            {(features.chat_shop || (user.staffOf && features.chat_vendor_team)) && (
              <DropdownMenuItem asChild>
                <Link href="/compte/messages" className="flex items-center gap-2">
                  <MessagesSquare className="h-4 w-4" aria-hidden="true" />
                  Mes messages
                  {chatUnread > 0 && (
                    <span className="ml-auto rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                      {chatUnread}
                    </span>
                  )}
                </Link>
              </DropdownMenuItem>
            )}
            {features.price_offers && (
              <DropdownMenuItem asChild>
                <Link href="/compte/offres" className="flex items-center gap-2">
                  <HandCoins className="h-4 w-4" aria-hidden="true" />
                  Mes offres de prix
                </Link>
              </DropdownMenuItem>
            )}
            {features.group_buy && (
              <DropdownMenuItem asChild>
                <Link href="/compte/groupes" className="flex items-center gap-2">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Mes achats groupés
                </Link>
              </DropdownMenuItem>
            )}
            {features.referral && (
              <DropdownMenuItem asChild>
                <Link href="/compte/parrainage" className="flex items-center gap-2">
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  Parrainer un ami
                </Link>
              </DropdownMenuItem>
            )}
            {features.loyalty && (
              <DropdownMenuItem asChild>
                <Link href="/compte/fidelite" className="flex items-center gap-2">
                  <Star className="h-4 w-4" />
                  Mes points de fidélité
                </Link>
              </DropdownMenuItem>
            )}
            {features.delivery_pass && (
              <DropdownMenuItem asChild>
                <Link href="/compte/abonnement-livraison" className="flex items-center gap-2">
                  <Bike className="h-4 w-4" />
                  Abonnement livraison
                </Link>
              </DropdownMenuItem>
            )}
            {features.wishlists && (
              <DropdownMenuItem asChild>
                <Link href="/compte/listes" className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4" />
                  Mes listes d&apos;envies
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href="/compte/adresses" className="flex items-center gap-2">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Mes adresses
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuItem asChild>
          <Link href="/compte/parametres" className="flex items-center gap-2">
            <Settings className="h-4 w-4" aria-hidden="true" />
            Paramètres
          </Link>
        </DropdownMenuItem>

        {user.role === "admin" && (
          <DropdownMenuItem asChild>
            <Link href="/admin/securite" className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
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
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}