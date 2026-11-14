'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useAuth } from '@/components/providers/auth-provider'
import { api } from '@/lib/api'
import type { AppNotification, Paginated } from '@/lib/api-types'
import { notificationLink, timeAgo } from '@/lib/notifications'

export function NotificationBell() {
  const router = useRouter()
  const { user } = useAuth()
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[] | null>(null)

  const refreshCount = useCallback(() => {
    api.get<{ count: number }>('/notifications/unread-count').then((r) => setCount(r.count)).catch(() => null)
  }, [])

  useEffect(() => {
    if (!user) return

    refreshCount()
    const timer = setInterval(refreshCount, 30000)
    window.addEventListener('focus', refreshCount)

    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refreshCount)
    }
  }, [user, refreshCount])

  useEffect(() => {
    if (!open) return
    setItems(null)
    api.get<Paginated<AppNotification>>('/notifications').then((r) => setItems(r.data.slice(0, 8))).catch(() => setItems([]))
  }, [open])

  if (!user) return null

  async function openNotification(notification: AppNotification) {
    if (!notification.read) {
      setCount((c) => Math.max(0, c - 1))
      api.post(`/notifications/${notification.id}/read`).catch(() => null)
    }

    setOpen(false)
    const link = notificationLink(notification, user!.role)
    if (link) router.push(link)
  }

  async function readAll() {
    await api.post('/notifications/read-all').catch(() => null)
    setCount(0)
    setItems((list) => list?.map((n) => ({ ...n, read: true })) ?? null)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${count ? ` (${count} non lues)` : ''}`}>
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <Badge className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full p-0 px-1 text-xs">
              {count > 99 ? '99+' : count}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[22rem] max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-semibold">Notifications</p>
          {count > 0 && (
            <button onClick={readAll} className="text-xs font-medium text-primary hover:underline">Tout marquer comme lu</button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto">
          {items === null && <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />}
          {items?.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Aucune notification pour le moment.</p>}
          {items?.map((notification) => (
            <button
              key={notification.id}
              onClick={() => openNotification(notification)}
              className={`flex w-full gap-3 border-b px-4 py-3 text-left last:border-0 hover:bg-muted ${notification.read ? '' : 'bg-primary/5'}`}
            >
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.read ? 'bg-transparent' : 'bg-primary'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{notification.title}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">{notification.body}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(notification.createdAt)}</span>
              </span>
            </button>
          ))}
        </div>

        <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t px-4 py-3 text-center text-sm font-medium text-primary hover:bg-muted">
          Voir toutes les notifications
        </Link>
      </PopoverContent>
    </Popover>
  )
}