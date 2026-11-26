'use client'

import { liveInterval } from '@/lib/data-saver'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeatures } from '@/components/providers/features-provider'
import { api } from '@/lib/api'
import { useLive } from '@/lib/live'

/** Nombre de discussions non lues (pastille du menu). */
export function useChatUnread(): number {
  const { user } = useAuth()
  const f = useFeatures()
  const on = Boolean(user) && (f.chat_shop || f.chat_admin || f.chat_vendor_team)
  const [count, setCount] = useState(0)

  const load = useCallback(() => {
    if (!on) return
    api.get<{ count: number }>('/chat/unread').then((r) => setCount(r.count)).catch(() => null)
  }, [on])

  useEffect(() => {
    load()
    if (!on) return
    const t = setInterval(load, liveInterval(60000))
    return () => clearInterval(t)
  }, [load, on])

  useLive(['astore:chat', 'astore:chat-read'], () => load())

  return on ? count : 0
}
