'use client'

import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, Wand2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import type { CategoryAttribute, Currency } from '@/lib/api-types'

export interface VariantRow {
  id?: number
  options: Record<string, string>
  price: string
  stock: string
  sku: string
  is_active: boolean
}

interface Props {
  attributes: CategoryAttribute[]
  currency: Currency
  specs: Record<string, string>
  onSpecsChange: (specs: Record<string, string>) => void
  useVariants: boolean
  onUseVariantsChange: (v: boolean) => void
  rows: VariantRow[]
  onRowsChange: (rows: VariantRow[]) => void
  errors: Record<string, string>
}

const signature = (options: Record<string, string>, keys: string[]) => keys.map((k) => options[k] ?? '').join('|')

/** Caractéristiques (marque, année…) et variantes (taille × couleur) d'un produit. */
export function ProductDetailsEditor({ attributes, currency, specs, onSpecsChange, useVariants, onUseVariantsChange, rows, onRowsChange, errors }: Props) {
  const specAttrs = attributes.filter((a) => !a.isVariant)
  const axes = attributes.filter((a) => a.isVariant)
  const axisKeys = axes.map((a) => a.key)

  // Valeurs cochées pour chaque option, déduites des variantes existantes au départ
  const [picked, setPicked] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(axes.map((a) => [a.key, [...new Set(rows.map((r) => r.options[a.key]).filter(Boolean))]])),
  )
  const [draft, setDraft] = useState<Record<string, string>>({})

  // Les options arrivent après le chargement de la catégorie : on reprend les valeurs des variantes existantes
  const axesKey = axisKeys.join(',')
  useEffect(() => {
    setPicked((current) => {
      const next = { ...current }
      for (const key of axisKeys) {
        if (!next[key]?.length) next[key] = [...new Set(rows.map((r) => r.options[key]).filter(Boolean))]
      }
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [axesKey])

  const combinations = useMemo(() => {
    let combos: Record<string, string>[] = [{}]
    for (const axis of axes) {
      const values = picked[axis.key] ?? []
      if (values.length === 0) return []
      combos = combos.flatMap((c) => values.map((v) => ({ ...c, [axis.key]: v })))
    }
    return combos
  }, [axes, picked])

  if (attributes.length === 0) return null

  function toggleValue(key: string, value: string) {
    const list = picked[key] ?? []
    setPicked({ ...picked, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] })
  }

  function addFreeValue(key: string) {
    const value = (draft[key] ?? '').trim()
    if (!value) return
    if (!(picked[key] ?? []).includes(value)) setPicked({ ...picked, [key]: [...(picked[key] ?? []), value] })
    setDraft({ ...draft, [key]: '' })
  }

  /** Crée une ligne par combinaison, en gardant prix et stock des lignes déjà saisies. */
  function generate() {
    const existing = new Map(rows.map((r) => [signature(r.options, axisKeys), r]))
    onRowsChange(combinations.map((options) => existing.get(signature(options, axisKeys)) ?? { options, price: '', stock: '0', sku: '', is_active: true }))
  }

  const update = (index: number, patch: Partial<VariantRow>) => onRowsChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  const err = (key: string) => errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>
  const totalStock = rows.filter((r) => r.is_active).reduce((sum, r) => sum + (Number(r.stock) || 0), 0)

  return (
    <>
      {specAttrs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Caractéristiques</CardTitle>
            <CardDescription>Elles s'affichent sur la fiche produit et aident le client à choisir. * = obligatoire</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {specAttrs.map((attr) => (
              <div key={attr.key} className="space-y-1">
                <Label htmlFor={`spec-${attr.key}`}>{attr.name}{attr.unit ? ` (${attr.unit})` : ''}{attr.isRequired ? ' *' : ''}</Label>
                {attr.type === 'select' ? (
                  <select id={`spec-${attr.key}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={specs[attr.key] ?? ''} onChange={(e) => onSpecsChange({ ...specs, [attr.key]: e.target.value })}>
                    <option value="">—</option>
                    {attr.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <Input id={`spec-${attr.key}`} inputMode={attr.type === 'number' ? 'decimal' : undefined}
                    value={specs[attr.key] ?? ''} onChange={(e) => onSpecsChange({ ...specs, [attr.key]: e.target.value })} />
                )}
                {err(`specs.${attr.key}`)}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {axes.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Variantes</CardTitle>
              <CardDescription>
                Pour un produit qui existe en plusieurs {axes.map((a) => a.name.toLowerCase()).join(' / ')}. Chaque variante a son propre stock.
              </CardDescription>
            </div>
            <Switch checked={useVariants} onCheckedChange={onUseVariantsChange} aria-label="Activer les variantes" />
          </CardHeader>

          {useVariants && (
            <CardContent className="space-y-5">
              {axes.map((axis) => (
                <div key={axis.key} className="space-y-2">
                  <p className="text-sm font-medium">{axis.name} proposées</p>
                  <div className="flex flex-wrap gap-2">
                    {(axis.type === 'select' ? axis.options : picked[axis.key] ?? []).map((value) => {
                      const on = (picked[axis.key] ?? []).includes(value)
                      return (
                        <button key={value} type="button" onClick={() => toggleValue(axis.key, value)}
                          className={`flex items-center gap-1 rounded-md border px-3 py-1 text-sm ${on ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'}`}>
                          {value}{axis.type !== 'select' && on && <X className="h-3 w-3" />}
                        </button>
                      )
                    })}
                  </div>
                  {axis.type !== 'select' && (
                    <div className="flex max-w-xs gap-2">
                      <Input placeholder={`Ajouter (ex. ${axis.key === 'contenance' ? '200 ml' : 'valeur'})`} value={draft[axis.key] ?? ''}
                        onChange={(e) => setDraft({ ...draft, [axis.key]: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addFreeValue(axis.key) } }} />
                      <Button type="button" variant="outline" size="icon" className="bg-transparent" onClick={() => addFreeValue(axis.key)} aria-label="Ajouter"><Plus className="h-4 w-4" /></Button>
                    </div>
                  )}
                </div>
              ))}

              <Button type="button" variant="secondary" className="gap-2" disabled={combinations.length === 0} onClick={generate}>
                <Wand2 className="h-4 w-4" />
                {combinations.length > 0 ? `Créer les ${combinations.length} variante(s)` : 'Cochez au moins une valeur par option'}
              </Button>
              {err('variants')}

              {rows.length > 0 && (
                <div className="space-y-2">
                  <div className="hidden grid-cols-[1fr_7rem_6rem_3rem_2.5rem] gap-2 px-1 text-xs text-muted-foreground sm:grid">
                    <span>Variante</span><span>Prix ({currency})</span><span>Stock</span><span>Active</span><span />
                  </div>
                  {rows.map((row, i) => (
                    <div key={signature(row.options, axisKeys)} className="grid grid-cols-2 items-center gap-2 rounded-md border p-2 sm:grid-cols-[1fr_7rem_6rem_3rem_2.5rem] sm:border-0 sm:p-1">
                      <span className="col-span-2 text-sm font-medium sm:col-span-1">{axisKeys.map((k) => row.options[k]).join(' · ')}</span>
                      <Input inputMode="decimal" placeholder="Prix normal" value={row.price} onChange={(e) => update(i, { price: e.target.value })} aria-label="Prix" />
                      <Input type="number" min={0} inputMode="numeric" value={row.stock} onChange={(e) => update(i, { stock: e.target.value })} aria-label="Stock" />
                      <Switch checked={row.is_active} onCheckedChange={(v) => update(i, { is_active: v })} aria-label="Active" />
                      <Button type="button" variant="ghost" size="icon" className="hover:text-destructive" onClick={() => onRowsChange(rows.filter((_, j) => j !== i))} aria-label="Retirer">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      {(err(`variants.${i}.price`) || err(`variants.${i}`)) && <div className="col-span-full">{err(`variants.${i}.price`)}{err(`variants.${i}`)}</div>}
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    Prix vide = prix du produit (promotion comprise). Stock total : <strong>{totalStock}</strong>.
                  </p>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      )}
    </>
  )
}
