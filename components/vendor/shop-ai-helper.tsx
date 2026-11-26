'use client'

import { useState } from 'react'
import { Check, Lightbulb, Loader2, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { useFeature } from '@/components/providers/features-provider'
import { api, ApiError } from '@/lib/api'

interface ShopDraft { description: string; slogan: string; tips: string[] }

/**
 * « Rédiger avec l'IA » sur la page Ma boutique : description vendeuse, slogan et conseils de vente.
 * Rien n'est enregistré tant que le vendeur n'a pas validé puis enregistré sa boutique.
 */
export function ShopAiHelper({ name, district, current, onApply }: {
  name: string
  district: string
  current: string
  onApply: (draft: { description: string; slogan?: string }) => void
}) {
  const enabled = useFeature('ai_product_assistant')
  const [open, setOpen] = useState(false)
  const [sells, setSells] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<ShopDraft | null>(null)
  const [tips, setTips] = useState<string[]>([])

  if (!enabled) return null

  async function generate() {
    setBusy(true)
    setError(null)
    try {
      const d = await api.post<ShopDraft>('/vendor/ai/shop-draft', {
        business_name: name.trim(), sells: sells.trim() || null, district: district.trim() || null, current: current.trim() || null,
      })
      setDraft(d)
      setTips(d.tips)
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "L'assistant ne répond pas pour le moment.")
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="gap-2 bg-transparent" onClick={() => setOpen(true)} disabled={name.trim().length < 2}>
        <Sparkles className="h-4 w-4 text-primary" />Rédiger avec l&apos;IA (description, slogan et conseils)
      </Button>
    )
  }

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardContent className="space-y-3 p-4">
        <p className="flex items-center gap-2 text-sm font-medium"><Sparkles className="h-4 w-4 text-primary" />Assistant de présentation</p>
        <Textarea rows={3} maxLength={600} value={sells} onChange={(e) => setSells(e.target.value)}
          placeholder="Ce que vous vendez et ce qui vous distingue (ex. : vivres frais du marché de Gambela, produits choisis chaque matin…). En français ou en lingala." />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" className="gap-2" onClick={generate} disabled={busy || name.trim().length < 2}>
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" />L&apos;IA rédige…</> : <><Sparkles className="h-4 w-4" />{draft ? 'Autre proposition' : 'Proposer'}</>}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); setDraft(null) }}><X className="mr-1 h-4 w-4" />Fermer</Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}

        {draft && (
          <div className="space-y-3 rounded-md border bg-background p-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Description proposée</p>
              <p className="whitespace-pre-line">{draft.description}</p>
            </div>
            {draft.slogan && (
              <div>
                <p className="text-xs text-muted-foreground">Slogan proposé (vitrine)</p>
                <p className="font-medium">« {draft.slogan} »</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" className="gap-1" onClick={() => { onApply({ description: draft.description, slogan: draft.slogan || undefined }); setDraft(null) }}>
                <Check className="h-4 w-4" />Utiliser la description{draft.slogan ? ' et le slogan' : ''}
              </Button>
              <Button type="button" size="sm" variant="outline" className="bg-transparent" onClick={() => { onApply({ description: draft.description }); setDraft(null) }}>
                Description seulement
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Relisez et corrigez : vous restez responsable de ce qui est affiché. Pensez à enregistrer la boutique.</p>
          </div>
        )}

        {tips.length > 0 && (
          <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm dark:bg-amber-950/20">
            <p className="flex items-center gap-2 font-medium"><Lightbulb className="h-4 w-4 text-amber-600" />Conseils pour vendre plus</p>
            <ul className="list-disc space-y-1 pl-5">
              {tips.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
