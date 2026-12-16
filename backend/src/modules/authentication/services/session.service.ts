import crypto, { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../../../config/database.js';
import { ENV } from '../../../config/env.js';
import { UnauthorizedError } from '../../../shared/errors/index.js';
import { ROLE_PERMISSIONS, UserRole } from '../../../shared/types/index.js';
import { DAY_MS } from '../../../shared/utils/dates.js';
import { AuditService } from './audit.service.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // in seconds
}

const ACCESS_TOKEN_SECONDS = 15 * 60;
/** Two tabs refreshing at the same moment is normal, not theft. */
const ROTATION_GRACE_MS = 10_000;

const DEVICE_NAMES: [RegExp, string][] = [
  [/iPhone|iPad/i, 'Apple Mobile'],
  [/Android/i, 'Android Mobile'],
  [/Macintosh|Mac OS/i, 'Mac Desktop'],
  [/Windows/i, 'Windows PC'],
  [/Linux/i, 'Linux Client'],
];

export class SessionService {
  /** Refresh tokens are stored only as SHA-256 hashes. */
  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  static async resolveDevice(userId: string, userAgent = 'Unknown Device', ipAddress?: string) {
    const existing = await prisma.userDevice.findFirst({ where: { userId, userAgent } });
    if (existing) {
      return prisma.userDevice.update({
        where: { id: existing.id },
        data: { lastActiveAt: new Date(), ipAddress: ipAddress ?? existing.ipAddress },
      });
    }
    const deviceName = DEVICE_NAMES.find(([pattern]) => pattern.test(userAgent))?.[1] ?? 'Browser / Web Client';
    return prisma.userDevice.create({ data: { userId, deviceName, userAgent, ipAddress } });
  }

  /** The session with its member's current role, or null when it is missing, revoked or expired. */
  static async getActiveSession(sessionId: string) {
    return prisma.userSession.findFirst({
      where: { id: sessionId, isRevoked: false, expiresAt: { gt: new Date() } },
      select: { userId: true, user: { select: { role: true } } },
    });
  }

  /** Issues a short-lived access token and a single-use refresh token. */
  static async createSession(
    userId: string,
    role: UserRole,
    ipAddress?: string,
    userAgent?: string,
    amr: 'otp' | 'passkey' | 'refresh' = 'otp'
  ): Promise<TokenPair> {
    const device = await this.resolveDevice(userId, userAgent, ipAddress);
    const sessionId = randomUUID();
    const refreshToken = crypto.randomBytes(40).toString('hex');
    await prisma.userSession.create({
      data: {
        id: sessionId,
        userId,
        deviceId: device.id,
        refreshTokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + ENV.JWT_REFRESH_EXPIRES_DAYS * DAY_MS),
        ipAddress,
        userAgent,
      },
    });
    const accessToken = jwt.sign(
      {
        id: userId,
        role,
        deviceId: device.id,
        sessionId,
        permissions: ROLE_PERMISSIONS[role],
        // A refreshed session has not proved who is there, so it never counts as a recent sign-in.
        authTime: amr === 'refresh' ? 0 : Math.floor(Date.now() / 1000),
        amr: [amr],
      },
      ENV.JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_SECONDS }
    );
    return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_SECONDS };
  }

  /** Swaps a refresh token for a new pair. Reusing an old token ends every session (RFC 6819). */
  static async rotateSession(rawRefreshToken: string, ipAddress?: string, userAgent?: string): Promise<TokenPair> {
    const session = await prisma.userSession.findUnique({
      where: { refreshTokenHash: this.hashToken(rawRefreshToken) },
      include: { user: { select: { role: true } } },
    });
    if (!session) throw new UnauthorizedError('Session not found or expired. Please log in again');
    if (new Date() > session.expiresAt) throw new UnauthorizedError('Refresh token expired. Please log in again');

    // Only one caller can consume the token, even when several arrive together.
    const consumed = await prisma.userSession.updateMany({
      where: { id: session.id, isRevoked: false },
      data: { isRevoked: true },
    });
    if (consumed.count === 0) {
      const { updatedAt } = await prisma.userSession.findUniqueOrThrow({ where: { id: session.id } });
      if (Date.now() - updatedAt.getTime() < ROTATION_GRACE_MS) {
        throw new UnauthorizedError('This session was just refreshed. Please retry');
      }
      await this.revokeAllUserSessions(session.userId);
      await AuditService.logEvent({
        userId: session.userId,
        event: 'TOKEN_REUSE_DETECTED',
        status: 'FAILURE',
        ipAddress,
        userAgent,
        metadata: { compromisedSessionId: session.id },
      });
      throw new UnauthorizedError('This sign-in was already used. All sessions were ended to keep you safe.');
    }

    const tokens = await this.createSession(session.userId, session.user.role, ipAddress, userAgent, 'refresh');
    await AuditService.logEvent({
      userId: session.userId,
      event: 'TOKEN_ROTATED',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
      metadata: { previousSessionId: session.id },
    });
    return tokens;
  }

  static async revokeSession(rawRefreshToken: string): Promise<void> {
    await prisma.userSession.updateMany({
      where: { refreshTokenHash: this.hashToken(rawRefreshToken) },
      data: { isRevoked: true },
    });
  }

  static async revokeAllUserSessions(userId: string): Promise<void> {
    await prisma.userSession.updateMany({ where: { userId, isRevoked: false }, data: { isRevoked: true } });
  }

  static async listUserSessions(userId: string, currentSessionId?: string) {
    const sessions = await prisma.userSession.findMany({
      where: { userId, isRevoked: false, expiresAt: { gt: new Date() } },
      include: { device: { select: { id: true, deviceName: true, lastActiveAt: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return sessions.map(({ refreshTokenHash: _secret, ...s }) => ({ ...s, isCurrent: s.id === currentSessionId }));
  }
}
