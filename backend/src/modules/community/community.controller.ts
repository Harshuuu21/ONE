import { AuthenticatedRequest } from '../../shared/types/index.js';
import { param, route } from '../../shared/utils/route.js';
import { CommunityService } from './community.service.js';
import { DiscussionService } from './discussion.service.js';
import { SafetyService } from './safety.service.js';

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
const me = (req: AuthenticatedRequest) => req.user!.id;

export const CommunityController = {
  overview: route((req) => CommunityService.overview(me(req)), 'Community overview retrieved'),
  leaderboard: route((req) => CommunityService.leaderboard(me(req)), 'Community leaderboard retrieved'),

  listPosts: route(
    (req) => DiscussionService.listPosts(me(req), text(req.query.topic), text(req.query.search)),
    'Community discussions retrieved'
  ),
  createPost: route((req) => DiscussionService.createPost(me(req), req.body), 'Post published', 201),
  toggleHelpful: route((req) => DiscussionService.toggleHelpful(me(req), param(req, 'id')), 'Helpful vote updated'),
  addReply: route(
    (req) => DiscussionService.addReply(me(req), param(req, 'id'), req.body.content),
    'Reply added',
    201
  ),
  deletePost: route((req) => DiscussionService.deletePost(me(req), param(req, 'id')), 'Post deleted'),
  deleteReply: route((req) => DiscussionService.deleteReply(me(req), param(req, 'id')), 'Reply deleted'),


  listCircles: route(
    (req) => DiscussionService.listCircles(me(req), text(req.query.topic), text(req.query.search)),
    'Circles retrieved'
  ),
  createCircle: route((req) => DiscussionService.createCircle(me(req), req.body), 'Circle created', 201),
  toggleJoinCircle: route(
    (req) => DiscussionService.toggleJoinCircle(me(req), param(req, 'id')),
    'Circle membership updated'
  ),
  createThread: route(
    (req) => DiscussionService.createThread(me(req), param(req, 'id'), req.body),
    'Thread posted',
    201
  ),
  toggleThreadHelpful: route(
    (req) => DiscussionService.toggleThreadHelpful(me(req), param(req, 'id'), param(req, 'threadId')),
    'Thread vote updated'
  ),
  addThreadReply: route(
    (req) => DiscussionService.addThreadReply(me(req), param(req, 'id'), param(req, 'threadId'), req.body.content),
    'Thread reply posted',
    201
  ),
  deleteThread: route(
    (req) => DiscussionService.deleteThread(me(req), param(req, 'id'), param(req, 'threadId')),
    'Thread deleted'
  ),

  acceptRules: route((req) => SafetyService.acceptRules(me(req)), 'Community rules accepted'),
  report: route((req) => SafetyService.report(me(req), req.body), 'Report received', 201),
  listBlocks: route((req) => SafetyService.listBlocks(me(req)), 'Blocked members retrieved'),
  block: route((req) => SafetyService.block(me(req), param(req, 'userId')), 'Member blocked'),
  unblock: route((req) => SafetyService.unblock(me(req), param(req, 'userId')), 'Member unblocked'),
  listReports: route(() => SafetyService.queue(), 'Open reports retrieved'),
  resolveReport: route(
    (req) => SafetyService.resolve(me(req), param(req, 'id'), req.body.action),
    'Report settled'
  ),
};
