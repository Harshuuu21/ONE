'use client'

import { PRIMARY_BUTTON } from '@/components/ui/controls'
import { PhoneAccess, useTracking } from '@/features/tracking'

/** Android only. Says what will be read before the phone asks for permission. */
export function TrackingStep({ onNext }: { onNext: () => void }) {
  const tracking = useTracking()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium tracking-tight">Let ONE find your payments</h1>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          Your bank and payment apps already tell your phone about each payment. With your permission, ONE picks those up,
          also while the app is closed, so you never type them in.
        </p>
      </div>
      <PhoneAccess tracking={tracking} />
      <button
        type="button"
        onClick={onNext}
        className={
          tracking.isWorking
            ? `${PRIMARY_BUTTON} w-full`
            : 'min-h-11 w-full text-sm font-medium text-muted-foreground hover:text-foreground'
        }
      >
        {tracking.isWorking ? 'Continue' : 'Not now'}
      </button>
    </div>
  )
}
