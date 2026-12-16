'use client'

import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

/**
 * The living presence of ONE's intelligence.
 * A calm, breathing orb — not a chatbot bubble, but a sense of being understood.
 */
export function OneOrb({
  size = 40,
  className,
  thinking = false,
}: {
  size?: number
  className?: string
  thinking?: boolean
}) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <motion.span
        className="absolute rounded-full shadow-sm"
        style={{
          inset: size * 0.1,
          background:
            'radial-gradient(circle at 40% 35%, var(--gold), var(--primary) 70%)',
        }}
        animate={thinking ? { scale: [1, 1.06, 1] } : undefined}
        transition={thinking ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
      />
    </span>
  )
}

export function OneWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <OneOrb size={22} />
      <span className="font-serif text-xl font-semibold tracking-tight">ONE</span>
    </span>
  )
}
