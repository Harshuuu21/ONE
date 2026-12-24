'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  Lightbulb,
  MessageCircle,
  TriangleAlert,
  Trophy,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { ActivityService, TransactionRow } from '@/features/activity'
import { SpendingBars } from '@/features/spending'
import { TrackingBanner } from '@/features/tracking'
import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'
import { currency } from '@/lib/utils/currency'
import { DashboardService } from '../services/dashboard.service'
import type { Briefing } from '../types'
import { DemoNote, ResourceState } from './ResourceState'

const INSIGHT_ICONS: Record<Briefing['insights'][number]['kind'], LucideIcon> = {
  opportunity: Lightbulb,
  nudge: Lightbulb,
  caution: TriangleAlert,
  win: Trophy,
}

const SHORTCUTS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: 'Accounts', href: '/wallet', icon: Wallet },
  { label: 'Reports', href: '/reports', icon: ChartNoAxesColumn },
  { label: 'Coming up', href: '/calendar', icon: CalendarDays },
  { label: 'Ask ONE', href: '/chat', icon: MessageCircle },
]

function greeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  return hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening'
}

function Section({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="-my-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary">
            See all <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** Leads with the one figure people open a money app for: what they can still spend. */
export function HomeScene() {
  const { user } = useAuth()
  const { data: briefing, loading, error, reload } = useResource('briefing', DashboardService.getBriefing)
  const latest = useResource('activity/latest', () => ActivityService.latest(5))

  if (!briefing) return <ResourceState loading={loading} error={error} onRetry={() => reload()} />
  const { topGoal, upcomingTrip, circle, insights, pace, safeToSpend } = briefing

  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">
        {[greeting(), user?.firstName].filter(Boolean).join(', ')}
      </p>

      <section className="rounded-[1.75rem] bg-primary p-6 text-primary-foreground md:p-8">
        <p className="text-sm opacity-80">Safe to spend</p>
        <p className="mt-1 font-serif text-[2.75rem] font-medium leading-none tracking-tight tabular-nums md:text-6xl">
          {safeToSpend === null ? '—' : currency(safeToSpend)}
        </p>
        <p className="mt-3 max-w-lg text-sm leading-relaxed opacity-85">{briefing.safeToSpendNote}</p>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-primary-foreground/20 pt-4 text-sm">
          <p>
            <span className="block opacity-75">Spent this month</span>
            <span className="text-lg font-semibold tabular-nums">{currency(pace.current)}</span>
          </p>
          {pace.changePercent !== null && (
            <p>
              <span className="block opacity-75">Against last month</span>
              <span className="text-lg font-semibold tabular-nums">
                {pace.changePercent === 0
                  ? 'The same'
                  : `${Math.abs(pace.changePercent)}% ${pace.changePercent < 0 ? 'less' : 'more'}`}
              </span>
            </p>
          )}
        </div>
      </section>

      <div className="mt-4">
        <DemoNote source={briefing.dataSource} />
        <TrackingBanner />
      </div>

      <nav aria-label="Shortcuts" className="grid grid-cols-4 gap-2 lg:hidden">
        {SHORTCUTS.map(({ label, href, icon: Icon }) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 py-1 text-center text-xs font-medium">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <Icon className="size-5" />
            </span>
            {label}
          </Link>
        ))}
      </nav>

      <div className="lg:grid lg:grid-cols-2 lg:gap-x-6">
        <Section title="Latest payments" href="/activity">
          <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {latest.data?.map((t) => <TransactionRow key={t.id} transaction={t} />)}
            {latest.data?.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-foreground">Your payments will appear here.</p>
            )}
            {!latest.data && <div className="h-40 animate-pulse" />}
          </div>
        </Section>
        <Section title="Where it went this month" href="/reports">
          <SpendingBars limit={5} />
        </Section>
      </div>

      {insights.length > 0 && (
        <Section title="Worth a look">
          <ul className="grid gap-3 md:grid-cols-2">
            {insights.map((insight) => {
              const Icon = INSIGHT_ICONS[insight.kind]
              return (
                <li key={insight.id} className="flex flex-col rounded-3xl border border-border bg-card p-5">
                  <p className="flex items-start gap-3 font-medium leading-snug">
                    <Icon className={`mt-0.5 size-5 shrink-0 ${insight.kind === 'caution' ? 'text-warning' : 'text-primary'}`} />
                    {insight.title}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{insight.body}</p>
                  <Link
                    href={insight.href}
                    className="-mb-2 mt-auto inline-flex min-h-11 items-center gap-1.5 self-start pt-1 text-sm font-semibold text-primary"
                  >
                    {insight.action} <ArrowRight className="size-4" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      <Section title="Your plans">
        <div className="grid gap-3 md:grid-cols-3">
          <Plan
            label="Goal"
            title={topGoal?.title ?? 'Set your first goal'}
            progress={topGoal?.progress}
            note={topGoal ? `${topGoal.progress}% saved` : 'A phone, a trip, a safety net'}
            href="/goals"
          />
          <Plan
            label="Trip"
            title={upcomingTrip?.destination ?? 'Plan a trip'}
            progress={upcomingTrip?.progress}
            note={upcomingTrip ? `${upcomingTrip.progress}% saved` : 'See what it would really cost'}
            href="/trips"
          />
          <Plan
            label={circle?.name ?? 'Circles'}
            title={circle?.title ?? 'Find people like you'}
            note={
              circle
                ? `${circle.replies} ${circle.replies === 1 ? 'reply' : 'replies'}${circle.isDemo ? ' · Demo' : ''}`
                : 'Join a circle and ask anything'
            }
            href="/community"
          />
        </div>
      </Section>
    </div>
  )
}

function Plan({
  label,
  title,
  progress,
  note,
  href,
}: {
  label: string
  title: string
  progress?: number
  note: string
  href: string
}) {
  return (
    <Link href={href} className="rounded-3xl border border-border bg-card p-5 transition-colors hover:border-primary/40">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate font-medium">{title}</p>
      {progress !== undefined && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </Link>
  )
}
