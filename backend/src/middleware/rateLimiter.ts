import { Request, Response, NextFunction } from 'express';
import { TooManyRequestsError } from '../shared/errors/index.js';

const MAX_TRACKED_KEYS = 10_000;

interface RateLimitStore {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}

export function rateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    message = 'Too many requests. Please try again later.',
    keyGenerator = (req: Request) => req.ip || req.socket.remoteAddress || 'unknown_ip',
  } = options;

  // Each limiter counts separately. Counts are per process; use a shared store when scaling out.
  const memoryStore = new Map<string, RateLimitStore>();

  return (req: Request, _res: Response, next: NextFunction) => {
    const key = keyGenerator(req);
    const now = Date.now();
    if (memoryStore.size > MAX_TRACKED_KEYS) {
      for (const [k, r] of memoryStore) if (now > r.resetAt) memoryStore.delete(k);
    }
    const record = memoryStore.get(key);

    if (!record || now > record.resetAt) {
      memoryStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= max) {
      const waitSeconds = Math.ceil((record.resetAt - now) / 1000);
      return next(new TooManyRequestsError(`${message} Wait ${waitSeconds} seconds.`));
    }

    record.count++;
    return next();
  };
}

// Pre-configured rate limiters for sensitive auth endpoints
export const otpRequestLimiter = rateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 5,
  message: 'Too many OTP requests from this address.',
  keyGenerator: (req) => `${req.ip}_${req.body?.mobileNumber || ''}`,
});

export const otpVerifyLimiter = rateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10,
  message: 'Too many verification attempts.',
  keyGenerator: (req) => `${req.ip}_${req.body?.mobileNumber || ''}`,
});


export const identifyLimiter = rateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: 'Too many sign-in attempts from this address.',
});

/** Broad ceiling for the whole API. */
export const apiLimiter = rateLimiter({
  windowMs: 60 * 1000,
  max: 600,
  message: 'Too many requests.',
});
