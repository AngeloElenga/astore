'use client'

import { useEffect, useRef } from 'react'

/**
 * Événements « en direct » diffusés dans la page.
 * Ils viennent du temps réel (Reverb) quand il est actif, sinon de la cloche qui interroge le serveur.
 */
export type LiveEvent =
  | 'astore:notification'     // nouvelle notification (detail : la notification)
  | 'astore:order'            // une commande a changé (detail : { id, status })
  | 'astore:driver-moved'     // le livreur a bougé (detail : { orderId, latitude, longitude })
  | 'astore:orders-available' // la liste des commandes à prendre a changé (livreurs)
  | 'astore:chat'             // nouveau message (detail : { conversationId, messageId })
  | 'astore:chat-read'        // une discussion vient d'être lue (pastille à recalculer)

export function emitLive(name: LiveEvent, detail?: unknown) {
  window.dispatchEvent(new CustomEvent(name, { detail }))
}

/** Rappelle `callback` quand un des événements arrive. */
export function useLive(names: LiveEvent[], callback: (detail: unknown, name: LiveEvent) => void) {
  const ref = useRef(callback)
  ref.current = callback
  const key = names.join(',')

  useEffect(() => {
    const handlers = names.map((name) => {
      const h = (e: Event) => ref.current((e as CustomEvent).detail, name)
      window.addEventListener(name, h)
      return [name, h] as const
    })
    return () => handlers.forEach(([name, h]) => window.removeEventListener(name, h))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
