import { Router } from 'express';
import { CommunityController } from './community.controller.js';
import { requireAuth, optionalAuth } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createLendingRequestSchema,
  contributeLendingSchema,
  createPostSchema,
  createReplySchema,
  createCircleSchema,
  contributeCircleSchema,
  createGroupSchema,
  createGroupThreadSchema,
  createGroupThreadReplySchema,
} from './community.schema.js';

const router = Router();

// Overview & Leaderboard
router.get('/overview', optionalAuth, CommunityController.getOverview);
router.get('/leaderboard', optionalAuth, CommunityController.getLeaderboard);

// Community Discussions / Feed
router.get('/posts', optionalAuth, CommunityController.listPosts);
router.post('/posts', requireAuth, validateRequest(createPostSchema), CommunityController.createPost);
router.post('/posts/:id/helpful', requireAuth, CommunityController.toggleHelpful);
router.post('/posts/:id/replies', requireAuth, validateRequest(createReplySchema), CommunityController.addReply);
router.delete('/posts/:id', requireAuth, CommunityController.deletePost);

// Peer Lending Pool
router.get('/pool', optionalAuth, CommunityController.listPoolRequests);
router.post('/request', requireAuth, validateRequest(createLendingRequestSchema), CommunityController.createRequest);
router.post('/request/:id/contribute', requireAuth, validateRequest(contributeLendingSchema), CommunityController.contribute);
router.delete('/request/:id', requireAuth, CommunityController.cancelRequest);

// Savings Circles
router.get('/circles', optionalAuth, CommunityController.listCircles);
router.post('/circles', requireAuth, validateRequest(createCircleSchema), CommunityController.createCircle);
router.post('/circles/:id/join', requireAuth, CommunityController.toggleJoinCircle);
router.post('/circles/:id/contribute', requireAuth, validateRequest(contributeCircleSchema), CommunityController.contributeToCircle);

// Interest-Based Discussion Groups (Shopping, Hoteling, Stocks, etc.)
router.get('/groups', optionalAuth, CommunityController.listGroups);
router.post('/groups', requireAuth, validateRequest(createGroupSchema), CommunityController.createGroup);
router.post('/groups/:id/join', requireAuth, CommunityController.toggleJoinGroup);
router.post('/groups/:id/threads', requireAuth, validateRequest(createGroupThreadSchema), CommunityController.createGroupThread);
router.post('/groups/:id/threads/:threadId/helpful', requireAuth, CommunityController.toggleGroupThreadHelpful);
router.post('/groups/:id/threads/:threadId/replies', requireAuth, validateRequest(createGroupThreadReplySchema), CommunityController.addGroupThreadReply);
router.delete('/groups/:id/threads/:threadId', requireAuth, CommunityController.deleteGroupThread);

export default router;
