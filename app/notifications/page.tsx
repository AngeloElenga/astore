"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/components/providers/auth-provider"
import { api, query } from "@/lib/api"
import type { AppNotification, Paginated } from "@/lib/api-types"
import { notificationLink, timeAgo } from "@/lib/notifications"

export default function NotificationsPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<AppNotification> | null>(null)

  const load = () =>
    api.get<Paginated<AppNotification>>(`/notifications${query({ unread: unreadOnly ? 1 : undefined, page })}`)
      .then(setResult)
      .catch(() => setResult({ data: [], links: { first: null, last: null, prev: null, next: null }, meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } }))

  useEffect(() => { load() }, [unreadOnly, page]) // eslint-disable-line react-hooks/exhaustive-deps

  async function open(notification: AppNotification) {
    if (!notification.read) await api.post(`/notifications/${notification.id}/read`).catch(() => null)
    const link = user ? notificationLink(notification, user.role) : null
    if (link) router.push(link)
    else load()
  }

  async function readAll() {
    await api.post("/notifications/read-all").catch(() => null)
    load()
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-bold text-foreground">Notifications</h1>
            <div className="flex gap-2">
              <Button variant={unreadOnly ? "default" : "outline"} size="sm" className={unreadOnly ? "" : "bg-transparent"} onClick={() => { setUnreadOnly(!unreadOnly); setPage(1) }}>
                Non lues
              </Button>
              <Button variant="ghost" size="sm" onClick={readAll}>Tout marquer comme lu</Button>
            </div>
          </div>

          {!result && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}

          {result?.data.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <Bell className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
                <p className="text-muted-foreground">{unreadOnly ? "Aucune notification non lue." : "Aucune notification pour le moment."}</p>
              </CardContent>
            </Card>
          )}

          {result && result.data.length > 0 && (
            <Card className="overflow-hidden">
              {result.data.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => open(notification)}
                  className={`flex w-full gap-3 border-b px-4 py-4 text-left last:border-0 hover:bg-muted ${notification.read ? "" : "bg-primary/5"}`}
                >
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.read ? "bg-transparent" : "bg-primary"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-foreground">{notification.title}</span>
                    <span className="block text-sm text-muted-foreground">{notification.body}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(notification.createdAt)}</span>
                  </span>
                </button>
              ))}
            </Card>
          )}

          {result && result.meta.last_page > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-4">
              <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="text-sm text-muted-foreground">Page {result.meta.current_page} sur {result.meta.last_page}</span>
              <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}