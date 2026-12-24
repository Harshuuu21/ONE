'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { OneOrb } from '@/components/common/one-mark'

/** The Android app starts here. Signed-out people are sent on to the login page from the dashboard. */
export function AppEntry() {
  const router = useRouter()
  useEffect(() => router.replace('/dashboard'), [router])
  return (
    <div className="flex min-h-[100dvh] items-center justify-center">
      <OneOrb size={56} thinking />
    </div>
  )
}
