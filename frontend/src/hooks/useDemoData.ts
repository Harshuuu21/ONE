'use client';

import { useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { DemoDataService, UserPersona } from '@/services/demoDataService';

export function useDemoData() {
  const status = useResource('demo-data/status', DemoDataService.getStatus);
  const summary = useResource('demo-data/summary', DemoDataService.getSummary);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await Promise.all([status.reload(true), summary.reload(true)]);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    status: status.data,
    summary: summary.data,
    loading: status.loading || summary.loading,
    isResetting: busy,
    error: error ?? status.error ?? summary.error,
    resetDemoData: (persona?: UserPersona) => run(() => DemoDataService.reset(persona)),
    removeDemoData: () => run(() => DemoDataService.remove()),
  };
}
