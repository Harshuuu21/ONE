import { NextFunction, Response } from 'express';
import { extractToken } from '../../middleware/authMiddleware.js';
import { UnauthorizedError } from '../../shared/errors/index.js';
import { AuthenticatedRequest } from '../../shared/types/index.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { param, route } from '../../shared/utils/route.js';
import { CaptureService } from './capture.service.js';

export const CaptureController = {
  registerDevice: route((req) => CaptureService.registerDevice(req.user!.id, req.body), 'Phone connected', 201),
  revokeDevice: route((req) => CaptureService.revokeDevice(req.user!.id, param(req, 'id')), 'Phone disconnected'),
  status: route((req) => CaptureService.status(req.user!.id), 'Tracking status retrieved'),

  /** Uses the phone's own token instead of a member session, so it works while the app is closed. */
  async ingest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const token = extractToken(req);
      if (!token?.startsWith('cap_')) throw new UnauthorizedError('A phone token is needed');
      const userId = await CaptureService.authenticate(token);
      sendSuccess(res, await CaptureService.ingest(userId, req.body.payments), 'Payments received');
    } catch (error) {
      next(error);
    }
  },
};
