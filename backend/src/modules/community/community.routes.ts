import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authMiddleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { CommunityController } from './community.controller.js';
import {
  createCircleSchema,
  createCircleThreadSchema,
  createPostSchema,
  createReplySchema,
  reportSchema,
  resolveReportSchema,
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
router.post('/circles/:id/threads', validateRequest(createCircleThreadSchema), CommunityController.createThread);
router.post('/circles/:id/threads/:threadId/helpful', CommunityController.toggleThreadHelpful);
router.post(
  '/circles/:id/threads/:threadId/replies',
  validateRequest(createReplySchema),
  CommunityController.addThreadReply
);
router.delete('/circles/:id/threads/:threadId', CommunityController.deleteThread);

router.post('/rules/accept', CommunityController.acceptRules);
router.get('/blocks', CommunityController.listBlocks);
router.post('/blocks/:userId', CommunityController.block);
router.delete('/blocks/:userId', CommunityController.unblock);
router.post('/reports', validateRequest(reportSchema), CommunityController.report);
router.get('/reports', requireRole('ADMIN'), CommunityController.listReports);
router.post('/reports/:id/resolve', requireRole('ADMIN'), validateRequest(resolveReportSchema), CommunityController.resolveReport);

export default router;
