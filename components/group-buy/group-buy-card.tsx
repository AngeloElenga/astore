'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Clock, Copy, Share2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { GroupBuy } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

const STATUS: Record<GroupBuy['status'], { label: string; tone: string }> = {
  open: { label: 'En cours', tone: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' },
  completed: { label: 'Groupe complet', tone: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200' },
  expired: { label: 'Terminé (remboursé)', tone: 'bg-muted text-muted-foreground' },
  cancelled: { label: 'Annulé', tone: 'bg-muted text-muted-foreground' },
}

/** Temps restant, mis à jour chaque minute. */
export function useTimeLeft(iso: string): string {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])
  const ms = new Date(iso).getTime() - now
  if (ms <= 0) return 'terminé'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h >= 48 ? `${Math.floor(h / 24)} jours` : h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}

export function groupLink(code: string): string {
  return typeof window === 'undefined' ? `/groupe/${code}` : `${window.location.origin}/groupe/${code}`
}

/** Boutons de partage du lien (WhatsApp d'abord : c'est là que les groupes se forment). */
export function ShareGroup({ group }: { group: GroupBuy }) {
  const [copied, setCopied] = useState(false)
  const link = groupLink(group.code)
  const text = `Achetons ensemble « ${group.product?.name ?? 'cet article'} » à ${formatMoney(group.unitPrice, group.currency)} au lieu de ${formatMoney(group.normalPrice ?? group.unitPrice, group.currency)} sur AStore. Il manque ${Math.max(0, group.target - group.joined)} personne(s) : ${link}`

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Achat groupé AStore', text, url: link })
        return
      } catch {
        // partage annulé : rien à faire
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success('Lien copié.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Copie impossible : sélectionnez le lien à la main.')
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" className="gap-2" onClick={share}><Share2 className="h-4 w-4" /> Partager sur WhatsApp</Button>
      <Button size="sm" variant="outline" className="gap-2 bg-transparent" onClick={copy}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copier le lien
      </Button>
    </div>
  )
}

/** Résumé d'un groupe : produit, prix, participants, temps restant. */
export function GroupBuyCard({ group, compact = false }: { group: GroupBuy; compact?: boolean }) {
  const left = useTimeLeft(group.expiresAt)
  const percent = Math.min(100, Math.round((group.joined / Math.max(1, group.target)) * 100))
  const status = STATUS[group.status]

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex gap-3">
        {group.product?.image
          ? <img src={group.product.image} alt="" className="h-16 w-16 shrink-0 rounded-md object-cover" loading="lazy" />
          : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-muted"><Users className="h-6 w-6 text-muted-foreground" /></div>}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            {group.product
              ? <Link href={`/produits/${group.product.id}`} translate="no" className="line-clamp-2 font-medium hover:underline">{group.product.name}</Link>
              : <span className="font-medium">Produit retiré</span>}
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${status.tone}`}>{status.label}</span>
          </div>
          {group.variant && <p className="text-xs text-muted-foreground" translate="no">{group.variant.label}</p>}
          <p className="text-sm">
            <span className="font-semibold text-primary">{formatMoney(group.unitPrice, group.currency)}</span>
            {group.normalPrice !== null && <span className="ml-2 text-muted-foreground line-through">{formatMoney(group.normalPrice, group.currency)}</span>}
            {group.product?.shop && <span className="text-muted-foreground"> · <span translate="no">{group.product.shop}</span></span>}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-muted-foreground" /> {group.joined} / {group.target} participants</span>
          {group.status === 'open' && <span className="flex items-center gap-1.5 text-muted-foreground"><Clock className="h-4 w-4" /> {left}</span>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={group.joined} aria-valuemin={0} aria-valuemax={group.target}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {!compact && group.status === 'open' && group.isMember && <ShareGroup group={group} />}
      {compact && <Link href={`/groupe/${group.code}`} className="text-sm text-primary hover:underline">Voir le groupe</Link>}
    </div>
  )
}
