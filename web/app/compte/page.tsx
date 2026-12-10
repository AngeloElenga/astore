"use client"

import React, { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  Camera, CheckCircle2, ChevronRight, CreditCard, Edit, Heart, Loader2, Mail, MapPin, Package, Phone, Save,
  Settings, Shield, ShoppingBag, Store, Truck, User as UserIcon, XCircle,
} from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { CatalogProductCard } from "@/components/products/catalog-product-card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/components/providers/auth-provider"
import { useFavorites, useFavoriteShops } from "@/components/providers/favorites-provider"
import { ShopCard } from "@/components/storefront/shop-card"
import { api, ApiError } from "@/lib/api"
import type { ClientStats, Currency, Order, OrderStatus, Paginated, Product, ShopCard as Shop } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { ORDER_STATUS } from "@/lib/labels"
import { compressImage } from "@/lib/image"

const TABS = ["profil", "commandes", "favoris", "securite"]

const STATUS_COLOR: Record<OrderStatus, string> = {
  en_attente: "bg-yellow-100 text-yellow-700",
  acceptee: "bg-blue-100 text-blue-700",
  en_preparation: "bg-purple-100 text-purple-700",
  prete: "bg-purple-100 text-purple-700",
  en_livraison: "bg-blue-100 text-blue-700",
  livree: "bg-green-100 text-green-700",
  annulee: "bg-red-100 text-red-700",
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
const initials = (name: string) => name.split(" ").map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase()

function AccountContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, loading, refresh } = useAuth()
  const { has } = useFavorites()
  const { has: followsShop } = useFavoriteShops()
  const fileInput = useRef<HTMLInputElement>(null)

  const requestedTab = searchParams.get("tab") ?? "profil"
  const [tab, setTab] = useState(TABS.includes(requestedTab) ? requestedTab : "profil")

  const [name, setName] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [stats, setStats] = useState<ClientStats | null>(null)
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [favorites, setFavorites] = useState<Product[] | null>(null)
  const [favoriteShops, setFavoriteShops] = useState<Shop[] | null>(null)

  // L'onglet suit l'adresse (lien « Mes favoris » de l'en-tête)
  useEffect(() => {
    if (TABS.includes(requestedTab)) setTab(requestedTab)
  }, [requestedTab])

  useEffect(() => {
    if (loading) return
    if (!user) router.replace("/connexion?redirect=/compte")
    else if (user.role !== "client") router.replace("/compte/parametres")   // cette page est celle des clients
  }, [loading, user, router])

  useEffect(() => {
    if (user) setName(user.name)
  }, [user])

  useEffect(() => {
    if (user?.role !== "client") return

    api.get<ClientStats>("/me/stats").then(setStats).catch(() => null)
    api.get<Paginated<Order>>("/orders").then((r) => setOrders(r.data.slice(0, 3))).catch(() => setOrders([]))
    api.get<Paginated<Product>>("/me/favorites").then((r) => setFavorites(r.data)).catch(() => setFavorites([]))
    api.get<{ data: Shop[] }>("/me/favorite-vendors").then((r) => setFavoriteShops(r.data)).catch(() => setFavoriteShops([]))
  }, [user?.id, user?.role])

  async function saveName() {
    setSaving(true)
    try {
      await api.patch("/me/profile", { name })
      await refresh()
      setIsEditing(false)
      toast.success("Profil mis à jour.")
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Enregistrement impossible.")
    } finally {
      setSaving(false)
    }
  }

  async function uploadAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    const body = new FormData()
    body.append("avatar", await compressImage(file, 800))
    setUploading(true)
    try {
      await api.post("/me/avatar", body)
      await refresh()
      toast.success("Photo mise à jour.")
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Envoi impossible.")
    } finally {
      setUploading(false)
    }
  }

  if (loading || !user || user.role !== "client") {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="flex flex-1 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></main>
        <Footer />
      </div>
    )
  }

  const spent = stats ? (Object.entries(stats.spent) as [Currency, number][]).filter(([, amount]) => amount > 0) : []
  // Un cœur retiré fait disparaître la carte tout de suite, sans recharger
  const shownFavorites = favorites?.filter((product) => has(product.id)) ?? null
  const shownShops = favoriteShops?.filter((shop) => followsShop(shop.id)) ?? null

  const verified = (ok: boolean) => ok
    ? <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" />Vérifié</Badge>
    : <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Non vérifié</Badge>

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 py-8">
          {/* En-tête profil */}
          <div className="mb-8 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 lg:p-8">
            <div className="flex flex-col items-center gap-6 lg:flex-row">
              <div className="relative">
                <Avatar className="h-24 w-24 border-4 border-background shadow-lg lg:h-32 lg:w-32">
                  {user.avatar && <AvatarImage src={user.avatar} alt={user.name} />}
                  <AvatarFallback className="text-2xl">{initials(user.name)}</AvatarFallback>
                </Avatar>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={uploadAvatar} />
                <button
                  type="button"
                  aria-label="Changer ma photo"
                  disabled={uploading}
                  onClick={() => fileInput.current?.click()}
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-110"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                </button>
              </div>

              <div className="flex-1 text-center lg:text-left">
                <h1 className="text-2xl font-bold text-foreground lg:text-3xl">{user.name}</h1>
                <p className="mt-1 text-muted-foreground">{user.email}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2 lg:justify-start">
                  <Badge variant="secondary">Client depuis le {formatDate(user.createdAt)}</Badge>
                  {stats && (
                    <Badge className="bg-green-100 text-green-700">
                      {stats.ordersCount} commande{stats.ordersCount > 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/produits"><ShoppingBag className="mr-2 h-4 w-4" />Continuer mes achats</Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/compte/parametres"><Settings className="mr-2 h-4 w-4" />Paramètres</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Chiffres */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={<Package className="h-6 w-6 text-blue-600" />} tone="bg-blue-100" label="Commandes">{stats?.ordersCount ?? "—"}</StatCard>
            <StatCard icon={<Heart className="h-6 w-6 text-pink-600" />} tone="bg-pink-100" label="Favoris">{stats?.favoritesCount ?? "—"}</StatCard>
            <StatCard icon={<CreditCard className="h-6 w-6 text-green-600" />} tone="bg-green-100" label="Dépensés (commandes livrées)">
              {!stats ? "—" : spent.length === 0 ? "0" : (
                <span className="flex flex-col text-lg leading-tight">
                  {spent.map(([currency, amount]) => <span key={currency}>{formatMoney(amount, currency)}</span>)}
                </span>
              )}
            </StatCard>
            <StatCard icon={<Truck className="h-6 w-6 text-orange-600" />} tone="bg-orange-100" label="En cours">{stats?.inProgress ?? "—"}</StatCard>
          </div>

          {/* Onglets */}
          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
              <TabsTrigger value="profil" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><UserIcon className="mr-2 h-4 w-4" />Profil</TabsTrigger>
              <TabsTrigger value="commandes" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Package className="mr-2 h-4 w-4" />Commandes</TabsTrigger>
              <TabsTrigger value="favoris" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Heart className="mr-2 h-4 w-4" />Favoris</TabsTrigger>
              <TabsTrigger value="securite" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Shield className="mr-2 h-4 w-4" />Sécurité</TabsTrigger>
            </TabsList>

            {/* Profil */}
            <TabsContent value="profil">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Informations personnelles</CardTitle>
                  {isEditing ? (
                    <Button onClick={saveName} size="sm" disabled={saving || name.trim().length < 2}>
                      {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Enregistrer
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" />Modifier</Button>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="nom">Nom complet</Label>
                      <div className="relative">
                        <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="nom" value={name} onChange={(e) => setName(e.target.value)} disabled={!isEditing} className="pl-10" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">Email {verified(user.emailVerified)}</Label>
                      <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                        <Mail className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{user.email}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">Téléphone {verified(user.phoneVerified)}</Label>
                      <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />{user.phone ? `+${user.phone}` : "Aucun"}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Adresses de livraison</Label>
                      <Button variant="outline" className="w-full justify-start bg-transparent font-normal" asChild>
                        <Link href="/compte/adresses"><MapPin className="mr-2 h-4 w-4" />Gérer mes adresses</Link>
                      </Button>
                    </div>
                  </div>
                  <p className="mt-6 text-sm text-muted-foreground">
                    L'email et le téléphone se changent dans les{" "}
                    <Link href="/compte/parametres" className="font-medium text-primary hover:underline">paramètres</Link>, car ils demandent un code de vérification.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Commandes */}
            <TabsContent value="commandes">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Mes commandes récentes</CardTitle>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/compte/commandes">Voir tout<ChevronRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {orders === null ? (
                    <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
                  ) : orders.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground">Aucune commande pour le moment.</p>
                  ) : (
                    <div className="space-y-4">
                      {orders.map((order) => {
                        const count = (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
                        return (
                          <Link key={order.id} href={`/suivi/${order.id}`} className="flex items-center justify-between gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/50">
                            <div className="flex min-w-0 items-center gap-4">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                                <ShoppingBag className="h-6 w-6 text-primary" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">{order.orderNumber}</p>
                                <p className="text-sm text-muted-foreground">{formatDate(order.createdAt)} · {count} article{count > 1 ? "s" : ""}</p>
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <p className="font-semibold text-foreground">
                                {formatMoney(order.chargeAmount ?? order.total, order.paymentCurrency ?? order.currency)}
                              </p>
                              <Badge className={STATUS_COLOR[order.status]}>{ORDER_STATUS[order.status]}</Badge>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Favoris : produits et boutiques */}
            <TabsContent value="favoris">
              <Card>
                <CardHeader><CardTitle>Mes favoris</CardTitle></CardHeader>
                <CardContent>
                  <Tabs defaultValue="produits">
                    <TabsList className="mb-4">
                      <TabsTrigger value="produits"><Heart className="mr-2 h-4 w-4" />Produits{shownFavorites ? ` (${shownFavorites.length})` : ""}</TabsTrigger>
                      <TabsTrigger value="boutiques"><Store className="mr-2 h-4 w-4" />Boutiques{shownShops ? ` (${shownShops.length})` : ""}</TabsTrigger>
                    </TabsList>

                    <TabsContent value="produits">
                      {shownFavorites === null ? (
                        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-64 w-full" />)}</div>
                      ) : shownFavorites.length === 0 ? (
                        <div className="py-8 text-center">
                          <Heart className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                          <p className="text-muted-foreground">Aucun produit favori. Touchez le cœur d&apos;un produit pour le retrouver ici.</p>
                          <Button className="mt-4" asChild><Link href="/produits">Parcourir les produits</Link></Button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                          {shownFavorites.map((product) => <CatalogProductCard key={product.id} product={product} />)}
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="boutiques">
                      {shownShops === null ? (
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-56 w-full" />)}</div>
                      ) : shownShops.length === 0 ? (
                        <div className="py-8 text-center">
                          <Store className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                          <p className="text-muted-foreground">Aucune boutique suivie. Touchez le cœur d&apos;une boutique pour la retrouver ici.</p>
                          <Button className="mt-4" asChild><Link href="/vendeurs">Parcourir les boutiques</Link></Button>
                        </div>
                      ) : (
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {shownShops.map((shop) => <ShopCard key={shop.id} shop={shop} />)}
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sécurité */}
            <TabsContent value="securite">
              <Card>
                <CardHeader><CardTitle>Sécurité du compte</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3"><Phone className="h-5 w-5 text-muted-foreground" /><p className="font-medium">Téléphone</p></div>
                    {user.phoneVerified ? verified(true) : <Button size="sm" asChild><Link href="/verification">Vérifier</Link></Button>}
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3"><Mail className="h-5 w-5 text-muted-foreground" /><p className="font-medium">Email</p></div>
                    {user.emailVerified ? verified(true) : <Button size="sm" asChild><Link href="/verification-email">Vérifier</Link></Button>}
                  </div>
                  <p className="border-t pt-4 text-sm text-muted-foreground">
                    Mot de passe, notifications WhatsApp, téléchargement de vos données et suppression du compte se gèrent dans les paramètres.
                  </p>
                  <Button variant="outline" className="bg-transparent" asChild>
                    <Link href="/compte/parametres"><Settings className="mr-2 h-4 w-4" />Ouvrir les paramètres</Link>
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      <Footer />
    </div>
  )
}

function StatCard({ icon, tone, label, children }: { icon: React.ReactNode; tone: string; label: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</div>
        <div>
          <div className="text-2xl font-bold text-foreground">{children}</div>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AccountPage() {
  return (
    <Suspense fallback={null}>
      <AccountContent />
    </Suspense>
  )
}