'use client'

import { api } from '@/lib/api'

/**
 * Notifications poussées (Firebase Cloud Messaging) : elles arrivent même quand le site
 * ou l'application installée est fermé. Le jeton de l'appareil est enregistré sur le compte.
 */
const TOKEN_KEY = 'astore_push_token'
const VAPID = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || ''

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function pushConfigured(): boolean {
  return Boolean(VAPID && firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId && firebaseConfig.appId)
}

function platform(): 'android' | 'ios' | 'web' {
  const ua = navigator.userAgent
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  return 'web'
}

/**
 * Enregistre cet appareil pour les notifications poussées.
 * N'affiche jamais de demande d'autorisation : à appeler après un geste de la personne ou si elle a déjà accepté.
 */
export async function registerPush(): Promise<'ok' | 'denied' | 'unsupported' | 'error'> {
  if (typeof window === 'undefined' || !pushConfigured()) return 'unsupported'
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') {
    const answer = await Notification.requestPermission().catch(() => 'denied' as NotificationPermission)
    if (answer !== 'granted') return 'denied'
  }

  try {
    const [{ initializeApp, getApps }, messagingLib] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
    if (!(await messagingLib.isSupported())) return 'unsupported'

    const app = getApps()[0] ?? initializeApp(firebaseConfig)
    const registration = await navigator.serviceWorker.ready
    const token = await messagingLib.getToken(messagingLib.getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: registration })
    if (!token) return 'error'

    let previous: string | null = null
    try { previous = localStorage.getItem(TOKEN_KEY) } catch { /* ignoré */ }

    await api.post('/me/devices', { token, platform: platform() })
    if (previous && previous !== token) api.delete('/me/devices', { token: previous }).catch(() => null)
    try { localStorage.setItem(TOKEN_KEY, token) } catch { /* ignoré */ }
    return 'ok'
  } catch (error) {
    console.warn('Notifications poussées indisponibles :', error)
    return 'error'
  }
}

/** À la déconnexion : cet appareil ne reçoit plus les notifications de ce compte. */
export async function unregisterPush(): Promise<void> {
  let token: string | null = null
  try { token = localStorage.getItem(TOKEN_KEY) } catch { /* ignoré */ }
  if (!token) return
  await api.delete('/me/devices', { token }).catch(() => null)
  try { localStorage.removeItem(TOKEN_KEY) } catch { /* ignoré */ }
}
