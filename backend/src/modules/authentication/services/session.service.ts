import crypto, { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../../../config/database.js';
import { ENV } from '../../../config/env.js';
import { UnauthorizedError } from '../../../shared/errors/index.js';
import { ROLE_PERMISSIONS, UserRole } from '../../../shared/types/index.js';
import { AuditService } from './audit.service.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // in seconds
}

interface StoredSession {
  id: string;
  userId: string;
  deviceId?: string | null;
  refreshTokenHash: string;
  expiresAt: Date;
  isRevoked: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class SessionService {
  // In-memory session store for offline resilience & instant revocations
  private static memorySessions = new Map<string, StoredSession>();
  private static revokedSessionIds = new Set<string>();

  /**
   * Hashes a refresh token using SHA-256 for safe storage
   */
  public static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Resolves or provisions a UserDevice
   */
  static async resolveDevice(userId: string, userAgent?: string, ipAddress?: string) {
    const rawUa = userAgent || 'Unknown Device';
    let deviceName = 'Browser / Web Client';
    if (/iPhone|iPad/i.test(rawUa)) deviceName = 'Apple Mobile';
    else if (/Android/i.test(rawUa)) deviceName = 'Android Mobile';
    else if (/Macintosh|Mac OS/i.test(rawUa)) deviceName = 'Mac Desktop';
    else if (/Windows/i.test(rawUa)) deviceName = 'Windows PC';
    else if (/Linux/i.test(rawUa)) deviceName = 'Linux Client';

    try {
      let device = await prisma.userDevice.findFirst({
        where: {
          userId,
          userAgent: rawUa,
        },
      });

      if (device) {
        device = await prisma.userDevice.update({
          where: { id: device.id },
          data: {
            lastActiveAt: new Date(),
            ipAddress: ipAddress || device.ipAddress,
          },
        });
      } else {
        device = await prisma.userDevice.create({
          data: {
            userId,
            deviceName,
            userAgent: rawUa,
            ipAddress: ipAddress || null,
          },
        });
      }

      return device;
    } catch {
      return {
        id: `dev_${randomUUID().substring(0, 8)}`,
        userId,
        deviceName,
        userAgent: rawUa,
        ipAddress: ipAddress || null,
        lastActiveAt: new Date(),
        createdAt: new Date(),
      };
    }
  }

  /**
   * Checks whether a specific session ID has been marked as revoked
   */
  static async isSessionRevoked(sessionId: string): Promise<boolean> {
    if (this.revokedSessionIds.has(sessionId)) {
      return true;
    }

    try {
      const session = await prisma.userSession.findUnique({
        where: { id: sessionId },
      });
      if (session) {
        return session.isRevoked || new Date() > session.expiresAt;
      }
    } catch {
      // offline fallback
    }

    const memSession = this.memorySessions.get(sessionId);
    if (memSession) {
      return memSession.isRevoked || new Date() > memSession.expiresAt;
    }

    return false;
  }

  /**
   * Issues a short-lived access token (15m) and rotating refresh token
   */
  static async createSession(
    userId: string,
    role: string = 'USER',
    ipAddress?: string,
    userAgent?: string,
    amr: string[] = ['otp']
  ): Promise<TokenPair> {
    const sessionId = randomUUID();
    let deviceId: string | null = null;

    try {
      const device = await this.resolveDevice(userId, userAgent, ipAddress);
      deviceId = device.id;
    } catch {
      deviceId = `dev_${randomUUID().substring(0, 8)}`;
    }

    const userRole: UserRole = role === 'ADMIN' ? 'ADMIN' : 'USER';
    const permissions = ROLE_PERMISSIONS[userRole] || ROLE_PERMISSIONS.USER;
    const authTime = Math.floor(Date.now() / 1000);

    // 1. Issue short-lived access token (15 mins)
    const accessToken = jwt.sign(
      {
        id: userId,
        role: userRole,
        deviceId,
        sessionId,
        permissions,
        authTime,
        amr,
      },
      ENV.JWT_SECRET,
      { expiresIn: '15m' }
    );

    // 2. Issue cryptographically secure refresh token
    const rawRefreshToken = crypto.randomBytes(40).toString('hex');
    const refreshTokenHash = this.hashToken(rawRefreshToken);
    const expiresDays = ENV.JWT_REFRESH_EXPIRES_DAYS || 30;
    const expiresAt = new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000);

    const sessionRecord: StoredSession = {
      id: sessionId,
      userId,
      deviceId,
      refreshTokenHash,
      expiresAt,
      isRevoked: false,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Store in memory
    this.memorySessions.set(sessionId, sessionRecord);
    this.memorySessions.set(refreshTokenHash, sessionRecord);

    // Persist in database
    try {
      await prisma.userSession.create({
        data: {
          id: sessionId,
          userId,
          deviceId: deviceId && !deviceId.startsWith('dev_') ? deviceId : null,
          refreshTokenHash,
          expiresAt,
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
        },
      });
    } catch {
      // offline fallback
    }

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: 15 * 60,
    };
  }

