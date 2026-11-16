'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api'
import type { Currency, DriverMoney } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'
import { MONEY_KIND, formatDateTime } from '@/lib/labels'

type Action = 'deposit' | 'deposit/deduct' | 'deposit/return' | 'cash-remittances'

const ACTIONS: { value: Action; label: string; hint: string }[] = [
  { value: 'deposit', label: 'Caution reçue', hint: 'Le livreur a versé sa caution (bureau ou mobile money).' },
  { value: 'cash-remittances', label: 'Espèces reversées', hint: 'Le livreur a remis les espèces encaissées chez les clients.' },
  { value: 'deposit/deduct', label: 'Retenue sur caution', hint: 'Pour couvrir une perte prouvée (colis perdu, espèces non reversées).' },
  { value: 'deposit/return', label: 'Rendre la caution', hint: 'Fin de collaboration : après avoir vérifié qu’il ne doit plus rien.' },
]

export function DriverMoneyCard({ driverId, onChange }: { driverId: number; onChange: () => void }) {
  const [money, setMoney] = useState<DriverMoney | null>(null)
  const [action, setAction] = useState<Action>('deposit')
  const [currency, setCurrency] = useState<Currency>('USD')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    api.get<DriverMoney>(`/admin/drivers/${driverId}/money`).then(setMoney).catch(() => null)
  }, [driverId])

  useEffect(() => { load() }, [load])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await api.post(`/admin/drivers/${driverId}/${action}`, { currency, amount: Number(amount.replace(',', '.')), note: note.trim() || null })
      toast.success('Mouvement enregistré.')
      setAmount('')
      setNote('')
      load()
      onChange()   // la validation peut maintenant passer
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Enregistrement impossible.')
    } finally {
      setBusy(false)
    }
  }

  if (!money) return <Card><CardContent className="p-6"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></CardContent></Card>

  const currencies = Object.keys(money.balances) as Currency[]
  const depositOk = currencies.some((c) => money.balances[c].deposit >= money.depositMin[c])

  return (
    <Card>
      <CardHeader><CardTitle>Caution et espèces</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {currencies.map((c) => {
            const { deposit, cashOwed } = money.balances[c]
            const limit = money.cashLimit?.[c]
            return (
              <div key={c} className="space-y-2 rounded-lg border p-4 text-sm">
                <p className="font-medium">{c === 'USD' ? 'Dollars' : 'Francs congolais'}</p>
                <p>Caution : <strong>{formatMoney(deposit, c)}</strong> <span className="text-muted-foreground">(minimum {formatMoney(money.depositMin[c], c)})</span></p>
                <p>Espèces à reverser : <strong className={cashOwed > 0 ? 'text-amber-700' : ''}>{formatMoney(cashOwed, c)}</strong></p>
                {limit ? (
                  <div className="h-2 rounded-full bg-muted">
                    <div className={`h-2 rounded-full ${cashOwed >= limit ? 'bg-red-500' : cashOwed >= limit * 0.8 ? 'bg-amber-500' : 'bg-green-500'}`}
                      style={{ width: `${Math.min(100, (cashOwed / limit) * 100)}%` }} />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>

        <p className={`text-sm font-medium ${depositOk ? 'text-green-700' : 'text-amber-700'}`}>
          {depositOk ? 'Caution suffisante pour la validation.' : 'Caution insuffisante : la validation sera refusée.'}
        </p>

        <form onSubmit={submit} className="space-y-3 rounded-lg bg-muted/40 p-4" noValidate>
          <p className="text-sm font-medium">Enregistrer un mouvement</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACTIONS.map((a) => (
              <button key={a.value} type="button" onClick={() => setAction(a.value)}
                className={`rounded-md border px-3 py-2 text-left text-sm ${action === a.value ? 'border-primary bg-primary/5 text-primary' : 'bg-background hover:bg-muted'}`}>
                {a.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{ACTIONS.find((a) => a.value === action)?.hint}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Devise</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                <option value="USD">USD</option>
                <option value="CDF">FC</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="money-amount">Montant</Label>
              <Input id="money-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="money-note">Référence</Label>
              <Input id="money-note" maxLength={200} placeholder="Reçu n°, transaction M-Pesa…" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy || !amount}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </form>

        {money.history.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Derniers mouvements</p>
            {money.history.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-3 border-b pb-2 text-sm last:border-0">
                <div>
                  <p>{MONEY_KIND[entry.kind] ?? entry.kind}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(entry.createdAt)}{entry.note && ` · ${entry.note}`}</p>
                </div>
                <p className="shrink-0 font-medium">{formatMoney(entry.amount, entry.currency)}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}