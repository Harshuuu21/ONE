'use client';

import { Smartphone } from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { methodLabel } from '@/features/activity/labels';
import { timeAgo } from '@/lib/utils/date';
import { useTracking } from '../hooks/useTracking';
import { PhoneAccess } from './PhoneAccess';
import { TryTracking } from './TryTracking';

const MISSED = [
  'Payments made on a phone or number that is not yours',
  'Small payments when your bank sends no message and notifications are off',
  'Cash. Add it with the + button or the home-screen widget',
];

export function TrackingScene() {
  const tracking = useTracking();
  const { status, phone, isWorking, busy } = tracking;

  return (
    <div className="max-w-2xl space-y-6">
      <SceneHeader title="Automatic tracking" subtitle="How ONE finds your online payments without you typing anything." />

      {phone ? (
        <>
          <PhoneAccess tracking={tracking} />
          {phone.waiting > 0 && (
            <p className="text-sm text-muted-foreground">
              {phone.waiting} {phone.waiting === 1 ? 'payment is' : 'payments are'} waiting for an internet connection.
            </p>
          )}
          {isWorking && status?.isPractice && <TryTracking tracking={tracking} />}
          {isWorking ? (
            <button type="button" onClick={tracking.stop} disabled={busy} className={`${SECONDARY_BUTTON} w-full sm:w-auto`}>
              Stop tracking on this phone
            </button>
          ) : (
            (phone.canReadSms || phone.canReadNotifications) && (
              <button type="button" onClick={tracking.start} disabled={busy} className={`${PRIMARY_BUTTON} w-full sm:w-auto`}>
                Start tracking on this phone
              </button>
            )
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-border bg-card p-5">
          <p className="font-medium">This works in the Android app</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            A website cannot see payment messages. Sign in to ONE on your Android phone and allow tracking there. What it
            finds shows up here too.
          </p>
          {tracking.error && <p className="mt-3 text-sm text-destructive">{tracking.error}</p>}
        </div>
      )}

      {status && status.thisMonth.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">Found this month</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {status.thisMonth.map(({ method, count }) => (
              <li key={method} className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xl font-semibold tabular-nums">{count}</p>
                <p className="text-xs text-muted-foreground">{methodLabel(method)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {status && status.devices.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">Phones sending payments</h2>
          <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
            {status.devices.map((device) => (
              <li key={device.id} className="flex items-center gap-3 px-4 py-3">
                <Smartphone className="size-5 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{device.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {device.lastSeenAt ? `Last sent something ${timeAgo(device.lastSeenAt).toLowerCase()}` : 'Nothing sent yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => tracking.removePhone(device.id)}
                  disabled={busy}
                  className="min-h-11 px-2 text-sm font-medium text-destructive"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-3xl bg-secondary/60 p-5">
        <h2 className="text-sm font-medium">What it can miss</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
          {MISSED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
