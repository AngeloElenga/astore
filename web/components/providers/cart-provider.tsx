'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'
import type { Currency, PriceOffer, Product, ProductVariant } from '@/lib/api-types'

const STORAGE_KEY = 'astore_cart_v1'
const MAX_LINES = 50     // limite de l'API par commande
const MAX_QUANTITY = 1000   // commandes en gros (producteurs)

export interface CartLine {
  /** Identifiant de la ligne : produit + variante (« 12:0 », « 12:45 ») */
  key: string
  productId: number
  variantId: number | null
  /** « M · Rouge » */
  variantLabel: string | null
  quantity: number
  name: string
  price: number
  currency: Currency
  image: string | null
  stock: number
  vendorId: number
  vendorName: string
  unavailable: boolean
  /** Prix négocié : l'offre acceptée et la quantité maximale à ce prix */
  /** Réservation avec acompte : se commande seule, à retirer à la boutique */
  deposit?: { percent: number; amount: number } | null
  offerId?: number | null
  offerQuantity?: number | null
  /** Vente en gros : prix de gros dès « minQty » unités, et quantité minimale par commande */
  bulk?: { price: number; minQty: number } | null
  minQty?: number | null
}

/** Prix unitaire réel de la ligne : le prix de gros s'applique à partir du seuil. */
export function linePrice(line: CartLine): number {
  return line.bulk && line.quantity >= line.bulk.minQty ? Math.min(line.price, line.bulk.price) : line.price
}

interface CartContextValue {
  lines: CartLine[]
  count: number
  ready: boolean
  add: (product: Product, quantity?: number, variant?: ProductVariant | null) => void
  setQuantity: (key: string, quantity: number) => void
  remove: (key: string) => void
  clear: () => void
  refresh: () => Promise<void>
  addMany: (items: { product: Product; quantity: number; variant?: ProductVariant | null }[]) => void
  /** Ajoute (ou remplace) l'article au prix négocié */
  addOffer: (offer: PriceOffer, product: Product) => void
}

const CartContext = createContext<CartContextValue | null>(null)

export const lineKey = (productId: number, variantId?: number | null) => `${productId}:${variantId ?? 0}`

/** Garde le prix négocié lors d'une mise à jour (le meilleur des deux si une promotion est arrivée). */
function keepOffer(line: CartLine, previous: CartLine): CartLine {
  if (!previous.offerId) return line
  const max = previous.offerQuantity ?? line.quantity
  return {
    ...line,
    offerId: previous.offerId,
    offerQuantity: previous.offerQuantity,
    price: Math.min(line.price, previous.price),
    quantity: Math.min(line.quantity, max),
    stock: Math.min(line.stock, max),
  }
}

function toLine(product: Product, quantity: number, variant?: ProductVariant | null): CartLine {
  const stock = variant ? variant.stock : product.stock
  return {
    key: lineKey(product.id, variant?.id),
    productId: product.id,
    variantId: variant?.id ?? null,
    variantLabel: variant?.label ?? null,
    quantity,
    name: product.name,
    price: variant ? variant.finalPrice : (product.finalPrice ?? product.price),
    currency: product.currency,
    image: product.thumbnails[0] ?? product.images[0] ?? null,
    stock,
    vendorId: product.vendor?.id ?? 0,
    vendorName: product.vendor?.name ?? 'Boutique',
    unavailable: stock <= 0 || (variant ? !variant.isActive : false),
    deposit: product.deposit ?? null,
    bulk: variant ? null : product.bulk ?? null,
    minQty: product.minOrderQty ?? null,
  }
}

/** Panier enregistré avant les variantes : on complète les champs manquants. */
function upgrade(saved: unknown): CartLine[] {
  if (!Array.isArray(saved)) return []
  return saved
    .filter((l) => l && typeof l.productId === 'number')
    .map((l) => ({ variantId: null, variantLabel: null, ...l, key: lineKey(l.productId, l.variantId) }))
}

