'use client'

import { ArrowRight, CheckCircle2, Circle } from 'lucide-react'
import { SettingsService } from '@/features/settings/services/settings.service'
import { useResource } from '@/hooks/useResource'

export function CommunityLendingScreen({ onNext }: { onNext: () => void }) {
  const { data: setup, error } = useResource('setup-status', SettingsService.getSetupStatus)
  const requirements = [
    { name: 'Verified Identity', isDone: setup?.identityVerified },
    { name: 'Verified Bank Account', isDone: setup?.bankLinked },
    { name: 'AutoPay / eMandate', isDone: setup?.mandateActive },
    { name: 'Digital Loan Agreement (with each loan)', isDone: false },
  ].map(({ name, isDone }) => ({ name, status: isDone ? 'completed' : 'incomplete' }))

  return (
    <div className="flex flex-col space-y-8">
      <div className="space-y-4 text-center max-w-md mx-auto">
        <h2 className="text-3xl font-serif font-semibold tracking-tight">
          Community Lending Setup
        </h2>
        <p className="text-muted-foreground text-base">
          Community Lending requires additional verification to protect all members.
        </p>
      </div>

      <div className="space-y-3 max-w-sm mx-auto w-full">
        {requirements.map((req, i) => (
          <div key={i} className={`flex items-center justify-between p-4 rounded-xl border ${req.status === 'completed' ? 'bg-primary/5 border-primary/20' : 'bg-card border-border'}`}>
            <span className={`font-medium ${req.status === 'completed' ? 'text-foreground' : 'text-muted-foreground'}`}>{req.name}</span>
            {req.status === 'completed' ? (
              <CheckCircle2 className="size-5 text-primary" />
            ) : (
              <Circle className="size-5 text-border" />
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-center text-sm text-destructive">{error}</p>}

      <div className="pt-6 w-full max-w-sm mx-auto">
        <button
          onClick={onNext}
          className="flex items-center justify-center gap-2 w-full rounded-full bg-primary px-6 py-4 text-base font-medium text-primary-foreground transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          Continue
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  )
}
