import { Response, NextFunction } from 'express';
import { CommunityService } from './community.service.js';
import { AuthenticatedRequest } from '../../shared/types/index.js';
import { sendSuccess } from '../../shared/utils/response.js';

export class CommunityController {
  static async getOverview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || 'demo-user';
      const overview = await CommunityService.getOverview(userId);
      return sendSuccess(res, overview, 'Community overview retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async listPosts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || 'demo-user';
      const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const posts = await CommunityService.listPosts(userId, topic, search);
      return sendSuccess(res, posts, 'Community discussions retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createPost(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const post = await CommunityService.createPost(req.user!.id, req.body);
      return sendSuccess(res, post, 'Discussion post created', 201);
    } catch (error) {
      next(error);
    }
  }

  static async toggleHelpful(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const post = await CommunityService.toggleHelpful(req.user!.id, req.params.id as string);
      return sendSuccess(res, post, 'Post helpful vote updated');
    } catch (error) {
      next(error);
    }
  }

  static async addReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CommunityService.addReply(
        req.user!.id,
        req.params.id as string,
        req.body
      );
      return sendSuccess(res, result, 'Reply added', 201);
    } catch (error) {
      next(error);
    }
  }

  static async deletePost(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await CommunityService.deletePost(req.user!.id, req.params.id as string);
      return sendSuccess(res, null, 'Discussion post deleted');
    } catch (error) {
      next(error);
    }
  }

  static async listPoolRequests(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const requests = await CommunityService.listPoolRequests(req.user?.id);
      return sendSuccess(res, requests, 'Community pool requests retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createRequest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const request = await CommunityService.createRequest(req.user!.id, req.body);
      return sendSuccess(res, request, 'Lending request created', 201);
    } catch (error) {
      next(error);
    }
  }

  static async contribute(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const updated = await CommunityService.contribute(
        req.params.id as string,
        req.body,
        req.user!.id
      );
      return sendSuccess(res, updated, 'Contribution recorded');
    } catch (error) {
      next(error);
    }
  }

  static async cancelRequest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await CommunityService.cancelRequest(req.user!.id, req.params.id as string);
      return sendSuccess(res, null, 'Lending request cancelled');
    } catch (error) {
      next(error);
    }
  }

  static async listCircles(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || 'demo-user';
      const circles = await CommunityService.listCircles(userId);
      return sendSuccess(
        res,
        circles.map((c) => ({ ...c, isJoined: c.joinedUserIds.includes(userId) })),
        'Savings circles retrieved'
      );
    } catch (error) {
      next(error);
    }
  }

  static async createCircle(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const circle = await CommunityService.createCircle(req.user!.id, req.body);
      return sendSuccess(res, { ...circle, isJoined: true }, 'Savings circle created', 201);
    } catch (error) {
      next(error);
    }
  }

  static async toggleJoinCircle(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const circle = await CommunityService.toggleJoinCircle(
        req.user!.id,
        req.params.id as string
      );
      return sendSuccess(
        res,
        { ...circle, isJoined: circle.joinedUserIds.includes(req.user!.id) },
        'Circle membership updated'
      );
    } catch (error) {
      next(error);
    }
  }

  static async contributeToCircle(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const circle = await CommunityService.contributeToCircle(
        req.user!.id,
        req.params.id as string,
        req.body
      );
      return sendSuccess(
        res,
        { ...circle, isJoined: circle.joinedUserIds.includes(req.user!.id) },
        'Circle contribution recorded'
      );
    } catch (error) {
      next(error);
    }
  }

  static async getLeaderboard(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || 'demo-user';
      const leaderboard = await CommunityService.getLeaderboard(userId);
      return sendSuccess(res, leaderboard, 'Community leaderboard retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async listGroups(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || 'demo-user';
      const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const groups = await CommunityService.listGroups(userId, topic, search);
      return sendSuccess(res, groups, 'Interest groups retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createGroup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const group = await CommunityService.createGroup(req.user!.id, req.body);
      return sendSuccess(res, group, 'Interest group created', 201);
    } catch (error) {
      next(error);
    }
  }

  static async toggleJoinGroup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const group = await CommunityService.toggleJoinGroup(req.user!.id, req.params.id as string);
      return sendSuccess(res, group, 'Group membership updated');
    } catch (error) {
      next(error);
    }
  }

  static async createGroupThread(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CommunityService.createGroupThread(
        req.user!.id,
        req.params.id as string,
        req.body
      );
      return sendSuccess(res, result, 'Discussion thread posted', 201);
    } catch (error) {
      next(error);
    }
  }

  static async toggleGroupThreadHelpful(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CommunityService.toggleGroupThreadHelpful(
        req.user!.id,
        req.params.id as string,
        req.params.threadId as string
      );
      return sendSuccess(res, result, 'Thread vote updated');
    } catch (error) {
      next(error);
    }
  }

  static async addGroupThreadReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CommunityService.addGroupThreadReply(
        req.user!.id,
        req.params.id as string,
        req.params.threadId as string,
        req.body
      );
      return sendSuccess(res, result, 'Thread reply posted', 201);
    } catch (error) {
      next(error);
    }
  }

  static async deleteGroupThread(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const group = await CommunityService.deleteGroupThread(
        req.user!.id,
        req.params.id as string,
        req.params.threadId as string
      );
      return sendSuccess(res, group, 'Thread deleted');
    } catch (error) {
      next(error);
    }
  }
}
