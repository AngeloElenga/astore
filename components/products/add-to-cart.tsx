'use client'

import { useMemo, useState } from 'react'
import { Minus, Plus, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCart } from '@/components/providers/cart-provider'
import type { Product, ProductVariant } from '@/lib/api-types'
import { useCurrency } from '@/components/providers/currency-provider'
import { StockAlertButton } from './stock-alert-button'
import { nextSeasonMonth } from '@/lib/labels'

const COLORS: Record<string, string> = {
  Noir: '#111827', Blanc: '#ffffff', Gris: '#9ca3af', Rouge: '#dc2626', Bleu: '#2563eb', Vert: '#16a34a',
  Jaune: '#facc15', Orange: '#f97316', Rose: '#ec4899', Violet: '#7c3aed', Marron: '#92400e', Beige: '#e7d8b8',
  Doré: '#d4a017', Argenté: '#c0c0c0',
}

export function AddToCart({ product, initialVariant = null, onVariantChange }: { product: Product; initialVariant?: ProductVariant | null; onVariantChange?: (v: ProductVariant | null) => void }) {
  const { add } = useCart()
  const { price } = useCurrency()
  // Vente en gros : la boutique peut fixer une quantité minimale par commande
  const minQty = product.minOrderQty ?? 1
  const [quantity, setQuantity] = useState(minQty)
  const [draft, setDraft] = useState<string | null>(null)
  const outOfSeason = product.inSeason === false

  const axes = useMemo(
    () => (product.variantAttributes ?? []).filter((a) => product.variants?.some((v) => v.options[a.key])),
    [product],
  )
  const variants = useMemo(() => (product.variants ?? []).filter((v) => v.isActive), [product])
  // Option présélectionnée : la moins chère en stock, pour que le prix affiché corresponde à une option précise
  const [choice, setChoice] = useState<Record<string, string>>(initialVariant ? { ...initialVariant.options } : {})

  // Valeurs proposées pour chaque option, dans l'ordre défini par l'admin
  const valuesFor = (key: string) => {
    const used = new Set(variants.map((v) => v.options[key]).filter(Boolean))
    const order = axes.find((a) => a.key === key)?.options ?? []
    return [...order.filter((o) => used.has(o)), ...[...used].filter((v) => !order.includes(v))]
  }

  // Une valeur est-elle encore possible avec les autres choix déjà faits ?
  const possible = (key: string, value: string) =>
    variants.some((v) => v.options[key] === value && v.stock > 0 &&
      Object.entries(choice).every(([k, val]) => k === key || !val || v.options[k] === val))

  const selected = product.hasVariants
    ? variants.find((v) => axes.every((a) => v.options[a.key] === choice[a.key])) ?? null
    : null
  const complete = !product.hasVariants || selected !== null
  const stock = product.hasVariants ? (selected?.stock ?? 0) : product.stock
  const max = Math.min(stock, 1000)
  const commit = (text: string) => {
    const n = Math.floor(Number(text.replace(',', '.')))
    setQuantity(Number.isFinite(n) ? Math.max(minQty, Math.min(n, Math.max(max, minQty))) : minQty)
    setDraft(null)
  }
  const bulkActive = !!product.bulk && quantity >= product.bulk.minQty

  function pick(key: string, value: string) {
    const next = { ...choice, [key]: choice[key] === value ? '' : value }
    setChoice(next)
    setQuantity(minQty)
    const match = variants.find((v) => axes.every((a) => v.options[a.key] === next[a.key])) ?? null
    onVariantChange?.(match)
  }

  return (
    <div className="space-y-4">
      {axes.map((axis) => (
        <div key={axis.key} className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            {axis.name}{choice[axis.key] ? ` : ${choice[axis.key]}` : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            {valuesFor(axis.key).map((value) => {
              const active = choice[axis.key] === value
              const ok = possible(axis.key, value)
              const swatch = axis.key === 'couleur' ? COLORS[value] : undefined
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => pick(axis.key, value)}
                  disabled={!ok && !active}
                  className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    active ? 'border-primary bg-primary/10 font-medium text-primary' : 'hover:bg-muted'
                  } ${!ok && !active ? 'cursor-not-allowed opacity-40 line-through' : ''}`}
                >
                  {swatch && <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: swatch }} />}
                  {value}{axis.unit ? ` ${axis.unit}` : ''}
                </button>
              )
            })}
          </div>
        </div>
      ))}

      {selected && (
        <p className="text-sm text-muted-foreground">
          {selected.stock > 0 ? `${selected.stock} disponible(s)` : 'Épuisé dans cette option'}
          {selected.price !== null && <> · <strong className="text-foreground">{price(selected.finalPrice, product.currency).text}</strong></>}
        </p>
      )}

      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-foreground">Quantité :</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setQuantity((q) => q - 1)} disabled={quantity <= minQty} aria-label="Moins">
            <Minus className="h-4 w-4" />
          </Button>
          <input
            type="number" inputMode="numeric" min={minQty} max={max} aria-label="Quantité"
            value={draft ?? String(quantity)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value) }}
            className="h-9 w-16 rounded-md border bg-background text-center font-medium [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          <Button variant="outline" size="icon" onClick={() => setQuantity((q) => q + 1)} disabled={!complete || quantity >= max} aria-label="Plus">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {(product.bulk || minQty > 1) && (
        <p className="text-sm text-muted-foreground">
          {minQty > 1 && <>Commande minimum : <strong className="text-foreground">{minQty}</strong>. </>}
          {product.bulk && (bulkActive
            ? <span className="font-medium text-success">Prix de gros appliqué : {price(product.bulk.price, product.currency).text} l’unité.</span>
            : <>Prix de gros : {price(product.bulk.price, product.currency).text} l’unité dès {product.bulk.minQty}.</>)}
        </p>
      )}

      <Button size="lg" className="w-full gap-2" disabled={!complete || stock <= 0 || outOfSeason} onClick={() => add(product, quantity, selected)}>
        <ShoppingCart className="h-5 w-5" />
        {outOfSeason ? <><span>Hors saison</span>{nextSeasonMonth(product.seasonMonths) && <><span> · de retour en </span><span>{nextSeasonMonth(product.seasonMonths)}</span></>}</> : !complete ? `Choisissez : ${axes.filter((a) => !choice[a.key]).map((a) => a.name.toLowerCase()).join(', ')}` : stock <= 0 ? 'Rupture de stock' : 'Ajouter au panier'}
      </Button>
      {product.stock <= 0 && <StockAlertButton productId={product.id} />}
    </div>
  )
}
