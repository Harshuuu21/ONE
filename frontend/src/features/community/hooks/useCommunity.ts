'use client';

import { useMemo, useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { CommunityService, LendingService } from '../services/community.service';
import type {
  CommunityPost,
  CommunityTab,
  CommunityTopic,
  CreateBorrowRequestPayload,
  CreateCirclePayload,
  CreateGroupPayload,
  CreateGroupThreadPayload,
  CreatePostPayload,
  GroupFilterTopic,
  InterestGroup,
  LendingRequestItem,
  SavingsCircle,
} from '../types';

export function useCommunity() {
  const { data: overview, loading, error: loadError, reload } = useResource('community', CommunityService.getOverview);
  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Feed filters & modals
  const [topicFilter, setTopicFilter] = useState<CommunityTopic>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState<boolean>(false);

  // Lending filters & modals
  const [lendingFilter, setLendingFilter] = useState<'ALL' | 'OPEN' | 'FUNDED' | 'MINE'>('ALL');
  const [backing, setBacking] = useState<{ request: LendingRequestItem; key: string } | null>(null);
  const [isBorrowModalOpen, setIsBorrowModalOpen] = useState<boolean>(false);

  // Groups filters & modals
  const [groupTopicFilter, setGroupTopicFilter] = useState<GroupFilterTopic>('All');
  const [groupSearchQuery, setGroupSearchQuery] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState<boolean>(false);

  // Circles modals
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [isCreateCircleOpen, setIsCreateCircleOpen] = useState<boolean>(false);

  /** Saves, then shows what the server now holds. Errors are thrown to the form that called it. */
  const save = async <T,>(label: string, action: () => Promise<T>): Promise<T> => {
    setActionLoading(label);
    setActionError(null);
    try {
      const result = await action();
      await reload(true);
      return result;
    } finally {
      setActionLoading(null);
    }
  };

  /** For buttons with nowhere to show an error themselves. Resolves to whether it worked. */
  const run = (label: string, action: () => Promise<unknown>): Promise<boolean> =>
    save(label, action).then(
      () => true,
      (err) => {
        setActionError(errorMessage(err));
        return false;
      }
    );

  // Feed actions
  const handleCreatePost = async (payload: CreatePostPayload) => {
    await save('create_post', () => CommunityService.createPost(payload));
    setIsCreatePostOpen(false);
  };
  const handleToggleHelpful = (id: string) => run(`helpful_${id}`, () => CommunityService.toggleHelpful(id));
  const handleAddReply = (id: string, content: string) =>
    run(`reply_${id}`, () => CommunityService.addReply(id, content));
  const handleDeletePost = (id: string) => run(`delete_post_${id}`, () => CommunityService.deletePost(id));

  // Lending actions
  const handleCreateBorrowRequest = async (payload: CreateBorrowRequestPayload) => {
    await save('create_borrow', () => LendingService.create(payload));
    setIsBorrowModalOpen(false);
  };
  const setBackingTarget = (request: LendingRequestItem | null) =>
    setBacking(request && { request, key: `back:${request.id}:${Date.now()}` });
  const handleBackRequest = (id: string, amount: number) =>
    save(`back_${id}`, () => LendingService.contribute(id, amount, backing!.key));
  const handleCancelBorrowRequest = (id: string) => run(`cancel_${id}`, () => LendingService.cancel(id));
  const handleAcceptAgreement = (id: string) => run(`accept_${id}`, () => LendingService.accept(id));
  const handleRepay = (id: string, installment: number) =>
    run(`repay_${id}`, () => LendingService.repay(id, installment));

  // Circle actions
  const handleCreateCircle = async (payload: CreateCirclePayload) => {
    await save('create_circle', () => CommunityService.createCircle(payload));
    setIsCreateCircleOpen(false);
  };
  const handleToggleJoinCircle = (id: string) => run(`join_${id}`, () => CommunityService.toggleJoinCircle(id));
  const handleContributeToCircle = (id: string, amount: number, note?: string) =>
    run(`contrib_circle_${id}`, () => CommunityService.contributeToCircle(id, amount, note));

  // Group actions
  const handleCreateGroup = async (payload: CreateGroupPayload) => {
    const group = await save('create_group', () => CommunityService.createGroup(payload));
    setIsCreateGroupOpen(false);
    setSelectedGroupId(group.id);
  };
  const handleToggleJoinGroup = (id: string) => run(`join_group_${id}`, () => CommunityService.toggleJoinGroup(id));
  const handleCreateGroupThread = (groupId: string, payload: CreateGroupThreadPayload) =>
    run(`thread_${groupId}`, () => CommunityService.createGroupThread(groupId, payload));
  const handleToggleGroupThreadHelpful = (groupId: string, threadId: string) =>
    run(`thread_helpful_${threadId}`, () => CommunityService.toggleThreadHelpful(groupId, threadId));
  const handleAddGroupThreadReply = (groupId: string, threadId: string, content: string) =>
    run(`thread_reply_${threadId}`, () => CommunityService.addThreadReply(groupId, threadId, content));
  const handleDeleteGroupThread = (groupId: string, threadId: string) =>
    run(`thread_delete_${threadId}`, () => CommunityService.deleteThread(groupId, threadId));

  const filteredPosts = useMemo(() => {
    const posts = overview?.posts || [];
    return posts.filter((p) => {
      const matchesTopic = topicFilter === 'All' || p.topic === topicFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q);
      return matchesTopic && matchesSearch;
    });
  }, [overview?.posts, topicFilter, searchQuery]);

  const filteredGroups = useMemo(() => {
    const groups = overview?.groups || [];
    return groups.filter((g) => {
      const matchesTopic =
        groupTopicFilter === 'All'
          ? true
          : groupTopicFilter === 'Joined'
          ? g.isJoined
          : g.topic === groupTopicFilter;
      const q = groupSearchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.topic.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      return matchesTopic && matchesSearch;
    });
  }, [overview?.groups, groupTopicFilter, groupSearchQuery]);

  const filteredLendingRequests = useMemo(() => {
    const reqs = overview?.lendingRequests || [];
    if (lendingFilter === 'OPEN') {
      return reqs.filter((r) => r.status !== 'FUNDED' && r.funded < r.amount);
    }
    if (lendingFilter === 'FUNDED') {
      return reqs.filter((r) => r.status === 'FUNDED' || r.funded >= r.amount);
    }
    if (lendingFilter === 'MINE') {
      return reqs.filter((r) => r.isOwnRequest);
    }
    return reqs;
  }, [overview?.lendingRequests, lendingFilter]);

  return {
    activeTab,
    setActiveTab,
    overview,
    loading,
    actionLoading,
    error: loadError,
    actionError,
    clearActionError: () => setActionError(null),
    reload: () => reload(),

    // Feed
    topicFilter,
    setTopicFilter,
    searchQuery,
    setSearchQuery,
    filteredPosts,
    selectedPost: overview?.posts.find((p) => p.id === selectedPostId) ?? null,
    setSelectedPost: (post: CommunityPost | null) => setSelectedPostId(post?.id ?? null),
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
    lendingSummary: overview?.lendingSummary,
    backingTarget: backing?.request ?? null,
    setBackingTarget,
    isBorrowModalOpen,
    setIsBorrowModalOpen,
    handleCreateBorrowRequest,
    handleBackRequest,
    handleCancelBorrowRequest,
    handleAcceptAgreement,
    handleRepay,

    // Groups
    groups: overview?.groups || [],
    filteredGroups,
    groupTopicFilter,
    setGroupTopicFilter,
    groupSearchQuery,
    setGroupSearchQuery,
    selectedGroup: overview?.groups.find((g) => g.id === selectedGroupId) ?? null,
    setSelectedGroup: (group: InterestGroup | null) => setSelectedGroupId(group?.id ?? null),
    isCreateGroupOpen,
    setIsCreateGroupOpen,
    handleCreateGroup,
    handleToggleJoinGroup,
    handleCreateGroupThread,
    handleToggleGroupThreadHelpful,
    handleAddGroupThreadReply,
    handleDeleteGroupThread,

    // Circles
    circles: overview?.circles || [],
    selectedCircle: overview?.circles.find((c) => c.id === selectedCircleId) ?? null,
    setSelectedCircle: (circle: SavingsCircle | null) => setSelectedCircleId(circle?.id ?? null),
    isCreateCircleOpen,
    setIsCreateCircleOpen,
    handleCreateCircle,
    handleToggleJoinCircle,
    handleContributeToCircle,

    // Leaderboard
    leaderboard: overview?.leaderboard,
  };
}
