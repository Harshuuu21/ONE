'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { Bell, X, Check, Target, Compass, HandHeart, MessagesSquare, Shield, Wallet, type LucideIcon } from 'lucide-react'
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

const formatTime = (value: string) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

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
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed bottom-0 right-0 top-0 z-50 w-full max-w-sm border-l border-border bg-card shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-border p-5">
              <div className="flex items-center gap-2 font-medium">
                <Bell className="size-5" />
                <span>Notifications</span>
              </div>
              <button onClick={onClose} aria-label="Close notifications" className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {(actionError ?? error) && <p className="mb-4 text-sm text-destructive">{actionError ?? error}</p>}
              {notifications?.items.length === 0 && (
                <p className="text-sm text-muted-foreground">You are all caught up.</p>
              )}
              <div className="grid gap-4">
                {notifications?.items.map((item) => {
                  const Icon = ICONS[item.category] ?? Bell
                  return (
                    <button
                      key={item.id}
                      onClick={() => openItem(item)}
                      className="rounded-2xl border border-border bg-background p-4 relative overflow-hidden text-left transition-colors hover:border-primary/40"
                    >
                      {!item.readAt && <span className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />}
                      <span className="flex items-start gap-3">
                        <span
                          className={`flex size-8 items-center justify-center rounded-full shrink-0 mt-0.5 ${
                            item.readAt ? 'bg-secondary text-muted-foreground' : 'bg-primary/10 text-primary'
                          }`}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span>
                          <span className="block font-medium text-sm">{item.title}</span>
                          <span className="mt-1 block text-xs text-muted-foreground leading-relaxed">{item.body}</span>
                          <span className="mt-2 block text-[10px] text-muted-foreground uppercase">{formatTime(item.createdAt)}</span>
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="border-t border-border p-4 text-center">
              <button
                onClick={() => send('/notifications/read-all')}
                disabled={!notifications?.unreadCount}
                className="text-xs font-medium text-muted-foreground flex items-center justify-center gap-1.5 w-full hover:text-foreground disabled:opacity-50"
              >
                <Check className="size-3" /> Mark all as read
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
