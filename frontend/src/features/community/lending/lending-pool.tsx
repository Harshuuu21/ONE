'use client';

import { motion } from 'motion/react';
import { HandHeart, ShieldCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/currency';
import { MemberAvatar } from '../components/MemberAvatar';
import type { LendingRequestItem, LendingStage } from '../types';

const REPAYABLE: LendingStage[] = ['ACTIVE', 'REPAYMENT', 'DEFAULTED'];
const FUNDED_LABELS: Partial<Record<LendingStage, string>> = {
  ACTIVE: 'Funded and being repaid',
  REPAYMENT: 'Funded and being repaid',
  COMPLETED: 'Repaid in full',
  DISPUTED: 'Under review',
  DEFAULTED: 'Repayment overdue',
};
const ACTION =
  'w-full rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50';

export function LendingPool({
  requests,
  onBack,
  onCancelRequest,
  onAccept,
  onRepay,
  actionLoading,
}: {
  requests: LendingRequestItem[];
  onBack: (req: LendingRequestItem) => void;
  onCancelRequest: (requestId: string) => void;
  onAccept: (requestId: string) => void;
  onRepay: (requestId: string, installment: number) => void;
  actionLoading: string | null;
}) {
  if (requests.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center">
        <p className="font-serif text-lg font-medium text-foreground">No lending requests found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Switch filters or post a community support request below.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {requests.map((r, i) => {
        const pct = r.amount > 0 ? Math.min(100, Math.round((r.funded / r.amount) * 100)) : 0;
        const isFunded = r.status === 'FUNDED' || pct >= 100;
        const remaining = Math.max(0, r.amount - r.funded);

        return (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.06, 0.25), duration: 0.35 }}
            className="rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary/30"
          >
            <div className="flex items-start gap-4">
              <MemberAvatar name={r.name} src={r.avatar} size={52} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">{r.name}</p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs text-accent-foreground">
                      <ShieldCheck className="size-3" />
                      {r.reputationTitle} · {r.reputation}
                    </span>
                    {r.isOwnRequest && (
                      <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        Your Request
                      </span>
                    )}
                    {r.myContribution && r.myContribution > 0 ? (
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        You backed {formatCurrency(r.myContribution)}
                      </span>
                    ) : null}
                  </div>

                  {r.isOwnRequest && !isFunded && (
                    <button
                      type="button"
                      onClick={() => onCancelRequest(r.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                      title="Withdraw lending request"
                    >
                      <Trash2 className="size-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>

                <p className="mt-1 text-sm font-semibold text-primary">{r.reason}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                  {r.story}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex flex-wrap items-end justify-between gap-2 text-sm">
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatCurrency(r.funded)}{' '}
                  <span className="font-sans font-normal text-muted-foreground">
                    of {formatCurrency(r.amount)} ({pct}%)
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.backers} {r.backers === 1 ? 'backer' : 'backers'} · {r.termMonths} mo at {r.interestRate}%
                  {remaining > 0 ? ` · ${formatCurrency(remaining)} left` : ''}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className={`h-full rounded-full ${isFunded ? 'bg-emerald-500' : 'bg-primary'}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                />
              </div>
            </div>

            <div className="mt-4">
              {r.isOwnRequest && r.stage === 'AGREEMENT_PENDING' && r.agreement ? (
                <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                  <p className="text-sm">
                    Fully funded. Repay {formatCurrency(r.agreement.emi)} a month for {r.termMonths} months,{' '}
                    {formatCurrency(r.agreement.totalRepayable)} in total.
                  </p>
                  <button
                    type="button"
                    onClick={() => onAccept(r.id)}
                    disabled={actionLoading === `accept_${r.id}`}
                    className={ACTION}
                  >
                    Accept agreement
                  </button>
                </div>
              ) : r.isOwnRequest && r.nextInstallment && REPAYABLE.includes(r.stage) ? (
                <div className="space-y-3 rounded-2xl border border-border bg-background/50 p-4">
                  <p className="text-sm text-muted-foreground">
                    Instalment {r.nextInstallment.number} of {r.termMonths} is due{' '}
                    {new Date(r.nextInstallment.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
                  </p>
                  <button
                    type="button"
                    onClick={() => onRepay(r.id, r.nextInstallment!.number)}
                    disabled={actionLoading === `repay_${r.id}`}
                    className={ACTION}
                  >
                    Repay {formatCurrency(r.nextInstallment.amount)}
                  </button>
                </div>
              ) : isFunded ? (
                <div className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-4" />
                  <span>{FUNDED_LABELS[r.stage] ?? 'Fully Funded'}</span>
                </div>
              ) : r.isOwnRequest ? (
                <p className="text-center text-sm text-muted-foreground">Waiting for members to back this request.</p>
              ) : (
                <button
                  type="button"
                  onClick={() => onBack(r)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.01] active:scale-95"
                >
                  <HandHeart className="size-4" />
                  <span>Back {r.name.split(' ')[0]}</span>
                </button>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
