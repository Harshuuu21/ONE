'use client'

import { useState } from 'react'
import { errorMessage } from '@/services/api'
import type { BudgetTier, TripPlan } from '../types'

const FIELD =
  'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary'
const LABEL = 'text-left text-xs font-medium text-muted-foreground'

export function PlanTripForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: { destination: string; budget: string }
  onSubmit: (plan: TripPlan) => Promise<void>
  onCancel: () => void
}) {
  const [destination, setDestination] = useState(initial.destination)
  const [budget, setBudget] = useState(initial.budget)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [travelers, setTravelers] = useState('1')
  const [budgetTier, setBudgetTier] = useState<BudgetTier>('COMFORT')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        destination: destination.trim(),
        budget: Number(budget),
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        travelersCount: Number(travelers),
        budgetTier,
      })
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid w-full max-w-lg grid-cols-2 gap-3">
      <label className={LABEL}>
        Destination
        <input value={destination} onChange={(e) => setDestination(e.target.value)} required minLength={2} className={FIELD} />
      </label>
      <label className={LABEL}>
        Budget (₹)
        <input type="number" min="1" value={budget} onChange={(e) => setBudget(e.target.value)} required className={FIELD} />
      </label>
      <label className={LABEL}>
        From
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FIELD} />
      </label>
      <label className={LABEL}>
        To
        <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={FIELD} />
      </label>
      <label className={LABEL}>
        Travelers
        <input
          type="number"
          min="1"
          max="50"
          value={travelers}
          onChange={(e) => setTravelers(e.target.value)}
          required
          className={FIELD}
        />
      </label>
      <label className={LABEL}>
        Style
        <select value={budgetTier} onChange={(e) => setBudgetTier(e.target.value as BudgetTier)} className={FIELD}>
          <option value="BUDGET">Budget</option>
          <option value="COMFORT">Comfort</option>
          <option value="PREMIUM">Premium</option>
        </select>
      </label>
      {error && <p className="col-span-2 text-left text-xs text-destructive">{error}</p>}
      <div className="col-span-2 flex justify-center gap-3 pt-2">
        <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 text-sm text-muted-foreground">
          Cancel
        </button>
        <button
          disabled={saving}
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {saving ? 'Planning...' : 'Create trip'}
        </button>
      </div>
    </form>
  )
}
