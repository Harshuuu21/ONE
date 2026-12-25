'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { OneOrb } from '@/components/common/one-mark';
import { useAuthContext } from '@/contexts/AuthProvider';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, connectionError, refreshUser } = useAuthContext();
  const router = useRouter();
  const pathname = usePathname();
  /** Everyone confirms their age and accepts the terms before they see anything else. */
  const needsSetup = Boolean(user && !user.termsAcceptedAt && !pathname.startsWith('/setup'));

  useEffect(() => {
    if (!loading && !user && !connectionError) {
      // People log out from the settings, so the next sign-in starts at home
      router.replace(pathname.startsWith('/settings') ? '/login' : `/login?next=${encodeURIComponent(pathname)}`);
    }
    if (needsSetup) router.replace('/setup');
  }, [user, loading, connectionError, needsSetup, router, pathname]);

  if (user && !needsSetup) return <>{children}</>;

  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <OneOrb size={48} thinking={loading} />
      {connectionError && !loading ? (
        <>
          <p className="max-w-sm text-sm text-muted-foreground">{connectionError}</p>
          <button
            onClick={refreshUser}
            className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Try again
          </button>
        </>
      ) : (
        <p className="animate-pulse text-xs font-medium text-muted-foreground">Opening ONE...</p>
      )}
    </div>
  );
}
