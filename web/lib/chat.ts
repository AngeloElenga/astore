export type ConversationType = 'shop' | 'admin_group' | 'vendor_group' | 'direct'

export interface ConversationItem {
  id: number
  type: ConversationType
  title: string
  subtitle: string
  avatar: string | null
  unread: number
  canWrite: boolean
  vendorId: number | null
  reported: boolean
  lastMessage: { preview: string; mine: boolean; createdAt: string | null } | null
  lastMessageAt: string | null
}

export interface ChatMessageItem {
  id: number
  mine: boolean
  side: 'shop' | 'client' | null
  sender: string
  senderAvatar: string | null
  body: string | null
  masked: boolean
  image: string | null
  product: { id: number; name: string; price: number; currency: string; image: string | null } | null
  order: { id: number; number: string | null } | null
  createdAt: string | null
}

export interface Teammate { id: number; name: string; title: string }

/** Heure courte : « 14:05 », « hier », « 12/11 » */
export function chatTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  const yesterday = new Date(now.getTime() - 86400000).toDateString() === d.toDateString()
  if (sameDay) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  if (yesterday) return 'hier'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
}
