import { api } from '@/services/api';
import type {
  CommunityOverview,
  CreateBorrowRequestPayload,
  CreateCirclePayload,
  CreateGroupPayload,
  CreateGroupThreadPayload,
  CreatePostPayload,
  InterestGroup,
} from '../types';

export const CommunityService = {
  getOverview: () => api.get<CommunityOverview>('/community/overview'),

  createPost: (input: CreatePostPayload) => api.post('/community/posts', input),
  toggleHelpful: (postId: string) => api.post(`/community/posts/${postId}/helpful`),
  addReply: (postId: string, content: string) => api.post(`/community/posts/${postId}/replies`, { content }),
  deletePost: (postId: string) => api.delete(`/community/posts/${postId}`),

  createCircle: (input: CreateCirclePayload) => api.post('/community/circles', input),
  toggleJoinCircle: (circleId: string) => api.post(`/community/circles/${circleId}/join`),
  contributeToCircle: (circleId: string, amount: number, note?: string) =>
    api.post(`/community/circles/${circleId}/contribute`, { amount, note }),

  createGroup: (input: CreateGroupPayload) => api.post<InterestGroup>('/community/groups', input),
  toggleJoinGroup: (groupId: string) => api.post(`/community/groups/${groupId}/join`),
  createGroupThread: (groupId: string, input: CreateGroupThreadPayload) =>
    api.post(`/community/groups/${groupId}/threads`, input),
  toggleThreadHelpful: (groupId: string, threadId: string) =>
    api.post(`/community/groups/${groupId}/threads/${threadId}/helpful`),
  addThreadReply: (groupId: string, threadId: string, content: string) =>
    api.post(`/community/groups/${groupId}/threads/${threadId}/replies`, { content }),
  deleteThread: (groupId: string, threadId: string) => api.delete(`/community/groups/${groupId}/threads/${threadId}`),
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
