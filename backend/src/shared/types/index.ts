import { Request } from 'express';

export type UserRole = 'USER' | 'ADMIN';

export type Permission =
  | 'financial:read'
  | 'financial:write'
  | 'financial:transfer'
  | 'account:manage'
  | 'admin:read'
  | 'admin:write'
  | 'admin:all';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  USER: [
    'financial:read',
    'financial:write',
    'account:manage',
  ],
  ADMIN: [
    'financial:read',
    'financial:write',
    'financial:transfer',
    'account:manage',
    'admin:read',
    'admin:write',
    'admin:all',
  ],
};

export interface AuthUser {
  id: string;
  mobileNumber?: string;
  email?: string;
  role: UserRole | string;
  deviceId?: string;
  sessionId?: string;
  permissions?: Permission[];
  authTime?: number; // Unix timestamp (seconds) when user authenticated
  amr?: string[];    // Authentication Method Reference e.g. ['otp'], ['passkey']
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  cookies: Record<string, string>;
}

export type SecurityAuditEvent =
  | 'OTP_REQUESTED'
  | 'OTP_REQUEST_FAILED'
  | 'OTP_VERIFIED'
  | 'OTP_VERIFICATION_FAILED'
  | 'LOGIN_SUCCESS'
  | 'TOKEN_ROTATED'
  | 'TOKEN_REUSE_DETECTED'
  | 'LOGOUT'
  | 'LOGOUT_ALL'
  | 'PASSKEY_REGISTRATION_COMPLETED'
  | 'PASSKEY_AUTHENTICATION_SUCCESS'
  | 'ACCESS_DENIED_RBAC'
  | 'ACCESS_DENIED_PERMISSION'
  | 'ACCESS_DENIED_OWNERSHIP'
  | 'STEP_UP_REQUIRED';
