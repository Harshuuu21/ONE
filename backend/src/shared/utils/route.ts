import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from './response.js';

/** Wraps a handler so it returns data and lets the error middleware deal with failures. */
export const route =
  <T>(handler: (req: AuthenticatedRequest) => Promise<T>, message: string, statusCode = 200) =>
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      sendSuccess(res, await handler(req), message, statusCode);
    } catch (error) {
      next(error);
    }
  };

/** Route parameter as a plain string. */
export const param = (req: AuthenticatedRequest, name: string): string => String(req.params[name]);
