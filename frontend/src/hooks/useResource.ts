'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DATA_CHANGED, errorMessage, isTemporary } from '@/services/api';

/** Lets background work triggered by a change (sync, recalculation) finish before reloading. */
const SETTLE_MS = 700;
/** How long to wait before asking again after the server could not be reached. */
const RETRY_MS = 15_000;

/**
 * Loads data from the API and keeps it current: it reloads when `key` changes and after any
 * change made elsewhere in the app. When the server cannot be reached it tries again by itself. Pass a null key to wait.
 */
export function useResource<T>(key: string | null, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(key !== null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const loader = useRef(load);
  loader.current = load;
  const latest = useRef(0);

  const reload = useCallback(async (quiet = false) => {
    const request = ++latest.current;
    if (!quiet) setLoading(true);
    try {
      const result = await loader.current();
      if (request !== latest.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (request !== latest.current) return;
      setError(errorMessage(err));
      if (isTemporary(err)) setFailures((n) => n + 1);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (key === null) {
      setLoading(false);
      return;
    }
    reload();
    let timer: ReturnType<typeof setTimeout>;
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reload(true), SETTLE_MS);
    };
    window.addEventListener(DATA_CHANGED, onChange);
    return () => {
      clearTimeout(timer);
      latest.current++;
      window.removeEventListener(DATA_CHANGED, onChange);
    };
  }, [key, reload]);

  useEffect(() => {
    if (failures === 0) return;
    const timer = setTimeout(() => reload(true), RETRY_MS);
    return () => clearTimeout(timer);
  }, [failures, reload]);

  return { data, setData, loading, error, reload };
}
