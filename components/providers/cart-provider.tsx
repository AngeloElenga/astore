'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'
import type { Currency, Product } from '@/lib/api-types'

const STORAGE_KEY = 'astore_cart_v1'
const MAX_LINES = 50     // limite de l'API par commande
const MAX_QUANTITY = 100

export interface CartLine {
  productId: number
  quantity: number
  name: string
  price: number
  currency: Currency
  image: string | null
  stock: number
  vendorId: number
  vendorName: string
  unavailable: boolean
}

interface CartContextValue {
  lines: CartLine[]
  count: number
  ready: boolean
  add: (product: Product, quantity?: number) => void
  setQuantity: (productId: number, quantity: number) => void
  remove: (productId: number) => void
  clear: () => void
  refresh: () => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)

function toLine(product: Product, quantity: number): CartLine {
  return {
    productId: product.id,
    quantity,
    name: product.name,
    price: product.price,
    currency: product.currency,
    image: product.thumbnails[0] ?? product.images[0] ?? null,
    stock: product.stock,
    vendorId: product.vendor?.id ?? 0,
    vendorName: product.vendor?.name ?? 'Boutique',
    unavailable: product.stock <= 0,
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { user } = useAuth()
  const [lines, setLines] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)

  // Lecture du panier enregistré dans ce navigateur
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) setLines(JSON.parse(saved))
    } catch {
      // stockage indisponible (navigation privée) : panier vide
    }
    setReady(true)
  }, [])

  // Enregistrement à chaque changement
  useEffect(() => {
    if (!ready) return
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
        setLines(event.newValue ? JSON.parse(event.newValue) : [])
      } catch {
        // ignoré
      }
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = useCallback(
    (product: Product, quantity = 1) => {
      const existing = lines.find((line) => line.productId === product.id)

      if (!existing && lines.length >= MAX_LINES) {
        toast.error(`Votre panier est plein (${MAX_LINES} produits différents au maximum).`)
        return
      }

      const wanted = (existing?.quantity ?? 0) + quantity
      const allowed = Math.min(wanted, product.stock, MAX_QUANTITY)

      if (allowed <= 0) {
        toast.error('Ce produit est épuisé.')
        return
      }

      const line = toLine(product, allowed)
      setLines((current) =>
        existing ? current.map((l) => (l.productId === product.id ? line : l)) : [...current, line],
      )

      if (allowed < wanted) {
        toast.info(`Quantité limitée à ${allowed} (stock disponible).`)
      } else {
        toast.success('Ajouté au panier.', {
          action: { label: 'Voir le panier', onClick: () => router.push('/panier') },
        })
      }

      // Signal pour les suggestions « Pour vous » (sans effet si personne n'est connecté)
      if (user) api.post('/events', { type: 'cart_add', product_id: product.id }).catch(() => null)
    },
    [lines, user, router],
  )

  const setQuantity = useCallback((productId: number, quantity: number) => {
    setLines((current) =>
      current.map((line) =>
        line.productId === productId
          ? { ...line, quantity: Math.max(1, Math.min(quantity, line.stock || 1, MAX_QUANTITY)) }
          : line,
      ),
    )
  }, [])

  const remove = useCallback((productId: number) => {
    setLines((current) => current.filter((line) => line.productId !== productId))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  /** Met à jour prix, stock et disponibilité depuis le serveur (à l'ouverture du panier). */
  const refresh = useCallback(async () => {
    const ids = lines.map((line) => line.productId)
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

        const quantity = Math.min(line.quantity, product.stock, MAX_QUANTITY)
        return toLine(product, quantity > 0 ? quantity : line.quantity)
      }),
    )
  }, [lines])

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
    }),
    [lines, ready, add, setQuantity, remove, clear, refresh],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)

  if (!context) throw new Error('useCart doit être utilisé dans <CartProvider>.')

  return context
}