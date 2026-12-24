// Clean Domain Types for ONE Authentication & Passkey Architecture

export type UserRole = 'USER' | 'ADMIN';

export type Permission =
  | 'financial:read'
  | 'financial:write'
  | 'financial:transfer'
  | 'account:manage'
  | 'admin:read'
  | 'admin:write'
  | 'admin:all';

export interface AuthUser {
  id: string;
  mobileNumber: string;
  email?: string | null;
  role?: UserRole;
  permissions?: Permission[];
  firstName?: string | null;
  lastName?: string | null;
  /** The name other members see instead of the real one. */
  nickname?: string | null;
  /** Null until the member confirmed their age and accepted the terms. */
  termsAcceptedAt?: string | null;
  isMobileVerified: boolean;
  onboardingStep: string;
  reputationScore: number;
  reputationTitle: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface OtpRequestResponse {
  mobileNumber: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  devMockOtp?: string;
  /** Private testing: the member signs in with the code from their invite. */
  usesInviteCode?: boolean;
}

export interface OtpVerifyResponse {
  user: AuthUser;
  isNewUser: boolean;
  hasPasskey: boolean;
  nextStep: 'PASSKEY_LOGIN' | 'AA_ONBOARDING' | 'PASSKEY_REGISTRATION' | 'DASHBOARD';
  tokens: AuthTokens;
}

export interface IdentifyResponse {
  exists: boolean;
  hasPasskey: boolean;
  mobileNumber: string;
  userId?: string;
  firstName?: string | null;
}

export type AuthFlowStep = 
  | 'MOBILE_INPUT'
  | 'OTP_INPUT'
  | 'PASSKEY_PROMPT'
  | 'PASSKEY_REGISTER'
  | 'RECOVERY';
