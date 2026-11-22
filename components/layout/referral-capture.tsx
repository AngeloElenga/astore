'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { captureReferral } from '@/lib/referral'

/** Retient le code d'un lien de parrainage, quelle que soit la page d'arrivée. */
export function ReferralCapture() {
  const pathname = usePathname()
  useEffect(() => { captureReferral(window.location.search) }, [pathname])
  return null
}
