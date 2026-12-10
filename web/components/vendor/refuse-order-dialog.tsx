'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'
import type { Order } from '@/lib/api-types'

export function RefuseOrderDialog({ order, onClose, onDone }: { order: Order | null; onClose: () => void; onDone: (o: Order) => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function refuse() {
    if (!order) return
    setBusy(true)
    try {
      const updated = await api.post<Order>(`/vendor/orders/${order.id}/cancel`, { reason: reason.trim() })
      toast.success('Commande refusée. Le client est remboursé et prévenu.')
      setReason('')
      onDone(updated)
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : 'Refus impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={order !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refuser la commande {order?.orderNumber} ?</DialogTitle>
          <DialogDescription>Le client voit ce motif. Les refus fréquents font baisser la note de votre boutique.</DialogDescription>
        </DialogHeader>
        <Textarea rows={3} maxLength={500} placeholder="Ex. : produit épuisé, boutique fermée aujourd'hui" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button variant="destructive" onClick={refuse} disabled={busy || reason.trim().length < 3}>{busy ? 'Envoi…' : 'Refuser'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}