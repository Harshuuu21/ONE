'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import { ArrowUpRight, TrendingUp, AlertCircle, Trophy } from 'lucide-react'
import { OneOrb } from '@/components/common/one-mark'
import { SceneHeader } from '@/components/common/scene-header'
import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'
import { currency } from '@/lib/utils/currency'
import { SpendingDistribution } from '@/features/spending'
import { DashboardService } from '../services/dashboard.service'
import { DemoNote, ResourceState } from './ResourceState'

const ICONS = {
  opportunity: TrendingUp,
  caution: AlertCircle,
  win: Trophy,
  nudge: TrendingUp,
}

const VIEWS = [
  { label: 'Calendar', href: '/calendar' },
  { label: 'Reports', href: '/reports' },
  { label: 'Journey', href: '/journey' },
]

function Priority({
  label,
  title,
  progress,
  note,
  href,
  barClass = 'bg-primary',
}: {
  label: string
  title: string
  progress: number
  note: string
  href: string
  barClass?: string
}) {
  return (
    <Link href={href} className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="font-medium truncate">{title}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <motion.div
          className={`h-full rounded-full ${barClass}`}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{note}</p>
    </Link>
  )
}

function getTimeGreeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return {
      salutation: 'Good morning',
      eyebrow: 'Your morning briefing',
    }
  }
  if (hour >= 12 && hour < 17) {
    return {
      salutation: 'Good afternoon',
      eyebrow: 'Your afternoon briefing',
    }
  }
  return {
    salutation: 'Good evening',
    eyebrow: 'Your evening briefing',
  }
}

export function BriefingScene() {
  const { user } = useAuth()
  const { data: briefing, loading, error, reload } = useResource('briefing', DashboardService.getBriefing)
  const [timeContext, setTimeContext] = useState(getTimeGreeting)

  useEffect(() => {
    setTimeContext(getTimeGreeting())
    const interval = setInterval(() => {
      setTimeContext(getTimeGreeting())
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  const greeting = [timeContext.salutation, user?.firstName].filter(Boolean).join(', ')

  if (!briefing) {
    return (
      <div>
        <SceneHeader eyebrow={timeContext.eyebrow} title={greeting} />
        <ResourceState loading={loading} error={error} onRetry={() => reload()} />
      </div>
    )
  }

  const { topGoal, upcomingTrip, circle, insights } = briefing

  return (
    <div>
      <SceneHeader eyebrow={timeContext.eyebrow} title={greeting} />
      <DemoNote source={briefing.dataSource} />

      {/* the headline insight */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-7 md:p-9">

        <div className="relative flex items-start gap-4">
          <OneOrb size={40} />
          <div>
            <p className="font-serif text-2xl font-medium leading-snug text-balance md:text-3xl">
              {briefing.headline}
            </p>
            <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
              {briefing.summary}
            </p>
            {briefing.safeToSpend !== null && (
              <p className="mt-3 max-w-xl text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Safe to spend: {currency(briefing.safeToSpend)}.</span>{' '}
                {briefing.safeToSpendNote}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {VIEWS.map((view) => (
                <Link
                  key={view.href}
                  href={view.href}
                  className="rounded-full border border-border px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {view.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Spending Distribution Donut Chart & Category Intelligence */}
      <div className="mt-6 md:mt-8">
        <SpendingDistribution />
      </div>

      {/* Command Center Summaries */}
      <p className="mb-3 mt-8 text-sm font-medium text-muted-foreground">
        Active Priorities
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Priority
          label="Top Goal"
          title={topGoal?.title ?? 'No goal yet'}
          progress={topGoal?.progress ?? 0}
          note={topGoal ? `${topGoal.progress}% completed` : 'Create your first goal'}
          href="/goals"
        />
        <Priority
          label="Upcoming Trip"
          title={upcomingTrip?.destination ?? 'No trip yet'}
          progress={upcomingTrip?.progress ?? 0}
          note={upcomingTrip ? `${upcomingTrip.progress}% funded` : 'Plan a trip'}
          href="/trips"
        />
        <Priority
          label="Community Circle"
          title={circle?.name ?? 'No circle yet'}
          progress={circle?.progress ?? 0}
          note={circle ? `${circle.progress}% pooled` : 'Join a savings circle'}
          href="/community"
          barClass="bg-emerald-500"
        />
      </div>

      {/* insight cards */}
      <p className="mb-3 mt-8 text-sm font-medium text-muted-foreground">
        What I&apos;d do next
      </p>
      {insights.length === 0 && (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Nothing needs your attention. Link a bank or add a goal to get suggestions.
        </p>
      )}
      <div className="grid gap-3">
        {insights.map((ins, i) => {
          const Icon = ICONS[ins.kind]
          return (
            <motion.div
              key={ins.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.5 }}
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                  ins.kind === 'caution'
                    ? 'bg-gold/20 text-gold-foreground'
                    : 'bg-accent text-accent-foreground'
                }`}
              >
                <Icon className="size-5" />
              </span>
              <div className="flex-1">
                <p className="font-medium">{ins.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{ins.body}</p>
              </div>
              <Link
                href={ins.href}
                className="flex items-center gap-1 self-center rounded-full bg-secondary px-3.5 py-2 text-sm font-medium text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
              >
                {ins.action}
                <ArrowUpRight className="size-3.5" />
              </Link>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
