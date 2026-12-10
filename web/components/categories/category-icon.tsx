import { Package } from 'lucide-react'
import { CATEGORY_ICONS, isEmojiIcon } from '@/lib/category-icons'
import { cn } from '@/lib/utils'

/** Icône d'une catégorie : une icône de la liste, un emoji, ou un paquet par défaut. */
export function CategoryIcon({ icon, className }: { icon?: string | null; className?: string }) {
  if (icon && isEmojiIcon(icon)) {
    return <span className={cn('inline-flex items-center justify-center leading-none', className)} aria-hidden="true" style={{ fontSize: '1.4em' }}>{icon}</span>
  }
  const Icon = (icon && CATEGORY_ICONS[icon]) || Package
  return <Icon className={className} aria-hidden="true" />
}
