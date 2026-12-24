'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { chip, CHIP_ROW, FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { CashCard, useCashSheet } from '@/features/cash';
import { TransactionCategoryEditor } from '@/features/spending/components/TransactionCategoryEditor';
import { TrackingBanner } from '@/features/tracking';
import { useResource } from '@/hooks/useResource';
import { dayLabel } from '@/lib/utils/date';
import { ActivityService } from '../services/activity.service';
import type { ActivityFilter, Transaction } from '../types';
import { TransactionRow } from './TransactionRow';
import { TransactionSheet } from './TransactionSheet';

const FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'EXPENSE', label: 'Spent' },
  { id: 'INCOME', label: 'Received' },
  { id: 'CASH', label: 'Cash' },
  { id: 'TRANSFER', label: 'Moved' },
];
const TYPING_PAUSE_MS = 250;
/** The most the server returns at once. */
const MAX_ROWS = 200;

export function ActivityScene() {
  const cash = useCashSheet();
  const [filter, setFilter] = useState<ActivityFilter>('ALL');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(ActivityService.PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, loading, error, reload } = useResource(`activity/${filter}/${search}/${limit}`, () =>
    ActivityService.list(filter, search, limit)
  );

  const days = useMemo(() => {
    const groups: { label: string; rows: Transaction[] }[] = [];
    for (const row of data ?? []) {
      const label = dayLabel(row.date);
      if (groups.at(-1)?.label !== label) groups.push({ label, rows: [] });
      groups.at(-1)!.rows.push(row);
    }
    return groups;
  }, [data]);

  return (
    <div>
      <SceneHeader
        title="Activity"
        subtitle="Online payments appear by themselves. Add only what you paid in cash."
        action={
          <button type="button" onClick={cash.open} className={`${PRIMARY_BUTTON} hidden lg:inline-flex`}>
            <Plus className="size-4" /> Cash
          </button>
        }
      />

      <TrackingBanner />

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search shops and notes"
          aria-label="Search payments"
          maxLength={100}
          className={`${FIELD} rounded-full bg-card pl-11`}
        />
      </div>
      <div className={`mt-3 ${CHIP_ROW}`}>
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={chip(filter === f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      {filter === 'CASH' && (
        <div className="mt-4">
          <CashCard />
        </div>
      )}

      {error && (
        <p className="mt-4 text-sm text-destructive">
          {error}{' '}
          <button type="button" onClick={() => reload()} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}
      {!data && loading && <div className="mt-4 h-64 animate-pulse rounded-3xl border border-border bg-card" />}
      {data?.length === 0 && (
        <p className="mt-4 rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {search || filter !== 'ALL' ? 'Nothing matches.' : 'No payments yet. They will appear here as you spend.'}
        </p>
      )}

      {days.map((day) => (
        <section key={day.label} className="mt-5">
          <h2 className="mb-2 px-1 text-sm font-medium text-muted-foreground">{day.label}</h2>
          <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {day.rows.map((row) => (
              <TransactionRow key={row.id} transaction={row} onOpen={(t) => setOpenId(t.id)} />
            ))}
          </div>
        </section>
      ))}

      {data?.length === limit && limit < MAX_ROWS && (
        <button type="button" onClick={() => setLimit(MAX_ROWS)} className={`${SECONDARY_BUTTON} mt-5 w-full`}>
          Show older payments
        </button>
      )}

      <TransactionSheet
        transaction={data?.find((t) => t.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onEditCategory={(t) => {
          setOpenId(null);
          setEditing(t);
        }}
      />
      <TransactionCategoryEditor transaction={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
