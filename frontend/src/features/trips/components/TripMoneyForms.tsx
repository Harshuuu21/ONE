'use client'

import { useState } from 'react'
import { FIELD as INPUT, PRIMARY_BUTTON } from '@/components/ui/controls'
import { currency } from '@/lib/utils/currency'
import type { Trip } from '../types'

const FIELD = `${INPUT} min-w-0 flex-1`

/** Sets money aside for a trip and records what was spent on it. */
export function TripMoneyForms({
  trip,
  busy,
  onFund,
  onExpense,
}: {
  trip: Trip
  busy: boolean
  onFund: (amount: number) => Promise<boolean>
  onExpense: (label: string, amount: number) => Promise<boolean>
}) {
  const [fund, setFund] = useState('')
  const [label, setLabel] = useState(trip.breakdown[0]?.label ?? '')
  const [spent, setSpent] = useState('')

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {trip.remaining > 0 && trip.status !== 'completed' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (await onFund(Number(fund))) setFund('')
          }}
          className="flex gap-2"
        >
          <input
            type="number"
            min="1"
            max={trip.remaining}
            step="any"
            value={fund}
            onChange={(e) => setFund(e.target.value)}
            placeholder={`Add up to ${currency(trip.remaining)}`}
            aria-label="Amount to set aside"
            required
            className={FIELD}
          />
          <button disabled={busy} className={`${PRIMARY_BUTTON} shrink-0`}>
            Add
          </button>
        </form>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (await onExpense(label, Number(spent))) setSpent('')
        }}
        className="flex gap-2"
      >
        <select value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Expense type" className={FIELD}>
          {trip.breakdown.map((b) => (
            <option key={b.label}>{b.label}</option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          step="any"
          value={spent}
          onChange={(e) => setSpent(e.target.value)}
          placeholder="Spent (₹)"
          aria-label="Amount spent"
          required
          className={FIELD}
        />
        <button disabled={busy} className={`${PRIMARY_BUTTON} shrink-0`}>
          Log
        </button>
      </form>
    </div>
  )
}
