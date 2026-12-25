'use client';

import { useState } from 'react';
import {
  Baby,
  Briefcase,
  Check,
  GraduationCap,
  HandCoins,
  House,
  PiggyBank,
  Plane,
  Plus,
  Search,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { chip, CHIP_ROW, FIELD, PRIMARY_BUTTON } from '@/components/ui/controls';
import { timeAgo } from '@/lib/utils/date';
import type { CommunityState } from '../hooks/useCommunity';
import { CIRCLE_TOPICS, type Circle, type CircleFilter, type CircleTopic } from '../types';

const ICONS: Record<CircleTopic, LucideIcon> = {
  'Everyday saving': PiggyBank,
  'First salary': Wallet,
  'Clearing debt': HandCoins,
  Home: House,
  'Budget travel': Plane,
  Students: GraduationCap,
  Freelancers: Briefcase,
  Family: Baby,
};
const FILTERS: CircleFilter[] = ['All', 'Joined', ...CIRCLE_TOPICS];

export function CirclesSection({ circles, community }: { circles: Circle[]; community: CommunityState }) {
  const [filter, setFilter] = useState<CircleFilter>('All');
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const shown = circles.filter(
    (c) =>
      (filter === 'All' || (filter === 'Joined' ? c.isJoined : c.topic === filter)) &&
      (!query || `${c.name} ${c.topic} ${c.description}`.toLowerCase().includes(query))
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a circle"
            aria-label="Find a circle"
            className={`${FIELD} rounded-full bg-card pl-11`}
          />
        </div>
        <button type="button" onClick={community.openCreateCircle} className={PRIMARY_BUTTON}>
          <Plus className="size-4" /> <span>New</span>
        </button>
      </div>

      <div className={CHIP_ROW}>
        {FILTERS.map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={chip(filter === f)}>
            {f}
          </button>
        ))}
      </div>

      {shown.length === 0 && (
        <div className="rounded-3xl border border-dashed border-border p-8 text-center">
          <p className="font-medium">{filter === 'Joined' ? 'You have not joined a circle yet' : 'No circle here yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">Try another topic, or start the first one.</p>
        </div>
      )}

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shown.map((circle) => {
          const Icon = ICONS[circle.topic] ?? PiggyBank;
          const latest = circle.threads[0];
          return (
            <li key={circle.id} className="relative flex flex-col rounded-3xl border border-border bg-card p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => community.selectCircle(circle.id)}
                    className="text-left font-medium leading-snug after:absolute after:inset-0 after:rounded-3xl"
                  >
                    {circle.name}
                  </button>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {circle.topic !== circle.name && `${circle.topic} · `}
                    {circle.memberCount} {circle.memberCount === 1 ? 'member' : 'members'}
                    {circle.isDemo &&' · Demo'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={community.actionLoading === `join_${circle.id}`}
                  onClick={() => community.toggleJoin(circle.id)}
                  aria-label={`${circle.isJoined ? 'Leave' : 'Join'} ${circle.name}`}
                  className={`relative z-10 ${chip(!circle.isJoined)}`}
                >
                  {circle.isJoined && <Check className="size-3.5" />}
                  {circle.isJoined ? 'Joined' : 'Join'}
                </button>
              </div>
              <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{circle.description}</p>
              {latest && (
                <p className="mt-auto truncate pt-3 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{latest.title}</span> · {timeAgo(latest.createdAt)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
