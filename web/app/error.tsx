'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/brand/brand-logo'
import { reportClientError } from '@/lib/report-error'

/** Une page a planté : on le dit simplement, on propose de réessayer, et l'équipe est prévenue. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportClientError(error, 'page') }, [error])

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-5 bg-background px-4 text-center">
      <BrandLogo variant="horizontal" size={30} />
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">Oups, quelque chose s’est mal passé</h1>
        <p className="max-w-md text-muted-foreground">
          Cette page n’a pas pu s’afficher. Notre équipe a été prévenue. Vos commandes et paiements ne sont pas touchés.
        </p>
        {error.digest && <p className="text-xs text-muted-foreground">Référence : {error.digest}</p>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset} className="gap-2"><RotateCcw className="h-4 w-4" />Réessayer</Button>
        <Button variant="outline" className="gap-2 bg-transparent" asChild><Link href="/"><Home className="h-4 w-4" />Accueil</Link></Button>
      </div>
    </main>
  )
}
