import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware.js';
import { idempotent } from '../../middleware/idempotency.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { CommunityController } from './community.controller.js';
import {
  contributeCircleSchema,
  createCircleSchema,
  createGroupSchema,
  createGroupThreadSchema,
  createPostSchema,
  createReplySchema,
} from './community.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/overview', CommunityController.overview);
router.get('/leaderboard', CommunityController.leaderboard);

router.get('/posts', CommunityController.listPosts);
router.post('/posts', validateRequest(createPostSchema), CommunityController.createPost);
router.post('/posts/:id/helpful', CommunityController.toggleHelpful);
router.post('/posts/:id/replies', validateRequest(createReplySchema), CommunityController.addReply);
router.delete('/posts/:id', CommunityController.deletePost);

router.get('/circles', CommunityController.listCircles);
router.post('/circles', validateRequest(createCircleSchema), CommunityController.createCircle);
router.post('/circles/:id/join', CommunityController.toggleJoinCircle);
router.post(
  '/circles/:id/contribute',
  idempotent,
  validateRequest(contributeCircleSchema),
  CommunityController.contributeToCircle
);

router.get('/groups', CommunityController.listGroups);
router.post('/groups', validateRequest(createGroupSchema), CommunityController.createGroup);
router.post('/groups/:id/join', CommunityController.toggleJoinGroup);
router.post('/groups/:id/threads', validateRequest(createGroupThreadSchema), CommunityController.createThread);
router.post('/groups/:id/threads/:threadId/helpful', CommunityController.toggleThreadHelpful);
router.post(
  '/groups/:id/threads/:threadId/replies',
  validateRequest(createReplySchema),
  CommunityController.addThreadReply
);
router.delete('/groups/:id/threads/:threadId', CommunityController.deleteThread);

export default router;
