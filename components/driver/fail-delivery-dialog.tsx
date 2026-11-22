'use client'

import { useState } from 'react'
import { PackageX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const REASONS = [
  { value: 'client_absent', label: 'Client absent ou injoignable', hint: 'Vous êtes sur place et avez appelé le client sans réponse.' },
  { value: 'refused', label: 'Le client refuse le colis', hint: 'Il ne veut plus de la commande ou ne veut pas payer.' },
  { value: 'wrong_address', label: 'Adresse introuvable', hint: 'L’adresse ou la position est fausse et le client ne répond pas.' },
  { value: 'other', label: 'Autre raison', hint: 'Expliquez dans la note.' },
]

/** Livraison impossible : le livreur explique pourquoi, puis rapporte le colis à la boutique. */
export function FailDeliveryDialog({ busy, onSubmit }: { busy: boolean; onSubmit: (reason: string, note: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('client_absent')
  const [note, setNote] = useState('')

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full gap-2 text-muted-foreground"><PackageX className="h-4 w-4" />Livraison impossible ?</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Livraison impossible</DialogTitle>
          <DialogDescription>
            Le client, la boutique et l’équipe sont prévenus. Vous rapportez ensuite le colis à la boutique.
            Si c’est la faute du client, vous êtes payé pour la course.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {REASONS.map((r) => (
            <button key={r.value} type="button" onClick={() => setReason(r.value)}
              className={`w-full rounded-lg border p-3 text-left text-sm transition-colors ${reason === r.value ? 'border-primary bg-primary/5' : 'hover:bg-muted'}`}>
              <span className={`block font-medium ${reason === r.value ? 'text-primary' : 'text-foreground'}`}>{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.hint}</span>
            </button>
          ))}
        </div>
        <div className="space-y-2">
          <Label htmlFor="fail-note">Note (ce qui s’est passé)</Label>
          <Textarea id="fail-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : appelé 3 fois, porte fermée" />
        </div>
        <DialogFooter>
          <Button variant="outline" className="bg-transparent" onClick={() => setOpen(false)}>Retour</Button>
          <Button variant="destructive" disabled={busy || (reason === 'other' && note.trim().length < 5)}
            onClick={async () => { if (await onSubmit(reason, note.trim())) setOpen(false) }}>
            Confirmer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
