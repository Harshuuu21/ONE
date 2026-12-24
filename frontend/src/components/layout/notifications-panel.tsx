'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Check, Compass, HandHeart, MessagesSquare, Shield, Target, Wallet, type LucideIcon } from 'lucide-react'
import { SECONDARY_BUTTON } from '@/components/ui/controls'
import { Sheet } from '@/components/ui/sheet'
import { timeAgo } from '@/lib/utils/date'
import { api, errorMessage } from '@/services/api'

export interface Notifications {
  items: {
    id: string
    category: 'FINANCE' | 'GOALS' | 'TRIPS' | 'COMMUNITY' | 'LENDING' | 'SECURITY'
    title: string
    body: string
    link: string | null
    readAt: string | null
    createdAt: string
  }[]
  unreadCount: number
}

const ICONS: Record<Notifications['items'][number]['category'], LucideIcon> = {
  FINANCE: Wallet,
  GOALS: Target,
  TRIPS: Compass,
  COMMUNITY: MessagesSquare,
  LENDING: HandHeart,
  SECURITY: Shield,
}

export function NotificationsPanel({
  isOpen,
  onClose,
  notifications,
  error,
  onChanged,
}: {
  isOpen: boolean
  onClose: () => void
  notifications: Notifications | null
  error: string | null
  onChanged: () => void
}) {
  const router = useRouter()
  const [actionError, setActionError] = useState<string | null>(null)

  const send = async (path: string) => {
    setActionError(null)
    try {
      await api.post(path)
      onChanged()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const openItem = (item: Notifications['items'][number]) => {
    if (!item.readAt) void send(`/notifications/${item.id}/read`)
    if (item.link) {
      onClose()
      router.push(item.link)
    }
  }

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Notifications"
      isTall
      footer={
        !!notifications?.unreadCount && (
          <button type="button" onClick={() => send('/notifications/read-all')} className={`${SECONDARY_BUTTON} w-full`}>
            <Check className="size-4" /> Mark all as read
          </button>
        )
      }
    >
      {(actionError ?? error) && <p className="mb-4 text-sm text-destructive">{actionError ?? error}</p>}
      {notifications?.items.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">You are all caught up.</p>
      )}
      <ul className="divide-y divide-border">
        {notifications?.items.map((item) => {
          const Icon = ICONS[item.category] ?? Bell
          return (
            <li key={item.id}>
              <button type="button" onClick={() => openItem(item)} className="flex w-full items-start gap-3 py-4 text-left">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                    item.readAt ? 'bg-secondary text-muted-foreground' : 'bg-accent text-accent-foreground'
                  }`}
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${item.readAt ? 'font-medium' : 'font-semibold'}`}>{item.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{item.body}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(item.createdAt)}</span>
                </span>
                {!item.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="New" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
