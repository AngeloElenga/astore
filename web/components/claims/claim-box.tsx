'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { AlertTriangle, ImagePlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { ClaimPhotos } from '@/components/claims/claim-photos'
import { useFeature } from '@/components/providers/features-provider'
import { api, ApiError } from '@/lib/api'
import type { Claim, ClaimReason } from '@/lib/api-types'
import { compressImage } from '@/lib/image'
import { CLAIM_REASON, CLAIM_STATUS, formatDateTime } from '@/lib/labels'

export function ClaimBox({ orderId }: { orderId: number }) {
  const enabled = useFeature('claims')
  const fileInput = useRef<HTMLInputElement>(null)
  const [claim, setClaim] = useState<Claim | null | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ClaimReason | ''>('')
  const [description, setDescription] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [busy, setBusy] = useState(false)

  const loadClaim = useCallback(() => {
    return api.get<Partial<Claim> | null>(`/orders/${orderId}/claim`)
      .then((data) => setClaim(data && typeof data.id === 'number' ? (data as Claim) : null))
      .catch(() => setClaim(null))
  }, [orderId])

  useEffect(() => { loadClaim() }, [loadClaim])

  if (claim === undefined) return null

  // Réclamation existante : on affiche son état, même si l'interrupteur a été coupé depuis
  if (claim) {
    const status = CLAIM_STATUS[claim.status] ?? { label: claim.status, className: 'bg-muted' }
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Problème signalé</CardTitle>
          <Badge className={status.className}>{status.label}</Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p><strong>{CLAIM_REASON[claim.reason]}</strong> · {formatDateTime(claim.createdAt)}</p>
          <p className="text-muted-foreground">{claim.description}</p>
          <ClaimPhotos photos={claim.photos} />
          {claim.adminResponse && (
            <p className="rounded-md bg-muted p-3"><strong>Réponse d’AStore :</strong> {claim.adminResponse}</p>
          )}
          {claim.status === 'open' && <p className="text-xs text-muted-foreground">Notre équipe examine votre demande. Vous serez prévenu de la décision.</p>}
        </CardContent>
      </Card>
    )
  }

  if (!enabled) return null

  async function addPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, 3 - photos.length)
    event.target.value = ''
    const compressed = await Promise.all(files.map((f) => compressImage(f)))
    setPhotos((list) => [...list, ...compressed])
  }

  async function submit() {
    setBusy(true)
    const body = new FormData()
    body.append('reason', reason)
    body.append('description', description.trim())
    photos.forEach((p) => body.append('photos[]', p))

    try {
    await api.post(`/orders/${orderId}/claims`, body)
      await loadClaim()   // on relit la réclamation, comme au rechargement de la page
      setOpen(false)
      toast.success('Merci. Notre équipe examine votre signalement.')
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Envoi impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="outline" className="w-full gap-2 bg-transparent" onClick={() => setOpen(true)}>
        <AlertTriangle className="h-4 w-4" />Signaler un problème
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Signaler un problème</DialogTitle>
            <DialogDescription>Décrivez ce qui ne va pas. Des photos nous aident à décider plus vite.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CLAIM_REASON) as ClaimReason[]).map((r) => (
                <button key={r} type="button" onClick={() => setReason(r)}
                  className={`rounded-md border px-3 py-2 text-sm ${reason === r ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted'}`}>
                  {CLAIM_REASON[r]}
                </button>
              ))}
            </div>
            <Textarea rows={4} maxLength={2000} placeholder="Ex. : le sac de riz est arrivé déchiré, il manque environ 5 kg." value={description} onChange={(e) => setDescription(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {photos.map((p, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={URL.createObjectURL(p)} alt="" className="h-16 w-16 rounded-md object-cover" />
                  <button type="button" onClick={() => setPhotos((l) => l.filter((_, j) => j !== i))} className="absolute -right-1 -top-1 rounded-full bg-background p-0.5 shadow" aria-label="Retirer">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {photos.length < 3 && (
                <button type="button" onClick={() => fileInput.current?.click()} className="flex h-16 w-16 items-center justify-center rounded-md border-2 border-dashed text-muted-foreground hover:text-primary" aria-label="Ajouter une photo">
                  <ImagePlus className="h-5 w-5" />
                </button>
              )}
              <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={addPhotos} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={submit} disabled={busy || !reason || description.trim().length < 10}>{busy ? 'Envoi…' : 'Envoyer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}