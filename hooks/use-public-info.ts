'use client'

import { useEffect, useState } from 'react'
import { FALLBACK_INFO, type PublicInfo } from '@/lib/public-info'

let cache: PublicInfo | null = null
let pending: Promise<PublicInfo> | null = null

function load(): Promise<PublicInfo> {
  pending ??= fetch('/bff/public/info', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? (r.json() as Promise<PublicInfo>) : FALLBACK_INFO))
    .catch(() => FALLBACK_INFO)
    .then((info) => (cache = info))
  return pending
}

/** Informations publiques côté navigateur (une seule requête pour toute la page). */
export function usePublicInfo(): PublicInfo {
  const [info, setInfo] = useState<PublicInfo>(cache ?? FALLBACK_INFO)
  useEffect(() => {
    let alive = true
    load().then((i) => alive && setInfo(i))
    return () => { alive = false }
  }, [])
  return info
}
