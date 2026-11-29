'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Loader2, Send, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { api, ApiError } from '@/lib/api'

type Message = { role: 'user' | 'assistant'; content: string }
type Space = 'visiteur' | 'client' | 'vendeur' | 'livreur' | 'admin'

const TITLES: Record<Space, string> = {
  visiteur: 'Assistant AStore',
  client: 'Assistant AStore',
  livreur: 'Assistant livreur',
  vendeur: 'Conseiller boutique',
  admin: 'Assistant administration',
}

const SUGGESTIONS: Record<Space, string[]> = {
  visiteur: ['Comment fonctionne AStore ?', 'Combien coûte la livraison ?', 'Comment devenir vendeur ?', 'Comment devenir livreur ?'],
  livreur: ['Combien ai-je gagné ce mois-ci ?', "Comment remettre l'argent des paiements en espèces ?", 'Comment retirer mes gains ?'],
  client: ['Où en est ma commande ?', 'Quels sont les délais de livraison ?', 'Comment payer à la livraison ?'],
  vendeur: ['Comment vendre plus cette semaine ?', 'Quels produits sont presque épuisés ?', 'Comment répondre aux avis ?'],
  admin: ["Résume l'activité du dernier mois", 'Quels points demandent mon attention ?'],
}

/** Place du bouton : côté de l'écran et distance au bas (choisie en le faisant glisser). */
type Spot = { side: 'left' | 'right'; bottom: number }
const SPOT_KEY = 'astore_assistant_spot'
const DEFAULT_SPOT: Spot = { side: 'right', bottom: 24 }
const STEP = 48   // déplacement au clavier (flèches haut et bas)

function readSpot(): Spot {
  try {
    const saved = JSON.parse(localStorage.getItem(SPOT_KEY) ?? 'null')
    if (saved && (saved.side === 'left' || saved.side === 'right') && typeof saved.bottom === 'number') return saved
  } catch { /* stockage indisponible : place par défaut */ }
  return DEFAULT_SPOT
}

function saveSpot(spot: Spot) {
  try { localStorage.setItem(SPOT_KEY, JSON.stringify(spot)) } catch { /* stockage indisponible */ }
}

/** Garde le bouton dans l'écran (8 px de marge). */
function clampBottom(bottom: number, height = 48): number {
  return Math.min(Math.max(8, bottom), Math.max(8, window.innerHeight - height - 8))
}

/**
 * Assistant IA flottant, ouvert à tous : un visiteur sans compte pose ses questions sur AStore ;
 * une personne connectée obtient en plus des réponses sur ses propres données
 * (ses commandes, sa boutique, ses courses ou les chiffres de la plateforme). Rien n'est enregistré sur l'appareil :
 * la conversation disparaît à la fermeture de la page.
 */
