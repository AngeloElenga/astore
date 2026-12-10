import { cn } from '@/lib/utils'

/**
 * Logo AStore : le sac de courses (le même que l'icône de l'application).
 * Il prend la couleur du thème choisi (rouge, bleu, vert…).
 */
export function BrandLogo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-[28%] bg-primary text-primary-foreground shadow-sm', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 512 512" width={size * 0.72} height={size * 0.72}>
        <path d="M196 206v-30a60 60 0 0 1 120 0v30" fill="none" stroke="currentColor" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M146 196h220l-14 176a28 28 0 0 1-28 26H188a28 28 0 0 1-28-26z" fill="currentColor" />
        <circle cx="206" cy="246" r="14" className="fill-primary" />
        <circle cx="306" cy="246" r="14" className="fill-primary" />
      </svg>
    </span>
  )
}
