'use client';

import { useState } from 'react';
import { chip } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { useResource } from '@/hooks/useResource';
import { currency } from '@/lib/utils/currency';
import { SpendingApi } from '../services/spendingApi';
import type { PeriodFilter } from '../types/spending.types';

const PERIODS: { id: PeriodFilter; label: string }[] = [
  { id: 'THIS_WEEK', label: 'This week' },
  { id: 'THIS_MONTH', label: 'This month' },
  { id: 'LAST_MONTH', label: 'Last month' },
  { id: 'LAST_3_MONTHS', label: '3 months' },
  { id: 'THIS_YEAR', label: 'This year' },
];

/** Where the money went, biggest category first. `limit` keeps the short version on Home. */
export function SpendingBars({ limit, canChoosePeriod = false }: { limit?: number; canChoosePeriod?: boolean }) {
  const [period, setPeriod] = useState<PeriodFilter>('THIS_MONTH');
  const { data, error } = useResource(`spending/${period}`, () => SpendingApi.getDistribution(period));

  const shown = [...(data?.categories ?? [])]
    .filter((c) => c.netSpend > 0)
    .sort((a, b) => b.netSpend - a.netSpend)
    .slice(0, limit);

  return (
    <div className="rounded-3xl border border-border bg-card p-5">
      {canChoosePeriod && (
        <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)} className={chip(period === p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      <FormError message={error} />
      {!data && !error && <div className="h-40 animate-pulse rounded-2xl bg-secondary" />}
      {data && shown.length === 0 && (
        <p className="py-2 text-center text-sm text-muted-foreground">Nothing spent in this time.</p>
      )}
      <ul className="space-y-4">
        {shown.map((c) => (
          <li key={c.categoryId}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="truncate font-medium">{c.displayName}</span>
              <span className="shrink-0 tabular-nums">
                {currency(Math.round(c.netSpend))}
                <span className="ml-2 inline-block w-9 text-right text-xs text-muted-foreground">{Math.round(c.percentage)}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(c.netSpend / shown[0].netSpend) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
