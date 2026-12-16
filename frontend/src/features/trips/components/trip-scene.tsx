'use client'

import { useState } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'motion/react'
import { CalendarDays, Users, CloudSun, MapPin, BookOpen } from 'lucide-react'
import { useResource } from '@/hooks/useResource'
import { currency } from '@/lib/utils/currency'
import { errorMessage } from '@/services/api'
import { OneOrb } from '@/components/common/one-mark'
import { SceneHeader } from '@/components/common/scene-header'
import { TripService } from '../services/trip.service'
import type { TripPlan, TripTab } from '../types'
import { PlanTripForm } from './PlanTripForm'
import { TripMoneyForms } from './TripMoneyForms'

const TABS: TripTab[] = ['planning', 'funding', 'itinerary', 'community']

export function TripScene() {
  const { data: trips, loading, error: loadError, reload } = useResource('trips', TripService.list)
  const { data: ideas } = useResource('trip-ideas', TripService.suggestions)
  const groups = useResource('travel-groups', TripService.travelGroups)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tab, setActiveTab] = useState<TripTab>('planning')
  const [draft, setDraft] = useState<{ destination: string; budget: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const trip = trips?.find((t) => t.id === selectedId) ?? trips?.[0]
  const activeTab = trip ? tab : 'planning'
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
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const hasStarted = trip?.status === 'active' || trip?.status === 'completed'
  const progress = trip ? Math.round(((hasStarted ? trip.spent : trip.saved) / trip.budget) * 100) : 0
  const maxPlanned = Math.max(1, ...(trip?.breakdown.map((b) => b.planned) ?? []))

  return (
    <div className="pb-20">
      <SceneHeader
        eyebrow="Trip intelligence"
        title="Travel should feel exciting, not restrictive."
      />

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      {loading && !trips && <p className="text-sm text-muted-foreground">Loading your trips...</p>}

      {trips && trips.length > 1 && (
        <div className="mb-4 flex gap-2 overflow-x-auto">
          {trips.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium ${
                t.id === trip?.id ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground'
              }`}
            >
              {t.destination}
            </button>
          ))}
        </div>
      )}

      {trip && (
        <>
      {/* hero */}
      <div className="relative overflow-hidden rounded-3xl border border-border">
        <div className="relative h-64">
          {trip.image ? (
            <Image src={trip.image} alt={trip.destination} fill sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/60 to-foreground/70" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/20 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 text-background">
            <p className="font-serif text-4xl font-medium mb-1">{trip.destination}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-background/90">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" /> {trip.dates} · {trip.days} days
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4" /> {trip.travelers} {trip.travelers === 1 ? 'traveller' : 'travellers'}
              </span>
              <span className="inline-flex items-center gap-1.5 bg-primary/80 px-2.5 py-0.5 rounded-full text-xs font-semibold text-primary-foreground capitalize tracking-wide">
                {trip.budgetTier.toLowerCase()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Trip intelligence note */}
      <div className="mt-4 flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <OneOrb size={28} />
        <div>
          <p className="text-sm font-medium text-foreground">{trip.status === 'completed' ? 'Trip completed' : 'Can you afford it?'}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
            {trip.status === 'completed' ? `You spent ${currency(trip.spent)} of a ${currency(trip.budget)} budget.` : trip.intelligence}
          </p>
          <div className="mt-3 flex gap-4 text-xs font-medium">
            {trip.status !== 'completed' && (
              <button disabled={busy} onClick={() => run(() => TripService.complete(trip.id))} className="text-primary hover:underline">
                Mark as completed
              </button>
            )}
            <button disabled={busy} onClick={() => run(() => TripService.remove(trip.id))} className="text-destructive hover:underline">
              Delete trip
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-2 border-b border-border pb-px overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === t ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="capitalize">{t}</span>
            {activeTab === t && (
              <motion.div
                layoutId="trip-tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
              />
            )}
          </button>
        ))}
      </div>
        </>
      )}

      <div className="mt-6">
        <AnimatePresence mode="wait">
          {activeTab === 'planning' && (
            <motion.div
              key="planning"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="rounded-3xl border border-primary/40 bg-primary/5 p-6 flex flex-col items-center justify-center text-center">
                <div className="flex items-center gap-2 font-medium text-primary mb-2">
                  <CloudSun className="size-5" />
                  <span>Destination Search</span>
                </div>
                <p className="text-sm text-muted-foreground max-w-sm mb-4">
                  Enter your budget and dates. ONE splits the budget, drafts an itinerary and checks whether you can afford it.
                </p>
                {draft ? (
                  <PlanTripForm
                    key={draft.destination}
                    initial={draft}
                    onSubmit={createTrip}
                    onCancel={() => setDraft(null)}
                  />
                ) : (
                  <button
                    onClick={() => setDraft({ destination: '', budget: '' })}
                    className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.02]"
                  >
                    Plan a new trip
                  </button>
                )}
              </div>

              <p className="text-sm font-medium text-muted-foreground mt-4">Suggested Destinations</p>
              <div className="grid grid-cols-2 gap-4">
                {ideas?.slice(0, 6).map((idea) => (
                  <button
                    key={idea.name}
                    onClick={() => setDraft({ destination: idea.name, budget: String(idea.estimate) })}
                    className="relative overflow-hidden rounded-2xl h-32 group cursor-pointer border border-border text-left"
                  >
                    <span className="absolute inset-0 bg-secondary group-hover:bg-primary/20 transition-colors" />
                    <span className="absolute bottom-3 left-4">
                      <span className="block font-serif text-lg font-medium">{idea.name}</span>
                      <span className="block text-xs text-muted-foreground">Est. {currency(idea.estimate)} for 5 days</span>
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'funding' && trip && (
            <motion.div
              key="funding"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {/* funding status */}
              <div className="bg-card rounded-3xl border border-border p-6 mb-6">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{hasStarted ? 'Spent so far' : 'Funded so far'}</p>
                    <p className="font-serif text-3xl font-medium tracking-tight">
                      {currency(hasStarted ? trip.spent : trip.saved)}{' '}
                      <span className="text-lg text-muted-foreground">/ {currency(trip.budget)}</span>
                    </p>
                  </div>
                  <p className="font-serif text-2xl font-medium text-primary">{progress}%</p>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    className="h-full rounded-full bg-primary"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, progress)}%` }}
                    transition={{ duration: 1, ease: 'easeOut' }}
                  />
                </div>
              </div>

              <TripMoneyForms
                key={trip.id}
                trip={trip}
                busy={busy}
                onFund={(amount) => run(() => TripService.fund(trip.id, amount))}
                onExpense={(label, amount) => run(() => TripService.addExpense(trip.id, label, amount))}
              />

              {/* budget breakdown */}
              <p className="mb-3 text-sm font-medium text-muted-foreground">Where it goes</p>
              <div className="grid gap-3">
                {trip.breakdown.map((b, i) => (
                  <motion.div
                    key={b.label}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.07, duration: 0.45 }}
                    className="rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{b.label}</p>
                      <p className="font-serif text-lg font-medium tracking-tight">
                        {b.spent > 0 ? (
                          <span>{currency(b.spent)} <span className="text-sm text-muted-foreground">/ {currency(b.planned)}</span></span>
                        ) : (
                          currency(b.planned)
                        )}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <motion.div
                        className={`h-full rounded-full ${b.spent > b.planned ? 'bg-destructive' : 'bg-primary/70'}`}
                        initial={{ width: 0 }}
                        whileInView={{ width: `${Math.min(100, (b.spent > 0 ? b.spent / b.planned : b.planned / maxPlanned) * 100)}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">{b.tone}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'itinerary' && trip && (
            <motion.div
              key="itinerary"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {trip.itinerary.map((day) => (
                <div key={day.day} className="rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex size-8 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">
                      {day.day}
                    </div>
                    <h4 className="font-serif text-lg font-medium">{day.title}</h4>
                  </div>
                  <ul className="space-y-2 pl-11">
                    {day.activities.map((act, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <MapPin className="size-4 mt-0.5 shrink-0 text-primary/60" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'community' && trip && (
            <motion.div
              key="community"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <p className="text-sm text-muted-foreground mb-4">Connect with members who share travel plans and tips.</p>
              {groups.data?.map((group) => (
                <div key={group.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 hover:border-primary/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                      <BookOpen className="size-5" />
                    </div>
                    <div>
                      <p className="font-medium">{group.name}</p>
                      <p className="text-xs text-muted-foreground">{group.memberCount} members · {group.topic}</p>
                    </div>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => run(() => TripService.toggleGroup(group.id).then(() => groups.reload(true)))}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {group.isJoined ? 'Leave' : 'Join'}
                  </button>
                </div>
              ))}
              {groups.data?.length === 0 && (
                <p className="text-sm text-muted-foreground">No travel groups yet. Start one under Community, Groups.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
