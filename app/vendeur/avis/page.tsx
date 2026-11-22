"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, MessageSquareReply, Pencil, Star } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { useFeature } from "@/components/providers/features-provider"
import { Stars } from "@/components/products/stars"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import { formatDateTime } from "@/lib/labels"

interface Review {
  id: number
  score: number
  comment: string | null
  author: string
  createdAt: string
  photos: { url: string; thumb: string }[]
  product: { id: number; name: string | null; image: string | null }
  reply: string | null
  repliedAt: string | null
}
interface Result { summary: { total: number; unanswered: number; average: number }; data: Review[]; current_page: number; last_page: number }

const FILTERS = [
  { value: "", label: "Tous" },
  { value: "unanswered", label: "Sans réponse" },
  { value: "low", label: "3 étoiles ou moins" },
]

function ReviewCard({ review, canReply, onSaved }: { review: Review; canReply: boolean; onSaved: (r: Review) => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(review.reply ?? "")
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const r = await api.post<{ reply: string | null; repliedAt: string | null }>(`/vendor/reviews/${review.id}/reply`, { reply: text.trim() || null })
      onSaved({ ...review, reply: r.reply, repliedAt: r.repliedAt })
      setEditing(false)
      toast.success(r.reply ? "Réponse publiée sous l’avis." : "Réponse retirée.")
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Envoi impossible.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          {review.product.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={review.product.image} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
            : <div className="h-12 w-12 shrink-0 rounded-md bg-muted" />}
          <div className="min-w-0 flex-1">
            <Link href={`/produits/${review.product.id}#avis`} className="block truncate text-sm font-medium hover:text-primary">{review.product.name}</Link>
            <div className="flex flex-wrap items-center gap-2">
              <Stars value={review.score} />
              <span className="text-xs text-muted-foreground">{review.author} · {formatDateTime(review.createdAt)}</span>
            </div>
          </div>
        </div>

        {review.comment ? <p className="text-sm text-foreground">{review.comment}</p> : <p className="text-sm italic text-muted-foreground">Note sans commentaire</p>}

        {review.photos.length > 0 && (
          <div className="flex gap-2">
            {review.photos.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb} alt="Photo du client" className="h-16 w-16 rounded-md object-cover" />
              </a>
            ))}
          </div>
        )}

        {review.reply && !editing && (
          <div className="rounded-md border-l-2 border-primary bg-muted/50 p-3 text-sm">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Votre réponse{review.repliedAt ? ` · ${formatDateTime(review.repliedAt)}` : ""}</p>
            {review.reply}
          </div>
        )}

        {canReply && (editing ? (
          <div className="space-y-2">
            <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3}
              placeholder={review.score <= 3 ? "Remerciez, excusez-vous si besoin et proposez une solution…" : "Merci pour votre confiance…"} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setText(review.reply ?? "") }}>Annuler</Button>
              <Button size="sm" onClick={save} disabled={saving}>{saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Publier</Button>
            </div>
            <p className="text-xs text-muted-foreground">Votre réponse est visible par tous sous l’avis. Restez courtois : un client mécontent bien traité revient souvent.</p>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="gap-2 bg-transparent" onClick={() => setEditing(true)}>
            {review.reply ? <><Pencil className="h-4 w-4" />Modifier la réponse</> : <><MessageSquareReply className="h-4 w-4" />Répondre</>}
          </Button>
        ))}
      </CardContent>
    </Card>
  )
}

/** Avis des clients sur les produits de la boutique. */
export default function VendorReviewsPage() {
  const canReply = useFeature("review_replies")
  const [filter, setFilter] = useState("")
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page) })
    if (filter) params.set("filter", filter)
    api.get<Result>(`/vendor/reviews?${params}`).then(setResult).catch(() => setResult(null)).finally(() => setLoading(false))
  }, [filter, page])

  useEffect(() => { load() }, [load])

  return (
    <DashboardShell role="vendeur" title="Avis clients" description="Ce que vos clients pensent de vos produits">
      {result && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Note moyenne</p>
            <p className="mt-1 flex items-center gap-1 text-xl font-bold"><Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />{result.summary.total ? result.summary.average.toFixed(1) : "—"}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Avis reçus</p><p className="mt-1 text-xl font-bold">{result.summary.total}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Sans réponse</p><p className={`mt-1 text-xl font-bold ${result.summary.unanswered ? "text-primary" : ""}`}>{result.summary.unanswered}</p></CardContent></Card>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => { setFilter(f.value); setPage(1) }}
            className={`rounded-full border px-3 py-1.5 text-sm ${filter === f.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{f.label}</button>
        ))}
      </div>

      {loading && !result && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      {result && result.data.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucun avis ici pour l’instant.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {result?.data.map((r) => (
          <ReviewCard key={r.id} review={r} canReply={canReply}
            onSaved={(updated) => setResult((cur) => cur && { ...cur, data: cur.data.map((x) => (x.id === updated.id ? updated : x)) })} />
        ))}
      </div>

      {result && result.last_page > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {result.current_page} / {result.last_page}</span>
          <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= result.last_page} onClick={() => setPage(page + 1)}>Suivant</Button>
        </div>
      )}
    </DashboardShell>
  )
}
