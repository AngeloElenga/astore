'use client'

import { useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { DashboardSidebar } from '@/components/dashboard/sidebar'
import { LegalBanner } from '@/components/layout/legal-banner'
import { NotificationBell } from '@/components/layout/notification-bell'
import { AppearanceButton } from '@/components/layout/appearance-picker'
import { VendorStatusBanner } from '@/components/vendor/vendor-status-banner'
import { useAuth } from '@/components/providers/auth-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { UserRole } from '@/lib/api-types'
import { homeFor } from '@/lib/auth'
import { canUseVendorArea, vendorPageArea } from '@/lib/vendor-staff'

export function DashboardShell(props: {
  role: Exclude<UserRole, 'client'>
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, loading } = useAuth()

  // Fonction hors formule : proposer de voir les formules (une seule fois, même si plusieurs appels échouent)
  useEffect(() => {
    if (props.role !== 'vendeur') return
    const onPlan = () => toast.info('Fonction non incluse dans votre formule.', {
      id: 'plan-required',
      action: user?.role === 'vendeur' ? { label: 'Voir les formules', onClick: () => router.push('/vendeur/abonnement') } : undefined,
    })
    window.addEventListener('astore:plan-required', onPlan)
    return () => window.removeEventListener('astore:plan-required', onPlan)
  }, [props.role, router, user?.role])

  // Garde-fou dev : si le rôle n'est pas fourni, on le voit tout de suite.
  if (process.env.NODE_ENV !== 'production' && !props.role) {
    console.error(
      '[DashboardShell] La prop "role" est obligatoire (ex. role="vendeur"). ' +
        'Sans elle, le shell reste bloqué sur le loader.',
    )
  }

  // Employé d'une boutique : seulement les pages de son rôle (Laravel vérifie aussi chaque action)
  const staffAllowed = props.role === 'vendeur' && !!user?.staffOf && canUseVendorArea(user, vendorPageArea(pathname ?? ''))

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace(
        `/connexion?redirect=${encodeURIComponent(window.location.pathname)}`,
      )
      return
    }
    if (user.role !== props.role && !staffAllowed) {
      router.replace(homeFor(user))
    }
  }, [loading, user, props.role, router, staffAllowed])

  const unauthorized = !props.role || (user != null && user.role !== props.role && !staffAllowed)

  if (loading || !user || unauthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // La 2FA est obligatoire uniquement pour l'admin, et pas sur la page de sécurité elle-même
  const needsTwoFactor =
    user.role === 'admin' &&
    !user.twoFactorEnabled &&
    pathname !== '/admin/securite'

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar />

      <main className="min-h-screen lg:pl-64">
        <LegalBanner />

        <div className="flex h-14 items-center justify-end border-b border-border px-6 lg:px-8">
          <AppearanceButton />
          <NotificationBell />
        </div>

        <div className="p-6 lg:p-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">{props.title}</h1>
              {props.description && (
                <p className="mt-1 text-muted-foreground">{props.description}</p>
              )}
            </div>
            {props.actions}
          </div>

          {props.role === 'vendeur' && <VendorStatusBanner />}

          {needsTwoFactor ? (
            <Card className="max-w-xl border-amber-300">
              <CardContent className="space-y-3 p-6">
                <p className="font-medium">Activez la double authentification</p>
                <p className="text-sm text-muted-foreground">
                  Elle est obligatoire pour accéder à l'administration. Cela prend deux minutes.
                </p>
                <Button asChild>
                  <Link href="/admin/securite">Activer maintenant</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            props.children
          )}
        </div>
      </main>
    </div>
  )
}