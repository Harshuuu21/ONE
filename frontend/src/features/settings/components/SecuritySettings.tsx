'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Fingerprint, Key, Smartphone } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthProvider';
import { AuthApi } from '@/features/authentication/services/authApi';
import { PasskeyApi } from '@/features/authentication/services/passkeyApi';
import { useResource } from '@/hooks/useResource';
import { api, errorMessage } from '@/services/api';
import { BorrowingChecks } from './BorrowingChecks';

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

const formatDate = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function SecuritySettings() {
  const router = useRouter();
  const { setUser } = useAuthContext();
  const sessions = useResource('sessions', () => api.get<Session[]>('/auth/sessions'));
  const passkeys = useResource('passkeys', () => api.get<Passkey[]>('/auth/passkey'));
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [passkeyMessage, setPasskeyMessage] = useState<string | null>(null);

  const run = async (action: () => Promise<string>) => {
    setPasskeyLoading(true);
    setPasskeyMessage(null);
    try {
      setPasskeyMessage(await action());
    } catch (error) {
      setPasskeyMessage(errorMessage(error));
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleRegisterPasskey = () =>
    run(async () => {
      await PasskeyApi.registerPasskey('This Device');
      await passkeys.reload(true);
      return 'Passkey registered. You can use it the next time you sign in.';
    });

  const removePasskey = (id: string) =>
    run(async () => {
      await api.delete(`/auth/passkey/${id}`);
      await passkeys.reload(true);
      return 'Passkey removed.';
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
      {passkeyMessage && (
        <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 text-xs text-primary">
          {passkeyMessage}
        </div>
      )}

      <div className="rounded-2xl border border-border p-6 bg-background space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Fingerprint className="size-6" />
            </div>
            <div>
              <h4 className="font-semibold text-sm text-foreground">FIDO2 / WebAuthn Passkeys</h4>
              <p className="text-xs text-muted-foreground">Sign in instantly with Face ID, Touch ID, or Windows Hello</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRegisterPasskey}
            disabled={passkeyLoading}
            className="px-4 py-2 rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {passkeyLoading ? 'Prompting Biometrics...' : 'Register New Device'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Security Protections Active
        </h4>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="p-4 rounded-2xl border border-border bg-background flex items-center gap-3">
            <Smartphone className="size-5 text-emerald-400" />
            <div>
              <p className="font-medium text-foreground">Verified Phone Binding</p>
              <p className="text-muted-foreground text-[11px]">Signed in with your own mobile number</p>
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-border bg-background flex items-center gap-3">
            <Key className="size-5 text-emerald-400" />
            <div>
              <p className="font-medium text-foreground">Rotating Refresh Tokens</p>
              <p className="text-muted-foreground text-[11px]">Strict HTTP-only session cookies</p>
            </div>
          </div>
        </div>
      </div>

      <BorrowingChecks />

      {passkeys.data && passkeys.data.length > 0 && (
        <div className="divide-y divide-border rounded-2xl border border-border bg-background text-xs">
          {passkeys.data.map((passkey) => (
            <div key={passkey.id} className="flex items-center justify-between p-4">
              <span>
                {passkey.device?.deviceName || 'Passkey'} · added {formatDate(passkey.createdAt)}
              </span>
              <button
                type="button"
                onClick={() => removePasskey(passkey.id)}
                disabled={passkeyLoading}
                className="font-medium text-destructive hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Signed-in devices</h4>
          <button
            type="button"
            onClick={signOutEverywhere}
            disabled={passkeyLoading}
            className="text-xs font-medium text-destructive hover:underline"
          >
            Sign out everywhere
          </button>
        </div>
        {sessions.error && <p className="text-xs text-destructive">{sessions.error}</p>}
        <div className="divide-y divide-border rounded-2xl border border-border bg-background text-xs">
          {sessions.data?.map((session) => (
            <div key={session.id} className="flex items-center justify-between gap-4 p-4">
              <span className="truncate">{session.device?.deviceName || session.userAgent || 'Unknown device'}</span>
              <span className="shrink-0 text-muted-foreground">
                {session.isCurrent ? 'This device' : formatDate(session.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
