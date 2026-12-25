'use client';

import { Bell, Check, MessageSquareText, ShieldCheck, type LucideIcon } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import type { useTracking } from '../hooks/useTracking';

/** The two things a member can allow on their phone. Either one is useful without the other. */
export function PhoneAccess({ tracking }: { tracking: ReturnType<typeof useTracking> }) {
  const { phone, busy, error, wasRefused, allowSms, allowNotifications } = tracking;
  if (!phone) return null;

  const sources: { title: string; note: string; icon: LucideIcon; isOn: boolean; allow: () => void }[] = [
    {
      title: 'Bank messages',
      note: 'Cards, NEFT, IMPS, cheques, ATM and AutoPay',
      icon: MessageSquareText,
      isOn: phone.isEnabled && phone.canReadSms,
      allow: allowSms,
    },
    {
      title: 'Payment app notifications',
      note: 'UPI, UPI Lite, wallets and small payments banks send no message for',
      icon: Bell,
      isOn: phone.isEnabled && phone.canReadNotifications,
      allow: allowNotifications,
    },
  ];

  return (
    <div className="space-y-3 text-left">
      <div className="divide-y divide-border rounded-3xl border border-border bg-card">
        {sources.map(({ title, note, icon: Icon, isOn, allow }) => (
          <div key={title} className="flex items-center gap-3 p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">{title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>
            </div>
            {isOn ? (
              <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                <Check className="size-4" /> On
              </span>
            ) : (
              <button type="button" onClick={allow} disabled={busy} className={PRIMARY_BUTTON}>
                Allow
              </button>
            )}
          </div>
        ))}
      </div>
      <FormError message={error} />
      {wasRefused && (
        <div role="status" className="rounded-2xl bg-accent p-4 text-sm leading-relaxed text-accent-foreground">
          <p className="font-medium">Did your phone say &ldquo;Restricted setting&rdquo;?</p>
          <p className="mt-1">Android does that for apps that did not come from the Play Store. To allow it:</p>
          <ol className="mt-1 list-decimal pl-5">
            <li>Open your phone&rsquo;s Settings, then Apps, then ONE.</li>
            <li>Tap the three dots at the top and choose &ldquo;Allow restricted settings&rdquo;.</li>
            <li>Come back here and tap Allow again.</li>
          </ol>
        </div>
      )}
      <p className="flex gap-2.5 px-1 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        Messages are read on your phone and stay there. ONE sends only the amount, the shop, the time and how you paid.
        Personal messages and OTPs are skipped. Android may ask to &ldquo;send and view&rdquo; messages; ONE never sends one.
      </p>
    </div>
  );
}
