import type { Currency } from "@/lib/api-types"

export type Occasion = "wedding" | "birthday" | "birth" | "other"

export const OCCASIONS: { value: Occasion; label: string; emoji: string }[] = [
  { value: "wedding", label: "Mariage", emoji: "💍" },
  { value: "birthday", label: "Anniversaire", emoji: "🎂" },
  { value: "birth", label: "Naissance", emoji: "👶" },
  { value: "other", label: "Autre occasion", emoji: "🎁" },
]

export interface WishlistItem {
  id: number
  quantity: number
  taken: number
  remaining: number
  note: string | null
  variant: { id: number; label: string } | null
  givers: string[] | null
  product: { id: number; name: string; price: number; currency: Currency; image: string | null; shop: string | null; available: boolean } | null
}

export interface Wishlist {
  code: string
  title: string
  occasion: Occasion
  occasionLabel: string
  eventDate: string | null
  message: string | null
  deliveryMode: "owner" | "buyer"
  isOpen: boolean
  ownerName: string
  isOwner: boolean
  deliveryArea: string | null
  addressId: number | null
  items: WishlistItem[]
  /** Présent dans « Mes listes » */
  id?: number
}

export const wishlistLink = (code: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/liste/${code}`

export function giftHref(list: Pick<Wishlist, "code">, item: WishlistItem, quantity = 1): string {
  const q = new URLSearchParams({ liste: list.code, article: String(item.id), produit: String(item.product?.id ?? 0), qte: String(quantity) })
  if (item.variant) q.set("variante", String(item.variant.id))
  return `/commander?${q.toString()}`
}
