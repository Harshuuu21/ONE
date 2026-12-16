'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthProvider';
import { AuthApi } from '@/features/authentication/services/authApi';
import { errorMessage } from '@/services/api';

const INPUT = 'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary';

/** Name, email, sign out and account deletion. */
export function AccountForm() {
  const { user, setUser, logout } = useAuthContext();
  const router = useRouter();
  const [name, setName] = useState([user?.firstName, user?.lastName].filter(Boolean).join(' '));
  const [email, setEmail] = useState(user?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  const run = async (action: () => Promise<string | void>) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ text, isError: false });
    } catch (error) {
      setMessage({ text: errorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const [firstName, ...rest] = name.trim().split(/\s+/);
    return run(async () => {
      setUser(await AuthApi.updateProfile({ firstName, lastName: rest.join(' '), email: email.trim() || undefined }));
      return 'Profile saved.';
    });
  };

  const signOut = () =>
    run(async () => {
      await logout();
      router.push('/login');
    });

  const remove = () =>
    run(async () => {
      await AuthApi.deleteAccount();
      setUser(null);
      router.push('/');
    });

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="space-y-4">
        <label className="block text-xs font-medium text-muted-foreground">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required className={`${INPUT} text-foreground`} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Optional"
            className={`${INPUT} text-foreground`}
          />
        </label>
        <button
          disabled={busy || !name.trim()}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {message && (
        <p className={`text-sm ${message.isError ? 'text-destructive' : 'text-primary'}`}>{message.text}</p>
      )}

      <div>
        <p className="text-sm font-medium">Session &amp; Access</p>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="mt-2 mr-2 rounded-xl border border-primary bg-primary/5 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          Log Out
        </button>
        <button
          type="button"
          onClick={() => setIsDeleting(true)}
          disabled={busy}
          className="mt-2 rounded-xl border border-destructive bg-destructive/5 px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground"
        >
          Delete Account
        </button>
        {isDeleting && (
          <div className="mt-4 space-y-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm">
              This permanently erases your account, goals, trips, transactions and posts. It cannot be undone. Type DELETE to
              confirm.
            </p>
            <input
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              aria-label="Type DELETE to confirm"
              className={INPUT}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={remove}
                disabled={busy || confirmation !== 'DELETE'}
                className="rounded-xl bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground disabled:opacity-40"
              >
                Delete permanently
              </button>
              <button
                type="button"
                onClick={() => setIsDeleting(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