  /**
   * Rotates a refresh token with RFC 6819 Token Reuse Detection
   */
  static async rotateSession(
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<TokenPair> {
    const hash = this.hashToken(rawRefreshToken);

    // 1. Look up session in DB or memory
    let session: any = null;

    try {
      session = await prisma.userSession.findUnique({
        where: { refreshTokenHash: hash },
        include: { user: true },
      });
    } catch {
      session = null;
    }

    if (!session) {
      session = this.memorySessions.get(hash) || null;
    }

    if (!session) {
      throw new UnauthorizedError('Session not found or expired. Please log in again');
    }

    // 2. CRITICAL RFC 6819 COMPLIANCE: Refresh Token Reuse Detection
    // If an already revoked token is used, someone is attempting to reuse a consumed token!
    if (session.isRevoked) {
      // Immediately revoke ALL sessions for this user across all devices
      await this.revokeAllUserSessions(session.userId);

      await AuditService.logEvent({
        userId: session.userId,
        event: 'TOKEN_REUSE_DETECTED',
        status: 'FAILURE',
        ipAddress,
        userAgent,
        metadata: {
          compromisedSessionId: session.id,
          reason: 'Revoked refresh token was presented for rotation',
        },
      });

      throw new UnauthorizedError(
        'Security Alert: Refresh token reuse detected. All active sessions have been terminated for security. Please log in again.'
      );
    }

    // Check expiration
    if (new Date() > session.expiresAt) {
      throw new UnauthorizedError('Refresh token expired. Please log in again');
    }

    // 3. Invalidate consumed refresh token
    session.isRevoked = true;
    this.revokedSessionIds.add(session.id);

    try {
      await prisma.userSession.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
    } catch {
      // offline fallback
    }

    // 4. Issue a new token pair and session
    const role = session.user?.role || 'USER';
    const newTokens = await this.createSession(session.userId, role, ipAddress, userAgent);

    await AuditService.logEvent({
      userId: session.userId,
      event: 'TOKEN_ROTATED',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
      metadata: { previousSessionId: session.id },
    });

    return newTokens;
  }

  /**
   * Revokes a specific session (single device logout)
   */
  static async revokeSession(rawRefreshToken: string): Promise<void> {
    const hash = this.hashToken(rawRefreshToken);

    const memSession = this.memorySessions.get(hash);
    if (memSession) {
      memSession.isRevoked = true;
      this.revokedSessionIds.add(memSession.id);
    }

    try {
      await prisma.userSession.updateMany({
        where: { refreshTokenHash: hash },
        data: { isRevoked: true },
      });
    } catch {
      // offline fallback
    }
  }

  /**
   * Revokes all active sessions for a user (global logout)
   */
  static async revokeAllUserSessions(userId: string): Promise<void> {
    // Revoke all in memory
    for (const [key, sess] of this.memorySessions.entries()) {
      if (sess.userId === userId) {
        sess.isRevoked = true;
        this.revokedSessionIds.add(sess.id);
      }
    }

    try {
      await prisma.userSession.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    } catch {
      // offline fallback
    }
  }

  /**
   * Lists all active sessions for a user
   */
  static async listUserSessions(userId: string) {
    try {
      const sessions = await prisma.userSession.findMany({
        where: {
          userId,
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
        include: {
          device: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (sessions.length > 0) return sessions;
    } catch {
      // offline fallback
    }

    const activeMemSessions: StoredSession[] = [];
    for (const sess of this.memorySessions.values()) {
      if (sess.userId === userId && !sess.isRevoked && new Date() < sess.expiresAt) {
        if (!activeMemSessions.some((s) => s.id === sess.id)) {
          activeMemSessions.push(sess);
        }
      }
    }

    return activeMemSessions;
  }
}
