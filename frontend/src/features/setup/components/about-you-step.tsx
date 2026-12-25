'use client'

import { useState } from 'react'
import Link from 'next/link'
import { OneOrb } from '@/components/common/one-mark'
import { FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls'
import { FormError } from '@/components/ui/form-error'
import { useAuthContext } from '@/contexts/AuthProvider'
import { AuthApi } from '@/features/authentication/services/authApi'
import { errorMessage } from '@/services/api'

export function AboutYouStep({ onNext }: { onNext: () => void }) {
  const { user, setUser } = useAuthContext()
  const [name, setName] = useState([user?.firstName, user?.lastName].filter(Boolean).join(' '))
  const [isAccepted, setIsAccepted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const [firstName, ...rest] = name.trim().split(/\s+/)
      setUser(await AuthApi.updateProfile({ firstName, lastName: rest.join(' '), acceptTerms: true }))
      onNext()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <OneOrb size={52} />
      <div>
        <h1 className="font-serif text-3xl font-medium tracking-tight">Welcome to ONE</h1>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          Know what you can safely spend, without writing down your online payments.
        </p>
      </div>
      <label className="block">
        <span className={LABEL}>What should we call you?</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          placeholder="Your name"
          maxLength={80}
          required
          className={FIELD}
        />
      </label>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          checked={isAccepted}
          onChange={(e) => setIsAccepted(e.target.checked)}
          required
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>
          I am 18 or older and I agree to the{' '}
          <Link href="/terms" className="font-medium text-primary underline underline-offset-2">
            terms
          </Link>{' '}
          and the{' '}
          <Link href="/privacy" className="font-medium text-primary underline underline-offset-2">
            privacy policy
          </Link>
          .
        </span>
      </label>
      <FormError message={error} />
      <button disabled={saving || !isAccepted || !name.trim()} className={`${PRIMARY_BUTTON} w-full`}>
        {saving ? 'Saving...' : 'Continue'}
      </button>
    </form>
  )
}
