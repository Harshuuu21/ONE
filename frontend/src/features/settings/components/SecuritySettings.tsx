'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useAuthContext } from '@/contexts/AuthProvider';
import { AuthApi } from '@/features/authentication/services/authApi';
import { PasskeyApi } from '@/features/authentication/services/passkeyApi';
import { useResource } from '@/hooks/useResource';
import { IS_MOBILE_APP } from '@/lib/native';
import { formatDate } from '@/lib/utils/date';
import { api, errorMessage } from '@/services/api';

interface Session {
  id: string;
  userAgent: string | null;
  device: { deviceName: string | null } | null;
  createdAt: string;
  isCurrent: boolean;
}
interface Passkey {
  id: string;
  device: { deviceName: string | null } | null;
  createdAt: string;
}

const BROWSERS: [RegExp, string][] = [
  [/; wv\)/, 'ONE app on Android'],
  [/Edg\//, 'Edge'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const deviceLabel = (session: Session) =>
  session.device?.deviceName || BROWSERS.find(([pattern]) => pattern.test(session.userAgent ?? ''))?.[1] || 'Another device';

export function SecuritySettings() {
  const router = useRouter();
  const { setUser } = useAuthContext();
  const sessions = useResource('sessions', () => api.get<Session[]>('/auth/sessions'));
  const passkeys = useResource('passkeys', () => api.get<Passkey[]>('/auth/passkey'));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const addPasskey = () =>
    run(async () => {
      await PasskeyApi.registerPasskey('This device');
      await passkeys.reload(true);
      return 'Added. You can use it the next time you sign in.';
    });

  const removePasskey = (id: string) =>
    run(async () => {
      await api.delete(`/auth/passkey/${id}`);
      await passkeys.reload(true);
      return 'Removed.';
    });

  const signOutEverywhere = () =>
    run(async () => {
      await AuthApi.logoutAll();
      setUser(null);
      router.push('/login');
      return 'Signed out on every device.';
    });

  return (
    <div className="space-y-6">
      {message && (
        <p role="status" className="rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          {message}
        </p>
      )}

      {/* Android's web view cannot create passkeys, so the app signs in with a code */}
      {!IS_MOBILE_APP && (
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="font-medium">Passkeys</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in on this website with your fingerprint, face or screen lock instead of a code.
          </p>
          <ul className="mt-2 divide-y divide-border">
            {passkeys.data?.map((passkey) => (
              <li key={passkey.id} className="flex items-center justify-between gap-4 text-sm">
                <span>
                  {passkey.device?.deviceName || 'Passkey'}, added {formatDate(passkey.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={() => removePasskey(passkey.id)}
                  disabled={busy}
                  className="min-h-11 font-medium text-destructive"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={addPasskey} disabled={busy} className={`${PRIMARY_BUTTON} mt-3`}>
            Add a passkey
          </button>
        </section>
      )}

      <section className="rounded-3xl border border-border bg-card p-5">
        <h2 className="font-medium">Where you are signed in</h2>
        {sessions.error && <p className="mt-2 text-sm text-destructive">{sessions.error}</p>}
        <ul className="mt-2 divide-y divide-border">
          {sessions.data?.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="truncate">{deviceLabel(session)}</span>
              <span className="shrink-0 text-muted-foreground">
                {session.isCurrent ? 'This device' : formatDate(session.createdAt)}
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={signOutEverywhere}
          disabled={busy}
          className={`${SECONDARY_BUTTON} mt-3 text-destructive`}
        >
          Sign out everywhere
        </button>
      </section>
    </div>
  );
}
