import { api } from '@/services/api';
import type {
  BlockedMember,
  Circle,
  CommunityOverview,
  CreateBorrowRequestPayload,
  CreateCirclePayload,
  CreatePostPayload,
  CreateThreadPayload,
  ModerationItem,
  ReportReason,
  SafetyTarget,
} from '../types';

export const CommunityService = {
  getOverview: () => api.get<CommunityOverview>('/community/overview'),

  createPost: (input: CreatePostPayload) => api.post('/community/posts', input),
  toggleHelpful: (postId: string) => api.post(`/community/posts/${postId}/helpful`),
  addReply: (postId: string, content: string) => api.post(`/community/posts/${postId}/replies`, { content }),
  deletePost: (postId: string) => api.delete(`/community/posts/${postId}`),
  deleteReply: (replyId: string) => api.delete(`/community/replies/${replyId}`),

  createCircle: (input: CreateCirclePayload) => api.post<Circle>('/community/circles', input),
  toggleJoinCircle: (circleId: string) => api.post(`/community/circles/${circleId}/join`),
  createThread: (circleId: string, input: CreateThreadPayload) =>
    api.post(`/community/circles/${circleId}/threads`, input),
  toggleThreadHelpful: (circleId: string, threadId: string) =>
    api.post(`/community/circles/${circleId}/threads/${threadId}/helpful`),
  addThreadReply: (circleId: string, threadId: string, content: string) =>
    api.post(`/community/circles/${circleId}/threads/${threadId}/replies`, { content }),
  deleteThread: (circleId: string, threadId: string) => api.delete(`/community/circles/${circleId}/threads/${threadId}`),
};

export const SafetyService = {
  acceptRules: () => api.post('/community/rules/accept'),
  listBlocks: () => api.get<BlockedMember[]>('/community/blocks'),
  block: (userId: string) => api.post<BlockedMember[]>(`/community/blocks/${userId}`),
  unblock: (userId: string) => api.delete<BlockedMember[]>(`/community/blocks/${userId}`),
  report: ({ type, id }: SafetyTarget, reason: ReportReason, details?: string) =>
    api.post<{ received: boolean; isHidden: boolean }>('/community/reports', {
      targetType: type,
      targetId: id,
      reason,
      details: details?.trim() || undefined,
    }),
  getQueue: () => api.get<ModerationItem[]>('/community/reports'),
  resolve: (reportId: string, action: 'REMOVE' | 'DISMISS') =>
    api.post<ModerationItem[]>(`/community/reports/${reportId}/resolve`, { action }),
};

/** Sandbox lending: every amount is simulated and no money moves. */
export const LendingService = {
  create: (input: CreateBorrowRequestPayload) => api.post('/lending', input),
  contribute: (id: string, amount: number, idempotencyKey: string) =>
    api.post(`/lending/${id}/contribute`, { amount }, { idempotencyKey }),
  accept: (id: string) => api.post(`/lending/${id}/accept`),
  /** The key names the instalment, so pressing twice cannot pay it twice. */
  repay: (id: string, installment: number) => api.post(`/lending/${id}/repay`, { idempotencyKey: `${id}:${installment}` }),
  cancel: (id: string) => api.delete(`/lending/${id}`),
};
