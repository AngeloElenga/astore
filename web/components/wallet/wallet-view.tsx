'use client'

import { liveInterval } from '@/lib/data-saver'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, Clock, Info, Loader2, ShieldCheck, Wallet as WalletIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/components/providers/auth-provider'
import { api, ApiError } from '@/lib/api'
import type { Currency, LaravelPage, MobileOperator, Payout, Wallet } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'
import { LEDGER_KIND, PAYOUT_STATUS, formatDateTime, operatorLabel } from '@/lib/labels'
import { useOperators } from '@/hooks/use-operators'

/** role : vendor ou driver (même API, même écran). */
export function WalletView({ role }: { role: 'vendor' | 'driver' }) {
  const operators = useOperators()
  const { user } = useAuth()
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [payouts, setPayouts] = useState<LaravelPage<Payout> | null>(null)
  const [page, setPage] = useState(1)

  // Formulaire de retrait
  const [currency, setCurrency] = useState<Currency>('USD')
  const [amount, setAmount] = useState('')
  const [operator, setOperator] = useState<MobileOperator>('mpesa')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)

  const load = useCallback(() => {
    api.get<Wallet>(`/${role}/wallet`).then(setWallet).catch(() => toast.error('Impossible de charger le portefeuille.'))
    api.get<LaravelPage<Payout>>(`/${role}/payouts?page=${page}`).then(setPayouts).catch(() => null)
  }, [role, page])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (user?.phone) setPhone(`+${user.phone}`)
  }, [user?.phone])

  // La devise par défaut du retrait : celle où il y a de l'argent disponible
  useEffect(() => {
    if (!wallet) return
    const withMoney = (Object.keys(wallet.balances) as Currency[]).find((c) => wallet.balances[c].available > 0)
    if (withMoney) setCurrency(withMoney)
  }, [wallet])

  // Un retrait en attente : on rafraîchit son statut toutes les 30 s
  const hasPending = payouts?.data.some((p) => p.status === 'pending' || p.status === 'processing') ?? false
  useEffect(() => {
    if (!hasPending) return
    const timer = setInterval(load, liveInterval(30000))
    return () => clearInterval(timer)
  }, [hasPending, load])

  async function requestPayout(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})
    setSending(true)

    try {
      await api.post(`/${role}/payouts`, { currency, amount: Number(amount.replace(',', '.')), operator, phone })
      toast.success('Demande de retrait envoyée. Vous serez prévenu dès le versement.')
      setAmount('')
      setPage(1)
      load()
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && Object.keys(error.errors).length) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
      } else {
        toast.error(error instanceof ApiError ? error.message : 'Retrait impossible.')
      }
    } finally {
      setSending(false)
    }
  }

  if (!wallet) return <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />

  const currencies = Object.keys(wallet.balances) as Currency[]
  const available = wallet.balances[currency]?.available ?? 0
  const anyAvailable = currencies.some((c) => wallet.balances[c].available > 0)
  const error = (key: string) => errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>

  return (
    <div className="space-y-6">
      {/* Soldes par devise */}
      <div className="grid gap-4 sm:grid-cols-2">
        {currencies.map((c) => {
          const balance = wallet.balances[c]
          return (
            <Card key={c}>
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><WalletIcon className="h-5 w-5" /></div>
                  <p className="font-medium">{c === 'USD' ? 'Dollars' : 'Francs congolais'}</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-foreground">{formatMoney(balance.available, c)}</p>
                  <p className="text-sm text-muted-foreground">Disponible pour un retrait</p>
                </div>
                {balance.pending > 0 && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />{formatMoney(balance.pending, c)} en attente (disponible 6 h après la livraison)
                  </p>
                )}
                {balance.cashOwed !== undefined && balance.cashOwed > 0 && (
                  <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-900">
                    Espèces à reverser à AStore : <strong>{formatMoney(balance.cashOwed, c)}</strong>
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Ce qu'AStore prend en charge : à dire, sinon personne ne le sait */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Les frais de paiement sont à la charge d&apos;AStore</p>
          <p className="text-muted-foreground">
            Mobile money ou carte : les frais du fournisseur de paiement et ceux du retrait sont payés par AStore.
            Les montants ci-dessus sont ce que vous recevez, commission AStore déjà déduite. Rien d&apos;autre ne
            sera retiré.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Demande de retrait */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><ArrowUpFromLine className="h-5 w-5 text-primary" />Retirer mon argent</CardTitle></CardHeader>
          <CardContent>
            {!anyAvailable ? (
              <p className="text-sm text-muted-foreground">
                Aucun montant disponible pour l'instant. L'argent d'une commande devient retirable 6 heures après sa livraison.
              </p>
            ) : (
              <form onSubmit={requestPayout} className="space-y-4" noValidate>
                <div className="grid grid-cols-2 gap-2">
                  {currencies.map((c) => (
                    <button key={c} type="button" onClick={() => setCurrency(c)} disabled={wallet.balances[c].available <= 0}
                      className={`rounded-md border p-2 text-sm font-medium disabled:opacity-40 ${currency === c ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted'}`}>
                      {c === 'USD' ? 'Dollars' : 'Francs'}
                    </button>
                  ))}
                </div>
                {error('currency')}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="amount">Montant</Label>
                    <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setAmount(String(available))}>
                      Tout ({formatMoney(available, currency)})
                    </button>
                  </div>
                  <Input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  {error('amount')}
                </div>

                <div className="space-y-2">
                  <Label>Vers</Label>
                  <div className="space-y-2">
                    {operators.map((op) => (
                      <button key={op.value} type="button" onClick={() => setOperator(op.value)}
                        className={`w-full rounded-md border px-4 py-2 text-left text-sm ${operator === op.value ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted'}`}>
                        {op.label}
                      </button>
                    ))}
                  </div>
                  {error('operator')}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payout-phone">Numéro mobile money</Label>
                  <Input id="payout-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Vérifiez bien : l'argent envoyé à un mauvais numéro est difficile à récupérer.</p>
                  {error('phone')}
                </div>

                <Button type="submit" className="w-full" disabled={sending || !amount || Number(amount.replace(',', '.')) <= 0}>
                  {sending ? 'Envoi…' : `Retirer ${amount ? formatMoney(Number(amount.replace(',', '.')) || 0, currency) : ''}`}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Retraits */}
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Mes retraits</CardTitle></CardHeader>
          <CardContent>
            {!payouts ? (
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
            ) : payouts.data.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Aucun retrait pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {payouts.data.map((payout) => {
                  const status = PAYOUT_STATUS[payout.status] ?? { label: payout.status, className: 'bg-muted' }
                  return (
                    <div key={payout.id} className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm">
                      <div>
                        <p className="font-semibold">{formatMoney(payout.amount, payout.currency)}</p>
                        <p className="text-muted-foreground">{operatorLabel(payout.operator)} · {formatDateTime(payout.createdAt)}</p>
                        {payout.failureReason && <p className="mt-1 text-destructive">{payout.failureReason}</p>}
                      </div>
                      <Badge className={status.className}>{status.label}</Badge>
                    </div>
                  )
                })}
                {payouts.last_page > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <Button variant="outline" size="icon" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                    <span className="text-sm text-muted-foreground">{payouts.current_page} / {payouts.last_page}</span>
                    <Button variant="outline" size="icon" className="bg-transparent" disabled={page >= payouts.last_page} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Mouvements */}
      <Card>
        <CardHeader><CardTitle>Derniers mouvements</CardTitle></CardHeader>
        <CardContent>
          {wallet.entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aucun mouvement pour le moment.</p>
          ) : (
            <div className="divide-y">
              {wallet.entries.map((entry) => {
                const incoming = entry.amount >= 0
                const waiting = entry.availableAt && new Date(entry.availableAt) > new Date()
                return (
                  <div key={entry.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-full ${incoming ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {incoming ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="font-medium">
                          {LEDGER_KIND[entry.kind] ?? entry.kind}
                          {entry.orderId && role === 'vendor' && (
                            <Link href={`/vendeur/commandes/${entry.orderId}`} className="ml-2 text-xs font-normal text-primary hover:underline">voir la commande</Link>
                          )}
                        </p>
                        <p className="text-muted-foreground">
                          {formatDateTime(entry.createdAt)}
                          {waiting && ` · disponible le ${formatDateTime(entry.availableAt!)}`}
                        </p>
                      </div>
                    </div>
                    <p className={`shrink-0 font-semibold ${incoming ? 'text-green-700' : 'text-red-700'}`}>
                      {incoming ? '+' : ''}{formatMoney(entry.amount, entry.currency)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {role === 'vendor'
              ? 'Les montants des ventes sont déjà nets de la commission AStore (5 %). Ils sont crédités dans la devise payée par le client.'
              : 'Vos gains de livraison sont crédités après chaque livraison confirmée.'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}