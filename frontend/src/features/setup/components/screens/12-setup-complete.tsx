'use client'

import { useState } from 'react'
import { ArrowRight, BadgeCheck, CheckCircle2, Building2, BrainCircuit, Users, RefreshCcw } from 'lucide-react'
import { useAuthContext } from '@/contexts/AuthProvider'
import { SettingsService } from '@/features/settings/services/settings.service'
import { useResource } from '@/hooks/useResource'
import { errorMessage } from '@/services/api'
import { OneOrb } from '@/components/common/one-mark'

export function SetupCompleteScreen({ onNext }: { onNext: () => void }) {
  const { refreshUser } = useAuthContext()
  const setup = useResource('setup-status', SettingsService.getSetupStatus)
  const preferences = useResource('preferences', SettingsService.getPreferences)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const s = setup.data
  const statuses = [
    { label: 'Identity Verified', icon: BadgeCheck, isDone: s?.identityVerified },
    { label: 'Bank Connected', icon: Building2, isDone: s?.bankLinked },
    { label: 'Transaction Sync Enabled', icon: RefreshCcw, isDone: s?.consentActive },
    { label: 'AI Analysis Enabled', icon: BrainCircuit, isDone: preferences.data?.privacy.personalisedAssistant },
    { label: 'Community Lending Ready', icon: Users, isDone: s?.identityVerified && s?.bankLinked },
    { label: 'AutoPay Ready', icon: CheckCircle2, isDone: s?.mandateActive },
  ]
  const skipped = statuses.filter((item) => !item.isDone).length

  const handleFinish = async () => {
    setSaving(true)
    setError('')
    try {
      await SettingsService.completeSetup()
      await refreshUser()
      onNext()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col space-y-8 items-center text-center">
      <div className="flex justify-center mb-2">
        <OneOrb size={64} />
      </div>

      <div className="space-y-4">
        <h2 className="text-4xl font-serif font-semibold tracking-tight text-primary">
          Setup Complete
        </h2>
        <p className="text-muted-foreground text-lg max-w-md">
          {setup.loading
            ? 'Checking your setup...'
            : skipped === 0
              ? 'Your ONE ecosystem is fully configured and ready.'
              : 'You can finish the remaining steps any time from Settings.'}
        </p>
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 w-full max-w-sm space-y-4 text-left">
        {statuses.map((s, i) => {
          const Icon = s.icon
          return (
            <div
              key={i}
              className={`flex items-center gap-3 font-medium ${s.isDone ? 'text-foreground' : 'text-muted-foreground/60'}`}
            >
              <Icon className={`size-5 ${s.isDone ? 'text-primary' : 'text-muted-foreground/50'}`} />
              <span className="flex-1">{s.label}</span>
              {!s.isDone && !setup.loading && <span className="text-xs">Not yet</span>}
            </div>
          )
        })}
      </div>

      <div className="pt-6 w-full max-w-sm">
        {error && <p className="mb-3 text-sm font-medium text-destructive">{error}</p>}
        <button
          onClick={handleFinish}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full rounded-full bg-primary px-6 py-4 text-base font-medium text-primary-foreground transition-all hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_40px_-10px_rgba(40,60,45,0.8)]"
        >
          {saving ? 'Finishing...' : 'Continue'}
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  )
}
