'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Copy, Flame, Store, TicketPercent } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { api } from '@/lib/api'
import type { Currency } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

interface DealProduct {
  id: number; name: string; image: string | null; price: number; salePrice: number; currency: Currency
  percent: number; endsAt: string | null; shop: string | null; vendorId: number
}
interface DealCode {
  code: string; type: 'percent' | 'fixed'; value: number; currency: Currency; minSubtotal: number | null
  firstOrderOnly: boolean; endsAt: string | null; shop: string | null; vendorId: number | null
}
interface Deals { products: DealProduct[]; codes: DealCode[]; everyHours: number; delaySeconds: number }

const SEEN_KEY = 'astore_deals_seen'
// Pas de publicité pendant le travail (espaces pros) ni au moment de payer ou de se connecter
const QUIET = ['/admin', '/vendeur', '/livreur', '/commander', '/connexion', '/inscription', '/mot-de-passe-oublie', '/verification', '/legal']

const readSeen = () => { try { return Number(localStorage.getItem(SEEN_KEY) || 0) } catch { return 0 } }
const writeSeen = () => { try { localStorage.setItem(SEEN_KEY, String(Date.now())) } catch { /* navigation privée */ } }

const until = (iso: string | null) => {
  if (!iso) return null
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  return days <= 1 ? "Se termine aujourd'hui" : `Encore ${days} jours`
}

/** Fenêtre « Bons plans » : les promotions des boutiques, montrée aux visiteurs de temps en temps. */
export function PromoPopup() {
  const enabled = useFeature('promo_popup')
  const { user, loading } = useAuth()
  const pathname = usePathname() ?? '/'
  const [deals, setDeals] = useState<Deals | null>(null)
  const [open, setOpen] = useState(false)

  const quiet = QUIET.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const audience = !user || user.role === 'client'

  useEffect(() => {
    if (!enabled || loading || quiet || !audience || deals) return
    let timer: ReturnType<typeof setTimeout> | undefined
    api.get<Deals>('/promotions/featured').then((d) => {
      if (d.products.length + d.codes.length === 0) return
      if (Date.now() - readSeen() < d.everyHours * 3_600_000) return
      setDeals(d)
      timer = setTimeout(() => { setOpen(true); writeSeen() }, d.delaySeconds * 1000)
    }).catch(() => null)
    return () => { if (timer) clearTimeout(timer) }
  }, [enabled, loading, quiet, audience, deals])

  // Changement vers une page « calme » : on referme
  useEffect(() => { if (quiet) setOpen(false) }, [quiet])

  if (!deals) return null

  const copy = (code: string) => navigator.clipboard.writeText(code)
    .then(() => toast.success(`Code ${code} copié : collez-le au moment de commander.`))
    .catch(() => toast.info(`Votre code : ${code}`))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-2xl">
        <div className="rounded-t-lg bg-gradient-to-r from-orange-500 via-rose-500 to-fuchsia-600 px-6 py-5 text-white">
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 text-2xl text-white"><Flame className="h-6 w-6" />Bons plans du moment</DialogTitle>
            <DialogDescription className="text-white/90">Les promotions des boutiques de Kinshasa, livrées chez vous.</DialogDescription>
          </DialogHeader>
        </div>

        <div className="space-y-5 px-6 pb-6">
          {deals.products.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {deals.products.map((p) => (
                <Link key={p.id} href={`/produits/${p.id}`} onClick={() => setOpen(false)}
                  className="group overflow-hidden rounded-lg border bg-card transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="relative aspect-square bg-muted">
                    {p.image
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                      : <div className="flex h-full items-center justify-center text-3xl">🛍️</div>}
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">-{p.percent} %</span>
                  </div>
                  <div className="space-y-0.5 p-2">
                    <p className="line-clamp-2 text-xs font-medium group-hover:text-primary" translate="no">{p.name}</p>
                    <p className="text-sm font-bold text-rose-600">{formatMoney(p.salePrice, p.currency)}</p>
                    <p className="text-xs text-muted-foreground line-through">{formatMoney(p.price, p.currency)}</p>
                    {p.shop && <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground"><Store className="h-3 w-3 shrink-0" /><span translate="no" className="truncate">{p.shop}</span></p>}
                    {until(p.endsAt) && <p className="text-[11px] font-medium text-orange-600">{until(p.endsAt)}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {deals.codes.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-semibold"><TicketPercent className="h-4 w-4 text-primary" />Codes promo</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {deals.codes.map((c) => (
                  <div key={c.code} className="flex items-center justify-between gap-2 rounded-lg border-2 border-dashed border-primary/50 bg-primary/5 p-3">
                    <div className="min-w-0">
                      <p className="text-lg font-bold text-primary">{c.type === 'percent' ? `-${c.value} %` : `-${formatMoney(c.value, c.currency)}`}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.shop ? <>chez <span translate="no">{c.shop}</span></> : 'Sur tout AStore'}
                        {c.minSubtotal ? ` · dès ${formatMoney(c.minSubtotal, c.currency)}` : ''}
                        {c.firstOrderOnly ? ' · 1re commande' : ''}
                      </p>
                      {until(c.endsAt) && <p className="text-[11px] font-medium text-orange-600">{until(c.endsAt)}</p>}
                    </div>
                    <Button size="sm" variant="outline" className="shrink-0 gap-1 bg-background font-mono tracking-wider" onClick={() => copy(c.code)}>
                      <span translate="no">{c.code}</span><Copy className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Plus tard</Button>
            <Button asChild onClick={() => setOpen(false)}><Link href="/produits?on_sale=1">Voir toutes les promos</Link></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
