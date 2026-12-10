import type { Category } from '@/lib/api-types'
import type { Category as LegacyCategory } from '@/lib/types'

export function toLegacyCategory(category: Category): LegacyCategory {
  return {
    id: String(category.id),
    name: category.name,
    slug: category.slug,
    icon: category.icon ?? undefined,
    description: category.description ?? undefined,
    productCount: category.productCount ?? 0,
  }
}