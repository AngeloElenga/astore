"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Ban, Check, Eye, EyeOff, ListChecks, Loader2, Pencil, Plus, Sparkles, Star, Trash2 } from "lucide-react"
import { CategoryAttributesDialog } from "@/components/admin/category-attributes-dialog"
import { CategoryIconPicker } from "@/components/admin/category-icon-picker"
import { CategoryIcon } from "@/components/categories/category-icon"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { Category, LaravelPage, Paginated, VendorProduct } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { formatDateTime } from "@/lib/labels"

type AdminCategory = Category & { isActive: boolean; position: number }
interface Rating { id: number; orderId: number; rater: string; ratee: string; role: string; score: number; comment: string | null; hidden: boolean; createdAt: string }

const message = (e: unknown, fallback: string) => e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : fallback

export default function AdminCatalogPage() {
  const [categories, setCategories] = useState<AdminCategory[] | null>(null)
  const [products, setProducts] = useState<Paginated<VendorProduct> | null>(null)
  const [ratings, setRatings] = useState<LaravelPage<Rating> | null>(null)

  const [editing, setEditing] = useState<Partial<AdminCategory> | null>(null)
  const [specsOf, setSpecsOf] = useState<AdminCategory | null>(null)
  const [blocking, setBlocking] = useState<VendorProduct | null>(null)
  const [reason, setReason] = useState("")
  const [productFilter, setProductFilter] = useState("")

  const load = useCallback(() => {
    api.get<AdminCategory[]>("/admin/categories").then(setCategories).catch(() => setCategories([]))
    api.get<Paginated<VendorProduct>>(`/admin/products${productFilter ? `?status=${productFilter}` : ""}`).then(setProducts).catch(() => null)
    api.get<LaravelPage<Rating>>("/admin/ratings").then(setRatings).catch(() => null)
  }, [productFilter])

  useEffect(() => { load() }, [load])

  async function call(promise: Promise<unknown>, success: string) {
    try {
      await promise
      toast.success(success)
      load()
      return true
    } catch (e) {
      toast.error(message(e, "Action impossible."))
      return false
    }
  }

  async function saveCategory() {
    if (!editing) return
    const body = { name: editing.name, description: editing.description || null, icon: editing.icon || null, is_active: editing.isActive ?? true, position: editing.position ?? 0 }
    const ok = await call(
      editing.id ? api.patch(`/admin/categories/${editing.id}`, body) : api.post("/admin/categories", body),
      editing.id ? "Catégorie modifiée." : "Catégorie créée.",
    )
    if (ok) setEditing(null)
  }

  async function block() {
    if (!blocking) return
    const ok = await call(api.post(`/admin/products/${blocking.id}/block`, { reason: reason.trim() }), "Produit bloqué : il n'est plus visible et le vendeur est prévenu.")
    if (ok) { setBlocking(null); setReason("") }
  }

  return (
    <DashboardShell role="admin" title="Catalogue" description="Catégories, produits et avis">
      <Tabs defaultValue="categories" className="space-y-6">
        <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
          <TabsTrigger value="categories" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Catégories</TabsTrigger>
          <TabsTrigger value="produits" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Produits</TabsTrigger>
          <TabsTrigger value="avis" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Avis</TabsTrigger>
        </TabsList>

        {/* Catégories */}
        <TabsContent value="categories" className="space-y-4">
          <Button className="gap-2" onClick={() => setEditing({ name: "", isActive: true, position: 0 })}><Plus className="h-4 w-4" />Nouvelle catégorie</Button>
          {!categories && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories?.map((c) => (
              <Card key={c.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><CategoryIcon icon={c.icon} className="h-5 w-5" /></span>
                    <div className="min-w-0">
                    <p className="font-medium">{c.name} {!c.isActive && <Badge variant="secondary">Masquée</Badge>}</p>
                    <p className="text-sm text-muted-foreground">{c.productCount ?? 0} produit(s) · ordre {c.position}</p>
                    </div>
                  </div>
                  <div className="flex">
                    <Button variant="ghost" size="icon" aria-label="Caractéristiques" title="Caractéristiques et variantes" onClick={() => setSpecsOf(c)}><ListChecks className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label="Supprimer" className="hover:text-destructive"
                      onClick={() => window.confirm(`Supprimer « ${c.name} » ?`) && call(api.delete(`/admin/categories/${c.id}`), "Catégorie supprimée.")}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Une catégorie qui contient des produits ne peut pas être supprimée : masquez-la plutôt.</p>
        </TabsContent>

        {/* Produits */}
        <TabsContent value="produits" className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {[["", "Tous"], ["ai_flagged", "Signalés par l'IA"], ["blocked", "Bloqués"], ["inactive", "Masqués par le vendeur"]].map(([value, label]) => (
              <Button key={value} size="sm" variant={productFilter === value ? "default" : "outline"} className={productFilter === value ? "gap-1" : "gap-1 bg-transparent"} onClick={() => setProductFilter(value)}>
                {value === "ai_flagged" && <Sparkles className="h-3 w-3" />}{label}
              </Button>
            ))}
          </div>
          {products?.data.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucun produit ici.</p>}
          {products?.data.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbnails[0] && <img src={p.thumbnails[0]} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/produits/${p.id}`} target="_blank" className="font-medium hover:text-primary">{p.name}</Link>
                  <p className="text-sm text-muted-foreground">{p.vendor?.name} · {formatMoney(p.price, p.currency)} · stock {p.stock}</p>
                  {p.blocked && <p className="text-sm text-destructive">Bloqué{p.blockedReason ? ` : ${p.blockedReason}` : ""}</p>}
                  {p.aiFlag && (
                    <p className="mt-1 flex items-start gap-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">
                      <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                      <span><strong>IA : {p.aiFlag.label}</strong>{p.aiFlag.confidence !== null ? ` (${Math.round(p.aiFlag.confidence * 100)} %)` : ""}{p.aiFlag.reason ? ` — ${p.aiFlag.reason}` : ""}</span>
                    </p>
                  )}
                  {p.thumbnails.length === 0 && <p className="text-xs text-amber-700">Sans photo</p>}
                </div>
                <div className="flex gap-2">
                  {p.aiFlag && !p.blocked && (
                    <Button size="sm" variant="outline" className="gap-1 bg-transparent" onClick={() => call(api.post(`/admin/products/${p.id}/ai-clear`), "Signalement levé.")}>
                      <Check className="h-3 w-3" />Rien à signaler
                    </Button>
                  )}
                  {p.blocked
                    ? <Button size="sm" variant="outline" className="bg-transparent" onClick={() => call(api.post(`/admin/products/${p.id}/unblock`), "Produit débloqué.")}>Débloquer</Button>
                    : <Button size="sm" variant="outline" className="gap-1 bg-transparent text-destructive" onClick={() => setBlocking(p)}><Ban className="h-3 w-3" />Bloquer</Button>}
                </div>
              </CardContent>
            </Card>
          ))}
          <p className="text-xs text-muted-foreground">Bloquer retire le produit de la vente sans le supprimer : le vendeur voit le motif et peut corriger.</p>
        </TabsContent>

        {/* Avis */}
        <TabsContent value="avis" className="space-y-3">
          {ratings?.data.map((r) => (
            <Card key={r.id} className={r.hidden ? "opacity-60" : ""}>
              <CardContent className="flex items-start justify-between gap-3 p-4 text-sm">
                <div className="space-y-1">
                  <p className="flex items-center gap-1 font-medium">
                    {Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < r.score ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />)}
                    <span className="ml-2">{r.rater} → {r.ratee}</span>
                  </p>
                  {r.comment && <p>{r.comment}</p>}
                  <p className="text-xs text-muted-foreground">{formatDateTime(r.createdAt)} · <Link href={`/admin/commandes/${r.orderId}`} className="text-primary">commande</Link></p>
                </div>
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => call(api.patch(`/admin/ratings/${r.id}`, { hidden: !r.hidden }), r.hidden ? "Avis rétabli." : "Avis masqué.")}>
                  {r.hidden ? <><Eye className="h-3 w-3" />Rétablir</> : <><EyeOff className="h-3 w-3" />Masquer</>}
                </Button>
              </CardContent>
            </Card>
          ))}
          <p className="text-xs text-muted-foreground">Masquez seulement les avis injurieux, hors sujet ou contenant des données personnelles : un avis négatif honnête doit rester visible.</p>
        </TabsContent>
      </Tabs>

      {/* Catégorie : création et modification */}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? "Modifier la catégorie" : "Nouvelle catégorie"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nom</Label><Input value={editing?.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div className="space-y-2"><Label>Description</Label><Textarea rows={3} value={editing?.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            <CategoryIconPicker value={editing?.icon ?? null} onChange={(icon) => setEditing({ ...editing, icon })} />
            <div className="flex items-center gap-4">
              <div className="space-y-2"><Label>Ordre d'affichage</Label><Input type="number" className="w-24" value={editing?.position ?? 0} onChange={(e) => setEditing({ ...editing, position: Number(e.target.value) })} /></div>
              <div className="flex items-center gap-2 pt-6"><Switch checked={editing?.isActive ?? true} onCheckedChange={(v) => setEditing({ ...editing, isActive: v })} /><Label>Visible</Label></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Annuler</Button>
            <Button onClick={saveCategory} disabled={!editing?.name?.trim()}>Enregistrer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Blocage d'un produit */}
      <Dialog open={blocking !== null} onOpenChange={(o) => !o && setBlocking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bloquer « {blocking?.name} » ?</DialogTitle>
            <DialogDescription>Le vendeur voit ce motif et peut corriger son produit.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} placeholder="Ex. : photo trompeuse, produit interdit, prix manifestement faux" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBlocking(null)}>Annuler</Button>
            <Button variant="destructive" onClick={block} disabled={reason.trim().length < 5}>Bloquer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CategoryAttributesDialog category={specsOf} onClose={() => setSpecsOf(null)} />
    </DashboardShell>
  )
}