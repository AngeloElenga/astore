'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ListPlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { api, ApiError } from '@/lib/api'
import type { Product, ProductVariant } from '@/lib/api-types'
import type { Wishlist } from '@/lib/wishlists'

/** « Ajouter à ma liste » (mariage, anniversaire, naissance) depuis la fiche produit. */
export function AddToWishlist({ product, variant }: { product: Product; variant: ProductVariant | null }) {
  const enabled = useFeature('wishlists')
  const { user } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState<Wishlist[] | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  if (!enabled || (user && user.role !== 'client')) return null

  async function openDialog() {
    if (!user) {
      router.push(`/connexion?redirect=${encodeURIComponent(`/produits/${product.id}`)}`)
      return
    }
    if (product.hasVariants && !variant) {
      toast.error('Choisissez d’abord l’option (taille, couleur…).')
      return
    }
    setOpen(true)
    api.get<{ data: Wishlist[] }>('/me/wishlists').then((r) => setLists(r.data)).catch(() => setLists([]))
  }

  async function add(list: Wishlist) {
    if (!list.id) return
    setBusy(list.id)
    try {
      await api.post(`/me/wishlists/${list.id}/items`, { product_id: product.id, variant_id: variant?.id ?? undefined, quantity: 1 })
      toast.success(`Ajouté à « ${list.title} ».`)
      setOpen(false)
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Ajout impossible.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Button variant="outline" className="w-full gap-2 bg-transparent" onClick={openDialog}>
        <ListPlus className="h-4 w-4" />Ajouter à ma liste d&apos;envies
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter à une liste</DialogTitle>
            <DialogDescription>Vos proches pourront l&apos;offrir depuis le lien de la liste.</DialogDescription>
          </DialogHeader>
          {lists === null && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          {lists?.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Vous n&apos;avez pas encore de liste. <Link href="/compte/listes" className="text-primary hover:underline">Créer une liste</Link>
            </p>
          )}
          <div className="space-y-2">
            {lists?.map((l) => (
              <Button key={l.code} variant="outline" className="w-full justify-between bg-transparent" disabled={busy !== null} onClick={() => add(l)}>
                <span className="truncate">{l.title}</span>
                {busy === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="text-xs text-muted-foreground">{l.items.length} article(s)</span>}
              </Button>
            ))}
          </div>
          {lists && lists.length > 0 && <Link href="/compte/listes" className="text-sm text-primary hover:underline">Gérer mes listes</Link>}
        </DialogContent>
      </Dialog>
    </>
  )
}
