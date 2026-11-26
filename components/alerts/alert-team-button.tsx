'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertOctagon, Loader2, Phone, Siren } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'

const KINDS = {
  sos: 'Je suis en danger',
  accident: 'Accident',
  theft: 'Vol ou agression',
  threat: 'Menace, comportement violent',
  dispute: 'Litige grave sur la commande',
  other: 'Autre urgence',
} as const
type Kind = keyof typeof KINDS

/**
 * « Alerter l'équipe » : client, boutique ou livreur.
 * Pour le livreur, variant="sos" : un gros bouton rouge, la position GPS part avec l'alerte et reste suivie.
 */
export function AlertTeamButton({ orderId, variant = 'link', className }: { orderId?: number; variant?: 'sos' | 'link'; className?: string }) {
  const { user } = useAuth()
  const enabled = useFeature('team_alerts')
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>(variant === 'sos' ? 'sos' : 'dispute')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<{ id: number; phone: string | null } | null>(null)
  const watch = useRef<number | null>(null)

  // Pendant un SOS : la position est renvoyée régulièrement à l'équipe
  useEffect(() => () => { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current) }, [])

  if (!enabled || !user) return null

  const kinds: Kind[] = user.role === 'livreur' ? ['sos', 'accident', 'theft', 'threat', 'dispute', 'other'] : ['threat', 'dispute', 'theft', 'sos', 'other']

  const position = () => new Promise<GeolocationPosition | null>((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null)
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 })
  })

  async function send() {
    setBusy(true)
    const pos = await position()
    try {
      const r = await api.post<{ alert: { id: number }; phone: string | null }>('/alerts', {
        kind, message: message.trim() || null, order_id: orderId ?? null,
        latitude: pos?.coords.latitude ?? null, longitude: pos?.coords.longitude ?? null,
      })
      setSent({ id: r.alert.id, phone: r.phone })
      toast.success('Alerte envoyée : l’équipe AStore est prévenue.')
      if (['sos', 'accident', 'theft', 'threat'].includes(kind) && 'geolocation' in navigator) {
        let last = 0
        watch.current = navigator.geolocation.watchPosition((p) => {
          if (Date.now() - last < 30000) return
          last = Date.now()
          api.post(`/alerts/${r.alert.id}/position`, { latitude: p.coords.latitude, longitude: p.coords.longitude }).catch(() => null)
        }, () => null, { enableHighAccuracy: true })
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Envoi impossible. Appelez directement l’équipe.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {variant === 'sos' ? (
        <Button type="button" onClick={() => setOpen(true)} className={`gap-2 bg-red-600 font-bold text-white hover:bg-red-700 ${className ?? ''}`}>
          <Siren className="h-5 w-5" />SOS
        </Button>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)} className={`gap-2 text-destructive hover:text-destructive ${className ?? ''}`}>
          <AlertOctagon className="h-4 w-4" />Alerter l’équipe AStore
        </Button>
      )}

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSent(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive"><Siren className="h-5 w-5" />Alerter l’équipe AStore</DialogTitle>
            <DialogDescription>Pour une vraie urgence. Votre position est envoyée avec l’alerte{orderId ? ', avec la commande' : ''}.</DialogDescription>
          </DialogHeader>

          {sent ? (
            <div className="space-y-4 text-sm">
              <p className="rounded-md bg-green-50 p-3 text-green-800 dark:bg-green-950 dark:text-green-200">Alerte reçue. Un membre de l’équipe va vous contacter. Si vous êtes en danger, mettez-vous à l’abri.</p>
              {sent.phone && (
                <Button asChild className="w-full gap-2"><a href={`tel:+${sent.phone.replace(/\D/g, '')}`}><Phone className="h-4 w-4" />Appeler l’équipe maintenant</a></Button>
              )}
              <p className="text-xs text-muted-foreground">Police (RDC) : 112 · Pompiers : 118</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-2">
                {kinds.map((k) => (
                  <button key={k} type="button" onClick={() => setKind(k)}
                    className={`rounded-md border px-3 py-2 text-left text-sm ${kind === k ? 'border-destructive bg-destructive/10 font-medium text-destructive' : 'hover:bg-muted'}`}>
                    {KINDS[k]}
                  </button>
                ))}
              </div>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} rows={2} placeholder="Ce qui se passe (facultatif)" />
              <Button className="w-full gap-2 bg-red-600 text-white hover:bg-red-700" onClick={send} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Siren className="h-4 w-4" />}Envoyer l’alerte maintenant
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
