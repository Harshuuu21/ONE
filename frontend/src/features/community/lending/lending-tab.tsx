'use client';

import { HandHeart, Heart, ShieldCheck, Users } from 'lucide-react';
import { chip, CHIP_ROW, SECONDARY_BUTTON } from '@/components/ui/controls';
import { formatCurrency } from '@/lib/utils/currency';
import { BackLoanModal } from '../components/BackLoanModal';
import { BorrowRequestModal } from '../components/BorrowRequestModal';
import type { CommunityState } from '../hooks/useCommunity';
import { useLending } from '../hooks/useLending';
import type { CommunityOverview } from '../types';
import { BorrowingChecks } from './borrowing-checks';
import { LendingPool } from './lending-pool';

const FILTERS = [
  { id: 'ALL', label: 'All requests' },
  { id: 'OPEN', label: 'Open' },
  { id: 'FUNDED', label: 'Funded' },
  { id: 'MINE', label: 'Mine' },
] as const;

export function LendingTab({
  lending,
  community,
}: {
  lending: NonNullable<CommunityOverview['lending']>;
  community: CommunityState;
}) {
  const { summary } = lending;
  const pool = useLending(lending.requests, community);
  const stats = [
    { label: 'Trust circle', value: summary.trustCircle, icon: Users },
    { label: 'Backing now', value: summary.activelyBacking, icon: HandHeart },
    { label: 'Total backed', value: formatCurrency(summary.totalBacked), icon: Heart },
    { label: 'On-time rate', value: summary.onTimeRate === null ? '—' : `${summary.onTimeRate}%`, icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-4">
            <Icon className="size-4 text-primary" />
            <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <BorrowingChecks />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className={CHIP_ROW}>
          {FILTERS.map((f) => (
            <button key={f.id} type="button" onClick={() => pool.setFilter(f.id)} className={chip(pool.filter === f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => pool.setIsBorrowOpen(true)} className={SECONDARY_BUTTON}>
          <HandHeart className="size-4" /> Ask to borrow
        </button>
      </div>

      <LendingPool
        requests={pool.requests}
        onBack={pool.setBackingTarget}
        onCancelRequest={pool.cancel}
        onAccept={pool.accept}
        onRepay={pool.repay}
        actionLoading={community.actionLoading}
      />

      <BackLoanModal
        request={pool.backingTarget}
        onClose={() => pool.setBackingTarget(null)}
        onConfirmBack={pool.back}
        submitting={Boolean(community.actionLoading?.startsWith('back_'))}
      />
      <BorrowRequestModal
        isOpen={pool.isBorrowOpen}
        onClose={() => pool.setIsBorrowOpen(false)}
        onSubmit={pool.createRequest}
      />
    </div>
  );
}
