'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthContext } from '@/contexts/AuthProvider'
import { SettingsService } from '@/features/settings/services/settings.service'
import { IS_MOBILE_APP } from '@/lib/native'
import { AboutYouStep } from './about-you-step'
import { ReadyStep } from './ready-step'
import { TrackingStep } from './tracking-step'

const STEPS = IS_MOBILE_APP ? (['about', 'tracking', 'ready'] as const) : (['about', 'ready'] as const)

/** Asks for the least ONE can work with: a name, an age check, and on Android the permission to find payments. */
export function SetupFlow() {
  const router = useRouter()
  const { user, refreshUser } = useAuthContext()
  // Someone who left halfway has already given their name and accepted the terms
  const [index, setIndex] = useState(user?.termsAcceptedAt ? 1 : 0)
  const step = STEPS[index]
  const next = () => setIndex((i) => i + 1)

  const finish = async () => {
    await SettingsService.completeSetup()
    await refreshUser()
    router.replace('/dashboard')
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div role="progressbar" aria-label="Setup" aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={STEPS.length} className="flex gap-1.5">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-primary' : 'bg-border'}`} />
        ))}
      </div>
      <div className="flex flex-1 flex-col justify-center py-10">
        {step === 'about' && <AboutYouStep onNext={next} />}
        {step === 'tracking' && <TrackingStep onNext={next} />}
        {step === 'ready' && <ReadyStep onFinish={finish} />}
      </div>
    </div>
  )
}
