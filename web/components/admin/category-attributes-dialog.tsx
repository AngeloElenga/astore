'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api, ApiError } from '@/lib/api'
import type { CategoryAttribute } from '@/lib/api-types'

const TYPE_LABEL = { text: 'Texte libre', number: 'Nombre', select: 'Liste de choix' } as const
const EMPTY = { name: '', type: 'select' as CategoryAttribute['type'], options: '', unit: '', is_required: false, is_variant: false }

/** L'admin définit les caractéristiques d'une catégorie : taille, couleur, kilométrage… */
export function CategoryAttributesDialog({ category, onClose }: { category: { id: number; name: string } | null; onClose: () => void }) {
  const [items, setItems] = useState<CategoryAttribute[] | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    if (!category) return
    api.get<CategoryAttribute[]>(`/categories/${category.id}/attributes`).then(setItems).catch(() => setItems([]))
  }, [category])

  useEffect(() => { setItems(null); setForm(EMPTY); load() }, [load])

  const fail = (e: unknown) => toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Action impossible.')

  async function add() {
    if (!category) return
    setBusy(true)
    try {
      await api.post(`/admin/categories/${category.id}/attributes`, {
        name: form.name.trim(), type: form.type, unit: form.unit.trim() || null,
        options: form.type === 'select' ? form.options.split(',').map((o) => o.trim()).filter(Boolean) : null,
        is_required: form.is_required, is_variant: form.is_variant,
      })
      setForm(EMPTY)
      load()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  async function patch(attr: CategoryAttribute, body: Record<string, unknown>) {
    try {
      await api.patch(`/admin/category-attributes/${attr.id}`, body)
      load()
    } catch (e) {
      fail(e)
    }
  }

  async function remove(attr: CategoryAttribute) {
    if (!window.confirm(`Supprimer « ${attr.name} » ? Les valeurs déjà saisies sur les produits ne seront plus affichées.`)) return
    try {
      await api.delete(`/admin/category-attributes/${attr.id}`)
      load()
    } catch (e) {
      fail(e)
    }
  }

  return (
    <Dialog open={category !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Caractéristiques : {category?.name}</DialogTitle>
          <DialogDescription>
            Les vendeurs remplissent ces champs pour chaque produit. Une caractéristique « variante » (taille, couleur…) permet de vendre un même produit en plusieurs options, chacune avec son stock.
          </DialogDescription>
        </DialogHeader>

        {!items && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}
        {items?.length === 0 && <p className="text-sm text-muted-foreground">Aucune caractéristique pour l'instant.</p>}

        <div className="space-y-2">
          {items?.map((attr) => (
            <div key={attr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  {attr.name}{attr.unit ? ` (${attr.unit})` : ''}{' '}
                  <Badge variant="outline">{TYPE_LABEL[attr.type]}</Badge>{' '}
                  {attr.isVariant && <Badge>Variante</Badge>}{' '}
                  {attr.isRequired && <Badge variant="secondary">Obligatoire</Badge>}
                </p>
                {attr.type === 'select' && <p className="truncate text-xs text-muted-foreground">{attr.options.join(', ')}</p>}
              </div>
              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1">Variante <Switch checked={attr.isVariant} onCheckedChange={(v) => patch(attr, { is_variant: v })} /></label>
                <label className="flex items-center gap-1">Obligatoire <Switch checked={attr.isRequired} onCheckedChange={(v) => patch(attr, { is_required: v })} /></label>
                <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => remove(attr)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-lg bg-muted/40 p-4">
          <p className="text-sm font-medium">Ajouter une caractéristique</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <Label>Nom</Label>
              <Input placeholder="Ex. : Kilométrage, Pointure, Couleur" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as CategoryAttribute['type'] })}>
                {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          {form.type === 'select' && (
            <div className="space-y-1">
              <Label>Choix possibles (séparés par des virgules)</Label>
              <Input placeholder="S, M, L, XL" value={form.options} onChange={(e) => setForm({ ...form, options: e.target.value })} />
            </div>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-32 space-y-1">
              <Label>Unité</Label>
              <Input placeholder="km, kg, Go" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm"><Switch checked={form.is_variant} onCheckedChange={(v) => setForm({ ...form, is_variant: v })} />Crée des variantes</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={form.is_required} onCheckedChange={(v) => setForm({ ...form, is_required: v })} />Obligatoire</label>
          </div>
          <Button onClick={add} disabled={busy || !form.name.trim() || (form.type === 'select' && !form.options.trim())}>Ajouter</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
