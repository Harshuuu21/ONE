'use client';

import { motion } from 'motion/react';
import { Users, Plus, ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/currency';
import type { SavingsCircle } from '../types';

interface CirclesSectionProps {
  circles: SavingsCircle[];
  onSelectCircle: (circle: SavingsCircle) => void;
  onToggleJoin: (circleId: string) => void;
  onOpenCreate: () => void;
  actionLoading: string | null;
}

export function CirclesSection({
  circles,
  onSelectCircle,
  onToggleJoin,
  onOpenCreate,
  actionLoading,
}: CirclesSectionProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">Collaborative Savings Circles</p>
          <p className="text-xs text-muted-foreground">
            Join peer groups with shared financial milestones or start your own circle.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 shrink-0"
        >
          <Plus className="size-4" />
          <span>New Circle</span>
        </button>
      </div>

      {circles.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center">
          <Users className="mx-auto size-8 text-muted-foreground mb-2" />
          <p className="font-serif text-lg font-medium">No savings circles yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a circle to pool savings toward a shared milestone.
          </p>
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-4 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground"
          >
            Create Circle
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {circles.map((c, i) => {
            const pct = Math.min(100, Math.round(c.progress || 0));
            const isToggling = actionLoading === `join_${c.id}`;

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.06, 0.25), duration: 0.35 }}
                onClick={() => onSelectCircle(c)}
                className="group flex cursor-pointer flex-col justify-between rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                      {c.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="size-3.5" />
                      <span>{c.memberCount} members</span>
                    </span>
                  </div>

                  <h3 className="mt-3 font-serif text-xl font-medium text-foreground">{c.name}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {c.description}
                  </p>

                  <div className="mt-4 rounded-2xl border border-border/60 bg-background/50 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Shared Milestone
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-foreground truncate">
                      {c.sharedGoal}
                    </p>
                    <div className="mt-2.5 flex items-baseline justify-between text-xs">
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {formatCurrency(c.totalContributions)}
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        of {formatCurrency(c.targetAmount)} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-border/70">
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleJoin(c.id);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      c.isJoined
                        ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border border-border bg-background text-foreground hover:bg-secondary'
                    }`}
                  >
                    {c.isJoined && <CheckCircle2 className="size-3.5" />}
                    <span>{c.isJoined ? 'Joined' : 'Join Circle'}</span>
                  </button>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    <span>Contribute</span>
                    <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
