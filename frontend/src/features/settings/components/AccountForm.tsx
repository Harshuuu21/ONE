'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useAuthContext } from '@/contexts/AuthProvider';
import { AuthApi } from '@/features/authentication/services/authApi';
import { errorMessage } from '@/services/api';

/** Name, email and account deletion. */
export function AccountForm() {
  const { user, setUser } = useAuthContext();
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
      return 'Saved.';
    });
  };

  const remove = () =>
    run(async () => {
      await AuthApi.deleteAccount();
      setUser(null);
      router.push('/');
    });

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-4 rounded-3xl border border-border bg-card p-5">
        <label className="block">
          <span className={LABEL}>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={FIELD} />
        </label>
        <label className="block">
          <span className={LABEL}>Email (optional)</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
        </label>
        <button disabled={busy || !name.trim()} className={PRIMARY_BUTTON}>
          {busy ? 'Saving...' : 'Save'}
        </button>
        {message && (
          <p role="status" className={`text-sm ${message.isError ? 'text-destructive' : 'text-primary'}`}>
            {message.text}
          </p>
        )}
      </form>

      <section className="rounded-3xl border border-destructive/30 p-5">
        <h2 className="font-medium">Delete your account</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Your payments, goals, trips and posts are erased for good. This cannot be undone.
        </p>
        {isDeleting ? (
          <div className="mt-4 space-y-3">
            <input
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm"
              className={FIELD}
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setIsDeleting(false)} className={`${SECONDARY_BUTTON} flex-1`}>
                Keep it
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy || confirmation !== 'DELETE'}
                className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}
              >
                Delete for good
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setIsDeleting(true)} className={`${SECONDARY_BUTTON} mt-4 text-destructive`}>
            Delete account
          </button>
        )}
      </section>
    </div>
  );
}
