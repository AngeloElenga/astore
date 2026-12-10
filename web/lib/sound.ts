/**
 * Sons d'alerte, fabriqués par le navigateur (aucun fichier à télécharger, marche hors connexion).
 * Les navigateurs n'autorisent le son qu'après un premier geste de l'utilisateur : on « déverrouille »
 * au premier clic ou toucher (et un bandeau le propose tant que ce n'est pas fait).
 */
const PREF_KEY = 'astore_sound'
let ctx: AudioContext | null = null
let lastPlayed = 0
const listeners = new Set<() => void>()

/** urgent : il faut agir (nouvelle commande, course, livreur arrivé) · step : une étape de la commande · info : le reste */
export type AlertKind = 'urgent' | 'step' | 'info'

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    ctx = new Ctor()
    ctx.onstatechange = () => listeners.forEach((l) => l())
  }
  return ctx
}

export function unlockSound() {
  const c = context()
  if (c && c.state === 'suspended') c.resume().then(() => listeners.forEach((l) => l())).catch(() => null)
}

/** Vrai tant que le navigateur bloque le son (aucun geste de l'utilisateur pour l'instant). */
export function soundLocked(): boolean {
  const c = context()
  return c !== null && c.state !== 'running'
}

/** Prévient quand le son se débloque ; renvoie la fonction pour arrêter d'écouter. */
export function onSoundStateChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(PREF_KEY, on ? 'on' : 'off')
  } catch {
    // ignoré
  }
  listeners.forEach((l) => l())
}

/** Quel son pour quel type de notification. */
export function alertKind(type: string): AlertKind {
  if (/^(alert\.|stock\.out|order\.new|order\.available|delivery\.arrived|claim\.opened|payment\.review|refund\.failed|order\.annulee|delivery\.released)/.test(type)) return 'urgent'
  if (/^(order\.|delivery\.|payment\.|claim\.|payout\.)/.test(type)) return 'step'
  return 'info'
}

const PATTERNS: Record<AlertKind, { notes: number[]; volume: number; gap: number; vibrate?: number[] }> = {
  urgent: { notes: [880, 1175, 1568, 1175, 1568], volume: 0.4, gap: 0.16, vibrate: [250, 100, 250, 100, 250] },
  step: { notes: [784, 1047, 1319], volume: 0.3, gap: 0.15, vibrate: [150, 80, 150] },
  info: { notes: [988, 1319], volume: 0.18, gap: 0.18 },
}

/** Joue l'alerte. Accepte aussi un booléen (vrai = urgent) pour les anciens appels. */
export function playAlert(kind: AlertKind | boolean = 'info') {
  if (!soundEnabled()) return
  const k: AlertKind = typeof kind === 'boolean' ? (kind ? 'urgent' : 'info') : kind

  // Deux alertes pour le même évènement (notification + page) : un seul son
  const now = Date.now()
  if (now - lastPlayed < 1500) return
  lastPlayed = now

  const pattern = PATTERNS[k]
  if (pattern.vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(pattern.vibrate)

  const c = context()
  if (!c || c.state !== 'running') return

  pattern.notes.forEach((freq, i) => {
    const start = c.currentTime + i * pattern.gap
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = k === 'urgent' ? 'triangle' : 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(pattern.volume, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35)
    osc.connect(gain).connect(c.destination)
    osc.start(start)
    osc.stop(start + 0.4)
  })
}

/** Notification du système (téléphone, ordinateur) quand l'onglet n'est pas au premier plan. */
/** onClick : une fonction, ou directement le lien à ouvrir (recommandé : marche aussi depuis le service worker). */
export function systemNotify(title: string, body: string, onClick?: (() => void) | string, tag?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted' || document.visibilityState === 'visible') return
  const url = typeof onClick === 'string' ? onClick : undefined
  // Android exige de passer par le service worker ; sinon, notification classique
  navigator.serviceWorker?.getRegistration()
    .then((reg) => {
      if (reg) return reg.showNotification(title, { body, tag, icon: '/icons/icon-192.png', badge: '/icons/maskable-192.png', data: { url: url ?? location.pathname } })
      throw new Error('no-sw')
    })
    .catch(() => {
      try {
        const n = new Notification(title, { body, tag, icon: '/icons/icon-192.png' })
        n.onclick = () => {
          window.focus()
          if (typeof onClick === 'function') onClick()
          n.close()
        }
      } catch {
        // ignoré
      }
    })
}

export function systemNotifyPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function askSystemNotify(): Promise<void> {
  if (systemNotifyPermission() === 'default') await Notification.requestPermission().catch(() => null)
}
