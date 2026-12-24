import { NextFunction, Request, Response } from 'express';
import { EventBus } from '../../shared/events/event-bus.js';
import { prisma } from '../../config/database.js';
import { UnauthorizedError } from '../../shared/errors/index.js';
import { AuthenticatedRequest } from '../../shared/types/index.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { route } from '../../shared/utils/route.js';
import { clearAuthCookies, setAuthCookies } from './auth.cookies.js';
import { CaptureService } from '../capture/capture.service.js';
import { AuthenticationService } from './auth.service.js';
import { SessionService } from './services/session.service.js';

const client = (req: Request): [string | undefined, string | undefined] => [req.ip, req.headers['user-agent']];
const refreshTokenOf = (req: Request): string | undefined => req.cookies?.one_refresh_token || req.body?.refreshToken;

export class AuthenticationController {
  static requestOtp = route(
    (req) => AuthenticationService.requestOtp(req.body.mobileNumber, ...client(req)),
    'Verification code created'
  );

  static identify = route((req) => AuthenticationService.identifyUser(req.body.mobileNumber), 'User identified');

  static listSessions = route(
    (req) => SessionService.listUserSessions(req.user!.id, req.user!.sessionId),
    'Active sessions retrieved'
  );

  static async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthenticationService.verifyOtp(req.body.mobileNumber, req.body.otp, ...client(req));
      setAuthCookies(res, result.tokens);
      return sendSuccess(res, result, 'Mobile number verified successfully');
    } catch (error) {
      next(error);
    }
  }

  static async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const token = refreshTokenOf(req);
      if (!token) throw new UnauthorizedError('Please log in');
      const tokens = await SessionService.rotateSession(token, ...client(req));
      setAuthCookies(res, tokens);
      return sendSuccess(res, tokens, 'Tokens refreshed');
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const token = refreshTokenOf(req);
      if (token) await SessionService.revokeSession(token);
      clearAuthCookies(res);
      return sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
    } catch (error) {
      next(error);
    }
  }

  static async logoutAll(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await SessionService.revokeAllUserSessions(req.user!.id);
      await CaptureService.revokeAllDevices(req.user!.id);
      await EventBus.publish(prisma, { type: 'security.sessions-revoked', userId: req.user!.id });
      EventBus.kick();
      clearAuthCookies(res);
      return sendSuccess(res, { revokedAll: true }, 'Logged out from all devices');
    } catch (error) {
      next(error);
    }
  }
}
