'use client';

import { useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { CommunityService, SafetyService } from '../services/community.service';
import type { CreateCirclePayload, CreatePostPayload, CreateThreadPayload, SafetyTarget } from '../types';

export function useCommunity() {
  const { data: overview, loading, error, reload } = useResource('community', CommunityService.getOverview);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [isCreateCircleOpen, setIsCreateCircleOpen] = useState(false);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  /** What waits for the rules to be accepted. The rules sheet is open while this is set. */
  const [waiting, setWaiting] = useState<{ go: () => void; cancel?: () => void } | null>(null);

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

  /** Anything other members can read needs the community rules first. */
  const withRules = (action: () => void) => {
    if (overview?.rulesAccepted) action();
    else setWaiting({ go: action });
  };
  const write = (label: string, action: () => Promise<unknown>): Promise<boolean> => {
    if (overview?.rulesAccepted) return run(label, action);
    // Sent as soon as the rules are accepted. If they are not, the text stays in the box
    return new Promise((resolve) =>
      setWaiting({ go: () => void run(label, action).then(resolve), cancel: () => resolve(false) })
    );
  };

  const acceptRules = async () => {
    if (!(await run('rules', SafetyService.acceptRules))) return;
    waiting?.go();
    setWaiting(null);
  };
  const closeRules = () => {
    waiting?.cancel?.();
    setWaiting(null);
  };

  return {
    overview,
    loading,
    error,
    reload: () => reload(),
    actionLoading,
    actionError,
    clearActionError: () => setActionError(null),
    run,
    save,

    selectedPost: overview?.posts.find((p) => p.id === selectedPostId) ?? null,
    selectPost: setSelectedPostId,
    isCreatePostOpen,
    openCreatePost: () => withRules(() => setIsCreatePostOpen(true)),
    closeCreatePost: () => setIsCreatePostOpen(false),
    createPost: async (payload: CreatePostPayload) => {
      await save('create_post', () => CommunityService.createPost(payload));
      setIsCreatePostOpen(false);
    },
    toggleHelpful: (id: string) => run(`helpful_${id}`, () => CommunityService.toggleHelpful(id)),
    addReply: (id: string, content: string) => write(`reply_${id}`, () => CommunityService.addReply(id, content)),
    deletePost: (id: string) => run(`delete_${id}`, () => CommunityService.deletePost(id)),
    deleteReply: (id: string) => run(`delete_${id}`, () => CommunityService.deleteReply(id)),

    selectedCircle: overview?.circles.find((c) => c.id === selectedCircleId) ?? null,
    selectCircle: setSelectedCircleId,
    isCreateCircleOpen,
    openCreateCircle: () => withRules(() => setIsCreateCircleOpen(true)),
    closeCreateCircle: () => setIsCreateCircleOpen(false),
    createCircle: async (payload: CreateCirclePayload) => {
      const circle = await save('create_circle', () => CommunityService.createCircle(payload));
      setIsCreateCircleOpen(false);
      setSelectedCircleId(circle.id);
    },
    toggleJoin: (id: string) => run(`join_${id}`, () => CommunityService.toggleJoinCircle(id)),
    createThread: (circleId: string, payload: CreateThreadPayload) =>
      write(`thread_${circleId}`, () => CommunityService.createThread(circleId, payload)),
    toggleThreadHelpful: (circleId: string, threadId: string) =>
      run(`helpful_${threadId}`, () => CommunityService.toggleThreadHelpful(circleId, threadId)),
    addThreadReply: (circleId: string, threadId: string, content: string) =>
      write(`reply_${threadId}`, () => CommunityService.addThreadReply(circleId, threadId, content)),
    deleteThread: (circleId: string, threadId: string) =>
      run(`delete_${threadId}`, () => CommunityService.deleteThread(circleId, threadId)),

    isRulesOpen: waiting !== null,
    closeRules,
    acceptRules,
    safetyTarget,
    setSafetyTarget,
    refresh: () => reload(true),
  };
}

export type CommunityState = ReturnType<typeof useCommunity>;
