'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, LogOut, MapPin, Package, Settings, User as UserIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/components/providers/auth-provider'
import { homeFor } from '@/lib/auth'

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

  // Connecté : menu déroulant
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
            <UserIcon className="h-4 w-4 text-primary" />
          </div>
          <span className="hidden sm:block text-sm max-w-[120px] truncate">
            {user.name}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="text-sm font-medium truncate">{user.name}</p>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href={homeFor(user)} className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Mon espace
          </Link>
        </DropdownMenuItem>

        {/* Liens spécifiques au rôle client */}
        {user.role === 'client' && (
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

        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={async () => {
            await logout()
            router.replace('/')
            router.refresh()
          }}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}