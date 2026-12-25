'use client';

import { useCallback, useEffect, useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { IS_MOBILE_APP, OneNative, type NativeTracking } from '@/lib/native';
import { errorMessage } from '@/services/api';
import { TrackingService } from '../services/tracking.service';

/** Automatic tracking: what the server has seen, and what this phone is allowed to read. */
export function useTracking() {
  const status = useResource('tracking', TrackingService.getStatus);
  const [phone, setPhone] = useState<NativeTracking | null>(null);
  const [asked, setAsked] = useState({ sms: false, notifications: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshPhone = useCallback(async () => setPhone(await TrackingService.getPhone()), []);

  useEffect(() => {
    if (!IS_MOBILE_APP) return;
    void refreshPhone();
    // Coming back from the phone's settings may have changed what ONE can read
    const onVisible = () => document.visibilityState === 'visible' && void refreshPhone();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshPhone]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await Promise.all([refreshPhone(), status.reload(true)]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return {
    status: status.data,
    phone,
    /** Listening and allowed to read at least one of the two sources. */
    isWorking: Boolean(phone?.isEnabled && (phone.canReadSms || phone.canReadNotifications)),
    /** Something was asked for and the phone still does not allow it. */
    wasRefused: Boolean(
      phone && !busy && ((asked.sms && !phone.canReadSms) || (asked.notifications && !phone.canReadNotifications))
    ),
    busy,
    error: error ?? status.error,
    allowSms: () =>
      run(async () => {
        const { canReadSms } = await OneNative.requestSms();
        setAsked((before) => ({ ...before, sms: true }));
        if (canReadSms) await TrackingService.start();
      }),
    allowNotifications: () =>
      run(async () => {
        await TrackingService.start();
        await OneNative.openNotificationAccess();
        setAsked((before) => ({ ...before, notifications: true }));
      }),
    start: () => run(TrackingService.start),
    stop: () => run(TrackingService.stop),
    /** Resolves to whether a payment was found in it, or null when it could not be tried. */
    tryMessage: async (sender: string, text: string) => {
      let wasFound: boolean | null = null;
      await run(async () => {
        ({ wasFound } = await OneNative.tryMessage({ sender, text }));
      });
      return wasFound;
    },
    removePhone: (id: string) => run(async () => status.setData(await TrackingService.removePhone(id))),
  };
}
