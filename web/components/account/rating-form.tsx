'use client'

import { useEffect, useState } from 'react'
import { Camera, CheckCircle2, X } from 'lucide-react'
import { useFeature } from '@/components/providers/features-provider'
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
  const [photos, setPhotos] = useState<Record<number, File[]>>({})
  const photosOn = useFeature('review_photos')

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
      // Photos des produits notés (envoyées après l'avis, qui doit exister)
      let failed = 0
      for (const p of products.filter((p) => scores[`p${p.productId}`] && photos[p.productId]?.length)) {
        const form = new FormData()
        photos[p.productId].forEach((file) => form.append('photos[]', file))
        await api.post(`/orders/${orderId}/products/${p.productId}/review-photos`, form).catch(() => { failed++ })
      }
      setSent(true)
      toast.success('Merci pour votre avis !')
      if (failed) toast.error("Certaines photos n'ont pas pu être envoyées.")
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
        <>
        <Textarea
          maxLength={500}
          placeholder="Un commentaire ? (facultatif)"
          value={comments[key] ?? ''}
          onChange={(e) => setComments({ ...comments, [key]: e.target.value })}
        />
        {photosOn && key.startsWith('p') && (() => {
          const id = Number(key.slice(1))
          const files = photos[id] ?? []
          return (
            <div className="flex flex-wrap items-center gap-2">
              {files.map((file, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={URL.createObjectURL(file)} alt="" className="h-16 w-16 rounded-md object-cover" />
                  <button type="button" aria-label="Retirer la photo" onClick={() => setPhotos({ ...photos, [id]: files.filter((_, j) => j !== i) })}
                    className="absolute -right-1.5 -top-1.5 rounded-full bg-foreground p-0.5 text-background"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {files.length < 3 && (
                <label className="flex h-16 cursor-pointer items-center gap-1.5 rounded-md border border-dashed px-3 text-xs text-muted-foreground hover:bg-muted">
                  <Camera className="h-4 w-4" />Ajouter une photo
                  <input type="file" accept="image/*" multiple className="hidden"
                    onChange={(e) => {
                      const picked = Array.from(e.target.files ?? []).filter((f) => f.size <= 6 * 1024 * 1024)
                      setPhotos({ ...photos, [id]: [...files, ...picked].slice(0, 3) })
                      e.target.value = ''
                    }} />
                </label>
              )}
            </div>
          )
        })()}
        </>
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