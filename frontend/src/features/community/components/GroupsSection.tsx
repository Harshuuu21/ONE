'use client';

import { motion } from 'motion/react';
import {
  Search,
  Plus,
  Users,
  MessageSquare,
  ShoppingBag,
  Hotel,
  TrendingUp,
  Plane,
  Laptop,
  Home,
  Coffee,
  CheckCircle2,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import type { GroupFilterTopic, GroupTopic, InterestGroup } from '../types';

const GROUP_TOPICS: GroupFilterTopic[] = [
  'All',
  'Joined',
  'Shopping',
  'Hoteling',
  'Stocks',
  'Travel',
  'Tech',
  'Housing',
  'Lifestyle',
];

const TOPIC_ICONS: Record<GroupTopic, LucideIcon> = {
  Shopping: ShoppingBag,
  Hoteling: Hotel,
  Stocks: TrendingUp,
  Travel: Plane,
  Tech: Laptop,
  Housing: Home,
  Lifestyle: Coffee,
};

interface GroupsSectionProps {
  groups: InterestGroup[];
  topicFilter: GroupFilterTopic;
  onTopicChange: (topic: GroupFilterTopic) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSelectGroup: (group: InterestGroup) => void;
  onToggleJoin: (groupId: string) => void;
  onOpenCreate: () => void;
  actionLoading: string | null;
}

export function GroupsSection({
  groups,
  topicFilter,
  onTopicChange,
  searchQuery,
  onSearchChange,
  onSelectGroup,
  onToggleJoin,
  onOpenCreate,
  actionLoading,
}: GroupsSectionProps) {
  return (
    <div className="space-y-5">
      {/* Search & Create Group */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search groups by topic, e.g. shopping, hoteling, stocks..."
            className="w-full rounded-full border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-95 shrink-0"
        >
          <Plus className="size-4" />
          <span>New Group</span>
        </button>
      </div>

      {/* Topic Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {GROUP_TOPICS.map((t) => {
          const isSelected = topicFilter === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onTopicChange(t)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Groups Grid */}
      {groups.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center">
          <Users className="mx-auto size-8 text-muted-foreground mb-2" />
          <p className="font-serif text-lg font-medium text-foreground">
            No interest groups found
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing your search or start a dedicated group for {topicFilter === 'All' ? 'your topic' : topicFilter}.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {(topicFilter !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  onTopicChange('All');
                  onSearchChange('');
                }}
                className="rounded-full border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
              >
                Show all groups
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCreate}
              className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
            >
              Create Group
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g, i) => {
            const Icon = TOPIC_ICONS[g.topic] || Users;
            const latestThread = g.threads?.[0];
            const isJoining = actionLoading === `join_group_${g.id}`;

            return (
              <motion.div
                key={g.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.05, 0.25), duration: 0.35 }}
                onClick={() => onSelectGroup(g)}
                className="group flex cursor-pointer flex-col justify-between rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                      <Icon className="size-3.5 text-primary" />
                      <span>{g.topic}</span>
                    </span>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        <span>{g.memberCount}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="size-3.5" />
                        <span>{g.threads?.length || 0}</span>
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3.5 font-serif text-xl font-medium text-foreground">
                    {g.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                    {g.description}
                  </p>

                  {latestThread ? (
                    <div className="mt-4 rounded-2xl border border-border/60 bg-background/60 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Latest Discussion
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-foreground line-clamp-1">
                        {latestThread.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        by {latestThread.author} · {latestThread.replies}{' '}
                        {latestThread.replies === 1 ? 'reply' : 'replies'}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-border/60 bg-background/30 p-3 text-xs text-muted-foreground">
                      No discussions yet — open to start the conversation.
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-border/70">
                  <button
                    type="button"
                    disabled={isJoining}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleJoin(g.id);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      g.isJoined
                        ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border border-border bg-background text-foreground hover:bg-secondary'
                    }`}
                  >
                    {g.isJoined && <CheckCircle2 className="size-3.5" />}
                    <span>{g.isJoined ? 'Joined' : 'Join Group'}</span>
                  </button>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    <span>Open Discussions</span>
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
