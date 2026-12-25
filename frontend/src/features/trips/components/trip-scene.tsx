'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronRight, MessagesSquare, Plus } from 'lucide-react'
import { PlanTabs } from '@/components/common/plan-tabs'
import { SceneHeader } from '@/components/common/scene-header'
import { chip, CHIP_ROW, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls'
import { FormError } from '@/components/ui/form-error'
import { Sheet } from '@/components/ui/sheet'
import { useResource } from '@/hooks/useResource'
import { currency } from '@/lib/utils/currency'
import { errorMessage } from '@/services/api'
import { TripService } from '../services/trip.service'
import type { Trip, TripPlan, TripTab } from '../types'
import { PlanTripForm } from './PlanTripForm'
import { TripMoneyForms } from './TripMoneyForms'

const TABS: { id: TripTab; label: string }[] = [
  { id: 'money', label: 'Money' },
  { id: 'days', label: 'Day by day' },
]
const SHOWN_IDEAS = 6

export function TripScene() {
  const { data: trips, loading, error: loadError, reload } = useResource('trips', TripService.list)
  const { data: ideas } = useResource('trip-ideas', TripService.suggestions)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ destination: string; budget: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const trip = trips?.find((t) => t.id === selectedId) ?? trips?.[0]
  const error = actionError ?? loadError

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setActionError(null)
    try {
      await action()
      await reload(true)
      return true
    } catch (err) {
      setActionError(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const createTrip = async (plan: TripPlan) => {
    const created = await TripService.create(plan)
    await reload(true)
    setSelectedId(created.id)
    setDraft(null)
  }

  return (
    <div className="space-y-4">
      <PlanTabs />
      <SceneHeader
        title="Trips"
        subtitle="Plan the cost first, then watch the budget while you travel."
        action={
          <button type="button" onClick={() => setDraft({ destination: '', budget: '' })} className={PRIMARY_BUTTON}>
            <Plus className="size-4" /> New
          </button>
        }
      />

      <FormError message={error} />
      {loading && !trips && <div className="h-64 animate-pulse rounded-3xl border border-border bg-card" />}

      {trips && trips.length > 1 && (
        <div className={CHIP_ROW}>
          {trips.map((t) => (
            <button key={t.id} type="button" onClick={() => setSelectedId(t.id)} className={chip(t.id === trip?.id)}>
              {t.destination}
            </button>
          ))}
        </div>
      )}

      {trip && <TripDetails key={trip.id} trip={trip} busy={busy} run={run} />}
      {trips?.length === 0 && (
        <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No trips yet. Pick a place below or plan your own.
        </p>
      )}

      {ideas && ideas.length > 0 && (
        <section className="pt-3">
          <h2 className="mb-2 px-1 font-semibold">Ideas</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {ideas.slice(0, SHOWN_IDEAS).map((idea) => (
              <button
                key={idea.name}
                type="button"
                onClick={() => setDraft({ destination: idea.name, budget: String(idea.estimate) })}
                className="rounded-3xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40"
              >
                <span className="block font-medium">{idea.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  About {currency(idea.estimate)} for 5 days
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Link
        href="/community"
        className="flex min-h-16 items-center gap-3 rounded-3xl border border-border bg-card px-5 py-3 text-sm transition-colors hover:border-primary/40"
      >
        <MessagesSquare className="size-5 text-primary" />
        <span className="flex-1">Ask people who have been there, in the budget travel circles</span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>

      <Sheet
        isOpen={draft !== null}
        onClose={() => setDraft(null)}
        title="Plan a trip"
        subtitle="ONE splits the budget, drafts the days and checks if you can afford it."
      >
        {draft && <PlanTripForm key={draft.destination} initial={draft} onSubmit={createTrip} />}
      </Sheet>
    </div>
  )
}

function TripDetails({
  trip,
  busy,
  run,
}: {
  trip: Trip
  busy: boolean
  run: (action: () => Promise<unknown>) => Promise<boolean>
}) {
  const [tab, setTab] = useState<TripTab>('money')
  const [isDeleting, setIsDeleting] = useState(false)
  const isDone = trip.status === 'completed'
  const hasStarted = isDone || trip.status === 'active'
  const used = hasStarted ? trip.spent : trip.saved
  const percent = Math.round((used / trip.budget) * 100)
  const maxPlanned = Math.max(1, ...trip.breakdown.map((b) => b.planned))

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-border bg-card">
        {trip.image && (
          <div className="relative h-36 sm:h-52">
            <Image src={trip.image} alt="" fill sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" />
          </div>
        )}
        <div className="p-5">
          <h2 className="font-serif text-2xl font-medium">{trip.destination}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {trip.dates} · {trip.days} days · {trip.travelers} {trip.travelers === 1 ? 'person' : 'people'}
          </p>
          <div className="mt-4 flex items-baseline justify-between gap-4 text-sm">
            <span className="text-muted-foreground">
              <span className="font-serif text-2xl font-medium tabular-nums text-foreground">{currency(used)}</span>{' '}
              {hasStarted ? 'spent' : 'saved'} of {currency(trip.budget)}
            </span>
            <span className="font-semibold tabular-nums">{percent}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full rounded-full ${hasStarted && percent > 100 ? 'bg-destructive' : 'bg-primary'}`}
              style={{ width: `${Math.min(100, percent)}%` }}
            />
          </div>
          <p className="mt-4 rounded-2xl bg-secondary/60 p-4 text-sm leading-relaxed">
            {isDone ? `You spent ${currency(trip.spent)} of a ${currency(trip.budget)} budget.` : trip.intelligence}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {!isDone && (
              <button type="button" disabled={busy} onClick={() => run(() => TripService.complete(trip.id))} className={SECONDARY_BUTTON}>
                Trip is over
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsDeleting(true)}
              className={`${SECONDARY_BUTTON} text-destructive`}
            >
              Delete
            </button>
          </div>
        </div>
      </section>

      <div className="flex gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={chip(tab === t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'money' && (
        <>
          <TripMoneyForms
            trip={trip}
            busy={busy}
            onFund={(amount) => run(() => TripService.fund(trip.id, amount))}
            onExpense={(label, amount) => run(() => TripService.addExpense(trip.id, label, amount))}
          />
          <ul className="space-y-5 rounded-3xl border border-border bg-card p-5">
            {trip.breakdown.map((b) => (
              <li key={b.label}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="font-medium">{b.label}</span>
                  <span className="tabular-nums">
                    {b.spent > 0 && `${currency(b.spent)} of `}
                    {currency(b.planned)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${b.spent > b.planned ? 'bg-destructive' : 'bg-primary'}`}
                    style={{ width: `${Math.min(100, (b.spent > 0 ? b.spent / b.planned : b.planned / maxPlanned) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{b.tone}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'days' && (
        <ol className="divide-y divide-border rounded-3xl border border-border bg-card px-5">
          {trip.itinerary.map((day) => (
            <li key={day.day} className="py-4">
              <p className="font-medium">
                Day {day.day}: {day.title}
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {day.activities.map((activity) => (
                  <li key={activity}>{activity}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      <Sheet isOpen={isDeleting} onClose={() => setIsDeleting(false)} title={`Delete ${trip.destination}?`}>
        <p className="text-sm text-muted-foreground">The plan and its expenses are removed. This cannot be undone.</p>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => setIsDeleting(false)} className={`${SECONDARY_BUTTON} flex-1`}>
            Keep it
          </button>
          <button
            type="button"
            onClick={() => run(() => TripService.remove(trip.id))}
            disabled={busy}
            className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}
          >
            Delete
          </button>
        </div>
      </Sheet>
    </>
  )
}
