import { AuthenticatedRequest } from '../../shared/types/index.js';
import { param, route } from '../../shared/utils/route.js';
import { CircleService } from './circle.service.js';
import { CommunityService } from './community.service.js';
import { DiscussionService } from './discussion.service.js';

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

  listCircles: route((req) => CircleService.list(me(req)), 'Savings circles retrieved'),
  createCircle: route((req) => CircleService.create(me(req), req.body), 'Savings circle created', 201),
  toggleJoinCircle: route((req) => CircleService.toggleJoin(me(req), param(req, 'id')), 'Circle membership updated'),
  contributeToCircle: route(
    (req) => CircleService.contribute(me(req), param(req, 'id'), req.body),
    'Contribution recorded'
  ),

  listGroups: route(
    (req) => DiscussionService.listGroups(me(req), text(req.query.topic), text(req.query.search)),
    'Interest groups retrieved'
  ),
  createGroup: route((req) => DiscussionService.createGroup(me(req), req.body), 'Interest group created', 201),
  toggleJoinGroup: route(
    (req) => DiscussionService.toggleJoinGroup(me(req), param(req, 'id')),
    'Group membership updated'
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
};
