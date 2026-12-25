'use client'

import { useState } from 'react'
import { CirclePlus, Radio, Target, type LucideIcon } from 'lucide-react'
import { PRIMARY_BUTTON } from '@/components/ui/controls'
import { FormError } from '@/components/ui/form-error'
import { IS_MOBILE_APP } from '@/lib/native'
import { errorMessage } from '@/services/api'

const TIPS: { icon: LucideIcon; title: string; note: string }[] = [
  IS_MOBILE_APP
    ? { icon: Radio, title: 'Online payments add themselves', note: 'Your next one shows up under Activity.' }
    : {
        icon: Radio,
        title: 'Get the Android app',
        note: 'Online payments add themselves there. A website cannot see them.',
      },
  { icon: CirclePlus, title: 'Paid in cash?', note: 'Tap the + button. It takes a few seconds.' },
  { icon: Target, title: 'Saving for something?', note: 'Set a goal and ONE works out the monthly amount.' },
]

export function ReadyStep({ onFinish }: { onFinish: () => Promise<void> }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const finish = async () => {
    setSaving(true)
    setError(null)
    try {
      await onFinish()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-medium tracking-tight">You are ready</h1>
      <ul className="space-y-5">
        {TIPS.map(({ icon: Icon, title, note }) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-muted-foreground">{note}</span>
            </span>
          </li>
        ))}
      </ul>
      <FormError message={error} />
      <button type="button" onClick={finish} disabled={saving} className={`${PRIMARY_BUTTON} w-full`}>
        {saving ? 'Opening...' : 'Open ONE'}
      </button>
    </div>
  )
}
