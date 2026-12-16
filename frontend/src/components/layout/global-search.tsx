'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { Search, X, TrendingUp, Calendar, Target, Compass, MessagesSquare, type LucideIcon } from 'lucide-react'
import { useResource } from '@/hooks/useResource'
import { api } from '@/services/api'

interface SearchResult {
  id: string
  type: 'TRANSACTION' | 'GOAL' | 'TRIP' | 'POST' | 'GROUP'
  title: string
  subtitle: string
  href: string
}
interface Row {
  key: string
  label: string
  note?: string
  icon: LucideIcon
  href: string
}

const MIN_LENGTH = 2
const TYPING_PAUSE_MS = 250
const ICONS: Record<SearchResult['type'], LucideIcon> = {
  TRANSACTION: TrendingUp,
  GOAL: Target,
  TRIP: Compass,
  POST: MessagesSquare,
  GROUP: MessagesSquare,
}
const QUICK_LINKS: Row[] = [
  { key: 'transactions', label: 'Recent Transactions', icon: TrendingUp, href: '/savings' },
  { key: 'trips', label: 'Trip Budgets', icon: Compass, href: '/trips' },
  { key: 'goals', label: 'Savings Goals', icon: Target, href: '/goals' },
  { key: 'calendar', label: 'Upcoming Deadlines', icon: Calendar, href: '/calendar' },
]

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])

  const isSearching = query.length >= MIN_LENGTH
  const { data, loading, error } = useResource(isSearching ? `search/${query}` : null, () =>
    api.get<SearchResult[]>('/search', { q: query })
  )
  const rows: Row[] = isSearching
    ? (data ?? []).map((r) => ({ key: r.type + r.id, label: r.title, note: r.subtitle, icon: ICONS[r.type], href: r.href }))
    : QUICK_LINKS

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 pt-[15vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: -20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: -20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border p-4">
          <Search className="size-5 text-muted-foreground" />
          <input
            autoFocus
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && onClose()}
            maxLength={80}
            aria-label="Search"
            placeholder="Search transactions, goals, trips..."
            className="flex-1 bg-transparent font-medium outline-none placeholder:text-muted-foreground"
          />
          <button
            onClick={onClose}
            aria-label="Close search"
            className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {isSearching ? 'Results' : 'Quick Links'}
          </p>
          {isSearching && rows.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">{loading ? 'Searching...' : error ?? 'Nothing found.'}</p>
          )}
          <div className="grid gap-2">
            {rows.map(({ key, label, note, icon: Icon, href }) => (
              <button
                key={key}
                onClick={() => {
                  onClose()
                  router.push(href)
                }}
                className="flex items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-secondary"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-primary">
                  <Icon className="size-4" />
                </div>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-sm">{label}</span>
                  {note && <span className="block truncate text-xs text-muted-foreground">{note}</span>}
                </span>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function GlobalSearch({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return <AnimatePresence>{isOpen && <SearchDialog onClose={onClose} />}</AnimatePresence>
}
