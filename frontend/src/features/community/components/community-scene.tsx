'use client';

import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { SECONDARY_BUTTON } from '@/components/ui/controls';
import { useAuth } from '@/hooks/useAuth';
import { useCommunity } from '../hooks/useCommunity';
import { LendingTab } from '../lending/lending-tab';
import type { CommunityTab } from '../types';
import { CircleRoom } from './CircleRoom';
import { CirclesSection } from './CirclesSection';
import { CommunityProfileSheet } from './CommunityProfileSheet';
import { CreateCircleModal } from './CreateCircleModal';
import { CreatePostModal } from './CreatePostModal';
import { FeedSection } from './FeedSection';
import { LeaderboardSection } from './LeaderboardSection';
import { ModerationQueue } from './ModerationQueue';
import { PostDetailModal } from './PostDetailModal';
import { RulesSheet } from './RulesSheet';
import { SafetySheet } from './SafetySheet';

export function CommunityScene() {
  const { user } = useAuth();
  const community = useCommunity();
  const [activeTab, setActiveTab] = useState<CommunityTab>('circles');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { overview, loading, error, actionError } = community;

  const tabs: { id: CommunityTab; label: string }[] = [
    { id: 'circles', label: 'Circles' },
    { id: 'feed', label: 'Feed' },
    { id: 'leaderboard', label: 'Helpers' },
    ...(overview?.lending ? [{ id: 'lending' as const, label: 'Lending' }] : []),
    ...(user?.role === 'ADMIN' ? [{ id: 'moderation' as const, label: 'Reports' }] : []),
  ];

  return (
    <div>
      <SceneHeader
        title="Circles"
        subtitle="Talk money with people who are in the same place as you."
        action={
          <button type="button" onClick={() => setIsProfileOpen(true)} className={SECONDARY_BUTTON}>
            <UserRound className="size-4" /> <span className="hidden sm:inline">Profile and rules</span>
            <span className="sm:hidden">Profile</span>
          </button>
        }
      />

      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-11 shrink-0 border-b-2 px-4 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
          <button type="button" onClick={community.reload} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {!overview && loading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl border border-border bg-card" />
          ))}
        </div>
      )}
      {overview && activeTab === 'circles' && <CirclesSection circles={overview.circles} community={community} />}
      {overview && activeTab === 'feed' && <FeedSection posts={overview.posts} community={community} />}
      {overview && activeTab === 'leaderboard' && <LeaderboardSection data={overview.leaderboard} />}
      {overview?.lending && activeTab === 'lending' && <LendingTab lending={overview.lending} community={community} />}
      {activeTab === 'moderation' && <ModerationQueue />}

      <CircleRoom community={community} />
      <CreateCircleModal community={community} />
      <PostDetailModal community={community} />
      <CreatePostModal community={community} />
      <SafetySheet community={community} />
      <RulesSheet community={community} />
      <CommunityProfileSheet isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />

      {actionError && (
        <div
          role="alert"
          className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top))] z-[60] mx-auto flex max-w-md items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive shadow-2xl"
        >
          {actionError}
          <button type="button" onClick={community.clearActionError} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
