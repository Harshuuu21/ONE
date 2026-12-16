import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { prisma } from '../../config/database.js';
import { ENV } from '../../config/env.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../../shared/errors/index.js';
import { SessionService } from '../authentication/services/session.service.js';
import { AuditService } from '../authentication/services/audit.service.js';
import { OtpService } from '../authentication/services/otp.service.js';
import { toAuthUser } from '../authentication/auth.service.js';

const CHALLENGE_LIFETIME_MS = 5 * 60_000;

type ChallengeType = 'REGISTRATION' | 'AUTHENTICATION';

export class PasskeyService {
  private static saveChallenge(challenge: string, type: ChallengeType, userId: string | null) {
    return prisma.passkeyChallenge.create({
      data: { userId, challenge, type, expiresAt: new Date(Date.now() + CHALLENGE_LIFETIME_MS) },
    });
  }

  /**
   * Finds the challenge this response was signed for and deletes it, so it works only once.
   * The challenge must have been issued to the same member (or to nobody in particular at login).
   */
  private static async consumeChallenge(response: any, type: ChallengeType, userId: string): Promise<string> {
    let challenge: unknown;
    try {
      const clientData = Buffer.from(response.response.clientDataJSON, 'base64url').toString('utf8');
      challenge = JSON.parse(clientData).challenge;
    } catch {
      throw new BadRequestError('The passkey response could not be read');
    }
    if (typeof challenge !== 'string') throw new BadRequestError('The passkey response could not be read');
    const owner = type === 'REGISTRATION' ? { userId } : { OR: [{ userId }, { userId: null }] };
    const consumed = await prisma.passkeyChallenge.deleteMany({
      where: { challenge, type, expiresAt: { gt: new Date() }, ...owner },
    });
    if (consumed.count === 0) throw new BadRequestError('This passkey request expired. Please try again.');
    return challenge;
  }

  static async generateRegistrationOptions(userId: string) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { passkeys: true } });
    const options = await generateRegistrationOptions({
      rpName: ENV.RP_NAME,
      rpID: ENV.RP_ID,
      userID: Buffer.from(user.id, 'utf-8'),
      userName: user.mobileNumber || user.email || user.id,
      userDisplayName: [user.firstName, user.lastName].filter(Boolean).join(' ') || 'ONE Member',
      attestationType: 'none',
      excludeCredentials: user.passkeys.map((p) => ({ id: p.credentialId, transports: p.transports as any })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    });
    await this.saveChallenge(options.challenge, 'REGISTRATION', userId);
    return options;
  }

  static async verifyRegistration(userId: string, response: any, ipAddress?: string, userAgent?: string) {
    const expectedChallenge = await this.consumeChallenge(response, 'REGISTRATION', userId);
    const client = { userId, ipAddress, userAgent };

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: ENV.ORIGIN,
      expectedRPID: ENV.RP_ID,
      requireUserVerification: false,
    }).catch(async (error: Error) => {
      await AuditService.logEvent({
        ...client,
        event: 'PASSKEY_REGISTRATION_FAILED',
        status: 'FAILURE',
        metadata: { error: error.message },
      });
      throw new BadRequestError(`Passkey registration failed: ${error.message}`);
    });
    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestError('Passkey verification could not be confirmed.');
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const device = await SessionService.resolveDevice(userId, userAgent, ipAddress);
    const passkey = await prisma.passkeyCredential.create({
      data: {
        userId,
        deviceId: device.id,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey),
        counter: BigInt(credential.counter),
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        transports: credential.transports ?? [],
      },
    });
    await AuditService.logEvent({
      ...client,
      event: 'PASSKEY_REGISTERED',
      status: 'SUCCESS',
      metadata: { passkeyId: passkey.id, deviceName: device.deviceName },
    });
    return { success: true, passkeyId: passkey.id, deviceName: device.deviceName };
  }

  static async generateLoginOptions(rawMobile?: string) {
    const user = rawMobile
      ? await prisma.user.findUnique({
          where: { mobileNumber: OtpService.normalizeMobile(rawMobile) },
          include: { passkeys: true },
        })
      : null;
    const hasPasskeys = !!user && user.passkeys.length > 0;
    const options = await generateAuthenticationOptions({
      rpID: ENV.RP_ID,
      allowCredentials: hasPasskeys
        ? user.passkeys.map((p) => ({ id: p.credentialId, transports: p.transports as any }))
        : undefined,
      userVerification: 'preferred',
    });
    await this.saveChallenge(options.challenge, 'AUTHENTICATION', hasPasskeys ? user.id : null);
    return options;
  }

  static async verifyLogin(response: any, ipAddress?: string, userAgent?: string) {
    const passkey = await prisma.passkeyCredential.findUnique({
      where: { credentialId: String(response.id) },
      include: { user: true },
    });
    if (!passkey) throw new NotFoundError('Passkey not recognized or not registered with this account.');
    const expectedChallenge = await this.consumeChallenge(response, 'AUTHENTICATION', passkey.userId);
    const client = { userId: passkey.userId, ipAddress, userAgent };

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: ENV.ORIGIN,
      expectedRPID: ENV.RP_ID,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(passkey.publicKey),
        counter: Number(passkey.counter),
      },
      requireUserVerification: false,
    }).catch(async (error: Error) => {
      await AuditService.logEvent({
        ...client,
        event: 'PASSKEY_LOGIN_FAILED',
        status: 'FAILURE',
        metadata: { error: error.message },
      });
      throw new UnauthorizedError(`Passkey authentication failed: ${error.message}`);
    });
    if (!verification.verified) throw new UnauthorizedError('Passkey authentication verification failed.');

    await prisma.passkeyCredential.update({
      where: { id: passkey.id },
      data: { counter: BigInt(verification.authenticationInfo.newCounter), lastUsedAt: new Date() },
    });
    const tokens = await SessionService.createSession(passkey.userId, passkey.user.role, ipAddress, userAgent, 'passkey');
    await AuditService.logEvent({
      ...client,
      event: 'PASSKEY_LOGIN_SUCCESS',
      status: 'SUCCESS',
      metadata: { passkeyId: passkey.id },
    });
    return { user: toAuthUser(passkey.user), tokens };
  }

  static async listUserPasskeys(userId: string) {
    return prisma.passkeyCredential.findMany({
      where: { userId },
      select: {
        id: true,
        credentialId: true,
        deviceType: true,
        backedUp: true,
        createdAt: true,
        lastUsedAt: true,
        device: { select: { id: true, deviceName: true, lastActiveAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async deletePasskey(userId: string, passkeyId: string) {
    const deleted = await prisma.passkeyCredential.deleteMany({ where: { id: passkeyId, userId } });
    if (deleted.count === 0) throw new NotFoundError('Passkey not found');
    await AuditService.logEvent({ userId, event: 'PASSKEY_REVOKED', status: 'SUCCESS', metadata: { passkeyId } });
    return { success: true };
  }
}
