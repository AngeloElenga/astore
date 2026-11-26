"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, Gift, Loader2, Share2 } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/components/providers/auth-provider"
import { api } from "@/lib/api"
import { formatMoney } from "@/lib/format"
import { giftHref, OCCASIONS, wishlistLink, type Wishlist, type WishlistItem } from "@/lib/wishlists"

/** Lien partagé d'une liste d'envies : les proches choisissent un article et l'offrent. */
export default function PublicWishlistPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const { user } = useAuth()
  const [list, setList] = useState<Wishlist | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    api.get<{ data: Wishlist }>(`/wishlists/${encodeURIComponent(code)}`)
      .then((r) => setList(r.data))
      .catch(() => setMissing(true))
  }, [code])

  function offer(item: WishlistItem) {
    if (!list) return
    const href = giftHref(list, item)
    router.push(user ? href : `/connexion?redirect=${encodeURIComponent(href)}`)
  }

  async function share() {
    if (!list) return
    const text = `${list.title} : la liste d'envies de ${list.ownerName} sur AStore. Choisissez un cadeau, il sera marqué « offert ». ${wishlistLink(list.code)}`
    if (navigator.share) {
      await navigator.share({ title: list.title, text }).catch(() => null)
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank")
    }
  }

  const occ = list ? OCCASIONS.find((o) => o.value === list.occasion) : null
  const canGive = !!list && list.isOpen && !list.isOwner && (!user || user.role === "client")

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          {!list && !missing && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {missing && (
            <div className="space-y-3 text-center">
              <p className="text-muted-foreground">Cette liste n&apos;existe pas ou n&apos;est plus disponible.</p>
              <Button asChild variant="outline" className="bg-transparent"><Link href="/produits">Voir les produits</Link></Button>
            </div>
          )}

          {list && (
            <>
              <div className="space-y-2 text-center">
                <p className="text-4xl">{occ?.emoji ?? "🎁"}</p>
                <h1 className="text-3xl font-bold text-foreground">{list.title}</h1>
                <p className="text-muted-foreground">
                  La liste de <span translate="no">{list.ownerName}</span> · {list.occasionLabel}
                  {list.eventDate ? ` · ${new Date(list.eventDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}
                </p>
                {list.message && <p className="mx-auto max-w-xl whitespace-pre-line text-sm">{list.message}</p>}
                <p className="text-sm text-muted-foreground">
                  {list.deliveryMode === "owner"
                    ? <>🚚 Le cadeau est livré directement chez {list.ownerName}{list.deliveryArea ? ` (${list.deliveryArea})` : ""}. Vous n&apos;avez pas d&apos;adresse à donner.</>
                    : <>🚚 Le cadeau est livré chez vous, pour que vous l&apos;apportiez.</>}
                </p>
                <Button size="sm" className="gap-1 bg-green-600 hover:bg-green-700" onClick={share}><Share2 className="h-4 w-4" />Partager la liste</Button>
              </div>

              {!list.isOpen && <p className="rounded-md bg-muted p-3 text-center text-sm">Cette liste est fermée par son organisateur.</p>}
              {list.isOwner && <p className="rounded-md bg-muted p-3 text-center text-sm">C&apos;est votre liste. <Link href="/compte/listes" className="text-primary hover:underline">La gérer</Link></p>}

              <div className="grid gap-3 sm:grid-cols-2">
                {list.items.map((i) => {
                  const done = i.remaining <= 0
                  return (
                    <Card key={i.id} className={done ? "opacity-70" : ""}>
                      <CardContent className="flex gap-3 p-4">
                        {i.product?.image
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={i.product.image} alt="" className="h-20 w-20 rounded object-cover" />
                          : <div className="flex h-20 w-20 items-center justify-center rounded bg-muted"><Gift className="h-6 w-6 text-muted-foreground" /></div>}
                        <div className="min-w-0 flex-1 space-y-1">
                          {i.product
                            ? <Link href={`/produits/${i.product.id}`} className="line-clamp-2 text-sm font-medium hover:underline">{i.product.name}</Link>
                            : <p className="text-sm text-muted-foreground">Produit retiré</p>}
                          {i.variant && <p className="text-xs text-muted-foreground">{i.variant.label}</p>}
                          {i.product && <p className="text-sm font-semibold">{formatMoney(i.product.price, i.product.currency)}</p>}
                          {i.note && <p className="text-xs italic text-muted-foreground">« {i.note} »</p>}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {done
                              ? <Badge className="gap-1 bg-green-100 text-green-800"><Check className="h-3 w-3" />Déjà offert</Badge>
                              : <>
                                  {i.quantity > 1 && <span className="text-xs text-muted-foreground">Encore {i.remaining} sur {i.quantity}</span>}
                                  {canGive && i.product?.available && <Button size="sm" className="gap-1" onClick={() => offer(i)}><Gift className="h-4 w-4" />Offrir</Button>}
                                  {i.product && !i.product.available && <span className="text-xs text-muted-foreground">Indisponible pour le moment</span>}
                                </>}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
              {list.items.length === 0 && <p className="text-center text-sm text-muted-foreground">Cette liste est encore vide.</p>}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
