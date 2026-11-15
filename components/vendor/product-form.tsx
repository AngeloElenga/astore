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
import type { Category, Currency, VendorProduct } from '@/lib/api-types'
import { compressImage } from '@/lib/image'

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
    category_id: product?.category?.id ? String(product.category.id) : '',
    is_active: product?.isActive ?? true,
  })
  const [gallery, setGallery] = useState(product?.gallery ?? [])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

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
              <Label htmlFor="price">Prix</Label>
              <Input id="price" inputMode="decimal" placeholder={form.currency === 'USD' ? '35,00' : '25000'} value={form.price} onChange={field('price')} />
              <p className="text-xs text-muted-foreground">Une commission de 5 % est prélevée sur chaque vente livrée.</p>
              {error('price')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock">Quantité en stock</Label>
              <Input id="stock" type="number" min={0} inputMode="numeric" value={form.stock} onChange={field('stock')} />
              {error('stock')}
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-4">
              <div>
                <p className="text-sm font-medium">Visible par les clients</p>
                <p className="text-xs text-muted-foreground">Désactivez pour une pause, sans supprimer.</p>
              </div>
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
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