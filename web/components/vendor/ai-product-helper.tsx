'use client'

import { useState } from 'react'
import { Check, Loader2, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'
import type { CategoryAttribute } from '@/lib/api-types'
import { compressImage } from '@/lib/image'

export interface AiDraft {
  name: string
  description: string
  categoryId: number | null
  specs: Record<string, string>
  keywords: string[]
}

/**
 * « Rédiger avec l'IA » : le vendeur donne un nom, quelques mots et/ou une photo,
 * l'IA propose une fiche complète. Rien n'est enregistré tant que le vendeur n'a pas validé.
 */
export function AiProductHelper({
  name, categoryId, photo, photoUrl, attributes, onApply,
}: {
  name: string
  categoryId: string
  photo: File | null
  photoUrl: string | null
  attributes: CategoryAttribute[]
  onApply: (draft: AiDraft) => void
}) {
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<AiDraft | null>(null)

  async function generate() {
    setBusy(true)
    setError(null)
    try {
      const body = new FormData()
      if (name.trim()) body.append('name', name.trim())
      if (notes.trim()) body.append('notes', notes.trim())
      if (categoryId) body.append('category_id', categoryId)

      // La photo aide beaucoup : nouvelle photo choisie, sinon la première déjà en ligne
      let image: File | null = photo
      if (!image && photoUrl) {
        const blob = await fetch(photoUrl).then((r) => (r.ok ? r.blob() : null)).catch(() => null)
        if (blob) image = new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' })
      }
      if (image) body.append('image', await compressImage(image, 1024, 0.8))

      setDraft(await api.post<AiDraft>('/vendor/ai/product-draft', body))
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "L'assistant ne répond pas pour le moment.")
    } finally {
      setBusy(false)
    }
  }

  const labelOf = (key: string) => attributes.find((a) => a.key === key)?.name ?? key
  const hasInput = name.trim() || notes.trim() || photo || photoUrl

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">Rédiger la fiche avec l&apos;IA</p>
            <p className="text-sm text-muted-foreground">Ajoutez une photo et/ou un nom, quelques mots si vous voulez : l&apos;IA propose le titre, la description et les caractéristiques. Vous relisez avant d&apos;enregistrer.</p>
          </div>
        </div>

        {!draft && (
          <>
            <Textarea rows={2} maxLength={1000} placeholder="Facultatif : marque, taille, état, ce qui est inclus… (en français ou en lingala)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <Button type="button" onClick={generate} disabled={busy || !hasInput} className="gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? "L'IA rédige…" : 'Proposer une fiche'}
            </Button>
            {!hasInput && <p className="text-xs text-muted-foreground">Ajoutez d&apos;abord une photo ou un nom.</p>}
          </>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}

        {draft && (
          <div className="space-y-3 rounded-lg border bg-background p-4 text-sm">
            <p className="font-semibold text-foreground">{draft.name}</p>
            <p className="whitespace-pre-line text-muted-foreground">{draft.description}</p>
            {Object.keys(draft.specs).length > 0 && (
              <ul className="grid gap-1 sm:grid-cols-2">
                {Object.entries(draft.specs).map(([k, v]) => <li key={k}><span className="text-muted-foreground">{labelOf(k)} :</span> {v}</li>)}
              </ul>
            )}
            {draft.keywords.length > 0 && (
              <p className="text-xs text-muted-foreground">Mots-clés de recherche : {draft.keywords.join(', ')}</p>
            )}
            <p className="text-xs text-muted-foreground">Vérifiez que tout est exact : vous restez responsable de votre fiche.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" className="gap-1" onClick={() => { onApply(draft); setDraft(null) }}><Check className="h-4 w-4" />Utiliser</Button>
              <Button type="button" size="sm" variant="outline" className="gap-1 bg-transparent" onClick={generate} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Autre proposition
              </Button>
              <Button type="button" size="sm" variant="ghost" className="gap-1" onClick={() => setDraft(null)}><X className="h-4 w-4" />Ignorer</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