export function CartProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { user } = useAuth()
  const [lines, setLines] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)

  // Empêche la boucle "storage event → setLines → save → storage event"
  const skipNextSave = useRef(false)

  // Lecture du panier enregistré dans ce navigateur
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) setLines(upgrade(JSON.parse(saved)))
    } catch {
      // stockage indisponible (navigation privée) : panier vide
    }
    setReady(true)
  }, [])

  // Enregistrement à chaque changement
  useEffect(() => {
    if (!ready) return
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      // ignoré
    }
  }, [lines, ready])

  // Même panier dans tous les onglets ouverts
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      try {
        skipNextSave.current = true
        setLines(upgrade(event.newValue ? JSON.parse(event.newValue) : []))
      } catch {
        // ignoré
      }
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = useCallback(
    (product: Product, quantity = 1, variant: ProductVariant | null = null) => {
      if (quantity <= 0) return

      // Produit avec variantes : il faut choisir l'option sur la fiche produit
      if (product.hasVariants && !variant) {
        toast.info('Choisissez d’abord la taille, la couleur ou l’option.')
        router.push(`/produits/${product.id}`)
        return
      }

      const key = lineKey(product.id, variant?.id)
      const stock = variant ? variant.stock : product.stock

      // On calcule sur l'état courant via le setter pour éviter les courses
      let outcome: 'added' | 'capped' | 'empty' | 'full' = 'added'
      let allowedQuantity = 0

      setLines((current) => {
        const existing = current.find((line) => line.key === key)

        if (!existing && current.length >= MAX_LINES) {
          outcome = 'full'
          return current
        }

        // Article déjà au prix négocié : on garde ce prix, dans la quantité convenue
        if (existing?.offerId) {
          const capped = Math.min(existing.quantity + quantity, existing.offerQuantity ?? existing.quantity, stock)
          allowedQuantity = capped
          if (capped < existing.quantity + quantity) outcome = 'capped'
          return current.map((l) => (l.key === key ? { ...l, quantity: capped } : l))
        }

        // Quantité minimale de la boutique (vente en gros)
        const wanted = Math.max((existing?.quantity ?? 0) + quantity, product.minOrderQty ?? 1)
        const allowed = Math.min(wanted, stock, MAX_QUANTITY)

        if (allowed <= 0) {
          outcome = 'empty'
          return current
        }

        allowedQuantity = allowed
        if (allowed < wanted) outcome = 'capped'

        const line = toLine(product, allowed, variant)
        return existing ? current.map((l) => (l.key === key ? line : l)) : [...current, line]
      })

      // Les toasts sont déclenchés en dehors du updater (sinon React peut l'appeler 2x en StrictMode)
      queueMicrotask(() => {
        if (outcome === 'full') {
          toast.error(`Votre panier est plein (${MAX_LINES} articles différents au maximum).`)
          return
        }
        if (outcome === 'empty') {
          toast.error(variant ? 'Cette option est épuisée.' : 'Ce produit est épuisé.')
          return
        }
        if (outcome === 'capped') {
          toast.info(`Quantité limitée à ${allowedQuantity} (stock disponible).`)
          return
        }
        toast.success('Ajouté au panier.', {
          action: { label: 'Voir le panier', onClick: () => router.push('/panier') },
        })
        if (user) api.post('/events', { type: 'cart_add', product_id: product.id }).catch(() => null)
      })
    },
    [user, router],
  )

  /** Ajoute plusieurs articles d'un coup (commander à nouveau), sans message par article. */
  const addMany = useCallback((items: { product: Product; quantity: number; variant?: ProductVariant | null }[]) => {
    if (items.length === 0) return
    setLines((current) => {
      const next = [...current]

      for (const { product, quantity, variant } of items) {
        if (quantity <= 0) continue
        if (product.hasVariants && !variant) continue

        const key = lineKey(product.id, variant?.id)
        const stock = variant ? variant.stock : product.stock
        const index = next.findIndex((line) => line.key === key)
        const wanted = (index >= 0 ? next[index].quantity : 0) + quantity
        const allowed = Math.min(wanted, stock, MAX_QUANTITY)

        if (allowed <= 0) continue
        if (index < 0 && next.length >= MAX_LINES) continue

        if (index >= 0) next[index] = toLine(product, allowed, variant)
        else next.push(toLine(product, allowed, variant))
      }

      return next
    })
  }, [])

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((current) =>
      current.map((line) => {
        if (line.key !== key) return line
        const max = Math.max(1, Math.min(line.stock || 1, MAX_QUANTITY, line.offerQuantity ?? MAX_QUANTITY))
        return { ...line, quantity: Math.max(Math.min(line.minQty ?? 1, max), Math.min(quantity, max)) }
      }),
    )
  }, [])

  const remove = useCallback((key: string) => {
    setLines((current) => current.filter((line) => line.key !== key))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  /** Met à jour prix, stock et disponibilité depuis le serveur (à l'ouverture du panier). */
  const refresh = useCallback(async () => {
    // On lit l'état courant via le setter pour ne pas dépendre de `lines`
    let ids: number[] = []
    setLines((current) => {
      ids = [...new Set(current.map((line) => line.productId))]
      return current
    })

    if (ids.length === 0) return

    const results = await Promise.allSettled(ids.map((id) => api.get<Product>(`/products/${id}`)))
    const fresh = new Map<number, Product | null>()

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') fresh.set(ids[index], result.value)
      else if (result.reason instanceof ApiError && result.reason.status === 404) fresh.set(ids[index], null)
      // autre erreur (réseau) : on garde la ligne telle quelle
    })

    setLines((current) =>
      current.map((line) => {
        if (!fresh.has(line.productId)) return line

        const product = fresh.get(line.productId)
        if (!product) return { ...line, unavailable: true }

        const variant = line.variantId ? product.variants?.find((v) => v.id === line.variantId) ?? null : null
        if (line.variantId && !variant) return { ...line, unavailable: true }
        if (!line.variantId && product.hasVariants) return { ...line, unavailable: true }

        // En rupture : ligne indisponible, mais on garde la quantité choisie
        const stock = variant ? variant.stock : product.stock
        const quantity = Math.min(line.quantity, stock, MAX_QUANTITY)
        return keepOffer(toLine(product, quantity > 0 ? quantity : line.quantity, variant), line)
      }),
    )
  }, [])

  const addOffer = useCallback((offer: PriceOffer, product: Product) => {
    if (offer.status !== 'accepted' || offer.agreedPrice === null) return
    const variant = offer.variant ? product.variants?.find((v) => v.id === offer.variant!.id) ?? null : null
    const base = toLine(product, offer.quantity, variant)
    const line: CartLine = {
      ...base,
      price: Math.min(base.price, offer.agreedPrice),
      quantity: Math.min(offer.quantity, base.stock || offer.quantity),
      offerId: offer.id,
      offerQuantity: offer.quantity,
    }
    setLines((current) => [...current.filter((l) => l.key !== line.key), line])
    queueMicrotask(() => toast.success('Ajouté au panier au prix négocié.', {
      action: { label: 'Voir le panier', onClick: () => router.push('/panier') },
    }))
  }, [router])

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      ready,
      add,
      setQuantity,
      remove,
      clear,
      refresh,
      addMany,
      addOffer,
    }),
    [lines, ready, add, setQuantity, remove, clear, refresh, addMany, addOffer],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)

  if (!context) throw new Error('useCart doit être utilisé dans <CartProvider>.')

  return context
}
