import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { runWithContext } from '../shared/context/request-context.js';

const VALID_ID = /^[\w-]{8,64}$/;

/** Reuses a well-formed X-Correlation-Id from the caller, or creates one, for the whole request. */
export const correlationId = (req: Request, res: Response, next: NextFunction) => {
  const incoming = req.header('x-correlation-id');
  const id = incoming && VALID_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Correlation-Id', id);
  runWithContext({ correlationId: id }, next);
};
