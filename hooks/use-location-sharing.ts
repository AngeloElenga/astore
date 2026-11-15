'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { distanceKm } from '@/lib/geo'

type Point = { latitude: number; longitude: number }

export function useLocationSharing(enabled: boolean) {
  const [position, setPosition] = useState<Point | null>(null)
  const [error, setError] = useState<string | null>(null)
  const last = useRef<{ point: Point; at: number } | null>(null)

  useEffect(() => {
    if (!enabled || !('geolocation' in navigator)) return

    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const point = { latitude: coords.latitude, longitude: coords.longitude }
        setPosition(point)
        setError(null)

        const previous = last.current
        const moved = !previous || distanceKm(previous.point, point) > 0.03
        const late = !previous || Date.now() - previous.at > 30000

        if (moved && late) {
          last.current = { point, at: Date.now() }
          api.post('/driver/location', point).catch(() => null)   // un envoi raté sera refait au suivant
        }
      },
      () => setError('Position indisponible : activez la localisation du téléphone.'),
      { enableHighAccuracy: true, maximumAge: 10000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [enabled])

  // Empêche l'écran de s'éteindre pendant le partage (si le téléphone le permet)
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return

    let lock: WakeLockSentinel | null = null
    const request = () => navigator.wakeLock.request('screen').then((l) => { lock = l }).catch(() => null)

    request()
    const onVisible = () => document.visibilityState === 'visible' && request()
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => null)
    }
  }, [enabled])

  return { position, error }
}