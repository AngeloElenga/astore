"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Copy, Gift, Loader2, Lock, Minus, Plus, Share2, Trash2, Unlock } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { Address } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { OCCASIONS, wishlistLink, type Occasion, type Wishlist } from "@/lib/wishlists"

interface Form { title: string; occasion: Occasion; event_date: string; message: string; delivery_mode: "owner" | "buyer"; address_id: string }
const EMPTY: Form = { title: "", occasion: "wedding", event_date: "", message: "", delivery_mode: "owner", address_id: "" }

const errorOf = (e: unknown, fallback: string) => (e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback)

/** Mes listes d'envies : créer, partager, suivre ce qui a été offert. */
export default function MyWishlistsPage() {
  const [lists, setLists] = useState<Wishlist[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get<{ data: Wishlist[] }>("/me/wishlists").then((r) => setLists(r.data)).catch(() => setFailed(true))
  }, [])
  useEffect(() => {
    load()
    api.get<Address[]>("/addresses").then(setAddresses).catch(() => null)
  }, [load])

  const replace = (l: Wishlist) => setLists((all) => (all ?? []).map((x) => (x.id === l.id ? l : x)))

  function startNew() {
    const def = addresses.find((a) => a.isDefault) ?? addresses[0]
    setEditing(null)
    setForm({ ...EMPTY, address_id: def ? String(def.id) : "" })
  }

  function startEdit(l: Wishlist) {
    setEditing(l.id ?? null)
    setForm({ title: l.title, occasion: l.occasion, event_date: l.eventDate ?? "", message: l.message ?? "", delivery_mode: l.deliveryMode, address_id: l.addressId ? String(l.addressId) : "" })
  }

  async function save() {
    if (!form) return
    setBusy(true)
    const body = {
      title: form.title.trim(), occasion: form.occasion, event_date: form.event_date || null, message: form.message.trim() || null,
      delivery_mode: form.delivery_mode, address_id: form.delivery_mode === "owner" && form.address_id ? Number(form.address_id) : null,
    }
    try {
      if (editing) {
        replace((await api.put<{ data: Wishlist }>(`/me/wishlists/${editing}`, body)).data)
        toast.success("Liste mise à jour.")
      } else {
        const r = await api.post<{ data: Wishlist }>("/me/wishlists", body)
        setLists((all) => [r.data, ...(all ?? [])])
        toast.success("Liste créée. Ajoutez des articles depuis les fiches produits.")
      }
      setForm(null)
    } catch (e) {
      toast.error(errorOf(e, "Enregistrement impossible."))
    } finally {
      setBusy(false)
    }
  }

  async function toggleOpen(l: Wishlist) {
    try {
      replace((await api.put<{ data: Wishlist }>(`/me/wishlists/${l.id}`, { is_open: !l.isOpen })).data)
    } catch (e) {
      toast.error(errorOf(e, "Modification impossible."))
    }
  }

  async function remove(l: Wishlist) {
    if (!window.confirm(`Supprimer la liste « ${l.title} » ? Le lien ne fonctionnera plus.`)) return
    try {
      await api.delete(`/me/wishlists/${l.id}`)
      setLists((all) => (all ?? []).filter((x) => x.id !== l.id))
    } catch (e) {
      toast.error(errorOf(e, "Suppression impossible."))
    }
  }

  async function setQty(l: Wishlist, itemId: number, quantity: number) {
    try {
      replace((await api.patch<{ data: Wishlist }>(`/me/wishlists/${l.id}/items/${itemId}`, { quantity })).data)
    } catch (e) {
      toast.error(errorOf(e, "Modification impossible."))
    }
  }

  async function removeItem(l: Wishlist, itemId: number) {
    try {
      replace((await api.delete<{ data: Wishlist }>(`/me/wishlists/${l.id}/items/${itemId}`)).data)
    } catch (e) {
      toast.error(errorOf(e, "Retrait impossible."))
    }
  }

  async function share(l: Wishlist) {
    const link = wishlistLink(l.code)
    const text = `${l.title} : voici ma liste d'envies sur AStore. Choisissez un cadeau, il sera marqué « offert » pour éviter les doublons. ${link}`
    if (navigator.share) {
      await navigator.share({ title: l.title, text }).catch(() => null)
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank")
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Mes listes d&apos;envies</h1>
              <p className="mt-2 text-muted-foreground">Mariage, anniversaire, naissance : partagez votre liste, vos proches choisissent et offrent.</p>
            </div>
            {lists && !form && <Button className="gap-2" onClick={startNew}><Plus className="h-4 w-4" />Nouvelle liste</Button>}
          </div>

          {!lists && !failed && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {failed && <p className="text-muted-foreground">Les listes d&apos;envies ne sont pas disponibles pour le moment.</p>}

          {form && (
            <Card>
              <CardHeader><CardTitle className="text-base">{editing ? "Modifier la liste" : "Nouvelle liste"}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="wl-title">Titre</Label>
                  <Input id="wl-title" value={form.title} maxLength={120} placeholder="Ex. : Mariage de Grâce et Patrick" onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Occasion</Label>
                    <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value as Occasion })}>
                      {OCCASIONS.map((o) => <option key={o.value} value={o.value}>{o.emoji} {o.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="wl-date">Date (facultatif)</Label>
                    <Input id="wl-date" type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wl-msg">Message pour vos proches (facultatif)</Label>
                  <Textarea id="wl-msg" rows={3} maxLength={1000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Livraison des cadeaux</Label>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="radio" className="mt-1" checked={form.delivery_mode === "owner"} onChange={() => setForm({ ...form, delivery_mode: "owner" })} />
                    <span>Chez moi. <span className="text-muted-foreground">Mon adresse reste cachée : les invités ne voient que la commune.</span></span>
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="radio" className="mt-1" checked={form.delivery_mode === "buyer"} onChange={() => setForm({ ...form, delivery_mode: "buyer" })} />
                    <span>Chez la personne qui offre. <span className="text-muted-foreground">Elle apporte le cadeau elle-même.</span></span>
                  </label>
                  {form.delivery_mode === "owner" && (
                    addresses.length === 0
                      ? <p className="text-sm text-destructive">Ajoutez d&apos;abord une adresse dans <Link href="/compte/adresses" className="underline">Mes adresses</Link>.</p>
                      : (
                        <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.address_id} onChange={(e) => setForm({ ...form, address_id: e.target.value })}>
                          <option value="">Choisir l&apos;adresse de réception</option>
                          {addresses.map((a) => <option key={a.id} value={a.id}>{a.label} · {a.street}, {a.district ?? a.city}</option>)}
                        </select>
                      )
                  )}
                </div>
                <div className="flex gap-2">
                  <Button onClick={save} disabled={busy || form.title.trim().length < 3 || (form.delivery_mode === "owner" && !form.address_id)}>
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer
                  </Button>
                  <Button variant="outline" className="bg-transparent" onClick={() => setForm(null)}>Annuler</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {lists?.length === 0 && !form && (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">
              Pas encore de liste. Créez-en une, puis touchez « Ajouter à ma liste d&apos;envies » sur les produits qui vous plaisent.
            </CardContent></Card>
          )}

          {lists?.map((l) => {
            const occ = OCCASIONS.find((o) => o.value === l.occasion)
            const offered = l.items.reduce((n, i) => n + i.taken, 0)
            return (
              <Card key={l.code}>
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <CardTitle className="text-lg">{occ?.emoji} {l.title}</CardTitle>
                    <div className="flex gap-1">
                      {!l.isOpen && <Badge variant="secondary">Fermée</Badge>}
                      <Badge variant="outline">{offered} offert(s)</Badge>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {l.occasionLabel}{l.eventDate ? ` · ${new Date(l.eventDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}
                    {" · "}{l.deliveryMode === "owner" ? `livré chez vous (${l.deliveryArea ?? "adresse à choisir"})` : "livré chez la personne qui offre"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" className="gap-1 bg-green-600 hover:bg-green-700" onClick={() => share(l)}><Share2 className="h-4 w-4" />Partager</Button>
                    <Button size="sm" variant="outline" className="gap-1 bg-transparent" onClick={() => navigator.clipboard.writeText(wishlistLink(l.code)).then(() => toast.success("Lien copié."))}><Copy className="h-4 w-4" />Copier le lien</Button>
                    <Button size="sm" variant="outline" className="bg-transparent" asChild><Link href={`/liste/${l.code}`}>Voir comme un invité</Link></Button>
                    <Button size="sm" variant="ghost" onClick={() => startEdit(l)}>Modifier</Button>
                    <Button size="sm" variant="ghost" className="gap-1" onClick={() => toggleOpen(l)}>
                      {l.isOpen ? <><Lock className="h-4 w-4" />Fermer</> : <><Unlock className="h-4 w-4" />Rouvrir</>}
                    </Button>
                    <Button size="sm" variant="ghost" className="gap-1 text-destructive" onClick={() => remove(l)}><Trash2 className="h-4 w-4" />Supprimer</Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {l.items.length === 0 && (
                    <p className="text-sm text-muted-foreground">Liste vide. <Link href="/produits" className="text-primary hover:underline">Parcourir les produits</Link> et toucher « Ajouter à ma liste d&apos;envies ».</p>
                  )}
                  {l.items.map((i) => (
                    <div key={i.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
                      {i.product?.image
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={i.product.image} alt="" className="h-12 w-12 rounded object-cover" />
                        : <div className="flex h-12 w-12 items-center justify-center rounded bg-muted"><Gift className="h-5 w-5 text-muted-foreground" /></div>}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{i.product?.name ?? "Produit retiré"}{i.variant ? ` · ${i.variant.label}` : ""}</p>
                        <p className="text-xs text-muted-foreground">
                          {i.product ? formatMoney(i.product.price, i.product.currency) : ""} · offert {i.taken}/{i.quantity}
                          {i.givers && i.givers.length > 0 ? ` par ${i.givers.join(", ")}` : ""}
                          {i.product && !i.product.available ? " · indisponible" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="outline" className="h-8 w-8 bg-transparent" aria-label="Moins" disabled={i.quantity <= Math.max(1, i.taken)} onClick={() => setQty(l, i.id, i.quantity - 1)}><Minus className="h-3 w-3" /></Button>
                        <span className="w-6 text-center text-sm">{i.quantity}</span>
                        <Button size="icon" variant="outline" className="h-8 w-8 bg-transparent" aria-label="Plus" disabled={i.quantity >= 50} onClick={() => setQty(l, i.id, i.quantity + 1)}><Plus className="h-3 w-3" /></Button>
                        {i.taken === 0 && <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Retirer" onClick={() => removeItem(l, i.id)}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </main>
      <Footer />
    </div>
  )
}
