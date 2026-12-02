'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { CommunityService } from '../services/community.service';
import type {
  CommunityOverview,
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
  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');
  const [overview, setOverview] = useState<CommunityOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Feed filters & modals
  const [topicFilter, setTopicFilter] = useState<CommunityTopic>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState<boolean>(false);

  // Lending filters & modals
  const [lendingFilter, setLendingFilter] = useState<'ALL' | 'OPEN' | 'FUNDED' | 'MINE'>('ALL');
  const [backingTarget, setBackingTarget] = useState<LendingRequestItem | null>(null);
  const [isBorrowModalOpen, setIsBorrowModalOpen] = useState<boolean>(false);

  // Groups filters & modals
  const [groupTopicFilter, setGroupTopicFilter] = useState<GroupFilterTopic>('All');
  const [groupSearchQuery, setGroupSearchQuery] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<InterestGroup | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState<boolean>(false);

  // Circles modals
  const [selectedCircle, setSelectedCircle] = useState<SavingsCircle | null>(null);
  const [isCreateCircleOpen, setIsCreateCircleOpen] = useState<boolean>(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await CommunityService.getOverview();
      setOverview(data);
    } catch {
      setError('Unable to load community data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const syncFromCache = useCallback(() => {
    const cached = CommunityService.getCachedOverview();
    setOverview(cached);
    setSelectedPost((prev) =>
      prev ? cached.posts.find((p) => p.id === prev.id) || prev : null
    );
    setSelectedGroup((prev) =>
      prev ? (cached.groups || []).find((g) => g.id === prev.id) || prev : null
    );
    setSelectedCircle((prev) =>
      prev ? cached.circles.find((c) => c.id === prev.id) || prev : null
    );
  }, []);

  // Feed actions
  const handleCreatePost = useCallback(
    async (payload: CreatePostPayload) => {
      setActionLoading('create_post');
      try {
        const created = await CommunityService.createPost(payload);
        syncFromCache();
        setIsCreatePostOpen(false);
        return created;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleToggleHelpful = useCallback(async (postId: string) => {
    setActionLoading(`helpful_${postId}`);
    try {
      const updated = await CommunityService.toggleHelpful(postId);
      if (updated) {
        syncFromCache();
      }
    } finally {
      setActionLoading(null);
    }
  }, [syncFromCache]);

  const handleAddReply = useCallback(
    async (postId: string, content: string) => {
      setActionLoading(`reply_${postId}`);
      try {
        const result = await CommunityService.addReply(postId, content);
        if (result?.post) {
          syncFromCache();
          setSelectedPost(result.post);
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleDeletePost = useCallback(async (postId: string) => {
    setActionLoading(`delete_post_${postId}`);
    try {
      await CommunityService.deletePost(postId);
      syncFromCache();
      setSelectedPost((prev) => (prev?.id === postId ? null : prev));
    } finally {
      setActionLoading(null);
    }
  }, [syncFromCache]);

  // Lending actions
  const handleCreateBorrowRequest = useCallback(
    async (payload: CreateBorrowRequestPayload) => {
      setActionLoading('create_borrow');
      try {
        const created = await CommunityService.createBorrowRequest(payload);
        syncFromCache();
        setIsBorrowModalOpen(false);
        return created;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleBackRequest = useCallback(
    async (requestId: string, amount: number) => {
      setActionLoading(`back_${requestId}`);
      try {
        const updated = await CommunityService.backRequest(requestId, amount);
        if (updated) {
          syncFromCache();
        }
        return updated;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleCancelBorrowRequest = useCallback(async (requestId: string) => {
    setActionLoading(`cancel_${requestId}`);
    try {
      await CommunityService.cancelRequest(requestId);
      syncFromCache();
    } finally {
      setActionLoading(null);
    }
  }, [syncFromCache]);

  // Circle actions
  const handleCreateCircle = useCallback(
    async (payload: CreateCirclePayload) => {
      setActionLoading('create_circle');
      try {
        const created = await CommunityService.createCircle(payload);
        syncFromCache();
        setIsCreateCircleOpen(false);
        return created;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleToggleJoinCircle = useCallback(async (circleId: string) => {
    setActionLoading(`join_${circleId}`);
    try {
      const updated = await CommunityService.toggleJoinCircle(circleId);
      if (updated) {
        syncFromCache();
      }
    } finally {
      setActionLoading(null);
    }
  }, [syncFromCache]);

  const handleContributeToCircle = useCallback(
    async (circleId: string, amount: number, note?: string) => {
      setActionLoading(`contrib_circle_${circleId}`);
      try {
        const updated = await CommunityService.contributeToCircle(circleId, amount, note);
        if (updated) {
          syncFromCache();
        }
        return updated;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  // Group actions
  const handleCreateGroup = useCallback(
    async (payload: CreateGroupPayload) => {
      setActionLoading('create_group');
      try {
        const created = await CommunityService.createGroup(payload);
        syncFromCache();
        setIsCreateGroupOpen(false);
        setSelectedGroup(created);
        return created;
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleToggleJoinGroup = useCallback(
    async (groupId: string) => {
      setActionLoading(`join_group_${groupId}`);
      try {
        const updated = await CommunityService.toggleJoinGroup(groupId);
        if (updated) {
          syncFromCache();
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleCreateGroupThread = useCallback(
    async (groupId: string, payload: CreateGroupThreadPayload) => {
      setActionLoading(`thread_${groupId}`);
      try {
        const updatedGroup = await CommunityService.createGroupThread(groupId, payload);
        if (updatedGroup) {
          syncFromCache();
          setSelectedGroup(updatedGroup);
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleToggleGroupThreadHelpful = useCallback(
    async (groupId: string, threadId: string) => {
      setActionLoading(`thread_helpful_${threadId}`);
      try {
        const updatedGroup = await CommunityService.toggleGroupThreadHelpful(groupId, threadId);
        if (updatedGroup) {
          syncFromCache();
          setSelectedGroup(updatedGroup);
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleAddGroupThreadReply = useCallback(
    async (groupId: string, threadId: string, content: string) => {
      setActionLoading(`thread_reply_${threadId}`);
      try {
        const updatedGroup = await CommunityService.addGroupThreadReply(groupId, threadId, content);
        if (updatedGroup) {
          syncFromCache();
          setSelectedGroup(updatedGroup);
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

  const handleDeleteGroupThread = useCallback(
    async (groupId: string, threadId: string) => {
      setActionLoading(`thread_delete_${threadId}`);
      try {
        const updatedGroup = await CommunityService.deleteGroupThread(groupId, threadId);
        if (updatedGroup) {
          syncFromCache();
          setSelectedGroup(updatedGroup);
        }
      } finally {
        setActionLoading(null);
      }
    },
    [syncFromCache]
  );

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
    error,
    reload: loadOverview,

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
    lendingSummary: overview?.lendingSummary || {
      trustCircle: 14,
      activelyBacking: 2,
      totalBacked: 18500,
      onTimeRate: 100,
    },
    backingTarget,
    setBackingTarget,
    isBorrowModalOpen,
    setIsBorrowModalOpen,
    handleCreateBorrowRequest,
    handleBackRequest,
    handleCancelBorrowRequest,

    // Groups
    groups: overview?.groups || [],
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
    circles: overview?.circles || [],
    selectedCircle,
    setSelectedCircle,
    isCreateCircleOpen,
    setIsCreateCircleOpen,
    handleCreateCircle,
    handleToggleJoinCircle,
    handleContributeToCircle,

    // Leaderboard
    leaderboard: overview?.leaderboard || {
      entries: [],
      myRank: 1,
      myScore: 824,
      myPercentile: 12,
    },
  };
}
