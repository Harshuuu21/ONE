'use client'

import { useState } from 'react'
import { OneOrb } from '@/components/common/one-mark'
import { ArrowRight, ShieldCheck } from 'lucide-react'

const PROTECTIONS = [
  'ONE never asks for your bank password, card PIN or Account Aggregator PIN.',
  'Bank data is read only with your consent, and you can withdraw it in Settings at any time.',
  'PAN and Aadhaar numbers are masked before anything is stored.',
  'You can sign out every device or delete your account and its data yourself.',
]

export function WelcomeScreen({ onNext }: { onNext: () => void }) {
  const [showsProtections, setShowsProtections] = useState(false)
  return (
    <div className="flex flex-col items-center text-center space-y-8">
      <div className="flex justify-center mb-4">
        <OneOrb size={64} />
      </div>
      
      <div className="space-y-4">
        <h1 className="text-4xl md:text-5xl font-serif font-semibold tracking-tight">
          Welcome to ONE
        </h1>
        <p className="text-xl text-muted-foreground font-medium">
          Your AI-Powered Financial Assistant
        </p>
      </div>

      <div className="pt-8 flex flex-col gap-4 w-full max-w-sm">
        <button
          onClick={onNext}
          className="flex items-center justify-center gap-2 w-full rounded-full bg-primary px-6 py-4 text-base font-medium text-primary-foreground transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          Continue
          <ArrowRight className="size-4" />
        </button>
        
        <button
          onClick={() => setShowsProtections((shown) => !shown)}
          aria-expanded={showsProtections}
          className="flex items-center justify-center gap-2 w-full rounded-full border border-border bg-background px-6 py-4 text-sm font-medium text-muted-foreground transition-all hover:bg-secondary hover:text-foreground"
        >
          <ShieldCheck className="size-4" />
          Learn How We Protect Your Data
        </button>
        {showsProtections && (
          <ul className="list-disc space-y-2 pl-5 text-left text-sm text-muted-foreground">
            {PROTECTIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
