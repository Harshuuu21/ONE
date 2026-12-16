import { ENV } from '../../config/env.js';
import { getCorrelationId } from '../context/request-context.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 50 } as const;
type Level = Exclude<keyof typeof LEVELS, 'silent'>;

const threshold = LEVELS[ENV.LOG_LEVEL as keyof typeof LEVELS] ?? LEVELS.info;

function write(level: Level, scope: string, message: string, meta?: Record<string, unknown>) {
  if (LEVELS[level] < threshold) return;
  const correlationId = getCorrelationId();
  const line = ENV.IS_PRODUCTION
    ? JSON.stringify({ time: new Date().toISOString(), level, scope, message, correlationId, ...meta })
    : `${level.toUpperCase().padEnd(5)} [${scope}] ${message}${correlationId ? ` (${correlationId.slice(0, 8)})` : ''}${meta ? ` ${JSON.stringify(meta)}` : ''}`;
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
}

/** Never pass secrets, OTPs, tokens or full account numbers in `message` or `meta`. */
export const createLogger = (scope: string) => ({
  debug: (message: string, meta?: Record<string, unknown>) => write('debug', scope, message, meta),
  info: (message: string, meta?: Record<string, unknown>) => write('info', scope, message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write('warn', scope, message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write('error', scope, message, meta),
});