export function AssistantChat() {
  const enabled = useFeature('ai_assistant')
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState<number | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  // Bouton déplaçable : la personne le pose où il ne gêne pas (mémorisé sur cet appareil)
  const [spot, setSpot] = useState<Spot>(DEFAULT_SPOT)
  const [dragAt, setDragAt] = useState<{ x: number; y: number } | null>(null)
  const drag = useRef<{ startX: number; startY: number; offX: number; offY: number; moved: boolean } | null>(null)

  useEffect(() => { setSpot(readSpot()) }, [])

  useEffect(() => {
    const keepInside = () => setSpot((s) => ({ ...s, bottom: clampBottom(s.bottom) }))
    window.addEventListener('resize', keepInside)
    return () => window.removeEventListener('resize', keepInside)
  }, [])

  const space: Space = !user ? 'visiteur'
    : user.role === 'admin' ? 'admin'
    : user.role === 'vendeur' ? 'vendeur'
    : user.role === 'livreur' ? 'livreur'
    : 'client'

  // Combien de questions il reste aujourd'hui
  useEffect(() => {
    if (!open || !enabled) return
    api.get<{ remaining: number | null }>('/ai/assistant')
      .then((r) => setRemaining(r.remaining))
      .catch(() => setRemaining(undefined))
  }, [open, enabled, space])

  // Changement de personne (connexion, déconnexion) : on n'affiche pas la conversation de la précédente
  useEffect(() => {
    setMessages([])
    setError(null)
    setRemaining(undefined)
  }, [user?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy])

  if (!enabled) return null

  async function ask(text: string) {
    const question = text.trim()
    if (question.length < 2 || busy) return

    const history = messages.slice(-6)
    setMessages((m) => [...m, { role: 'user', content: question }])
    setInput('')
    setBusy(true)
    setError(null)

    try {
      const res = await api.post<{ answer: string; remaining: number | null }>('/ai/assistant/chat', { question, history })
      setMessages((m) => [...m, { role: 'assistant', content: res.answer }])
      setRemaining(res.remaining)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "L'assistant ne répond pas pour le moment. Réessayez dans un instant.")
    } finally {
      setBusy(false)
    }
  }

  function place(next: Spot) {
    setSpot(next)
    saveSpot(next)
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    drag.current = { startX: e.clientX, startY: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return   // petit tremblement : c'est un clic
    d.moved = true
    setDragAt({ x: e.clientX - d.offX, y: e.clientY - d.offY })
  }

  function onPointerUp(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) {
      setOpen(true)
      return
    }
    // Lâché : il se cale sur le bord le plus proche, à la hauteur choisie
    const height = e.currentTarget.offsetHeight
    place({
      side: e.clientX < window.innerWidth / 2 ? 'left' : 'right',
      bottom: clampBottom(window.innerHeight - (e.clientY - d.offY) - height, height),
    })
    setDragAt(null)
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, (s: Spot) => Spot> = {
      ArrowLeft: (s) => ({ ...s, side: 'left' }),
      ArrowRight: (s) => ({ ...s, side: 'right' }),
      ArrowUp: (s) => ({ ...s, bottom: clampBottom(s.bottom + STEP) }),
      ArrowDown: (s) => ({ ...s, bottom: clampBottom(s.bottom - STEP) }),
    }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    place(move(spot))
  }

  if (!open) {
    return (
      <Button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null; setDragAt(null) }}
        onClick={(e) => { if (e.detail === 0) setOpen(true) }}   // clavier (Entrée, Espace) ; la souris passe par onPointerUp
        onKeyDown={onKeyDown}
        style={dragAt ? { left: dragAt.x, top: dragAt.y } : { [spot.side]: 16, bottom: spot.bottom }}
        className={`fixed z-40 h-12 touch-none select-none gap-2 rounded-full px-4 shadow-lg ${dragAt ? 'cursor-grabbing opacity-90' : 'cursor-grab'}`}
        aria-label="Ouvrir l'assistant"
        aria-describedby="assistant-move-hint"
        title="Assistant · glissez pour le déplacer"
      >
        <span id="assistant-move-hint" className="sr-only">Glissez le bouton, ou utilisez les flèches du clavier, pour le déplacer.</span>
        <Sparkles className="h-4 w-4" />
        <span className="hidden sm:inline">Assistant</span>
      </Button>
    )
  }

  return (
    <div
      role="dialog"
      aria-label={TITLES[space]}
      className={`fixed inset-x-3 bottom-3 z-50 flex max-h-[80vh] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl md:inset-x-auto md:bottom-6 ${spot.side === 'left' ? 'md:left-6' : 'md:right-6'} md:w-[380px]`}
    >
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />{TITLES[space]}</p>
          {typeof remaining === 'number' && (
            <p className="text-xs text-muted-foreground">Questions restantes aujourd&apos;hui : {remaining}</p>
          )}
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Fermer l'assistant">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {space === 'visiteur'
                ? 'Posez vos questions sur AStore : commander, livraison, paiement, devenir vendeur ou livreur. Connectez-vous pour parler de vos commandes.'
                : 'Posez votre question. Je réponds à partir de vos données, sans jamais agir à votre place.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS[space].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  disabled={busy || remaining === 0}
                  className="rounded-full border px-3 py-1 text-xs hover:bg-muted disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <p className={
              m.role === 'user'
                ? 'max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground'
                : 'max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm'
            }>
              {m.content}
            </p>
          </div>
        ))}

        {busy && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Réflexion…</p>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div ref={endRef} />
      </div>

      <div className="space-y-2 border-t p-3">
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                ask(input)
              }
            }}
            maxLength={500}
            rows={2}
            placeholder={remaining === 0 ? 'Limite du jour atteinte : revenez demain' : 'Votre question…'}
            disabled={busy || remaining === 0}
            className="min-h-0 resize-none text-sm"
          />
          <Button type="button" size="icon" onClick={() => ask(input)} disabled={busy || input.trim().length < 2 || remaining === 0} aria-label="Envoyer">
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-[11px] leading-snug text-muted-foreground">
          Ne saisissez ni numéro de téléphone ni adresse e-mail. Les questions sont traitées par un service d&apos;IA.
        </p>
      </div>
    </div>
  )
}
