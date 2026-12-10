'use client'

import { liveInterval } from '@/lib/data-saver'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Flag, ImagePlus, Loader2, MessagesSquare, Package, Plus, Send, ShieldAlert, Store, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { useRealtime } from '@/components/providers/realtime-provider'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError, fileUrl } from '@/lib/api'
import { chatTime, type ChatMessageItem, type ConversationItem, type Teammate } from '@/lib/chat'
import { emitLive, useLive } from '@/lib/live'
import { formatMoney } from '@/lib/format'
import type { Currency } from '@/lib/api-types'

function Avatar({ src, type, name }: { src: string | null; type: ConversationItem['type']; name: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
  }
  const Icon = type === 'admin_group' || type === 'vendor_group' ? Users : type === 'shop' ? Store : null
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {Icon ? <Icon className="h-5 w-5" /> : name.slice(0, 1).toUpperCase()}
    </div>
  )
}

/**
 * Messagerie complète : liste des discussions + discussion ouverte (?c=id).
 * Sur téléphone, on voit l'une ou l'autre. Le temps réel rafraîchit ; sinon, relecture régulière.
 */
export function ChatCenter({ emptyHint, allowDirect = false }: { emptyHint: string; allowDirect?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const openId = Number(params.get('c')) || null
  const productParam = Number(params.get('product')) || null
  const { connected } = useRealtime()

  const [list, setList] = useState<ConversationItem[] | null>(null)
  const [teammates, setTeammates] = useState<Teammate[] | null>(null)
  const [picking, setPicking] = useState(false)

  const loadList = useCallback(() => {
    api.get<{ data: ConversationItem[] }>('/chat/conversations').then((r) => setList(r.data)).catch(() => setList((l) => l ?? []))
  }, [])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => {
    if (connected) return
    const t = setInterval(loadList, liveInterval(20000))
    return () => clearInterval(t)
  }, [connected, loadList])
  useLive(['astore:chat'], () => loadList())

  const open = (id: number | null) => router.replace(id ? `${pathname}?c=${id}` : pathname, { scroll: false })

  async function startDirect(userId: number) {
    try {
      const r = await api.post<{ id: number }>('/chat/direct', { user_id: userId })
      setPicking(false)
      open(r.id)
      loadList()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Impossible d’ouvrir la discussion.')
    }
  }

  function showTeammates() {
    setPicking(true)
    if (!teammates) api.get<{ data: Teammate[] }>('/chat/teammates').then((r) => setTeammates(r.data)).catch(() => setTeammates([]))
  }

  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-[480px] overflow-hidden rounded-xl border bg-card">
      {/* Liste */}
      <aside className={`${openId ? 'hidden md:flex' : 'flex'} w-full flex-col border-r md:w-80`}>
        <div className="flex items-center justify-between border-b p-3">
          <p className="font-semibold text-foreground">Discussions</p>
          {allowDirect && (
            <Button size="sm" variant="ghost" className="gap-1" onClick={showTeammates}><Plus className="h-4 w-4" />Nouveau</Button>
          )}
        </div>

        {picking && (
          <div className="border-b bg-muted/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">Écrire à un membre de l’équipe</p>
              <button onClick={() => setPicking(false)} aria-label="Fermer"><X className="h-4 w-4" /></button>
            </div>
            {!teammates && <Loader2 className="h-4 w-4 animate-spin" />}
            {teammates?.length === 0 && <p className="text-xs text-muted-foreground">Personne d’autre dans l’équipe pour l’instant.</p>}
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {teammates?.map((t) => (
                <button key={t.id} onClick={() => startDirect(t.id)} className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-background">
                  <span className="truncate">{t.name}</span><span className="ml-2 shrink-0 text-xs text-muted-foreground">{t.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {!list && <div className="p-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
          {list?.length === 0 && (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <MessagesSquare className="h-8 w-8" />{emptyHint}
            </div>
          )}
          {list?.map((c) => (
            <button key={c.id} onClick={() => open(c.id)}
              className={`flex w-full items-center gap-3 border-b px-3 py-3 text-left transition-colors hover:bg-muted/60 ${openId === c.id ? 'bg-muted' : ''}`}>
              <Avatar src={c.avatar} type={c.type} name={c.title} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p translate="no" className={`truncate text-sm ${c.unread ? 'font-semibold text-foreground' : 'font-medium text-foreground'}`}>{c.title}</p>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{chatTime(c.lastMessageAt)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-xs ${c.unread ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {c.lastMessage ? `${c.lastMessage.mine ? 'Vous : ' : ''}${c.lastMessage.preview}` : c.subtitle}
                  </p>
                  {c.unread > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{c.unread}</span>}
                  {c.reported && <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Discussion */}
      <section className={`${openId ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
        {openId
          ? <Thread key={openId} id={openId} productId={productParam} onBack={() => open(null)} onActivity={loadList} />
          : <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-muted-foreground"><MessagesSquare className="h-10 w-10" />Choisissez une discussion</div>}
      </section>
    </div>
  )
}

function Thread({ id, productId, onBack, onActivity }: { id: number; productId: number | null; onBack: () => void; onActivity: () => void }) {
  const { connected } = useRealtime()
  const [conversation, setConversation] = useState<ConversationItem | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [text, setText] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [attachProduct, setAttachProduct] = useState<number | null>(productId)
  const [sending, setSending] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const lastId = useRef(0)

  const scrollDown = () => requestAnimationFrame(() => bottom.current?.scrollIntoView({ block: 'end' }))

  const fetchNew = useCallback(async () => {
    try {
      const r = await api.get<{ conversation: ConversationItem; data: ChatMessageItem[]; hasMore: boolean }>(
        `/chat/conversations/${id}/messages${lastId.current ? `?after=${lastId.current}` : ''}`)
      setConversation(r.conversation)
      if (!lastId.current) setHasMore(r.hasMore)
      if (r.data.length) {
        lastId.current = r.data[r.data.length - 1].id
        setMessages((cur) => [...cur, ...r.data.filter((m) => !cur.some((x) => x.id === m.id))])
        scrollDown()
        emitLive('astore:chat-read')
      }
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchNew() }, [fetchNew])
  useEffect(() => {
    if (connected) return
    const t = setInterval(fetchNew, liveInterval(6000))
    return () => clearInterval(t)
  }, [connected, fetchNew])
  useLive(['astore:chat'], (d) => { if ((d as { conversationId?: number })?.conversationId === id) fetchNew() })

  async function older() {
    const first = messages[0]?.id
    if (!first) return
    const r = await api.get<{ data: ChatMessageItem[]; hasMore: boolean }>(`/chat/conversations/${id}/messages?before=${first}`)
    setMessages((cur) => [...r.data, ...cur])
    setHasMore(r.data.length === 50)
  }

  async function send() {
    if (!text.trim() && !image && !attachProduct) return
    setSending(true)
    try {
      const form = new FormData()
      if (text.trim()) form.append('body', text.trim())
      if (image) form.append('image', image)
      if (attachProduct) form.append('product_id', String(attachProduct))
      const m = await api.post<ChatMessageItem>(`/chat/conversations/${id}/messages`, form)
      lastId.current = Math.max(lastId.current, m.id)
      setMessages((cur) => [...cur, m])
      setText(''); setImage(null); setAttachProduct(null)
      if (m.masked) toast.info('Les numéros et e-mails sont masqués : échangez et payez via AStore, vous restez protégé.')
      scrollDown()
      onActivity()
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Envoi impossible.')
    } finally {
      setSending(false)
    }
  }

  async function report() {
    const reason = window.prompt('Pourquoi signalez-vous cette discussion ? (insultes, arnaque, paiement hors AStore…)')
    if (!reason?.trim()) return
    try {
      await api.post(`/chat/conversations/${id}/report`, { reason: reason.trim() })
      toast.success('Merci : l’équipe AStore va regarder cette discussion.')
    } catch {
      toast.error('Signalement impossible.')
    }
  }

  if (error && !conversation) {
    return <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">Cette discussion n’est pas accessible.</div>
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b p-3">
        <button onClick={onBack} className="md:hidden" aria-label="Retour"><ArrowLeft className="h-5 w-5" /></button>
        {conversation && <Avatar src={conversation.avatar} type={conversation.type} name={conversation.title} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground">{conversation?.title ?? '…'}</p>
          <p className="truncate text-xs text-muted-foreground">{conversation?.subtitle}</p>
        </div>
        {conversation?.type === 'shop' && conversation.canWrite && (
          <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground" onClick={report}><Flag className="h-4 w-4" /><span className="hidden sm:inline">Signaler</span></Button>
        )}
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 p-4">
        {loading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {hasMore && <div className="text-center"><Button variant="ghost" size="sm" onClick={older}>Messages plus anciens</Button></div>}
        {!loading && messages.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {conversation?.type === 'shop' ? 'Posez votre question : la boutique vous répond ici. Restez sur AStore pour payer et être protégé.' : 'Aucun message pour l’instant.'}
          </p>
        )}
        {messages.map((m, i) => {
          const showName = !m.mine && (i === 0 || messages[i - 1].sender !== m.sender || messages[i - 1].mine)
          return (
            <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] space-y-1 rounded-2xl px-3 py-2 text-sm shadow-sm ${m.mine ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm bg-card text-foreground'}`}>
                {showName && <p className="text-xs font-semibold opacity-80">{m.sender}</p>}
                {m.product && (
                  <Link href={`/produits/${m.product.id}`} className={`flex items-center gap-2 rounded-lg p-1.5 ${m.mine ? 'bg-primary-foreground/15' : 'bg-muted'}`}>
                    {m.product.image
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={m.product.image} alt="" className="h-10 w-10 rounded object-cover" />
                      : <Package className="h-6 w-6" />}
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">{m.product.name}</span>
                      <span className="text-xs opacity-80">{formatMoney(m.product.price, m.product.currency as Currency)}</span>
                    </span>
                  </Link>
                )}
                {m.image && (
                  <a href={fileUrl(m.image)} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fileUrl(m.image)} alt="Photo envoyée" className="max-h-60 rounded-lg object-cover" />
                  </a>
                )}
                {m.body && <p translate="no" className="whitespace-pre-wrap break-words">{m.body}</p>}
                {m.order && <p className="text-xs opacity-80">Commande {m.order.number}</p>}
                <p className={`text-right text-[10px] ${m.mine ? 'opacity-70' : 'text-muted-foreground'}`}>{chatTime(m.createdAt)}</p>
              </div>
            </div>
          )
        })}
        <div ref={bottom} />
      </div>

      {conversation && !conversation.canWrite ? (
        <p className="border-t p-3 text-center text-xs text-muted-foreground">Lecture seule (modération) : vous ne pouvez pas écrire à la place du client ou de la boutique.</p>
      ) : (
        <div className="space-y-2 border-t p-3">
          {(image || attachProduct) && (
            <div className="flex flex-wrap gap-2 text-xs">
              {attachProduct && <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-1"><Package className="h-3 w-3" />Produit joint<button onClick={() => setAttachProduct(null)} aria-label="Retirer"><X className="h-3 w-3" /></button></span>}
              {image && <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-1"><ImagePlus className="h-3 w-3" />{image.name.slice(0, 24)}<button onClick={() => setImage(null)} aria-label="Retirer"><X className="h-3 w-3" /></button></span>}
            </div>
          )}
          <div className="flex items-end gap-2">
            <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-muted" aria-label="Joindre une photo">
              <ImagePlus className="h-5 w-5 text-muted-foreground" />
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setImage(f); e.target.value = '' }} />
            </label>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder="Écrire un message…"
              className="max-h-32 min-h-10 resize-none"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <Button size="icon" className="h-10 w-10 shrink-0" onClick={send} disabled={sending || (!text.trim() && !image && !attachProduct)} aria-label="Envoyer">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
