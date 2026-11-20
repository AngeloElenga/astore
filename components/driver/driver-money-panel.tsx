'use client'

import { useEffect, useState } from 'react'
import { Award, Banknote, Info, ShieldCheck, Star } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Stars } from '@/components/products/stars'
import { api } from '@/lib/api'
import type { Currency, DriverOwnMoney } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'
import { MONEY_KIND, formatDateTime } from '@/lib/labels'

const CURRENCIES: Currency[] = ['USD', 'CDF']

/** Caution, espèces à reverser (jauge), niveau et notes du livreur. */
export function DriverMoneyPanel({ compact = false }: { compact?: boolean }) {
  const [money, setMoney] = useState<DriverOwnMoney | null>(null)

  useEffect(() => {
    api.get<DriverOwnMoney>('/driver/money').then(setMoney).catch(() => null)
  }, [])

  if (!money) return null

  const depositOk = CURRENCIES.some((c) => money.balances[c].deposit >= money.depositMin[c])
  const owing = CURRENCIES.filter((c) => money.balances[c].cashOwed > 0)
  const { level } = money
  const progress = Math.min(100, (level.confirmedDeliveries / Math.max(1, level.trustedAfter)) * 100)

  return (
    <div className={`grid gap-4 ${compact ? '' : 'lg:grid-cols-2'}`}>
      {/* Espèces à reverser */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Banknote className="h-5 w-5 text-primary" />Espèces à reverser</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {CURRENCIES.map((c) => {
            const owed = money.balances[c].cashOwed
            const limit = money.cashLimit[c]
            const pct = limit > 0 ? Math.min(100, (owed / limit) * 100) : 0
            const blocked = pct >= 100
            const warn = pct >= money.warnPercent
            if (owed <= 0 && owing.length > 0) return null
            return (
              <div key={c} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{c === 'USD' ? 'Dollars' : 'Francs'}</span>
                  <span className={blocked ? 'font-semibold text-red-600' : warn ? 'font-semibold text-amber-600' : 'font-medium'}>
                    {formatMoney(owed, c)} / {formatMoney(limit, c)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-muted">
                  <div className={`h-2.5 rounded-full transition-all ${blocked ? 'bg-red-500' : warn ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${pct}%` }} />
                </div>
                {blocked && <p className="text-xs text-red-600">Plafond atteint : vous ne pouvez plus prendre de commande payée en espèces.</p>}
                {!blocked && warn && <p className="text-xs text-amber-700">Bientôt au plafond : pensez à reverser.</p>}
              </div>
            )
          })}
          {owing.length === 0 && <p className="text-sm text-green-700">Vous ne devez aucune espèce. 👍</p>}
          {money.remitInstructions && (
            <p className="flex gap-2 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />{money.remitInstructions}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Caution et niveau */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-5 w-5 text-primary" />Caution et niveau</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Caution versée</span>
            <span className="font-medium">
              {CURRENCIES.filter((c) => money.balances[c].deposit > 0).map((c) => formatMoney(money.balances[c].deposit, c)).join(' + ') || '—'}
            </span>
          </div>
          {!depositOk && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
              Caution minimum : {formatMoney(money.depositMin.USD, 'USD')} ou {formatMoney(money.depositMin.CDF, 'CDF')}. Elle est demandée avant la validation de votre compte et vous est rendue quand vous arrêtez.
            </p>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 font-medium"><Award className="h-4 w-4 text-amber-500" />{level.isTrusted ? 'Livreur confirmé' : 'Nouveau livreur'}</span>
              <span className="text-muted-foreground">{level.confirmedDeliveries} / {level.trustedAfter} livraisons</span>
            </div>
            <div className="h-2.5 rounded-full bg-muted"><div className="h-2.5 rounded-full bg-primary" style={{ width: `${progress}%` }} /></div>
            <p className="text-xs text-muted-foreground">
              {level.isTrusted
                ? 'Vous avez accès aux grosses commandes.'
                : `Encore ${level.trustedAfter - level.confirmedDeliveries} livraison(s) réussie(s) pour accéder aux commandes de plus de ${formatMoney(level.highValue.USD, 'USD')}.`}
            </p>
          </div>
        </CardContent>
      </Card>

      {!compact && (
        <>
          {/* Notes reçues */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Star className="h-5 w-5 text-yellow-500" />Mes notes</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {money.rating.count > 0 ? (
                <p className="flex items-center gap-2"><Stars value={money.rating.average ?? 0} /><strong>{money.rating.average?.toFixed(1)}</strong><span className="text-muted-foreground">({money.rating.count} avis)</span></p>
              ) : <p className="text-muted-foreground">Pas encore de note.</p>}
              {money.ratings.filter((r) => r.comment).slice(0, 5).map((r, i) => (
                <div key={i} className="border-t pt-2">
                  <Stars value={r.score} size="h-3 w-3" />
                  <p className="mt-1">« {r.comment} »</p>
                  <p className="text-xs text-muted-foreground">{r.author} · {formatDateTime(r.createdAt)}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Historique caution et espèces */}
          <Card>
            <CardHeader><CardTitle className="text-base">Mouvements de caution et d'espèces</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {money.history.length === 0 && <p className="text-muted-foreground">Aucun mouvement.</p>}
              {money.history.map((e) => (
                <div key={e.id} className="flex items-start justify-between gap-3 border-b pb-2 last:border-0">
                  <div>
                    <p>{MONEY_KIND[e.kind] ?? e.kind}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(e.createdAt)}{e.note ? ` · ${e.note}` : ''}</p>
                  </div>
                  <p className={`shrink-0 font-medium ${e.amount < 0 ? 'text-green-700' : ''}`}>{formatMoney(Math.abs(e.amount), e.currency)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
