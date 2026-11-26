'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, TicketPercent, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api, ApiError } from '@/lib/api'
import type { LaravelPage, PromoCode } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

const EMPTY = { code: '', type: 'percent', value: '', currency: 'USD', min_subtotal: '', max_discount: '', starts_at: '', ends_at: '', max_uses: '', max_uses_per_client: '1', first_order_only: false, advertised: true }

export function PromoCodesManager({ basePath, isAdmin }: { basePath: string; isAdmin: boolean }) {
  const [codes, setCodes] = useState<PromoCode[] | null>(null)
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get<LaravelPage<PromoCode>>(basePath).then((r) => setCodes(r.data)).catch(() => setCodes([]))
  }, [basePath])

  useEffect(() => { load() }, [load])

  async function create() {
    if (!form) return
    setBusy(true)
    setErrors({})
    const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))
    try {
      await api.post(basePath, {
        code: form.code, type: form.type, value: num(form.value), currency: form.currency,
        min_subtotal: num(form.min_subtotal), max_discount: form.type === 'percent' ? num(form.max_discount) : null,
        starts_at: form.starts_at || null, ends_at: form.ends_at || null,
        max_uses: num(form.max_uses), max_uses_per_client: num(form.max_uses_per_client) ?? 1, first_order_only: form.first_order_only, advertised: form.advertised,
      })
      toast.success('Code créé.')
      setForm(null)
      load()
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setErrors(Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, v[0]])))
      else toast.error(e instanceof ApiError ? e.message : 'Création impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(code: PromoCode) {
    try {
      await api.patch(`${basePath}/${code.id}`, { is_active: !code.isActive })
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Action impossible.')
    }
  }

  async function advertise(code: PromoCode) {
    try {
      await api.patch(`${basePath}/${code.id}`, { advertised: !code.advertised })
      toast.success(code.advertised ? 'Code retiré des « Bons plans ».' : 'Code affiché dans les « Bons plans » AStore.')
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Action impossible.')
    }
  }

  async function remove(code: PromoCode) {
    const message = code.uses > 0
      ? `Supprimer ${code.code} ? Il a déjà servi : il sera archivé (il reste visible dans les commandes concernées) et ne pourra plus être utilisé.`
      : `Supprimer définitivement ${code.code} ?`
    if (!window.confirm(message)) return
    try {
      const res = await api.delete<{ archived: boolean }>(`${basePath}/${code.id}`)
      toast.success(res?.archived ? 'Code archivé.' : 'Code supprimé.')
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Suppression impossible.')
    }
  }

  const describe = (c: PromoCode) =>
    c.type === 'percent'
      ? `-${c.value} %${c.maxDiscount ? ` (max ${formatMoney(c.maxDiscount, c.currency)})` : ''} sur les articles en ${c.currency === 'USD' ? 'dollars' : 'francs'}`
      : `-${formatMoney(c.value, c.currency)} sur les articles`

  const field = (key: keyof typeof EMPTY, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input value={String(form?.[key] ?? '')} onChange={(e) => setForm(form && { ...form, [key]: e.target.value })} {...props} />
      {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
    </div>
  )

  return (
    <>
      <Button className="mb-6 gap-2" onClick={() => setForm({ ...EMPTY })}><Plus className="h-4 w-4" />Nouveau code</Button>

      {!codes && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}
      {codes?.length === 0 && (
        <Card><CardContent className="py-12 text-center text-muted-foreground"><TicketPercent className="mx-auto mb-3 h-10 w-10" />Aucun code pour l’instant.</CardContent></Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {codes?.map((c) => {
          const expired = c.endsAt && new Date(c.endsAt) < new Date()
          return (
            <Card key={c.id} className={!c.isActive || expired ? 'opacity-60' : ''}>
              <CardContent className="space-y-2 p-5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-lg font-bold tracking-wider">{c.code}</p>
                  <div className="flex items-center gap-2">
                    {isAdmin && <Badge variant="outline">{c.vendor ? c.vendor.name : 'AStore'}</Badge>}
                    <Switch checked={c.isActive} onCheckedChange={() => toggle(c)} aria-label="Actif" />
                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" aria-label="Supprimer" onClick={() => remove(c)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <p>{describe(c)}</p>
                <p className="text-muted-foreground">
                  {c.minSubtotal ? `Dès ${formatMoney(c.minSubtotal, c.currency)} · ` : ''}
                  {c.uses}{c.maxUses ? ` / ${c.maxUses}` : ''} utilisation(s)
                  {c.firstOrderOnly ? ' · Première commande' : ''}
                  {c.endsAt ? ` · ${expired ? 'Expiré le' : "Jusqu'au"} ${new Date(c.endsAt).toLocaleDateString('fr-FR')}` : ''}
                </p>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={c.advertised} onCheckedChange={() => advertise(c)} aria-label="Afficher dans les Bons plans" />
                  Affiché à tous dans les « Bons plans »
                </label>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouveau code promo</DialogTitle>
            <DialogDescription>
              {isAdmin ? 'Code AStore : la remise est payée par AStore, les boutiques reçoivent leur prix normal.' : 'La remise est déduite de vos ventes. La commission AStore porte sur le prix remisé.'}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              {field('code', 'Code', { placeholder: 'BIENVENUE10', className: 'font-mono uppercase', maxLength: 20 })}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Type</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="percent">Pourcentage</option>
                    <option value="fixed">Montant fixe</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Devise des articles</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    <option value="USD">Dollars</option>
                    <option value="CDF">Francs</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {field('value', form.type === 'percent' ? 'Remise (%)' : `Remise (${form.currency})`, { inputMode: 'decimal' })}
                {form.type === 'percent' && field('max_discount', `Remise maximum (${form.currency})`, { inputMode: 'decimal', placeholder: 'Facultatif' })}
              </div>
              {field('min_subtotal', `Articles minimum (${form.currency})`, { inputMode: 'decimal', placeholder: 'Facultatif' })}
              <div className="grid grid-cols-2 gap-3">
                {field('starts_at', 'Début', { type: 'date' })}
                {field('ends_at', 'Fin', { type: 'date' })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {field('max_uses', 'Utilisations au total', { inputMode: 'numeric', placeholder: 'Illimité' })}
                {field('max_uses_per_client', 'Par client', { inputMode: 'numeric' })}
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.first_order_only} onCheckedChange={(v) => setForm({ ...form, first_order_only: v })} />
                <Label>Réservé à une première commande</Label>
              </div>
              <div className="flex items-start gap-2">
                <Switch checked={form.advertised} onCheckedChange={(v) => setForm({ ...form, advertised: v })} />
                <Label className="leading-snug">Faire la publicité de ce code<span className="block text-xs font-normal text-muted-foreground">Il apparaît dans la fenêtre « Bons plans » montrée aux visiteurs d&apos;AStore.</span></Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setForm(null)}>Annuler</Button>
            <Button onClick={create} disabled={busy || !form?.code || !form?.value}>{busy ? 'Création…' : 'Créer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}