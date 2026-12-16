import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { UnauthorizedError, ForbiddenError } from '../shared/errors/index.js';
import {
  AuthenticatedRequest,
  AuthUser,
  UserRole,
  Permission,
  ROLE_PERMISSIONS,
} from '../shared/types/index.js';
import { SessionService } from '../modules/authentication/services/session.service.js';
import { AuditService } from '../modules/authentication/services/audit.service.js';

/**
 * Extracts authentication token from either Authorization header or secure cookie
 */
export function extractToken(req: AuthenticatedRequest): string | null {
  // 1. Prioritize Authorization header (Bearer token)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[1]) {
      return parts[1].trim();
    }
  }

  // 2. Fall back to secure cookie
  if (req.cookies && req.cookies['one_access_token']) {
    return req.cookies['one_access_token'];
  }

  return null;
}

/**
 * Validates JWT token and checks for session revocation
 */
export async function verifyAndPopulateUser(token: string): Promise<AuthUser> {
  const payload = jwt.verify(token, ENV.JWT_SECRET) as any;

  if (!payload || !payload.id) {
    throw new UnauthorizedError('Malformed authentication token');
  }

  // The session row decides access: revoked or expired sessions fail, and role changes apply at once.
  const session = payload.sessionId ? await SessionService.getActiveSession(payload.sessionId) : null;
  if (!session || session.userId !== payload.id) {
    throw new UnauthorizedError('Session has ended. Please log in again');
  }
  const { role } = session.user;

  return {
    id: payload.id,
    mobileNumber: payload.mobileNumber,
    email: payload.email,
    role,
    deviceId: payload.deviceId,
    sessionId: payload.sessionId,
    permissions: ROLE_PERMISSIONS[role],
    authTime: payload.authTime ?? 0,
    amr: payload.amr ?? [],
  };
}

/**
 * Primary Authentication Middleware
 * Enforces valid authentication token via Header or Cookie
 */
export const requireAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) => {
  const token = extractToken(req);

  if (!token) {
    return next(new UnauthorizedError('Authentication token missing or invalid'));
  }

  try {
    const user = await verifyAndPopulateUser(token);
    req.user = user;
    return next();
  } catch (error: any) {
    // Anything but a bad token (a database outage, say) must not look like a logout.
    const isTokenError = error instanceof jwt.JsonWebTokenError;
    return next(isTokenError ? new UnauthorizedError('Invalid or expired authentication token') : error);
  }
};

/**
 * Role-Based Access Control (RBAC) Middleware Factory
 * Enforces that the user has at least one of the required roles
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const userRole = (req.user.role as UserRole) || 'USER';
    if (!allowedRoles.includes(userRole)) {
      AuditService.logEvent({
        userId: req.user.id,
        event: 'ACCESS_DENIED_RBAC',
        status: 'FAILURE',
        metadata: {
          userRole,
          requiredRoles: allowedRoles,
          path: req.originalUrl,
          method: req.method,
        },
      });

      return next(
        new ForbiddenError(
          `Access forbidden: Insufficient role permissions. Required: [${allowedRoles.join(', ')}]`
        )
      );
    }

    return next();
  };
}

/**
 * Permission-Based Access Control (PBAC) Middleware Factory
 * Enforces that the user has all specified permissions
 */
export function requirePermission(...requiredPermissions: Permission[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const userPermissions = req.user.permissions || ROLE_PERMISSIONS[(req.user.role as UserRole) || 'USER'] || [];

    // Admins with admin:all bypass granular checks
    if (userPermissions.includes('admin:all')) {
      return next();
    }

    const hasAll = requiredPermissions.every((p) => userPermissions.includes(p));

    if (!hasAll) {
      AuditService.logEvent({
        userId: req.user.id,
        event: 'ACCESS_DENIED_PERMISSION',
        status: 'FAILURE',
        metadata: {
          userPermissions,
          requiredPermissions,
          path: req.originalUrl,
        },
      });

      return next(
        new ForbiddenError(
          `Access forbidden: Missing required permissions [${requiredPermissions.join(', ')}]`
        )
      );
    }

    return next();
  };
}

/**
 * Attribute-Based Access Control / Ownership Guard (ABAC)
 * Prevents Insecure Direct Object Reference (IDOR) attacks by verifying resource ownership
 */
export function requireOwnership(
  extractResourceId: (req: AuthenticatedRequest) => string | string[] | undefined,
  adminBypass = true
) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    if (adminBypass && req.user.role === 'ADMIN') {
      return next();
    }

    const rawId = extractResourceId(req);
    const resourceOwnerId = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!resourceOwnerId || resourceOwnerId !== req.user.id) {
      AuditService.logEvent({
        userId: req.user.id,
        event: 'ACCESS_DENIED_OWNERSHIP',
        status: 'FAILURE',
        metadata: {
          resourceOwnerId,
          requestUserId: req.user.id,
          path: req.originalUrl,
        },
      });

      return next(
        new ForbiddenError('Access forbidden: You do not have permission to access or modify this resource')
      );
    }

    return next();
  };
}

/**
 * Step-Up Authentication Guard
 * Enforces recent authentication (e.g. within 5 minutes) for sensitive financial operations
 */
export function requireStepUp(maxAgeSeconds = 300) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const authTime = req.user.authTime || 0;
    const now = Math.floor(Date.now() / 1000);
    const age = now - authTime;

    if (age > maxAgeSeconds) {
      AuditService.logEvent({
        userId: req.user.id,
        event: 'STEP_UP_REQUIRED',
        status: 'FAILURE',
        metadata: {
          authAgeSeconds: age,
          maxAllowedAgeSeconds: maxAgeSeconds,
          path: req.originalUrl,
        },
      });

      return next(
        new ForbiddenError(
          'Step-up authentication required: Please verify your Passkey or OTP before executing this sensitive financial action',
          { reauthRequired: true, authAgeSeconds: age, maxAllowedAgeSeconds: maxAgeSeconds }
        )
      );
    }

    return next();
  };
}
