'use client'

import type { ReactNode } from 'react'
import { SceneHeader } from '@/components/common/scene-header'
import { SpendingBars } from '@/features/spending'
import { useResource } from '@/hooks/useResource'
import { currency } from '@/lib/utils/currency'
import { DashboardService } from '../services/dashboard.service'
import type { Journey } from '../types'
import { DemoNote, ResourceState } from './ResourceState'

const CHART = { width: 600, height: 180, padding: 12 }

function BalanceChart({ points }: { points: Journey['points'] }) {
  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const { width, height, padding } = CHART
  const xy = points.map(
    (p, i) =>
      [(i / (points.length - 1)) * width, height - padding - ((p.value - min) / range) * (height - padding * 2)] as const
  )
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')
  const first = points[0]
  const last = points[points.length - 1]
  return (
    <figure>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-40 w-full"
        role="img"
        aria-label={`Balance from ${currency(first.value)} in ${first.label} to ${currency(last.value)} in ${last.label}`}
      >
        <path d={`${line} L${width},${height} L0,${height} Z`} className="fill-primary/10" />
        <path d={line} className="fill-none stroke-primary" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>
          {first.label}: {currency(first.value)}
        </span>
        <span>
          {last.label}: {currency(last.value)}
        </span>
      </figcaption>
    </figure>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-2xl font-medium tabular-nums md:text-3xl">{value}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Spending, saving and how the balance moved, on one page. */
export function ReportsScene() {
  const reports = useResource('reports', DashboardService.getReports)
  const journey = useResource('journey', DashboardService.getJourney)

  if (!reports.data || !journey.data) {
    return (
      <ResourceState
        loading={reports.loading || journey.loading}
        error={reports.error ?? journey.error}
        onRetry={() => {
          void reports.reload()
          void journey.reload()
        }}
      />
    )
  }
  const { monthlySpending, monthlySavings, dataSource } = reports.data
  const { balanceNow, change, points, milestones, monthlyLoanPayments } = journey.data

  return (
    <div className="space-y-4">
      <SceneHeader title="Reports" subtitle="Your averages, where the money goes, and how your balance has moved." />
      <DemoNote source={dataSource} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Spent in a usual month" value={currency(monthlySpending)} />
        <Stat
          label={monthlySavings < 0 ? 'Short in a usual month' : 'Left in a usual month'}
          value={currency(Math.abs(monthlySavings))}
          note="After spending and loan payments"
        />
      </div>

      <section>
        <h2 className="mb-2 px-1 font-semibold">Where it went</h2>
        <SpendingBars canChoosePeriod />
      </section>

      <section className="rounded-3xl border border-border bg-card p-5 md:p-6">
        <h2 className="text-base font-semibold">Your balance</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {balanceNow === null
            ? 'Turn on automatic tracking or link a bank to see your balance over time.'
            : `You have ${currency(balanceNow)} today.`}
          {change !== null &&
            points.length > 1 &&
            ` That is ${currency(Math.abs(change))} ${change >= 0 ? 'more' : 'less'} than ${points[0].label === 'Start' ? 'when tracking began' : `in ${points[0].label}`}.`}
        </p>
        {points.length > 1 && (
          <div className="mt-4">
            <BalanceChart points={points} />
          </div>
        )}
        {monthlyLoanPayments > 0 && points.length > 1 && (
          <p className="mt-3 rounded-2xl bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
            This line is worked out from your payments. Loan payments of about {currency(monthlyLoanPayments)} a month are
            tracked separately and are not part of it.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-border bg-card p-5 md:p-6">
        <h2 className="mb-4 text-base font-semibold">Milestones</h2>
        <ol className="space-y-4 border-l border-border pl-5">
          {milestones.map((m, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-card" />
              <p className="text-xs text-muted-foreground">{m.date}</p>
              <p className="font-medium">{m.title}</p>
              <p className="text-sm text-muted-foreground">{m.note}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
