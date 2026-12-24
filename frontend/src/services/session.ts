import { IS_MOBILE_APP, OneNative, type NativeSession } from '@/lib/native';

/**
 * Where the sign-in lives. On the web it is an httpOnly cookie that JavaScript cannot read, plus a
 * readable hint for the proxy. In the Android app it is a token pair kept in encrypted storage.
 */
const SIGNED_IN_COOKIE = 'one_signed_in';

let tokens: NativeSession | null = null;
let loading: Promise<void> | null = null;

export function loadSession(): Promise<void> {
  if (!IS_MOBILE_APP) return Promise.resolve();
  loading ??= OneNative.getSession().then(({ accessToken, refreshToken }) => {
    if (accessToken && refreshToken) tokens = { accessToken, refreshToken };
  });
  return loading;
}

export async function hasSession(): Promise<boolean> {
  await loadSession();
  return IS_MOBILE_APP ? tokens !== null : document.cookie.includes(`${SIGNED_IN_COOKIE}=1`);
}

export const authHeaders = (): Record<string, string> =>
  tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {};

/** The Android app sends its refresh token in the body. The web sends it as a cookie. */
export const refreshBody = () => (tokens ? { refreshToken: tokens.refreshToken } : {});

export async function startSession(next: NativeSession): Promise<void> {
  if (IS_MOBILE_APP) {
    tokens = { accessToken: next.accessToken, refreshToken: next.refreshToken };
    await OneNative.setSession(tokens);
  } else {
    document.cookie = `${SIGNED_IN_COOKIE}=1; path=/; max-age=${30 * 86400}; SameSite=Lax`;
  }
}

export async function endSession(): Promise<void> {
  tokens = null;
  if (IS_MOBILE_APP) await OneNative.clearSession();
  else document.cookie = `${SIGNED_IN_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}
