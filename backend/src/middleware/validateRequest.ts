import { NextFunction, Request, Response } from 'express';
import { AnyZodObject } from 'zod';

/** Validates the request and replaces the body with the parsed value (defaults applied, unknown keys removed). */
export const validateRequest =
  (schema: AnyZodObject) => async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync({ body: req.body, query: req.query, params: req.params });
      if (parsed.body !== undefined) req.body = parsed.body;
      next();
    } catch (error) {
      next(error);
    }
  };
