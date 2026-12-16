import morgan from 'morgan';
import { ENV } from '../config/env.js';

/** One line per request: method, path, status and time. Query strings are left out on purpose. */
export const requestLogger = morgan(
  (tokens, req, res) => {
    const path = tokens.url(req, res)?.split('?')[0];
    return `${tokens.method(req, res)} ${path} ${tokens.status(req, res)} - ${tokens['response-time'](req, res)} ms`;
  },
  { skip: () => ENV.LOG_LEVEL === 'silent' }
);
