import { CookieOptions, Response } from 'express';
import { ENV } from '../../config/env.js';
import { DAY_MS } from '../../shared/utils/dates.js';
import { TokenPair } from './services/session.service.js';

const REFRESH = 'one_refresh_token';
const ACCESS = 'one_access_token';
const base: CookieOptions = { httpOnly: true, secure: ENV.IS_PRODUCTION, sameSite: 'lax' };

export function setAuthCookies(res: Response, tokens: TokenPair) {
  res.cookie(REFRESH, tokens.refreshToken, { ...base, maxAge: ENV.JWT_REFRESH_EXPIRES_DAYS * DAY_MS });
  res.cookie(ACCESS, tokens.accessToken, { ...base, maxAge: tokens.expiresIn * 1000 });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(REFRESH, base);
  res.clearCookie(ACCESS, base);
}
