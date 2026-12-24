'use client'

import { motion } from 'motion/react'
import Link from 'next/link'
import { useResource } from '@/hooks/useResource'
import { DashboardService } from '../services/dashboard.service'
import { ResourceState } from './ResourceState'
import { SceneHeader } from '@/components/common/scene-header'
import { Calendar, Bell, Plane, Target } from 'lucide-react'

const ICON_MAP = {
  deadline: Bell,
  trip: Plane,
  reminder: Bell,
  milestone: Target,
}

const LABELS = { deadline: 'Due', trip: 'Trip', reminder: 'Expected', milestone: 'Goal' }

const COLOR_MAP = {
  deadline: 'bg-destructive/10 text-destructive',
  trip: 'bg-primary/10 text-primary',
  reminder: 'bg-secondary text-secondary-foreground',
  milestone: 'bg-gold/20 text-warning',
}

export function CalendarScene() {
  const { data: events, loading, error, reload } = useResource('calendar', DashboardService.getCalendar)

  return (
    <div>
      <SceneHeader
        title="Coming up"
        subtitle="Bills, loan payments, trips and goal dates for the next few months."
      />

      {!events && <ResourceState loading={loading} error={error} onRetry={() => reload()} />}
      {events?.length === 0 && (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Nothing is due in the next few months.
        </p>
      )}

      <div className="grid gap-3">
        {events?.map((ev, i) => {
          const Icon = ICON_MAP[ev.type]
          const colors = COLOR_MAP[ev.type]
          return (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.05, 0.5), duration: 0.4 }}
            >
              <Link
                href={ev.href}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
              >
              <div className={`flex size-10 items-center justify-center rounded-full ${colors}`}>
                <Icon className="size-5" />
              </div>
              <div className="flex-1">
                <p className="font-medium">{ev.title}</p>
                <p className="text-sm text-muted-foreground">{LABELS[ev.type]}</p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Calendar className="size-4 text-muted-foreground" />
                  {ev.date}
                </div>
              </div>
              </Link>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
