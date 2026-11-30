import 'server-only'
import { cache } from 'react'
import type {
  Category, HomeFeed, Paginated, Product, ProductFilterKey, ProductFilterValues, ReviewItem, VendorPublic,
} from '@/lib/api-types'
import { laravelFetch } from '@/lib/server/laravel'

export const EMPTY_HOME: HomeFeed = { forYou: [], nearYou: [], popular: [], recentlyViewed: [], needsPreferences: false }

const FILTER_KEYS: ProductFilterKey[] = [
  'search', 'category', 'vendor', 'currency', 'price_currency', 'min_price', 'max_price',
  'in_stock', 'on_sale', 'producer', 'min_rating', 'lat', 'lng', 'radius_km', 'sort', 'page',
]

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await laravelFetch(path)
    return response.ok ? ((await response.json()) as T) : fallback
  } catch {
    return fallback   // serveur Laravel arrêté ou injoignable
  }
}

export const getHome = () => getJson<HomeFeed>('/home', EMPTY_HOME)
export const getCategories = () => getJson<Category[]>('/categories', [])

/** Ne garde que les filtres connus de l'adresse de la page. */
export function pickFilters(params: Record<string, string | string[] | undefined>): ProductFilterValues {
  const filters: ProductFilterValues = {}

  for (const key of FILTER_KEYS) {
    const value = params[key]
    if (typeof value === 'string' && value !== '') filters[key] = value
  }

  if (!filters.category) {
    const alt = params.categorie ?? params.slug
    if (typeof alt === 'string' && alt !== '') filters.category = alt
  }

  return filters
}


export async function getProducts(filters: ProductFilterValues): Promise<{ page: Paginated<Product> | null; error: string | null }> {
  try {
    // Les filtres vides sont retirés : sinon « search=undefined » ne trouverait aucun produit
    const clean = Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== '') as [string, string][]
    const response = await laravelFetch(`/products?${new URLSearchParams(clean)}`)

    if (response.ok) return { page: await response.json(), error: null }

    const body = await response.json().catch(() => null)
    return { page: null, error: body?.message ?? 'Recherche impossible.' }
  } catch {
    return { page: null, error: 'Le catalogue est momentanément indisponible. Réessayez dans un instant.' }
  }
}

/** `cache` : la page et son titre (metadata) partagent le même appel. */
export const getProduct = cache(async (id: string): Promise<Product | null> => {
  if (!/^\d+$/.test(id)) return null
  return getJson<Product | null>(`/products/${id}`, null)
})

export const getReviews = (productId: number) =>
  getJson<Paginated<ReviewItem> | null>(`/products/${productId}/reviews`, null)

export const getVendor = cache(async (id: string): Promise<VendorPublic | null> => {
  if (!/^\d+$/.test(id)) return null
  return getJson<VendorPublic | null>(`/vendors/${id}`, null)
})

export const getCategory = cache(async (idOrSlug: string): Promise<Category | null> => {
  if (!/^[a-z0-9-]+$/i.test(idOrSlug)) return null
  return getJson<Category | null>(`/categories/${idOrSlug}`, null)
})