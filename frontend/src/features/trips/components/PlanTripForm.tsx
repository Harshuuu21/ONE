'use client'

import { useState } from 'react'
import { FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls'
import { FormError } from '@/components/ui/form-error'
import { errorMessage } from '@/services/api'
import type { BudgetTier, TripPlan } from '../types'


export function PlanTripForm({
  initial,
  onSubmit,
}: {
  initial: { destination: string; budget: string }
  onSubmit: (plan: TripPlan) => Promise<void>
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
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      <label className="block min-w-0">
        <span className={LABEL}>Destination</span>
        <input value={destination} onChange={(e) => setDestination(e.target.value)} required minLength={2} className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>Budget (₹)</span>
        <input type="number" min="1" value={budget} onChange={(e) => setBudget(e.target.value)} required className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>From</span>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>To</span>
        <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>People</span>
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
      <label className="block min-w-0">
        <span className={LABEL}>Style</span>
        <select value={budgetTier} onChange={(e) => setBudgetTier(e.target.value as BudgetTier)} className={FIELD}>
          <option value="BUDGET">Budget</option>
          <option value="COMFORT">Comfort</option>
          <option value="PREMIUM">Premium</option>
        </select>
      </label>
      <FormError message={error} className="col-span-2" />
      <div className="col-span-2 pt-2">
        <button
          disabled={saving}
          className={`${PRIMARY_BUTTON} w-full`}
        >
          {saving ? 'Planning...' : 'Create trip'}
        </button>
      </div>
    </form>
  )
}
