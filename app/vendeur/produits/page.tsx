"use client"

import { useFeature } from "@/components/providers/features-provider"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { VendorPrice, VendorStock } from "@/components/vendor/vendor-price"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Edit, Eye, EyeOff, FileSpreadsheet, Grid3X3, List, Loader2, MoreHorizontal, Package, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, ApiError, query } from "@/lib/api"
import type { Paginated, VendorProduct } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"



export default function VendorProductsPage() {
  const importOn = useFeature("product_import")
  const [viewMode, setViewMode] = useState<"grid" | "list">("list")
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")   // recherche réellement envoyée (après une courte pause)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<VendorProduct> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<VendorProduct | null>(null)
  

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1) }, 400)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(() => {
    setError(null)
    api.get<Paginated<VendorProduct>>(`/vendor/products${query({ search: term || undefined, page })}`)
      .then(setResult)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Impossible de charger vos produits."))
  }, [term, page])

  useEffect(() => { load() }, [load])

  async function toggle(product: VendorProduct) {
    const next = product.isActive === false

    try {
      await api.put(`/vendor/products/${product.id}`, { is_active: next })
      setResult((r) => r && { ...r, data: r.data.map((p) => (p.id === product.id ? { ...p, isActive: next } : p)) })
      toast.success(next ? "Produit activé : il est visible par les clients." : "Produit désactivé : il n'est plus visible.")
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Modification impossible.")
    }
  }

  async function remove() {
    if (!toDelete) return

    try {
      await api.delete(`/vendor/products/${toDelete.id}`)
      toast.success("Produit supprimé.")
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Suppression impossible.")
    } finally {
      setToDelete(null)
    }
  }

  const products = result?.data ?? []
  const image = (product: VendorProduct) => product.thumbnails[0] ?? product.images[0]

  const status = (product: VendorProduct) =>
    product.blocked ? <Badge variant="destructive">Bloqué</Badge>
      : product.isActive === false ? <Badge variant="secondary">Inactif</Badge>
      : <Badge>Actif</Badge>

  // Fonction (et non composant) : le menu garde son état entre deux affichages
  const actions = (product: VendorProduct) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions pour ${product.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/vendeur/produits/${product.id}`}><Edit className="mr-2 h-4 w-4" />Modifier</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => toggle(product)}>
          {product.isActive === false
            ? <><Eye className="mr-2 h-4 w-4" />Activer</>
            : <><EyeOff className="mr-2 h-4 w-4" />Désactiver</>}
        </DropdownMenuItem>
        <DropdownMenuItem className="text-destructive" onClick={() => setToDelete(product)}>
          <Trash2 className="mr-2 h-4 w-4" />Supprimer
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <DashboardShell
      role="vendeur"
      title="Mes produits"
      description="Gérez votre catalogue de produits"
      actions={
        <div className="flex flex-wrap gap-2">
          {importOn && (
            <Link href="/vendeur/produits/import">
              <Button variant="outline" className="gap-2 bg-transparent"><FileSpreadsheet className="h-4 w-4" />Excel</Button>
            </Link>
          )}
          <Link href="/vendeur/produits/nouveau">
            <Button className="gap-2"><Plus className="h-4 w-4" />Ajouter un produit</Button>
          </Link>
        </div>
      }
    >
      {/* Recherche et affichage */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" placeholder="Rechercher un produit..." className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Button variant={viewMode === "list" ? "default" : "outline"} size="icon" onClick={() => setViewMode("list")} aria-label="Affichage en liste">
                <List className="h-4 w-4" />
              </Button>
              <Button variant={viewMode === "grid" ? "default" : "outline"} size="icon" onClick={() => setViewMode("grid")} aria-label="Affichage en grille">
                <Grid3X3 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && <p role="alert" className="mb-6 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">{error}</p>}

      {!result && !error && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}

      {result && products.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <Package className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">{term ? "Aucun produit trouvé" : "Aucun produit pour le moment"}</h2>
            <p className="mt-2 text-muted-foreground">{term ? "Modifiez votre recherche." : "Ajoutez votre premier produit pour commencer à vendre."}</p>
          </CardContent>
        </Card>
      )}

      {products.length > 0 && viewMode === "list" && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[80px]">Image</TableHead>
                  <TableHead>Produit</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Prix</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="h-12 w-12 overflow-hidden rounded-lg bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {image(product) && <img src={image(product)} alt={product.name} className="h-full w-full object-cover" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="line-clamp-1 font-medium text-foreground">{product.name}</p>
                     {/* Couper les mots de description s'il dépasse 50 caractères */}
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {product.description && product.description.length > 50
                          ? `${product.description.slice(0, 50).trim()}…`
                          : product.description}
                      </p>
                    </TableCell>
                    <TableCell>{product.category && <Badge variant="secondary">{product.category.name}</Badge>}</TableCell>
                    <TableCell><VendorPrice product={product} /></TableCell>
                    <TableCell><VendorStock product={product} /></TableCell>
                    <TableCell>{status(product)}</TableCell>
                    <TableCell>{actions(product)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {products.length > 0 && viewMode === "grid" && (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <Card key={product.id} className="overflow-hidden">
              <div className="relative aspect-square bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {image(product) && <img src={image(product)} alt={product.name} className="h-full w-full object-cover" />}
                <div className="absolute right-2 top-2">{status(product)}</div>
              </div>
              <CardContent className="p-4">
                <h3 className="line-clamp-1 font-semibold text-foreground">{product.name}</h3>
                <p className={`mt-1 text-sm ${product.stock === 0 || product.isLowStock ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                  Stock : {product.stock}{product.stock === 0 ? " · épuisé" : product.isLowStock ? " · stock bas" : ""}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <VendorPrice product={product} className="min-w-0" />
                  {actions(product)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {result && result.meta.last_page > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4">
          <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />Précédent
          </Button>
          <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page}</span>
          <Button variant="outline" size="sm" className="gap-1 bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}>
            Suivant<ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}

      {/* Confirmation de suppression */}
      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {toDelete?.name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le produit disparaîtra de votre boutique. Les commandes déjà passées ne changent pas. Pour une pause, préférez « Désactiver ».
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

