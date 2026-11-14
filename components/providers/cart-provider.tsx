'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
  addMany: (items: { product: Product; quantity: number }[]) => void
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

  // Empêche la boucle "storage event → setLines → save → storage event"
  const skipNextSave = useRef(false)

  // Lecture du panier enregistré dans ce navigateur
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setLines(parsed)
      }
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
        const parsed = event.newValue ? JSON.parse(event.newValue) : []
        skipNextSave.current = true
        setLines(Array.isArray(parsed) ? parsed : [])
      } catch {
        // ignoré
      }
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = useCallback(
    (product: Product, quantity = 1) => {
      if (quantity <= 0) return

      // On calcule sur l'état courant via le setter pour éviter les courses
      let outcome: 'added' | 'capped' | 'empty' | 'full' = 'added'
      let allowedQuantity = 0

      setLines((current) => {
        const existing = current.find((line) => line.productId === product.id)

        if (!existing && current.length >= MAX_LINES) {
          outcome = 'full'
          return current
        }

        const wanted = (existing?.quantity ?? 0) + quantity
        const allowed = Math.min(wanted, product.stock, MAX_QUANTITY)

        if (allowed <= 0) {
          outcome = 'empty'
          return current
        }

        allowedQuantity = allowed
        if (allowed < wanted) outcome = 'capped'

        const line = toLine(product, allowed)
        return existing
          ? current.map((l) => (l.productId === product.id ? line : l))
          : [...current, line]
      })

      // Les toasts sont déclenchés en dehors du updater (sinon React peut l'appeler 2x en StrictMode)
      queueMicrotask(() => {
        if (outcome === 'full') {
          toast.error(`Votre panier est plein (${MAX_LINES} produits différents au maximum).`)
          return
        }
        if (outcome === 'empty') {
          toast.error('Ce produit est épuisé.')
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

  /** Ajoute plusieurs produits d'un coup (commander à nouveau), sans message par produit. */
  const addMany = useCallback((items: { product: Product; quantity: number }[]) => {
    if (items.length === 0) return
    setLines((current) => {
      const next = [...current]

      for (const { product, quantity } of items) {
        if (quantity <= 0) continue

        const index = next.findIndex((line) => line.productId === product.id)
        const wanted = (index >= 0 ? next[index].quantity : 0) + quantity
        const allowed = Math.min(wanted, product.stock, MAX_QUANTITY)

        if (allowed <= 0) continue
        if (index < 0 && next.length >= MAX_LINES) continue

        if (index >= 0) next[index] = toLine(product, allowed)
        else next.push(toLine(product, allowed))
      }

      return next
    })
  }, [])

  const setQuantity = useCallback((productId: number, quantity: number) => {
    setLines((current) =>
      current.map((line) => {
        if (line.productId !== productId) return line
        const max = Math.max(1, Math.min(line.stock || 1, MAX_QUANTITY))
        return { ...line, quantity: Math.max(1, Math.min(quantity, max)) }
      }),
    )
  }, [])

  const remove = useCallback((productId: number) => {
    setLines((current) => current.filter((line) => line.productId !== productId))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  /** Met à jour prix, stock et disponibilité depuis le serveur (à l'ouverture du panier). */
  const refresh = useCallback(async () => {
    // On lit l'état courant via le setter pour ne pas dépendre de `lines`
    // (sinon `refresh` change à chaque modification du panier → value change → re-renders).
    let ids: number[] = []
    setLines((current) => {
      ids = current.map((line) => line.productId)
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

        // Si le produit est en rupture, on marque la ligne indisponible
        // mais on conserve la quantité choisie par l'utilisateur.
        const quantity = Math.min(line.quantity, product.stock, MAX_QUANTITY)
        const line2 = toLine(product, quantity > 0 ? quantity : line.quantity)
        return line2
      }),
    )
  }, [])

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
    }),
    [lines, ready, add, setQuantity, remove, clear, refresh, addMany],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)

  if (!context) throw new Error('useCart doit être utilisé dans <CartProvider>.')

  return context
}