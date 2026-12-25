import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { ENV, isAllowedOrigin } from './config/env.js';
import { correlationId } from './middleware/correlationId.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import healthRoutes from './modules/health/health.routes.js';
import routes from './routes/index.js';
import { NotFoundError } from './shared/errors/index.js';
import './shared/utils/error-messages.js';

/** PostgreSQL cannot store the NUL character, and no real text contains it. */
const withoutNulls = (_key: string, value: unknown) => (typeof value === 'string' ? value.replaceAll('\0', '') : value);

export const createApp = (): Express => {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', ENV.TRUST_PROXY_HOPS);

  app.use(correlationId);
  app.use(helmet());
  app.use(
    cors({
      // Requests without an Origin header (curl, health checks) are not cross-site
      origin: (origin, done) => done(null, !origin || isAllowedOrigin(origin)),
      credentials: true,
      exposedHeaders: ['X-Correlation-Id'],
    })
  );
  app.use(express.json({ limit: '200kb', reviver: withoutNulls }));
  app.use(cookieParser());
  app.use(requestLogger);

  app.use('/health', healthRoutes);
  app.use('/api', apiLimiter, routes);

  app.use((_req, _res, next) => next(new NotFoundError('This endpoint does not exist')));
  app.use(errorHandler);
  return app;
};
