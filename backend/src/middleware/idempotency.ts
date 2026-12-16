import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { NextFunction, Response } from 'express';
import { prisma } from '../config/database.js';
import { BadRequestError, ConflictError } from '../shared/errors/index.js';
import { AuthenticatedRequest } from '../shared/types/index.js';
import { createLogger } from '../shared/utils/logger.js';

const log = createLogger('idempotency');
const VALID_KEY = /^[\w:-]{8,100}$/;

/**
 * Makes a money-moving endpoint safe to retry. When the client sends an Idempotency-Key,
 * the first response is stored and returned again for the same key; a different body under
 * the same key is rejected. Requests without a key behave normally. Mount after requireAuth.
 */
export const idempotent = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const key = req.header('idempotency-key');
  if (!key) return next();
  if (!VALID_KEY.test(key)) return next(new BadRequestError('Idempotency-Key must be 8 to 100 letters, digits, "-", "_" or ":"'));

  const endpoint = `${req.method} ${req.baseUrl}${req.path}`;
  const requestHash = createHash('sha256').update(JSON.stringify(req.body ?? {})).digest('hex');
  const userId = req.user!.id;

  try {
    const [record] = await prisma.idempotencyRecord.createManyAndReturn({
      data: [{ userId, key, endpoint, requestHash }],
      skipDuplicates: true,
    });
    if (!record) return await replay(res, next, { userId, key, endpoint }, requestHash);
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      // Failed requests release the key so the client can retry.
      const finish =
        res.statusCode < 400
          ? prisma.idempotencyRecord.update({
              where: { id: record.id },
              data: { statusCode: res.statusCode, response: body as Prisma.InputJsonValue },
            })
          : prisma.idempotencyRecord.delete({ where: { id: record.id } });
      finish
        .catch((error: Error) => log.error('Could not finalise idempotency record', { error: error.message }))
        .finally(() => originalJson(body));
      return res;
    };
    return next();
  } catch (error) {
    return next(error);
  }
};

async function replay(
  res: Response,
  next: NextFunction,
  id: { userId: string; key: string; endpoint: string },
  requestHash: string
) {
  const existing = await prisma.idempotencyRecord.findUnique({ where: { userId_key_endpoint: id } });
  if (existing && existing.requestHash !== requestHash) {
    return next(new ConflictError('This Idempotency-Key was already used with a different request'));
  }
  if (!existing?.statusCode) return next(new ConflictError('The same request is still being processed'));
  res.setHeader('Idempotent-Replay', 'true');
  return res.status(existing.statusCode).json(existing.response);
}
