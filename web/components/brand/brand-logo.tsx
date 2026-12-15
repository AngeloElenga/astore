import Image from 'next/image'
import { cn } from '@/lib/utils'

type BrandLogoProps = {
  /** Hauteur du logo en pixels. */
  size?: number
  className?: string
  variant?: 'icon' | 'horizontal'
}

/** Logo officiel AStore, avec une version blanche en thème sombre. */
export function BrandLogo({ size = 36, className, variant = 'icon' }: BrandLogoProps) {
  const isHorizontal = variant === 'horizontal'
  const width = Math.round(size * (isHorizontal ? 1364 / 587 : 886 / 1204))
  const height = Math.round(size)
  const redAsset = isHorizontal ? '/logo-horizontal.svg' : '/icon.svg'
  const whiteAsset = isHorizontal ? '/logo-horizontal-white.svg' : '/icon-white.svg'

  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width, height }} role="img" aria-label="AStore">
      <Image src={redAsset} alt="" width={width} height={height} unoptimized className="block dark:hidden" />
      <Image src={whiteAsset} alt="" width={width} height={height} unoptimized className="hidden dark:block" />
    </span>
  )
}
