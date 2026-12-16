import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.js';
import { param, route } from '../../shared/utils/route.js';
import { setAuthCookies } from '../authentication/auth.cookies.js';
import { PasskeyService } from './passkey.service.js';

export class PasskeyController {
  static registerOptions = route(
    (req) => PasskeyService.generateRegistrationOptions(req.user!.id),
    'Registration options generated'
  );

  static registerVerify = route(
    (req) => PasskeyService.verifyRegistration(req.user!.id, req.body.response, req.ip, req.headers['user-agent']),
    'Passkey registered successfully',
    201
  );

  static loginOptions = route(
    (req) => PasskeyService.generateLoginOptions(req.body.mobileNumber),
    'Authentication options generated'
  );

  static async loginVerify(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PasskeyService.verifyLogin(req.body.response, req.ip, req.headers['user-agent']);
      setAuthCookies(res, result.tokens);
      return sendSuccess(res, result, 'Passkey login successful');
    } catch (error) {
      next(error);
    }
  }

  static listPasskeys = route((req) => PasskeyService.listUserPasskeys(req.user!.id), 'User passkeys retrieved');

  static deletePasskey = route(
    (req) => PasskeyService.deletePasskey(req.user!.id, param(req, 'id')),
    'Passkey revoked successfully'
  );
}
