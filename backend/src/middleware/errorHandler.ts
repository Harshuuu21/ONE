import { Prisma } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ENV } from '../config/env.js';
import { getCorrelationId } from '../shared/context/request-context.js';
import { AppError } from '../shared/errors/index.js';
import { createLogger } from '../shared/utils/logger.js';

const log = createLogger('http');
const DATABASE_DOWN_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1017', 'P2024']);

const respond = (res: Response, status: number, message: string, extra: Record<string, unknown> = {}) =>
  res.status(status).json({ success: false, message, correlationId: getCorrelationId(), ...extra });

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return respond(res, err.statusCode, err.message, err.details ? { details: err.details } : {});
  }

  if (err instanceof ZodError) {
    const errors = err.errors.map((e) => ({ field: e.path.slice(1).join('.'), message: e.message }));
    return respond(res, 400, errors[0]?.message || 'Validation failed', { errors });
  }

  if (err?.type === 'entity.parse.failed') return respond(res, 400, 'Request body is not valid JSON');
  if (err?.type === 'entity.too.large') return respond(res, 413, 'Request body is too large');

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError && DATABASE_DOWN_CODES.has(err.code))
  ) {
    log.error('Database unavailable', { error: err.message });
    return respond(res, 503, 'The database is unavailable right now. Please try again shortly.');
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return respond(res, 409, 'That record already exists');
    if (err.code === 'P2025') return respond(res, 404, 'Resource not found');
    if (err.code === 'P2034') return respond(res, 409, 'This record was changed at the same time. Please try again.');
  }

  log.error('Unhandled error', { error: err?.message, stack: err?.stack });
  return respond(res, 500, ENV.IS_PRODUCTION ? 'An unexpected error occurred' : err?.message || 'Internal server error');
};
