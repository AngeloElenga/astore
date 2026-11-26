'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import type { AppNotification } from '@/lib/api-types'
import { emitLive, useLive } from '@/lib/live'
import { notificationLink } from '@/lib/notifications'
import { alertKind, playAlert, systemNotify, unlockSound } from '@/lib/sound'
import { SoundUnlockBanner } from '@/components/layout/sound-unlock-banner'
import { registerPush } from '@/lib/push'

/* eslint-disable @typescript-eslint/no-explicit-any */
const KEY = process.env.NEXT_PUBLIC_REVERB_APP_KEY || ''
const CONFIGURED_HOST = process.env.NEXT_PUBLIC_REVERB_HOST || 'localhost'
/**
 * « localhost » ne désigne que l'ordinateur lui-même : sur un téléphone du même Wi-Fi (http://192.168.x.x:3000),
 * il faut joindre Reverb sur la machine qui sert le site. On prend alors l'adresse de la page.
 */
const reverbHost = () => {
  if (typeof window === 'undefined') return CONFIGURED_HOST
  const local = ['localhost', '127.0.0.1', '::1']
  return local.includes(CONFIGURED_HOST) && !local.includes(window.location.hostname) ? window.location.hostname : CONFIGURED_HOST
}
const PORT = Number(process.env.NEXT_PUBLIC_REVERB_PORT || 8080)
const SCHEME = process.env.NEXT_PUBLIC_REVERB_SCHEME || 'http'

interface RealtimeValue {
  /** Vrai quand la connexion temps réel est ouverte (sinon : rafraîchissement régulier) */
  connected: boolean
  /** Écoute une commande précise (suivi) ; renvoie la fonction pour arrêter */
  watchOrder: (orderId: number) => () => void
}

const RealtimeContext = createContext<RealtimeValue>({ connected: false, watchOrder: () => () => {} })

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { user } = useAuth()
  // Page en https + Reverb sans TLS : le navigateur bloquerait la connexion (contenu mixte).
  // En production, Reverb passe derrière le serveur web en wss (NEXT_PUBLIC_REVERB_SCHEME=https).
  const blocked = typeof window !== 'undefined' && window.location.protocol === 'https:' && SCHEME !== 'https'
  const enabled = useFeature('realtime') && KEY !== '' && !blocked
  const soundOn = useFeature('sound')
  const echoRef = useRef<any>(null)
  const [connected, setConnected] = useState(false)

  // Le son n'est permis qu'après un geste de l'utilisateur
  useEffect(() => {
    const unlock = () => unlockSound()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // Notifications poussées : si la personne a déjà autorisé les notifications, l'appareil est (ré)enregistré
  useEffect(() => {
    if (!user || user.pushEnabled === false) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    registerPush().catch(() => null)
  }, [user])

  // Connexion à Reverb et abonnement aux canaux de la personne
  useEffect(() => {
    if (!enabled || !user) return
    let cancelled = false
    let echo: any = null

    ;(async () => {
      const [{ default: Echo }, { default: Pusher }] = await Promise.all([import('laravel-echo'), import('pusher-js')])
      if (cancelled) return
      ;(window as any).Pusher = Pusher

      echo = new Echo({
        broadcaster: 'reverb',
        key: KEY,
        wsHost: reverbHost(),
        wsPort: PORT,
        wssPort: PORT,
        forceTLS: SCHEME === 'https',
        enabledTransports: ['ws', 'wss'],
        // Autorisation des canaux privés : par le pont Next.js (le token reste dans un cookie protégé)
        authorizer: (channel: { name: string }) => ({
          authorize: (socketId: string, callback: (error: Error | null, data: any) => void) => {
            fetch('/bff/broadcasting/auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
            })
              .then(async (r) => (r.ok ? callback(null, await r.json()) : callback(new Error(String(r.status)), null)))
              .catch((e) => callback(e, null))
          },
        }),
      })
      echoRef.current = echo

      const conn = echo.connector?.pusher?.connection
      conn?.bind('connected', () => setConnected(true))
      conn?.bind('disconnected', () => setConnected(false))
      conn?.bind('unavailable', () => setConnected(false))

      echo.private(`users.${user.id}`)
        .listen('.notification.created', (n: AppNotification) => emitLive('astore:notification', n))
        .listen('.chat.message', (d: unknown) => emitLive('astore:chat', d))

      if (user.role === 'livreur') {
        echo.private('drivers')
          .listen('.order.ready', (d: unknown) => emitLive('astore:orders-available', { kind: 'ready', ...(d as object) }))
          .listen('.order.taken', (d: unknown) => emitLive('astore:orders-available', { kind: 'taken', ...(d as object) }))
      }
    })().catch(() => setConnected(false))

    return () => {
      cancelled = true
      setConnected(false)
      echo?.disconnect()
      echoRef.current = null
    }
  }, [enabled, user])

  const watchOrder = useCallback((orderId: number) => {
    const echo = echoRef.current
    if (!echo) return () => {}
    const name = `orders.${orderId}`
    echo.private(name)
      .listen('.order.updated', (d: unknown) => emitLive('astore:order', d))
      .listen('.driver.moved', (d: unknown) => emitLive('astore:driver-moved', d))
    return () => echo.leave(name)
    // connected : on se réabonne après une reconnexion
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  // Toute nouvelle notification : son + message à l'écran, avec un lien
  useLive(['astore:notification'], (detail) => {
    const n = detail as AppNotification | undefined
    if (!n?.title || !user) return
    // Message de discussion alors que la messagerie est ouverte : la page se met à jour, pas d'alerte en plus
    if (n.type === 'chat.message') {
      emitLive('astore:chat', n.data)
      if (/\/(messages|discussions)$/.test(window.location.pathname)) return
    }
    const kind = alertKind(n.type)
    if (soundOn) playAlert(kind)
    const link = notificationLink(n, user.role)
    const open = link ? () => router.push(link) : undefined
    // Message à l'écran (plus long pour ce qui demande d'agir), et alerte du système si l'onglet est en arrière-plan
    toast(n.title, {
      description: n.body,
      duration: kind === 'urgent' ? 15000 : kind === 'step' ? 8000 : 5000,
      action: open ? { label: 'Voir', onClick: open } : undefined,
    })
    systemNotify(n.title, n.body, link ?? undefined, `astore-${n.id}`)
  })

  return (
    <RealtimeContext.Provider value={{ connected, watchOrder }}>
      {children}
      {user && soundOn && <SoundUnlockBanner />}
    </RealtimeContext.Provider>
  )
}

export const useRealtime = () => useContext(RealtimeContext)
