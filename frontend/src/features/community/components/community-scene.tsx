'use client';

import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  HandHeart,
  Heart,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils/currency';
import { SceneHeader } from '@/components/common/scene-header';
import { useCommunity } from '../hooks/useCommunity';
import { FeedSection } from './FeedSection';
import { PostDetailModal } from './PostDetailModal';
import { CreatePostModal } from './CreatePostModal';
import { LendingPool } from '../lending/lending-pool';
import { BackLoanModal } from './BackLoanModal';
import { BorrowRequestModal } from './BorrowRequestModal';
import { CirclesSection } from './CirclesSection';
import { CircleDetailModal } from './CircleDetailModal';
import { CreateCircleModal } from './CreateCircleModal';
import { GroupsSection } from './GroupsSection';
import { GroupDetailModal } from './GroupDetailModal';
import { CreateGroupModal } from './CreateGroupModal';
import { LeaderboardSection } from './LeaderboardSection';
import type { CommunityTab } from '../types';

export function CommunityScene() {
  const {
    activeTab,
    setActiveTab,
    overview,
    loading,
    actionLoading,
    error,
    actionError,
    clearActionError,
    reload,

    // Feed
    topicFilter,
    setTopicFilter,
    searchQuery,
    setSearchQuery,
    filteredPosts,
    selectedPost,
    setSelectedPost,
    isCreatePostOpen,
    setIsCreatePostOpen,
    handleCreatePost,
    handleToggleHelpful,
    handleAddReply,
    handleDeletePost,

    // Lending
    lendingFilter,
    setLendingFilter,
    filteredLendingRequests,
    lendingSummary,
    backingTarget,
    setBackingTarget,
    isBorrowModalOpen,
    setIsBorrowModalOpen,
    handleCreateBorrowRequest,
    handleBackRequest,
    handleCancelBorrowRequest,
    handleAcceptAgreement,
    handleRepay,

    // Groups
    groups,
    filteredGroups,
    groupTopicFilter,
    setGroupTopicFilter,
    groupSearchQuery,
    setGroupSearchQuery,
    selectedGroup,
    setSelectedGroup,
    isCreateGroupOpen,
    setIsCreateGroupOpen,
    handleCreateGroup,
    handleToggleJoinGroup,
    handleCreateGroupThread,
    handleToggleGroupThreadHelpful,
    handleAddGroupThreadReply,
    handleDeleteGroupThread,

    // Circles
    circles,
    selectedCircle,
    setSelectedCircle,
    isCreateCircleOpen,
    setIsCreateCircleOpen,
    handleCreateCircle,
    handleToggleJoinCircle,
    handleContributeToCircle,

    // Leaderboard
    leaderboard,
  } = useCommunity();

  const TABS: Array<{ id: CommunityTab; label: string; count?: number }> = [
    { id: 'feed', label: 'Feed', count: overview?.posts.length },
    { id: 'groups', label: 'Groups', count: groups.length },
    { id: 'lending', label: 'Lending', count: overview?.lendingRequests.length },
    { id: 'circles', label: 'Circles', count: circles.length },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];

  return (
    <div className="pb-32">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <SceneHeader
          eyebrow="Community"
          title="Money is emotional. People learn from people."
          subtitle="Real stories, shared savings circles, and peer lending."
        />
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-border bg-card px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-4 mb-6 flex gap-2 overflow-x-auto border-b border-border pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`relative flex shrink-0 items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === t.id
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>{t.label}</span>
            {typeof t.count === 'number' && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-mono text-secondary-foreground">
                {t.count}
              </span>
            )}
            {activeTab === t.id && (
              <motion.div
                layoutId="community-tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
              />
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5 flex items-center justify-between rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>{error}</span>
          <button type="button" onClick={reload} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {!overview || !lendingSummary || !leaderboard ? (
        loading && (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 rounded-3xl border border-border bg-card/70 animate-pulse"
            />
          ))}
        </div>
        )
      ) : (
        <AnimatePresence mode="wait">
          {activeTab === 'feed' && (
            <motion.div
              key="feed"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <FeedSection
                posts={filteredPosts}
                topicFilter={topicFilter}
                onTopicChange={setTopicFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectPost={setSelectedPost}
                onToggleHelpful={handleToggleHelpful}
                onDeletePost={handleDeletePost}
                onOpenCreate={() => setIsCreatePostOpen(true)}
              />
            </motion.div>
          )}

          {activeTab === 'groups' && (
            <motion.div
              key="groups"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <GroupsSection
                groups={filteredGroups}
                topicFilter={groupTopicFilter}
                onTopicChange={setGroupTopicFilter}
                searchQuery={groupSearchQuery}
                onSearchChange={setGroupSearchQuery}
                onSelectGroup={setSelectedGroup}
                onToggleJoin={handleToggleJoinGroup}
                onOpenCreate={() => setIsCreateGroupOpen(true)}
                actionLoading={actionLoading}
              />
            </motion.div>
          )}

          {activeTab === 'lending' && (
            <motion.div
              key="lending"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Your standing */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Trust circle', value: lendingSummary.trustCircle, icon: Users },
                  { label: 'Backing now', value: lendingSummary.activelyBacking, icon: HandHeart },
                  {
                    label: 'Total backed',
                    value: formatCurrency(lendingSummary.totalBacked),
                    icon: Heart,
                  },
                  {
                    label: 'On-time rate',
                    value: lendingSummary.onTimeRate === null ? '—' : `${lendingSummary.onTimeRate}%`,
                    icon: ShieldCheck,
                  },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className="rounded-2xl border border-border bg-card p-4">
                      <Icon className="size-4 text-primary" />
                      <p className="mt-2 font-mono text-xl font-semibold tabular-nums tracking-tight">
                        {s.value}
                      </p>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Filter bar + Request CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'ALL', label: 'All Requests' },
                      { id: 'OPEN', label: 'Open' },
                      { id: 'FUNDED', label: 'Funded' },
                      { id: 'MINE', label: 'My Requests' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLendingFilter(f.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        lendingFilter === f.id
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsBorrowModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-dashed border-primary/50 bg-primary/5 px-5 py-2 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/10"
                >
                  <HandHeart className="size-4" />
                  <span>Request Community Lending</span>
                </button>
              </div>

              <LendingPool
                requests={filteredLendingRequests}
                onBack={(req) => setBackingTarget(req)}
                onCancelRequest={handleCancelBorrowRequest}
                onAccept={handleAcceptAgreement}
                onRepay={handleRepay}
                actionLoading={actionLoading}
              />
            </motion.div>
          )}

          {activeTab === 'circles' && (
            <motion.div
              key="circles"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <CirclesSection
                circles={circles}
                onSelectCircle={setSelectedCircle}
                onToggleJoin={handleToggleJoinCircle}
                onOpenCreate={() => setIsCreateCircleOpen(true)}
                actionLoading={actionLoading}
              />
            </motion.div>
          )}

          {activeTab === 'leaderboard' && (
            <motion.div
              key="leaderboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <LeaderboardSection data={leaderboard} />
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {actionError && (
        <div
          role="alert"
          className="fixed inset-x-4 top-4 z-[60] mx-auto flex max-w-md items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive shadow-2xl"
        >
          <span>{actionError}</span>
          <button type="button" onClick={clearActionError} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Modals */}
      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onToggleHelpful={handleToggleHelpful}
        onAddReply={handleAddReply}
        onDeletePost={handleDeletePost}
        actionLoading={actionLoading}
      />

      <CreatePostModal
        isOpen={isCreatePostOpen}
        onClose={() => setIsCreatePostOpen(false)}
        onSubmit={handleCreatePost}
        submitting={actionLoading === 'create_post'}
      />

      <BackLoanModal
        request={backingTarget}
        onClose={() => setBackingTarget(null)}
        onConfirmBack={handleBackRequest}
        submitting={Boolean(actionLoading?.startsWith('back_'))}
      />

      <BorrowRequestModal
        isOpen={isBorrowModalOpen}
        onClose={() => setIsBorrowModalOpen(false)}
        onSubmit={handleCreateBorrowRequest}
      />

      <CircleDetailModal
        circle={selectedCircle}
        onClose={() => setSelectedCircle(null)}
        onContribute={handleContributeToCircle}
        onToggleJoin={handleToggleJoinCircle}
        actionLoading={actionLoading}
      />

      <CreateCircleModal
        isOpen={isCreateCircleOpen}
        onClose={() => setIsCreateCircleOpen(false)}
        onSubmit={handleCreateCircle}
        submitting={actionLoading === 'create_circle'}
      />

      <GroupDetailModal
        group={selectedGroup}
        onClose={() => setSelectedGroup(null)}
        onToggleJoin={handleToggleJoinGroup}
        onCreateThread={handleCreateGroupThread}
        onToggleThreadHelpful={handleToggleGroupThreadHelpful}
        onAddThreadReply={handleAddGroupThreadReply}
        onDeleteThread={handleDeleteGroupThread}
        actionLoading={actionLoading}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onSubmit={handleCreateGroup}
        submitting={actionLoading === 'create_group'}
      />
    </div>
  );
}
export default CommunityScene;
