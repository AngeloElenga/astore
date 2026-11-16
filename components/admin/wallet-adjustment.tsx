'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'

export function WalletAdjustment({ userId }: { userId: number }) {
  const [currency, setCurrency] = useState('USD')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!window.confirm(`Confirmer un ajustement de ${amount} ${currency} sur ce portefeuille ?`)) return
    setBusy(true)
    try {
      await api.post('/admin/adjustments', { user_id: userId, currency, amount: Number(amount.replace(',', '.')), reason: reason.trim() })
      toast.success('Ajustement enregistré.')
      setAmount('')
      setReason('')
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Ajustement impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ajuster le portefeuille</CardTitle>
        <CardDescription>Montant positif pour créditer, négatif pour débiter. Chaque ajustement est tracé avec votre nom.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="USD">USD</option><option value="CDF">FC</option>
          </select>
          <Input inputMode="decimal" placeholder="Ex. : 5 ou -5" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <Textarea rows={2} placeholder="Motif (obligatoire)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button className="w-full" disabled={busy || !amount || Number(amount.replace(',', '.')) === 0 || reason.trim().length < 5} onClick={submit}>Enregistrer l'ajustement</Button>
      </CardContent>
    </Card>
  )
}