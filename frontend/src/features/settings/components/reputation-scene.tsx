'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Check, Lock } from 'lucide-react'
import { useAuthContext } from '@/contexts/AuthProvider'
import { useResource } from '@/hooks/useResource'
import { SettingsService } from '../services/settings.service'
import { ProgressRing } from '@/components/common/progress-ring'
import { SceneHeader } from '@/components/common/scene-header'

type Tab = 'reputation' | 'achievements' | 'history'

export function ReputationScene() {
  const [activeTab, setActiveTab] = useState<Tab>('reputation')
  const { user } = useAuthContext()
  const { data: reputation, loading, error } = useResource('reputation', SettingsService.getReputation)
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Member'

  if (!reputation) {
    return <p className="text-sm text-muted-foreground">{loading ? 'Loading your reputation...' : error}</p>
  }

  return (
    <div className="pb-20">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex size-16 items-center justify-center rounded-full bg-secondary text-xl font-medium text-secondary-foreground">
          {name.charAt(0)}
        </div>
        <div>
          <h2 className="font-serif text-3xl font-medium">{name}</h2>
          <p className="text-sm text-muted-foreground">{reputation.title}</p>
        </div>
      </div>

      <div className="mt-4 mb-6 flex gap-2 border-b border-border pb-px overflow-x-auto">
        {(['reputation', 'achievements', 'history'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === t ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="capitalize">{t}</span>
            {activeTab === t && (
              <motion.div
                layoutId="profile-tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
              />
            )}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'reputation' && (
          <motion.div
            key="reputation"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <SceneHeader
              eyebrow="Financial reputation"
              title="An identity you're proud of."
              subtitle="Not a credit score. A living reflection of how consistently, reliably, and generously you handle money."
            />

            {/* hero score */}
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-8 text-center mb-6">
              <div className="relative mx-auto w-fit">
                <ProgressRing value={reputation.score / reputation.max} size={180} stroke={10} tone="gold">
                  <div>
                    <motion.p
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4, duration: 0.6 }}
                      className="font-serif text-5xl font-medium tracking-tight"
                    >
                      {reputation.score}
                    </motion.p>
                    <p className="text-xs text-muted-foreground">of {reputation.max}</p>
                  </div>
                </ProgressRing>
              </div>
              <p className="mt-5 font-serif text-2xl font-medium">{reputation.title}</p>
              <p className="mt-1 text-sm text-primary">Top {reputation.percentile}% of members</p>
            </div>

            {/* facets */}
            <div className="grid gap-3 sm:grid-cols-2">
              {reputation.facets.map((f, i) => (
                <motion.div
                  key={f.label}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08, duration: 0.5 }}
                  className="rounded-2xl border border-border bg-card p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{f.label}</p>
                    <p className="font-serif text-lg font-medium text-primary">{f.value}</p>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      className="h-full rounded-full bg-primary"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${f.value}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                    />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{f.note}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'achievements' && (
          <motion.div
            key="achievements"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <p className="mb-4 text-sm font-medium text-muted-foreground">Milestones unlocked</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {reputation.milestones.map((m, i) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-center ${
                    m.unlocked ? 'border-primary/30 bg-accent' : 'border-dashed border-border bg-card/40'
                  }`}
                >
                  <span
                    className={`flex size-9 items-center justify-center rounded-full ${
                      m.unlocked ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {m.unlocked ? <Check className="size-4" /> : <Lock className="size-4" />}
                  </span>
                  <p className="text-sm font-medium leading-tight text-balance">{m.title}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            <h3 className="font-serif text-xl font-medium">What changed your score</h3>
            {reputation.history.length === 0 ? (
              <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
                Nothing yet. Finishing goals, helping members and repaying on time will show up here.
              </p>
            ) : (
              <div className="divide-y divide-border/50 rounded-2xl border border-border bg-card px-5">
                {reputation.history.map((event) => (
                  <div key={event.id} className="flex items-center gap-4 py-4">
                    <span
                      className={`w-12 shrink-0 font-serif text-lg font-medium ${
                        event.points < 0 ? 'text-destructive' : 'text-primary'
                      }`}
                    >
                      {event.points > 0 ? '+' : ''}
                      {event.points}
                    </span>
                    <div>
                      <p className="font-medium">{event.reason}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="capitalize">{event.dimension}</span> · score {event.scoreAfter} ·{' '}
                        {new Date(event.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
