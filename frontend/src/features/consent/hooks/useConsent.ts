'use client';

import { useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { ConsentApi } from '../services/consentApi';
import { ConsentRecord, RequestConsentParams } from '../types';

const isActive = (c: ConsentRecord) => c.status === 'APPROVED' && new Date(c.validUntil) > new Date();

export function useConsent(autoFetch = true) {
  const list = useResource(autoFetch ? 'consents' : null, ConsentApi.listConsents);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async <T>(action: () => Promise<T>): Promise<T> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    } finally {
      setBusy(false);
    }
  };

  /** Creates a consent and approves it. Called only after the member confirms in the review window. */
  const grantConsent = (params: RequestConsentParams) =>
    run(async () => {
      const { consentId } = await ConsentApi.requestConsent(params);
      const consent = await ConsentApi.approveConsent(consentId);
      if (autoFetch) await list.reload(true);
      return consent;
    });

  const revokeConsent = async (consentId: string, reason?: string): Promise<boolean> => {
    try {
      await run(() => ConsentApi.revokeConsent(consentId, reason));
      if (autoFetch) await list.reload(true);
      return true;
    } catch {
      return false;
    }
  };

  const consents = list.data ?? [];
  return {
    consents,
    activeConsent: consents.find(isActive) ?? null,
    loading: busy || list.loading,
    error: error ?? list.error,
    fetchConsents: list.reload,
    grantConsent,
    revokeConsent,
  };
}
