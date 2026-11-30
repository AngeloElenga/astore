'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'
import type { Category, CategoryAttribute, Currency, ProductUnit, SizeClass, VendorProduct } from '@/lib/api-types'
import { ProductDetailsEditor, type VariantRow } from '@/components/vendor/product-details-editor'
import { compressImage } from '@/lib/image'
import { AiProductHelper } from '@/components/vendor/ai-product-helper'
import { useFeature } from '@/components/providers/features-provider'
import { MONTHS, PRODUCT_UNITS, SIZE_CLASSES } from '@/lib/labels'
import { PlanUpsell } from '@/components/subscription/plan-gate'
import { usePlan } from '@/hooks/use-plan'

const MAX_IMAGES = 5

export function ProductForm({ product }: { product?: VendorProduct }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)

  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState({
    name: product?.name ?? '',
    description: product?.description ?? '',
    price: product ? String(product.price) : '',
    currency: (product?.currency ?? 'USD') as Currency,
    stock: product ? String(product.stock) : '1',
    unit: (product?.unit ?? 'piece') as ProductUnit,
    // Produits frais et vente en gros
    harvested_at: product?.harvestedAt ?? '',
    season_months: (product?.seasonMonths ?? []) as number[],
    min_order_qty: product?.minOrderQty != null ? String(product.minOrderQty) : '',
    bulk_on: product?.bulk != null,
    bulk_price: product?.bulk ? String(product.bulk.price) : '',
    bulk_min_qty: product?.bulk ? String(product.bulk.minQty) : '10',
    category_id: product?.category?.id ? String(product.category.id) : '',
    is_active: product?.isActive ?? true,
    sale_price: product?.salePrice != null ? String(product.salePrice) : '',
    sale_starts_at: product?.saleStartsAt ? product.saleStartsAt.slice(0, 10) : '',
    sale_ends_at: product?.saleEndsAt ? product.saleEndsAt.slice(0, 10) : '',
    search_keywords: product?.searchKeywords ?? '',
    negotiable: product?.negotiable ?? false,
    low_stock_alert: product?.lowStockAlert != null ? String(product.lowStockAlert) : '',
    auto_accept_price: product?.autoAcceptPrice != null ? String(product.autoAcceptPrice) : '',
    group_on: product?.groupPrice != null,
    group_price: product?.groupPrice != null ? String(product.groupPrice) : '',
    group_size: product?.groupSize != null ? String(product.groupSize) : '3',
    group_hours: product?.groupHours != null ? String(product.groupHours) : '48',
    size_class: (product?.sizeClass ?? 'standard') as SizeClass,
    deposit_on: product?.depositPercent != null,
    deposit_percent: product?.depositPercent != null ? String(product.depositPercent) : '10',
  })
  const heavyOn = useFeature('heavy_items')
  const depositOn = useFeature('deposit_booking')
  const groupBuyOn = useFeature('group_buy')
  const plan = usePlan()
  const aiAssistant = useFeature('ai_product_assistant') && plan.allows('ai_assistant')
  const offersOn = useFeature('price_offers')
  const [attributes, setAttributes] = useState<CategoryAttribute[]>([])
  const [specs, setSpecs] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(product?.specs ?? {}).map(([k, v]) => [k, String(v)])),
  )
  const [useVariants, setUseVariants] = useState((product?.variants?.length ?? 0) > 0)
  const [variantRows, setVariantRows] = useState<VariantRow[]>(
    (product?.variants ?? []).map((v) => ({
      id: v.id, options: v.options, price: v.price != null ? String(v.price) : '', stock: String(v.stock), sku: v.sku ?? '', is_active: v.isActive,
    })),
  )
  const [gallery, setGallery] = useState(product?.gallery ?? [])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Caractéristiques prévues pour la catégorie choisie
  useEffect(() => {
    if (!form.category_id) {
      setAttributes([])
      return
    }
    api.get<CategoryAttribute[]>(`/categories/${form.category_id}/attributes`).then(setAttributes).catch(() => setAttributes([]))
  }, [form.category_id])

  useEffect(() => {
    api.get<Category[]>('/categories').then(setCategories).catch(() => toast.error('Impossible de charger les catégories.'))
  }, [])

  // Aperçus des photos choisies (libérés à la fin)
  const [previews, setPreviews] = useState<string[]>([])
  useEffect(() => {
    const urls = newFiles.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [newFiles])

  const room = MAX_IMAGES - gallery.length - newFiles.length

  function pickFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length > room) toast.info(`Maximum ${MAX_IMAGES} photos par produit.`)
    setNewFiles((current) => [...current, ...files.slice(0, Math.max(0, room))])
  }

  async function removeSavedImage(imageId: number) {
    if (!product) return
    try {
      await api.delete(`/vendor/products/${product.id}/images/${imageId}`)
      setGallery((list) => list.filter((image) => image.id !== imageId))
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Suppression impossible.')
    }
  }

  async function uploadImages(productId: number) {
    if (newFiles.length === 0) return
    const body = new FormData()
    for (const file of newFiles) body.append('images[]', await compressImage(file))
    await api.post(`/vendor/products/${productId}/images`, body)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})

    if (!product && newFiles.length === 0) {
      setErrors({ images: 'Ajoutez au moins une photo : un produit sans photo se vend très mal.' })
      return
    }

    setSaving(true)
    const payload = {
      ...form,
      price: Number(form.price.replace(',', '.')),
      stock: Number(form.stock),
      category_id: form.category_id ? Number(form.category_id) : null,
      // Promotion : vide = pas de promotion. La fin est incluse (jusqu'à 23 h 59).
      sale_price: form.sale_price.trim() ? Number(form.sale_price.replace(',', '.')) : null,
      sale_starts_at: form.sale_price.trim() && form.sale_starts_at ? form.sale_starts_at : null,
      sale_ends_at: form.sale_price.trim() && form.sale_ends_at ? `${form.sale_ends_at} 23:59:59` : null,
      low_stock_alert: form.low_stock_alert.trim() === '' ? null : Number(form.low_stock_alert),
      harvested_at: form.harvested_at || null,
      min_order_qty: form.min_order_qty.trim() === '' ? null : Number(form.min_order_qty),
      bulk_on: undefined,
      bulk_price: form.bulk_on && form.bulk_price.trim() ? Number(form.bulk_price.replace(',', '.')) : null,
      bulk_min_qty: form.bulk_on && form.bulk_price.trim() ? Number(form.bulk_min_qty) : null,
      auto_accept_price: form.negotiable && form.auto_accept_price.trim() ? Number(form.auto_accept_price.replace(',', '.')) : null,
      group_on: undefined,
      deposit_on: undefined,
      // Réservation avec acompte : vide = vente normale
      deposit_percent: depositOn && form.deposit_on ? Number(form.deposit_percent) || null : depositOn ? null : undefined,
      size_class: heavyOn ? form.size_class : undefined,
      // Achat groupé : désactivé = champs vides
      group_price: form.group_on && form.group_price.trim() ? Number(form.group_price.replace(',', '.')) : null,
      group_size: form.group_on && form.group_price.trim() ? Number(form.group_size) || null : null,
      group_hours: form.group_on && form.group_price.trim() ? Number(form.group_hours) || null : null,
      specs: Object.fromEntries(Object.entries(specs).filter(([, v]) => v.trim() !== '')),
      variants: useVariants
        ? variantRows.map((r) => ({
            id: r.id, options: r.options, sku: r.sku || null, is_active: r.is_active,
            price: r.price.trim() ? Number(r.price.replace(',', '.')) : null,
            stock: Number(r.stock) || 0,
          }))
        : [],
    }

    if (useVariants && variantRows.length === 0) {
      setErrors({ variants: 'Créez au moins une variante, ou désactivez les variantes.' })
      setSaving(false)
      return
    }

    try {
      const saved = product
        ? await api.put<VendorProduct>(`/vendor/products/${product.id}`, payload)
        : await api.post<VendorProduct>('/vendor/products', payload)

      try {
        await uploadImages(saved.id)
      } catch (error) {
        // Le produit est enregistré : on l'ouvre pour réessayer les photos
        toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Les photos n'ont pas pu être envoyées.")
        router.replace(`/vendeur/produits/${saved.id}`)
        return
      }

      toast.success(product ? 'Produit mis à jour.' : 'Produit ajouté.')
      router.push('/vendeur/produits')
      router.refresh()
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
      } else {
        toast.error(error instanceof ApiError ? error.message : 'Enregistrement impossible.')
      }
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: e.target.value })
  const error = (key: string) => errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {product?.blocked && (
          <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            Ce produit a été bloqué par l'équipe AStore{product.blockedReason ? ` : ${product.blockedReason}` : ''}. Il n'est pas visible par les clients.
          </p>
        )}

        {aiAssistant && (
          <AiProductHelper
            name={form.name}
            categoryId={form.category_id}
            photo={newFiles[0] ?? null}
            photoUrl={gallery[0]?.url ?? null}
            attributes={attributes}
            onApply={(draft) => {
              setForm((f) => ({
                ...f,
                name: draft.name || f.name,
                description: draft.description || f.description,
                category_id: f.category_id || (draft.categoryId ? String(draft.categoryId) : ''),
                search_keywords: draft.keywords.join(', ') || f.search_keywords,
              }))
              setSpecs((s) => ({ ...s, ...draft.specs }))
              toast.success('Proposition appliquée : relisez et complétez avant d’enregistrer.')
            }}
          />
        )}

        <Card>
          <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nom du produit</Label>
              <Input id="name" maxLength={255} placeholder="Ex. : Sac de riz parfumé 25 kg" value={form.name} onChange={field('name')} />
              {error('name')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={6} placeholder="Marque, taille, état, ce qui est inclus…" value={form.description} onChange={field('description')} />
              {error('description')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="search_keywords">Mots-clés de recherche <span className="font-normal text-muted-foreground">(facultatif)</span></Label>
              <Input id="search_keywords" maxLength={300} placeholder="Ex. : loso, riz long, riz thaï" value={form.search_keywords} onChange={field('search_keywords')} />
              <p className="text-xs text-muted-foreground">Les mots que vos clients taperaient, même en lingala : ils aident à trouver votre produit.</p>
              {error('search_keywords')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Catégorie</Label>
              <select
                id="category"
                value={form.category_id}
                onChange={field('category_id')}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Choisir une catégorie</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              {error('category_id')}
            </div>
          </CardContent>
        </Card>

        <ProductDetailsEditor
          attributes={attributes}
          currency={form.currency}
          specs={specs}
          onSpecsChange={setSpecs}
          useVariants={useVariants}
          onUseVariantsChange={setUseVariants}
          rows={variantRows}
          onRowsChange={setVariantRows}
          errors={errors}
        />

        <Card>
          <CardHeader><CardTitle>Photos ({gallery.length + newFiles.length}/{MAX_IMAGES})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {gallery.map((image) => (
                <div key={image.id} className="group relative aspect-square overflow-hidden rounded-lg bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removeSavedImage(image.id)} aria-label="Supprimer cette photo"
                    className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-destructive shadow">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {previews.map((url, index) => (
                <div key={url} className="relative aspect-square overflow-hidden rounded-lg bg-muted ring-2 ring-primary/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setNewFiles((list) => list.filter((_, i) => i !== index))} aria-label="Retirer cette photo"
                    className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 shadow">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {room > 0 && (
                <button type="button" onClick={() => fileInput.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary">
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-xs">Ajouter</span>
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={pickFiles} />
            <p className="text-xs text-muted-foreground">La première photo est celle des listes. Photos nettes, à la lumière du jour. Elles sont réduites automatiquement.</p>
            {error('images')}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Prix et stock</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Devise</Label>
              <div className="grid grid-cols-2 gap-2">
                {(['USD', 'CDF'] as Currency[]).map((currency) => (
                  <button key={currency} type="button" onClick={() => setForm({ ...form, currency })}
                    className={`rounded-md border p-2 text-sm font-medium ${form.currency === currency ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted'}`}>
                    {currency === 'USD' ? 'Dollars ($)' : 'Francs (FC)'}
                  </button>
                ))}
              </div>
              {error('currency')}
            </div>
            <div className="space-y-2">
              <Label>Vendu par</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRODUCT_UNITS.map((u) => (
                  <button key={u.value} type="button" title={u.hint} onClick={() => setForm({ ...form, unit: u.value })}
                    className={`rounded-md border p-2 text-sm font-medium ${form.unit === u.value ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted'}`}>
                    {u.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Le prix et le stock comptent cette unité. Pour de petites quantités, créez par exemple « Sachet 500 g » vendu à la pièce.</p>
              {error('unit')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">{form.unit === 'piece' ? 'Prix' : `Prix par ${(PRODUCT_UNITS.find((u) => u.value === form.unit)?.label ?? '').toLowerCase()}`}</Label>
              <Input id="price" inputMode="decimal" placeholder={form.currency === 'USD' ? '35,00' : '25000'} value={form.price} onChange={field('price')} />
              <p className="text-xs text-muted-foreground">Une commission de 5 % est prélevée sur chaque vente livrée.</p>
              {error('price')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock">Quantité en stock{form.unit !== 'piece' && ` (${(PRODUCT_UNITS.find((u) => u.value === form.unit)?.label ?? '').toLowerCase()}s)`}</Label>
              <Input id="stock" type="number" min={0} inputMode="numeric" value={useVariants ? String(variantRows.filter((r) => r.is_active).reduce((s, r) => s + (Number(r.stock) || 0), 0)) : form.stock} onChange={field('stock')} disabled={useVariants} />
              {useVariants && <p className="text-xs text-muted-foreground">Calculé à partir des variantes.</p>}
              {error('stock')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="low_stock_alert">M’alerter quand il reste</Label>
              <Input id="low_stock_alert" type="number" min={0} inputMode="numeric" placeholder="5" value={form.low_stock_alert} onChange={field('low_stock_alert')} />
              <p className="text-xs text-muted-foreground">Vous (et vos employés « Catalogue ») êtes prévenus à ce seuil, puis à la rupture. 0 = pas d’alerte.</p>
              {error('low_stock_alert')}
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">Produit frais (facultatif)</p>
              <div className="space-y-2">
                <Label htmlFor="harvested_at">Date de récolte</Label>
                <Input id="harvested_at" type="date" max={new Date().toISOString().slice(0, 10)} value={form.harvested_at} onChange={field('harvested_at')} />
                <p className="text-xs text-muted-foreground">Récolté aujourd’hui ou hier : badge « Frais du jour ».</p>
                {error('harvested_at')}
              </div>
              <div className="space-y-2">
                <Label>Mois de saison</Label>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {MONTHS.map((name, i) => {
                    const m = i + 1
                    const on = form.season_months.includes(m)
                    return (
                      <button key={m} type="button" aria-pressed={on}
                        onClick={() => setForm({ ...form, season_months: on ? form.season_months.filter((x) => x !== m) : [...form.season_months, m].sort((a, b) => a - b) })}
                        className={`rounded-md border px-1 py-1 text-xs ${on ? 'border-primary bg-primary/5 font-medium text-primary' : 'hover:bg-muted'}`}>
                        {name.slice(0, 4)}
                      </button>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground">Aucun mois choisi : disponible toute l’année. Hors saison, le produit reste visible mais ne peut pas être commandé.</p>
                {error('season_months')}
              </div>
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">Vente en gros (facultatif)</p>
              <div className="space-y-2">
                <Label htmlFor="min_order_qty">Commande minimum</Label>
                <Input id="min_order_qty" type="number" min={1} inputMode="numeric" placeholder="1" value={form.min_order_qty} onChange={field('min_order_qty')} />
                {error('min_order_qty')}
              </div>
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>Prix de gros à partir d’une quantité</span>
                <Switch checked={form.bulk_on} onCheckedChange={(v) => setForm({ ...form, bulk_on: v })} />
              </label>
              {form.bulk_on && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="bulk_min_qty">À partir de</Label>
                    <Input id="bulk_min_qty" type="number" min={2} inputMode="numeric" value={form.bulk_min_qty} onChange={field('bulk_min_qty')} />
                    {error('bulk_min_qty')}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="bulk_price">Prix de gros</Label>
                    <Input id="bulk_price" inputMode="decimal" placeholder={form.currency === 'USD' ? '8,00' : '20000'} value={form.bulk_price} onChange={field('bulk_price')} />
                    {error('bulk_price')}
                  </div>
                  <p className="col-span-2 text-xs text-muted-foreground">Prix par unité, plus bas que le prix normal. Appliqué automatiquement au panier.</p>
                </div>
              )}
            </div>
            {heavyOn && (
              <div className="space-y-2 border-t pt-4">
                <Label>Taille du colis</Label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {SIZE_CLASSES.map((c) => (
                    <button key={c.value} type="button" onClick={() => setForm({ ...form, size_class: c.value })}
                      className={`rounded-lg border p-2 text-left text-sm transition ${form.size_class === c.value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/50'}`}>
                      <span className="font-medium">{c.label}</span>
                      <span className="block text-xs text-muted-foreground">{c.hint}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Les colis volumineux ont un supplément de livraison et ne sont proposés qu&apos;aux livreurs équipés du bon véhicule.</p>
                {error('size_class')}
              </div>
            )}
            {depositOn && (
              <div className="space-y-2 border-t pt-4">
                <div className="flex items-start gap-3">
                  <Switch checked={form.deposit_on} onCheckedChange={(v) => setForm({ ...form, deposit_on: v })} />
                  <div>
                    <p className="text-sm font-medium">Réservation avec acompte</p>
                    <p className="text-xs text-muted-foreground">Pour un véhicule ou un gros équipement : le client paie un acompte en ligne, vient voir l&apos;article à la boutique et vous paie le reste sur place. La commission AStore est prise sur l&apos;acompte.</p>
                  </div>
                </div>
                {form.deposit_on && (
                  <div className="flex items-center gap-2">
                    <Input type="number" min={1} max={90} inputMode="numeric" className="w-24" value={form.deposit_percent} onChange={field('deposit_percent')} />
                    <span className="text-sm text-muted-foreground">% du prix
                      {form.price && Number(form.deposit_percent) > 0 ? ` (soit environ ${Math.ceil(Number(form.price.replace(',', '.')) * Number(form.deposit_percent) / 100).toLocaleString('fr-FR')} ${form.currency === 'CDF' ? 'FC' : '$'})` : ''}</span>
                  </div>
                )}
                {error('deposit_percent')}
              </div>
            )}
            <div className="space-y-3 border-t pt-4">
              <div>
                <p className="text-sm font-medium">Promotion (facultatif)</p>
                <p className="text-xs text-muted-foreground">Le client voit l'ancien prix barré. Laissez vide pour ne pas faire de promotion.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale_price">Prix promo</Label>
                <Input id="sale_price" inputMode="decimal" placeholder="Ex. : 29,00" value={form.sale_price} onChange={field('sale_price')} />
                {form.sale_price && form.price && Number(form.sale_price.replace(',', '.')) < Number(form.price.replace(',', '.')) && (
                  <p className="text-xs text-green-700">
                    Soit -{Math.round((1 - Number(form.sale_price.replace(',', '.')) / Number(form.price.replace(',', '.'))) * 100)} %
                  </p>
                )}
                {error('sale_price')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="sale_starts_at" className="text-xs">Du</Label>
                  <Input id="sale_starts_at" type="date" value={form.sale_starts_at} onChange={field('sale_starts_at')} disabled={!form.sale_price} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sale_ends_at" className="text-xs">Au (inclus)</Label>
                  <Input id="sale_ends_at" type="date" min={form.sale_starts_at || undefined} value={form.sale_ends_at} onChange={field('sale_ends_at')} disabled={!form.sale_price} />
                </div>
              </div>
              {error('sale_ends_at')}
              {form.sale_price && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, sale_price: '', sale_starts_at: '', sale_ends_at: '' })}>
                  Arrêter la promotion
                </Button>
              )}
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-sm font-medium">Visible par les clients</p>
                <p className="text-xs text-muted-foreground">Désactivez pour une pause, sans supprimer.</p>
              </div>
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
            {offersOn && (
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Prix négociable</p>
                    <p className="text-xs text-muted-foreground">Les clients peuvent vous proposer un prix ; vous acceptez, refusez ou contre-proposez.</p>
                    {!plan.allows('price_offers') && <PlanUpsell compact feature="price_offers" planName={plan.planWith('price_offers')?.name ?? null} />}
                  </div>
                  <Switch checked={form.negotiable} disabled={!plan.allows('price_offers') && !form.negotiable} onCheckedChange={(v) => setForm({ ...form, negotiable: v })} />
                </div>
                {form.negotiable && (
                  <div className="space-y-1">
                    <Label htmlFor="auto_accept_price">Accepter tout de suite à partir de (facultatif)</Label>
                    <Input id="auto_accept_price" inputMode="decimal" placeholder="Ex. 28" value={form.auto_accept_price} onChange={field('auto_accept_price')} />
                    <p className="text-xs text-muted-foreground">Toute offre à ce prix ou plus est acceptée sans attendre. Ce prix n’est jamais montré au client.</p>
                    {error('auto_accept_price')}
                  </div>
                )}
              </div>
            )}
            {groupBuyOn && (
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Achat groupé</p>
                    <p className="text-xs text-muted-foreground">Un prix plus bas quand plusieurs clients achètent ensemble. Ils paient d’avance ; vous ne recevez les commandes que si le groupe est complet.</p>
                    {!plan.allows('group_buy') && <PlanUpsell compact feature="group_buy" planName={plan.planWith('group_buy')?.name ?? null} />}
                  </div>
                  <Switch checked={form.group_on} disabled={!plan.allows('group_buy') && !form.group_on} onCheckedChange={(v) => setForm({ ...form, group_on: v })} />
                </div>
                {form.group_on && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="group_price">Prix de groupe</Label>
                      <Input id="group_price" inputMode="decimal" placeholder="Ex. 25" value={form.group_price} onChange={field('group_price')} />
                      {error('group_price')}
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="group_size">Participants</Label>
                      <Input id="group_size" type="number" min={2} max={50} value={form.group_size} onChange={field('group_size')} />
                      {error('group_size')}
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="group_hours">Durée (heures)</Label>
                      <Input id="group_hours" type="number" min={1} max={168} value={form.group_hours} onChange={field('group_hours')} />
                      {error('group_hours')}
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-3">Le prix de groupe doit être inférieur au prix normal. Le stock est réservé dès le paiement de chaque participant.</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2">
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Enregistrement…</> : product ? 'Enregistrer les modifications' : 'Publier le produit'}
          </Button>
          <Button type="button" variant="ghost" asChild><Link href="/vendeur/produits">Annuler</Link></Button>
        </div>
      </div>
    </form>
  )
}