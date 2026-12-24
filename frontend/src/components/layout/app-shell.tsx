'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Bell,
  CalendarDays,
  ChartNoAxesColumn,
  Compass,
  House,
  MessageCircle,
  Plus,
  ReceiptText,
  Search,
  Settings,
  Target,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { OneWordmark } from '@/components/common/one-mark'
import { GlobalSearch } from '@/components/layout/global-search'
import { NotificationsPanel, type Notifications } from '@/components/layout/notifications-panel'
import { ProtectedRoute } from '@/components/layout/protected-route'
import { PRIMARY_BUTTON } from '@/components/ui/controls'
import { CashSheetProvider, useCashSheet } from '@/features/cash'
import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'
import { api } from '@/services/api'

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Other pages that belong to this tab. */
  also?: string[]
}

const PHONE_TABS: [NavItem, NavItem, NavItem, NavItem] = [
  { label: 'Home', href: '/dashboard', icon: House, also: ['/wallet', '/reports', '/calendar'] },
  { label: 'Activity', href: '/activity', icon: ReceiptText, also: ['/tracking'] },
  { label: 'Plans', href: '/goals', icon: Target, also: ['/trips'] },
  { label: 'Circles', href: '/community', icon: UsersRound },
]

const SIDEBAR: NavItem[] = [
  { label: 'Home', href: '/dashboard', icon: House },
  { label: 'Activity', href: '/activity', icon: ReceiptText, also: ['/tracking'] },
  { label: 'Accounts', href: '/wallet', icon: Wallet },
  { label: 'Reports', href: '/reports', icon: ChartNoAxesColumn },
  { label: 'Goals', href: '/goals', icon: Target },
  { label: 'Trips', href: '/trips', icon: Compass },
  { label: 'Coming up', href: '/calendar', icon: CalendarDays },
  { label: 'Circles', href: '/community', icon: UsersRound },
  { label: 'Ask ONE', href: '/chat', icon: MessageCircle },
  { label: 'Settings', href: '/settings', icon: Settings },
]

const isOn = (pathname: string, { href, also = [] }: NavItem) => [href, ...also].some((path) => pathname.startsWith(path))

const ICON_BUTTON =
  'relative flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground'

/** The frame around every signed-in page: a sidebar on large screens, labelled tabs on phones. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <CashSheetProvider>
        <Frame>{children}</Frame>
      </CashSheetProvider>
    </ProtectedRoute>
  )
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const cash = useCashSheet()
  const { user } = useAuth()
  const notifications = useResource('notifications', () => api.get<Notifications>('/notifications'))
  const unreadCount = notifications.data?.unreadCount ?? 0
  const [isSearching, setIsSearching] = useState(false)
  const [isReading, setIsReading] = useState(false)

  return (
    <div className="min-h-dvh bg-background lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-card px-3 py-5 lg:flex">
        <Link href="/dashboard" className="px-3">
          <OneWordmark />
        </Link>
        <nav aria-label="Main" className="mt-7 flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {SIDEBAR.map((item) => {
            const active = isOn(pathname, item)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <item.icon className="size-[18px]" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <button type="button" onClick={cash.open} className={`${PRIMARY_BUTTON} mt-4`}>
          <Plus className="size-4" /> Add cash
        </button>
      </aside>

      <header className="sticky top-0 z-30 border-b border-transparent bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-0.5 pl-5 pr-3">
          <Link href="/dashboard" className="mr-auto lg:hidden">
            <OneWordmark />
          </Link>
          <span className="mr-auto hidden lg:block" />
          <Link href="/chat" aria-label="Ask ONE" className={`${ICON_BUTTON} lg:hidden`}>
            <MessageCircle className="size-5" />
          </Link>
          <button type="button" onClick={() => setIsSearching(true)} aria-label="Search" className={ICON_BUTTON}>
            <Search className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsReading(true)
              void notifications.reload(true)
            }}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            className={ICON_BUTTON}
          >
            <Bell className="size-5" />
            {unreadCount > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />}
          </button>
          <Link href="/settings" aria-label="Settings" className="flex size-11 items-center justify-center">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              {user?.firstName?.[0]?.toUpperCase() || 'O'}
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 pb-32 pt-3 lg:pb-16 lg:pt-6">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden [@media(orientation:portrait)_and_(max-height:480px)]:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          <PhoneTab item={PHONE_TABS[0]} pathname={pathname} />
          <PhoneTab item={PHONE_TABS[1]} pathname={pathname} />
          <button
            type="button"
            onClick={cash.open}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground"
          >
            <span className="-mt-5 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-4 ring-background">
              <Plus className="size-6" />
            </span>
            Cash
          </button>
          <PhoneTab item={PHONE_TABS[2]} pathname={pathname} />
          <PhoneTab item={PHONE_TABS[3]} pathname={pathname} />
        </div>
      </nav>

      <GlobalSearch isOpen={isSearching} onClose={() => setIsSearching(false)} />
      <NotificationsPanel
        isOpen={isReading}
        onClose={() => setIsReading(false)}
        notifications={notifications.data}
        error={notifications.error}
        onChanged={() => notifications.reload(true)}
      />
    </div>
  )
}

function PhoneTab({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isOn(pathname, item)
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
        active ? 'text-primary' : 'text-muted-foreground'
      }`}
    >
      <item.icon className="size-[22px]" strokeWidth={active ? 2.4 : 1.9} />
      {item.label}
    </Link>
  )
}
