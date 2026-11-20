'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { StarInput } from '@/components/account/star-input'
import { api, ApiError } from '@/lib/api'
import type { OrderItem } from '@/lib/api-types'

interface Pending { open: boolean; targets: string[]; products: number[] }

const TARGET_LABEL: Record<string, string> = { vendeur: 'La boutique', livreur: 'Le livreur', client: 'Le client' }

export function RatingForm({ orderId, items, thanks = 'Merci pour votre avis : il aide les autres clients à choisir.', title = 'Donnez votre avis' }: { orderId: number; items: OrderItem[]; thanks?: string; title?: string }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [comments, setComments] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    api.get<{ pending: Pending }>(`/orders/${orderId}/ratings`).then((r) => setPending(r.pending)).catch(() => null)
  }, [orderId])

  if (!pending || !pending.open) return null

  if (sent || (pending.targets.length === 0 && pending.products.length === 0)) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-6 text-sm">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          {thanks}
        </CardContent>
      </Card>
    )
  }

  const products = items.filter((item) => pending.products.includes(item.productId))
  const ready = [...pending.targets, ...products.map((p) => `p${p.productId}`)].some((key) => scores[key])

  async function submit() {
    setSending(true)

    try {
      await api.post(`/orders/${orderId}/ratings`, {
        ratings: pending!.targets
          .filter((target) => scores[target])
          .map((target) => ({ target, score: scores[target], comment: comments[target]?.trim() || null })),
        products: products
          .filter((p) => scores[`p${p.productId}`])
          .map((p) => ({ product_id: p.productId, score: scores[`p${p.productId}`], comment: comments[`p${p.productId}`]?.trim() || null })),
      })
      setSent(true)
      toast.success('Merci pour votre avis !')
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : 'Envoi impossible.')
    } finally {
      setSending(false)
    }
  }

  const block = (key: string, title: string) => (
    <div key={key} className="space-y-2 border-b pb-4 last:border-0 last:pb-0">
      <p className="font-medium text-foreground">{title}</p>
      <StarInput value={scores[key] ?? 0} onChange={(v) => setScores({ ...scores, [key]: v })} label={title} />
      {scores[key] ? (
        <Textarea
          maxLength={500}
          placeholder="Un commentaire ? (facultatif)"
          value={comments[key] ?? ''}
          onChange={(e) => setComments({ ...comments, [key]: e.target.value })}
        />
      ) : null}
    </div>
  )

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {pending.targets.map((target) => block(target, TARGET_LABEL[target] ?? target))}
        {products.map((p) => block(`p${p.productId}`, p.name))}
        <Button className="w-full" onClick={submit} disabled={!ready || sending}>
          {sending ? 'Envoi…' : 'Envoyer mon avis'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Vous pouvez noter seulement ce que vous voulez.</p>
      </CardContent>
    </Card>
  )
}