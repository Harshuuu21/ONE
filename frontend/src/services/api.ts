import { IS_MOBILE_APP, type NativeSession } from '@/lib/native';
import { authHeaders, loadSession, refreshBody, startSession } from './session';

/** The only place the app talks to the ONE backend. `session.ts` decides how a request is signed in. */

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

/** The Android app signs in with a header, so a cookie must never get a say. */
const CREDENTIALS: RequestCredentials = IS_MOBILE_APP ? 'omit' : 'include';

/** Fired after a successful change, so screens on display reload what they show. */
export const DATA_CHANGED = 'one-data-changed';
/** Fired when the session has ended and could not be renewed. */
export const SESSION_ENDED = 'one-session-ended';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
  }
}

const UNREACHABLE = 'Cannot reach ONE right now. Check your connection and try again.';

/** True when trying again later can help: no connection, or the server is down. */
export const isTemporary = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Query = Record<string, string | number | boolean | null | undefined>;
interface Options {
  query?: Query;
  /** Lets the server recognise a retry, so money never moves twice. */
  idempotencyKey?: string;
}

/** Requests where a 401 is the answer itself, not an expired session. */
const SIGN_IN_PATHS = /^\/auth\/(otp|identify|refresh|logout$|passkey\/login)/;

/** A server that has not answered by then will not. */
const TIMEOUT_MS = 30_000;

let refreshing: Promise<boolean> | null = null;

/**
 * One refresh at a time: refresh tokens rotate, so parallel refreshes would end the session.
 * False means the server refused. A server that is down throws, because the member is still signed in.
 */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: CREDENTIALS,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(refreshBody()),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
    .then(async (r) => {
      if (r.status >= 400 && r.status < 500 && r.status !== 429) return false;
      if (!r.ok) throw new Error(`Refresh failed with ${r.status}`);
      await startSession(((await r.json()) as { data: NativeSession }).data);
      return true;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function buildUrl(path: string, query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  return `${API_BASE}${path}${params.size > 0 ? `?${params}` : ''}`;
}

async function request<T>(method: Method, path: string, body?: unknown, options: Options = {}): Promise<T> {
  await loadSession();
  const send = () =>
    fetch(buildUrl(path, options.query), {
      method,
      credentials: CREDENTIALS,
      headers: {
        ...authHeaders(),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  let response: Response;
  try {
    response = await send();
    if (response.status === 401 && !SIGN_IN_PATHS.test(path)) {
      if (await refreshSession()) response = await send();
      if (response.status === 401) window.dispatchEvent(new Event(SESSION_ENDED));
    }
  } catch {
    throw new ApiError(UNREACHABLE, 0);
  }

  const json = await response.json().catch(() => null);
  // An answer that is not JSON comes from the web server while the API behind it restarts
  if (!json && response.status >= 500) throw new ApiError(UNREACHABLE, 0);
  if (!response.ok || !json?.success) {
    const field = json?.errors?.[0]?.message;
    throw new ApiError(field || json?.message || 'Something went wrong. Please try again.', response.status, json?.details);
  }
  if (method !== 'GET' && !path.startsWith('/auth/')) window.dispatchEvent(new Event(DATA_CHANGED));
  return json.data as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, { query }),
  post: <T>(path: string, body: unknown = {}, options?: Options) => request<T>('POST', path, body, options),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
};

export const errorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.') =>
  error instanceof Error && error.message ? error.message : fallback;
